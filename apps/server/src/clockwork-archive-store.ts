import { createHash } from 'node:crypto';
import { applyAction, commands, createGame, type Game } from '@opentaverns/clockwork-couriers';
import { z } from 'zod';
import { PrivateSignedSnapshot } from './private-signed-snapshot';
import { captureClockworkArchive, readClockworkArchive, clockworkHistoryLifetimeMs } from './clockwork-archive';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const instant = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const command = z.enum(commands);
const phase = z.enum(['PLANNING', 'PROGRAM_REVEAL', 'TICK_RESOLUTION', 'ROUND_RESULTS', 'MATCH_OVER']);
const pacing = z.enum(['RELAXED', 'STANDARD', 'FAST']);
const action = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('LOCK_PROGRAM'),
    round: z.number().int().min(1).max(8),
    program: z.strictObject({
      commands: z.tuple([command, command, command]),
      priority: z.union([z.literal(0), z.literal(1), z.literal(2)]).nullable(),
    }),
  }),
  z.strictObject({
    type: z.literal('TIMEOUT'),
    round: z.number().int().min(1).max(8),
    phase,
    tick: z.number().int().min(0).max(3),
  }),
]);
const recipe = z.strictObject({
  kind: z.literal('saved'),
  matchId: id,
  completedAt: instant,
  rules: z.literal(1),
  pacing,
  seed: z.number().int().min(0).max(0xffffffff),
  terminalDigest: digest,
  seats: z.array(z.strictObject({ seatId: id, memberId: id, name: z.string().min(1).max(64) })).min(2).max(5),
  log: z.array(z.strictObject({ actor: z.union([id, z.literal('@system')]), action })).min(32).max(80),
});
const tombstone = z.strictObject({ kind: z.literal('removed'), matchId: id, completedAt: instant });
const index = z.strictObject({ version: z.literal(1), entries: z.array(z.discriminatedUnion('kind', [recipe, tombstone])).max(64) });
type Index = z.infer<typeof index>;
type Recipe = z.infer<typeof recipe>;

const unavailable = () => Error('Clockwork Couriers replay storage unavailable.');
const check = (condition: unknown) => { if (!condition) throw unavailable(); };

function canonical(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  const fields = v as Record<string, unknown>;
  return '{' + Object.keys(fields).sort().map(k => JSON.stringify(k) + ':' + canonical(fields[k])).join(',') + '}';
}
function terminalDigest(g: Game) {
  return createHash('sha256').update(canonical({ ...g, players: g.players.map(p => ({ ...p, connected: true })) })).digest('hex');
}
function restore(r: Recipe) {
  let game = createGame(r.seats.map(({ seatId: id, name }) => ({ id, name })), r.seed, r.pacing);
  for (const entry of r.log) game = applyAction(game, entry.actor, entry.action);
  check(game.phase === 'MATCH_OVER' && terminalDigest(game) === r.terminalDigest);
  return captureClockworkArchive(r.matchId, r.completedAt, game, r.seats);
}

/** Unmounted single-writer storage under caller's TableStore lock. */
export class ClockworkArchiveStore {
  private readonly store: PrivateSignedSnapshot<Index>;
  private readonly loaded = new Map<string, ReturnType<typeof captureClockworkArchive>>();
  private readonly now: () => number;

  constructor(root: string, key: Buffer, hooks: { now?: () => number; beforeRename?: () => void } = {}) {
    this.now = hooks.now ?? Date.now;
    this.store = new PrivateSignedSnapshot(root, key, {
      directory: 'clockwork-history',
      file: 'history',
      domain: 'OpenTaverns/ClockworkHistory/v1',
      limit: 2 * 1024 * 1024,
      schema: index,
      empty: () => ({ version: 1, entries: [] }),
    }, hooks.beforeRename);
    const value = this.store.read();
    for (const r of value.entries) if (r.kind === 'saved' && this.live(r.completedAt, this.now())) {
      this.loaded.set(r.matchId, restore(r));
    }
  }

  private live(completedAt: number, now: number) {
    return completedAt <= now && now - completedAt < clockworkHistoryLifetimeMs;
  }

  private write(mutate: (value: Index, now: number) => boolean) {
    const value = this.store.read(), now = this.now();
    if (!mutate(value, now)) return false;
    value.entries = value.entries.filter(r => now - r.completedAt < clockworkHistoryLifetimeMs);
    this.store.write(value);
    for (const [matchId, handle] of this.loaded) if (!this.live(handle.completedAt, now)) this.loaded.delete(matchId);
    return true;
  }

  save(matchId: string, completedAt: number, terminal: Game, seats: readonly { seatId: string; memberId: string }[]) {
    const archive = captureClockworkArchive(matchId, completedAt, terminal, seats);
    try {
      const value = this.store.read(), now = this.now();
      check(this.live(completedAt, now));
      check(!value.entries.some(r => r.matchId === matchId));
      const next: Index = {
        version: 1,
        entries: [...value.entries.filter(r => now - r.completedAt < clockworkHistoryLifetimeMs), {
          kind: 'saved',
          matchId,
          completedAt,
          rules: 1,
          pacing: terminal.pacing,
          seed: terminal.seed,
          terminalDigest: terminalDigest(terminal),
          seats: seats.map(s => ({ seatId: s.seatId, memberId: s.memberId, name: terminal.players.find(p => p.id === s.seatId)!.name })),
          log: terminal.actionLog,
        }],
      };
      if (next.entries.length > 64) next.entries.splice(0, next.entries.length - 64);
      this.store.write(next);
      this.loaded.clear();
      for (const r of next.entries) if (r.kind === 'saved') {
        this.loaded.set(r.matchId, r.matchId === matchId ? archive : restore(r));
      }
      return archive;
    } catch {
      throw unavailable();
    }
  }

  list(memberId: string) {
    const now = this.now();
    return [...this.loaded.values()].filter(a => readClockworkArchive(a, memberId, 0, now));
  }

  getFrame(matchId: string, memberId: string, frame: number) {
    const a = this.loaded.get(matchId);
    return a ? readClockworkArchive(a, memberId, frame, this.now()) : null;
  }

  forget(matchId: string) {
    return this.write((value, now) => {
      const existing = value.entries.find(r => r.matchId === matchId);
      if (!existing || existing.kind === 'removed') return false;
      value.entries = value.entries.filter(r => r.matchId !== matchId);
      value.entries.push({ kind: 'removed', matchId, completedAt: now });
      this.loaded.delete(matchId);
      return true;
    });
  }

  prune() {
    this.write((value, now) => value.entries.some(r => now - r.completedAt >= clockworkHistoryLifetimeMs));
  }
}

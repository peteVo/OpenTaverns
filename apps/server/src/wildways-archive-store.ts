import { createHash } from 'node:crypto';
import { applyAction, createGame, type Game } from '@opentaverns/wildways';
import { z } from 'zod';
import { PrivateSignedSnapshot } from './private-signed-snapshot';
import { captureWildwaysArchive, readWildwaysArchive, wildwaysHistoryLifetimeMs } from './wildways-archive';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const instant = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const action = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('PLACE_LANDSCAPE_TILE'),
    round: z.number().int().min(1).max(18),
    turn: z.number().int().min(1).max(60),
    revision: z.number().int().min(0).max(60),
    offer: id,
    tile: id,
    x: z.number().int().min(-64).max(64),
    y: z.number().int().min(-64).max(64),
    orientation: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
    marker: z.union([z.literal('habitat'), z.literal('route'), z.null()]),
  }),
  z.strictObject({ type: z.literal('TIMEOUT') }),
]);
const recipe = z.strictObject({
  kind: z.literal('saved'),
  matchId: id,
  completedAt: instant,
  rules: z.literal(1),
  seed: z.number().int().min(0).max(0xffffffff),
  terminalDigest: digest,
  seats: z.array(z.strictObject({ seatId: id, memberId: id, name: z.string().min(1).max(64) })).min(2).max(5),
  log: z.array(z.strictObject({ actor: z.union([id, z.literal('@system')]), action })).min(36).max(60),
});
const tombstone = z.strictObject({ kind: z.literal('removed'), matchId: id, completedAt: instant });
const index = z.strictObject({ version: z.literal(1), entries: z.array(z.discriminatedUnion('kind', [recipe, tombstone])).max(64) });
type Index = z.infer<typeof index>;
type Recipe = z.infer<typeof recipe>;

const unavailable = () => Error('Wildways replay storage unavailable.');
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
  let game = createGame(r.seats.map(({ seatId: id, name }) => ({ id, name })), r.seed);
  for (const entry of r.log) game = applyAction(game, entry.actor, entry.action);
  check(game.phase === 'GAME_OVER' && terminalDigest(game) === r.terminalDigest);
  return captureWildwaysArchive(r.matchId, r.completedAt, game, r.seats);
}

/** Unmounted single-writer storage under caller's TableStore lock. */
export class WildwaysArchiveStore {
  readonly directory: string;
  private readonly snapshot: PrivateSignedSnapshot<Index>;
  constructor(root: string, key: Uint8Array, private hooks: { now?: () => number; beforeRename?: () => void } = {}) {
    this.snapshot = new PrivateSignedSnapshot(root, key, {
      directory: 'wildways-history',
      file: 'history',
      domain: 'OpenTaverns/WildwaysHistory/v1',
      limit: 2 * 1024 * 1024,
      schema: index,
      empty: () => ({ version: 1, entries: [] }),
    }, hooks.beforeRename);
    this.directory = this.snapshot.directory;
  }
  private now() {
    const n = (this.hooks.now ?? Date.now)();
    check(Number.isSafeInteger(n) && n >= 0);
    return n;
  }
  private live(completedAt: number, now: number) {
    return completedAt <= now && now - completedAt < wildwaysHistoryLifetimeMs;
  }
  private read() {
    const i = this.snapshot.read();
    check(i.entries.every((e, n) => n === 0 || i.entries[n - 1]!.matchId < e.matchId));
    return i;
  }
  save(matchId: string, completedAt: number, terminal: Game, seats: Parameters<typeof captureWildwaysArchive>[3]) {
    const now = this.now();
    check(this.live(completedAt, now));
    captureWildwaysArchive(matchId, completedAt, terminal, seats);
    const saved = recipe.parse({
      kind: 'saved',
      matchId,
      completedAt,
      rules: terminal.gameVersion,
      seed: terminal.seed,
      terminalDigest: terminalDigest(terminal),
      log: terminal.actionLog,
      seats: terminal.players.map(p => ({ seatId: p.id, memberId: seats.find(s => s.seatId === p.id)!.memberId, name: p.name })),
    });
    restore(recipe.parse(JSON.parse(JSON.stringify(saved))));
    const value = this.read();
    const prior = value.entries.find(r => r.matchId === matchId);
    if (prior) {
      check(JSON.stringify(prior) === JSON.stringify(saved));
      return 'unchanged' as const;
    }
    value.entries = value.entries.filter(r => now - r.completedAt < wildwaysHistoryLifetimeMs);
    check(value.entries.length < 64);
    value.entries.push(saved);
    value.entries.sort((a, b) => (a.matchId < b.matchId ? -1 : 1));
    this.snapshot.write(value);
    return 'saved' as const;
  }
  list(memberId: string) {
    const now = this.now();
    return this.read().entries
      .flatMap(r => r.kind === 'saved' && this.live(r.completedAt, now) && r.seats.some(s => s.memberId === memberId)
        ? [{ matchId: r.matchId, completedAt: r.completedAt, frames: r.log.length + 1 }]
        : [])
      .sort((a, b) => b.completedAt - a.completedAt || a.matchId.localeCompare(b.matchId));
  }
  getFrame(matchId: string, memberId: string, frame: number) {
    const now = this.now();
    const r = this.read().entries.find(entry => entry.matchId === matchId);
    if (r?.kind !== 'saved' || !this.live(r.completedAt, now) || !r.seats.some(s => s.memberId === memberId) ||
        !Number.isSafeInteger(frame) || frame < 0 || frame > r.log.length) return null;
    return readWildwaysArchive(restore(r), memberId, frame, now);
  }
  forget(matchId: string) {
    const value = this.read();
    const i = value.entries.findIndex(r => r.matchId === matchId && r.kind === 'saved');
    if (i === -1) return false;
    const { completedAt } = value.entries[i]!;
    value.entries[i] = { kind: 'removed', matchId, completedAt };
    this.snapshot.write(value);
    return true;
  }
  prune() {
    const now = this.now();
    const value = this.read();
    const entries = value.entries.filter(entry => now - entry.completedAt < wildwaysHistoryLifetimeMs);
    const removed = value.entries.length - entries.length;
    if (removed) this.snapshot.write({ version: 1, entries });
    return removed;
  }
}

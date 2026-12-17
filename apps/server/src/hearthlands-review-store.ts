import { isDeepStrictEqual } from 'node:util';
import { publicRenown, renown, replayGame, validateGame, type Game } from '@opentaverns/hearthlands';
import { z } from 'zod';
import { PrivateSignedSnapshot } from './private-signed-snapshot';

export const hearthlandsReviewLifetimeMs = 30 * 24 * 3600 * 1000;
const unavailable = () => Error('Hearthlands review unavailable.');
const check = (condition: unknown) => { if (!condition) throw unavailable(); };
const partyKey = z.string().regex(/^[a-f0-9]{48}$/);
const matchKey = z.string().regex(/^[a-f0-9]{24}$/);
const opaque = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const instant = z.number().int().min(0).max(8.64e15);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

const standingSchema = z.strictObject({
  seat: int(1, 6),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  sigil: z.string().min(1).max(4),
  publicRenown: int(0, 60),
  finalRenown: int(0, 60),
  lodgesBuilt: int(0, 12),
  hallsBuilt: int(0, 12),
  trailsBuilt: int(0, 30),
  playedScouts: int(0, 12),
});

const reportSchema = z.strictObject({
  turn: int(0, 10000),
  winnerSeat: int(1, 6),
  routeOwnerSeat: int(1, 6).nullable(),
  vanguardOwnerSeat: int(1, 6).nullable(),
  standings: z.array(standingSchema).min(3).max(6),
}).refine(report => {
  const count = report.standings.length;
  return report.winnerSeat <= count &&
    (report.routeOwnerSeat === null || report.routeOwnerSeat <= count) &&
    (report.vanguardOwnerSeat === null || report.vanguardOwnerSeat <= count) &&
    report.standings.every((s, i) => s.seat === i + 1 && s.finalRenown >= s.publicRenown);
});

export type HearthlandsReview = z.infer<typeof reportSchema>;
type Seat = { seatId: string; memberId: string };

const savedSchema = z.strictObject({
  kind: z.literal('saved'),
  partyId: partyKey,
  matchId: matchKey,
  completedAt: instant,
  members: z.array(opaque).min(3).max(6),
  report: reportSchema,
}).refine(r => new Set(r.members).size === r.members.length && r.members.length === r.report.standings.length);

const indexSchema = z.strictObject({
  version: z.literal(1),
  entries: z.array(z.union([
    savedSchema,
    z.strictObject({ kind: z.literal('removed'), matchId: matchKey, completedAt: instant }),
  ])).max(64),
});
type Index = z.infer<typeof indexSchema>;

function deterministicSeedState(seed: number) {
  let x = seed >>> 0;
  return Array.from({ length: 4 }, () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0));
}

function capture(terminal: Game, seats: readonly Seat[]) {
  check(terminal?.phase === 'GAME_OVER' && Number.isInteger(terminal.seed) && terminal.seed >= 0 && terminal.seed <= 0xffffffff &&
    Array.isArray(terminal.players) && terminal.players.length >= 3 && terminal.players.length <= 6 &&
    terminal.players.every(p => opaque.safeParse(p.id).success && typeof p.name === 'string' && p.name.length >= 1 && p.name.length <= 64) &&
    Array.isArray(terminal.actionHistory) && terminal.actionHistory.length <= 10000 &&
    seats.length === terminal.players.length && new Set(seats.map(s => s.seatId)).size === seats.length &&
    seats.every(s => opaque.safeParse(s.memberId).success && terminal.players.some(p => p.id === s.seatId)));
  try {
    validateGame(terminal);
    const playerNames = terminal.players.map(({ id, name }) => ({ id, name }));
    const isSeedRng = isDeepStrictEqual(terminal.initialRng, deterministicSeedState(terminal.seed));
    const replayed = isSeedRng
      ? replayGame(playerNames, terminal.seed, terminal.actionHistory)
      : replayGame(playerNames, terminal.seed, terminal.actionHistory, terminal.initialRng);
    validateGame(replayed);
    check(replayed.phase === 'GAME_OVER' && replayed.winner === terminal.winner && replayed.turn === terminal.turn &&
      replayed.routeOwner === terminal.routeOwner && replayed.vanguardOwner === terminal.vanguardOwner &&
      isDeepStrictEqual(replayed.sites, terminal.sites) && isDeepStrictEqual(replayed.links, terminal.links) &&
      replayed.players.every((p, i) => renown(replayed, p.id) === renown(terminal, terminal.players[i]!.id)));

    const seatNumber = (id: string | null) => {
      if (!id) return null;
      const idx = terminal.players.findIndex(p => p.id === id);
      return idx >= 0 ? idx + 1 : null;
    };
    const winnerSeat = seatNumber(terminal.winner);
    check(winnerSeat !== null);
    return {
      members: terminal.players.map(p => seats.find(s => s.seatId === p.id)!.memberId),
      report: reportSchema.parse({
        turn: terminal.turn,
        winnerSeat,
        routeOwnerSeat: seatNumber(terminal.routeOwner),
        vanguardOwnerSeat: seatNumber(terminal.vanguardOwner),
        standings: terminal.players.map((p, i) => ({
          seat: i + 1,
          color: p.color,
          sigil: p.sigil,
          publicRenown: publicRenown(terminal, p.id),
          finalRenown: renown(terminal, p.id),
          lodgesBuilt: terminal.sites.filter(s => s.owner === p.id && s.structure === 'Lodge').length,
          hallsBuilt: terminal.sites.filter(s => s.owner === p.id && s.structure === 'Hall').length,
          trailsBuilt: terminal.links.filter(l => l.owner === p.id).length,
          playedScouts: p.playedScouts,
        })),
      }),
    };
  } catch { throw unavailable(); }
}

/** Private post-match recap store for committed Hearthlands Game Night tables.
 * Omits player names, seeds, RNG state, supply/inventory counts, unplayed
 * Chronicle hands/deck, and raw seat IDs. */
export class HearthlandsReviewStore {
  readonly directory: string;
  private readonly snapshot: PrivateSignedSnapshot<Index>;
  constructor(root: string, key: Uint8Array, private hooks: { now?: () => number; beforeRename?: () => void } = {}) {
    this.snapshot = new PrivateSignedSnapshot(root, key, {
      directory: 'hearthlands-reviews', file: 'reviews', domain: 'OpenTaverns/HearthlandsReview/v1',
      limit: 1024 * 1024, schema: indexSchema, empty: () => ({ version: 1, entries: [] }),
    }, hooks.beforeRename);
    this.directory = this.snapshot.directory;
  }
  private now() { const n = (this.hooks.now ?? Date.now)(); check(instant.safeParse(n).success); return n; }
  private read() {
    const value = this.snapshot.read();
    check(value.entries.every((e, i) => !i || value.entries[i - 1]!.matchId < e.matchId));
    return value;
  }
  private live(completedAt: number, now: number) {
    return completedAt <= now && now - completedAt < hearthlandsReviewLifetimeMs;
  }
  save(partyId: string, matchId: string, completedAt: number, terminal: Game, seats: readonly Seat[]) {
    const now = this.now();
    check(partyKey.safeParse(partyId).success && matchKey.safeParse(matchId).success &&
      instant.safeParse(completedAt).success && this.live(completedAt, now));
    const row = savedSchema.parse({ kind: 'saved', partyId, matchId, completedAt, ...capture(terminal, seats) });
    const value = this.read();
    const previous = value.entries.find(e => e.matchId === matchId);
    if (previous) { check(isDeepStrictEqual(previous, row)); return 'unchanged' as const; }
    value.entries = value.entries.filter(e => now - e.completedAt < hearthlandsReviewLifetimeMs);
    value.entries.push(row);
    while (value.entries.length > 64) value.entries.shift();
    value.entries.sort((a, b) => a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : 0);
    this.snapshot.write(value);
    return 'saved' as const;
  }
  list(partyId: string, memberId: string) {
    const now = this.now();
    check(partyKey.safeParse(partyId).success && opaque.safeParse(memberId).success);
    return this.read().entries.flatMap(e => e.kind === 'saved' && e.partyId === partyId &&
      e.members.includes(memberId) && this.live(e.completedAt, now)
      ? [{ matchId: e.matchId, completedAt: e.completedAt, kind: 'recap' as const }] : []);
  }
  review(partyId: string, matchId: string, memberId: string) {
    const now = this.now();
    check(partyKey.safeParse(partyId).success && matchKey.safeParse(matchId).success && opaque.safeParse(memberId).success);
    const entry = this.read().entries.find(e => e.kind === 'saved' && e.partyId === partyId && e.matchId === matchId);
    if (!entry || entry.kind !== 'saved' || !this.live(entry.completedAt, now)) return null;
    const seat = entry.members.indexOf(memberId);
    return seat < 0 ? null : {
      matchId: entry.matchId,
      completedAt: entry.completedAt,
      kind: 'recap' as const,
      self: seat + 1,
      report: entry.report,
    };
  }
  prune() {
    const now = this.now(), value = this.read();
    const expired = value.entries.some(e => now - e.completedAt >= hearthlandsReviewLifetimeMs || e.completedAt > now);
    if (!expired) return 0;
    const next = value.entries.filter(e => this.live(e.completedAt, now));
    const removed = value.entries.length - next.length;
    this.snapshot.write({ version: 1, entries: next });
    return removed;
  }
}

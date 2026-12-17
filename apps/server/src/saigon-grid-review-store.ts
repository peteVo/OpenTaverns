import { isDeepStrictEqual } from 'node:util';
import { validateGame, type Game } from '@opentaverns/saigon-grid';
import { z } from 'zod';
import { PrivateSignedSnapshot } from './private-signed-snapshot';

export const saigonGridReviewLifetimeMs = 30 * 24 * 3600 * 1000;
const unavailable = () => Error('Saigon Grid review unavailable.');
const check = (condition: unknown) => { if (!condition) throw unavailable(); };
const partyKey = z.string().regex(/^[a-f0-9]{48}$/);
const matchKey = z.string().regex(/^[a-f0-9]{24}$/);
const opaque = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const instant = z.number().int().min(0).max(8.64e15);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

const standingSchema = z.strictObject({
  seat: int(1, 6),
  credits: int(0, 1_000_000),
  eliminated: z.boolean(),
  holdingsCount: int(0, 32),
  developments: int(0, 24),
  landmarks: int(0, 8),
  mortgagedCount: int(0, 32),
});

const holdingSchema = z.strictObject({
  space: int(0, 27),
  ownerSeat: int(1, 6).nullable(),
  development: int(0, 4),
  loan: z.boolean(),
});

const ledgerItemSchema = z.strictObject({
  kind: z.string().min(1).max(48),
  amount: int(-1_000_000, 1_000_000),
  fromSeat: int(1, 6).nullable(),
  toSeat: int(1, 6).nullable(),
  space: int(0, 27).optional(),
});

const reportSchema = z.strictObject({
  turn: int(0, 10000),
  winnerSeat: int(1, 6),
  standings: z.array(standingSchema).min(2).max(6),
  holdings: z.array(holdingSchema).min(1).max(28),
  ledger: z.array(ledgerItemSchema).max(40),
}).refine(report => {
  const count = report.standings.length;
  const winner = report.standings[report.winnerSeat - 1];
  return report.winnerSeat <= count && !!winner && !winner.eliminated &&
    report.standings.every((s, i) => s.seat === i + 1) &&
    report.holdings.every(h => h.ownerSeat === null || h.ownerSeat <= count) &&
    report.ledger.every(l => (l.fromSeat === null || l.fromSeat <= count) && (l.toSeat === null || l.toSeat <= count));
});

export type SaigonGridReview = z.infer<typeof reportSchema>;
type Seat = { seatId: string; memberId: string };

const savedSchema = z.strictObject({
  kind: z.literal('saved'),
  partyId: partyKey,
  matchId: matchKey,
  completedAt: instant,
  members: z.array(opaque).min(2).max(6),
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

function capture(terminal: Game, seats: readonly Seat[]) {
  check(terminal?.phase === 'GAME_OVER' && Array.isArray(terminal.players) &&
    terminal.players.length >= 2 && terminal.players.length <= 6 &&
    terminal.players.every(p => opaque.safeParse(p.id).success && typeof p.name === 'string' && p.name.length >= 1 && p.name.length <= 64) &&
    seats.length === terminal.players.length && new Set(seats.map(s => s.seatId)).size === seats.length &&
    seats.every(s => opaque.safeParse(s.memberId).success && terminal.players.some(p => p.id === s.seatId)));
  try {
    validateGame(terminal);
    const survivors = terminal.players.filter(p => !p.eliminated);
    check(survivors.length === 1 && terminal.winner === survivors[0]!.id);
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
        standings: terminal.players.map((p, i) => {
          const owned = terminal.holdings.filter(h => h.owner === p.id);
          return {
            seat: i + 1,
            credits: p.credits,
            eliminated: p.eliminated,
            holdingsCount: owned.length,
            developments: owned.reduce((n, h) => n + (h.development < 4 ? h.development : 0), 0),
            landmarks: owned.filter(h => h.development === 4).length,
            mortgagedCount: owned.filter(h => h.loan).length,
          };
        }),
        holdings: terminal.holdings.map(h => ({
          space: h.space,
          ownerSeat: seatNumber(h.owner),
          development: h.development,
          loan: h.loan,
        })),
        ledger: terminal.ledger.slice(-40).map(entry => ({
          kind: entry.reason.slice(0, 48),
          amount: entry.amount,
          fromSeat: seatNumber(entry.payer),
          toSeat: seatNumber(entry.recipient),
          ...(entry.asset !== undefined ? { space: entry.asset } : {}),
        })),
      }),
    };
  } catch { throw unavailable(); }
}

/** Private post-match recap store for committed Saigon Grid Game Night tables.
 * Omits RNG state, unrevealed event decks, negotiation internals, player names,
 * and raw seat IDs. */
export class SaigonGridReviewStore {
  readonly directory: string;
  private readonly snapshot: PrivateSignedSnapshot<Index>;
  constructor(root: string, key: Uint8Array, private hooks: { now?: () => number; beforeRename?: () => void } = {}) {
    this.snapshot = new PrivateSignedSnapshot(root, key, {
      directory: 'saigon-grid-reviews', file: 'reviews', domain: 'OpenTaverns/SaigonGridReview/v1',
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
    return completedAt <= now && now - completedAt < saigonGridReviewLifetimeMs;
  }
  save(partyId: string, matchId: string, completedAt: number, terminal: Game, seats: readonly Seat[]) {
    const now = this.now();
    check(partyKey.safeParse(partyId).success && matchKey.safeParse(matchId).success &&
      instant.safeParse(completedAt).success && this.live(completedAt, now));
    const row = savedSchema.parse({ kind: 'saved', partyId, matchId, completedAt, ...capture(terminal, seats) });
    const value = this.read();
    const previous = value.entries.find(e => e.matchId === matchId);
    if (previous) { check(isDeepStrictEqual(previous, row)); return 'unchanged' as const; }
    value.entries = value.entries.filter(e => now - e.completedAt < saigonGridReviewLifetimeMs);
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
    const expired = value.entries.some(e => now - e.completedAt >= saigonGridReviewLifetimeMs || e.completedAt > now);
    if (!expired) return 0;
    const next = value.entries.filter(e => this.live(e.completedAt, now));
    const removed = value.entries.length - next.length;
    this.snapshot.write({ version: 1, entries: next });
    return removed;
  }
}

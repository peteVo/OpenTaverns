import { isDeepStrictEqual } from 'node:util';
import { replayGame, roles, validateGame, type Game } from '@opentaverns/werewolf';
import { z } from 'zod';
import { PrivateSignedSnapshot } from './private-signed-snapshot';

export const werewolfReviewLifetimeMs = 30 * 24 * 3600 * 1000;
const unavailable = () => Error('Werewolf review unavailable.');
const check = (condition: unknown) => { if (!condition) throw unavailable(); };
const partyKey = z.string().regex(/^[a-f0-9]{48}$/);
const matchKey = z.string().regex(/^[a-f0-9]{24}$/);
const opaque = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const instant = z.number().int().min(0).max(8.64e15);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

const seatSummarySchema = z.strictObject({
  seat: int(1, 18),
  alive: z.boolean(),
  won: z.boolean(),
  role: z.enum(roles),
});

const ballotSummarySchema = z.strictObject({
  day: int(1, 100),
  kind: z.enum(['SHERIFF_ELECTION', 'VILLAGE_VOTE']),
  resultSeat: int(1, 18).nullable(),
  tieSeats: z.array(int(1, 18)).max(18),
  tally: z.array(z.strictObject({ seat: int(1, 18), votes: int(0, 36) })).max(18),
});

const deathSummarySchema = z.strictObject({
  day: int(1, 100),
  seat: int(1, 18),
  source: z.enum(['WEREWOLVES', 'VILLAGE_VOTE', 'WITCH', 'HUNTER', 'LOVER']),
});

const reportSchema = z.strictObject({
  days: int(1, 100),
  outcome: z.enum(['VILLAGE', 'WEREWOLVES', 'LOVERS', 'NO_WINNER']),
  winnerSeats: z.array(int(1, 18)).max(18),
  seats: z.array(seatSummarySchema).min(8).max(18),
  ballots: z.array(ballotSummarySchema).max(60),
  deaths: z.array(deathSummarySchema).max(18),
}).refine(report => {
  const count = report.seats.length;
  return (report.outcome === 'NO_WINNER' ? report.winnerSeats.length === 0 : report.winnerSeats.length > 0) &&
    report.winnerSeats.every(s => s <= count) &&
    report.seats.every((s, i) => s.seat === i + 1 && s.won === report.winnerSeats.includes(s.seat)) &&
    report.deaths.every(d => d.seat <= count && !report.seats[d.seat - 1]!.alive) &&
    report.ballots.every(b => (b.resultSeat === null || b.resultSeat <= count) &&
      b.tieSeats.every(s => s <= count) && b.tally.every(t => t.seat <= count));
});

export type WerewolfReview = z.infer<typeof reportSchema>;
type Seat = { seatId: string; memberId: string };

const savedSchema = z.strictObject({
  kind: z.literal('saved'),
  partyId: partyKey,
  matchId: matchKey,
  completedAt: instant,
  members: z.array(opaque).min(8).max(18),
  report: reportSchema,
}).refine(r => new Set(r.members).size === r.members.length && r.members.length === r.report.seats.length);

const indexSchema = z.strictObject({
  version: z.literal(1),
  entries: z.array(z.union([
    savedSchema,
    z.strictObject({ kind: z.literal('removed'), matchId: matchKey, completedAt: instant }),
  ])).max(64),
});
type Index = z.infer<typeof indexSchema>;

function capture(terminal: Game, seats: readonly Seat[]) {
  check(terminal?.phase === 'GAME_OVER' && !!terminal.outcome &&
    Number.isInteger(terminal.seed) && terminal.seed >= 0 && terminal.seed <= 0xffffffff &&
    Array.isArray(terminal.players) && terminal.players.length >= 8 && terminal.players.length <= 18 &&
    terminal.players.every(p => opaque.safeParse(p.id).success && typeof p.name === 'string' && p.name.length >= 1 && p.name.length <= 64) &&
    Array.isArray(terminal.actionLog) && terminal.actionLog.length <= 4000 &&
    seats.length === terminal.players.length && new Set(seats.map(s => s.seatId)).size === seats.length &&
    seats.every(s => opaque.safeParse(s.memberId).success && terminal.players.some(p => p.id === s.seatId)));
  try {
    validateGame(terminal);
    const replayed = replayGame(
      terminal.players.map(({ id, name }) => ({ id, name })),
      terminal.seed,
      terminal.settings,
      terminal.actionLog,
    );
    validateGame(replayed);
    check(replayed.phase === 'GAME_OVER' && replayed.day === terminal.day &&
      isDeepStrictEqual(replayed.outcome, terminal.outcome) &&
      isDeepStrictEqual(replayed.deaths, terminal.deaths) &&
      isDeepStrictEqual(replayed.voteResults, terminal.voteResults) &&
      replayed.players.every((p, i) => p.role === terminal.players[i]!.role && p.alive === terminal.players[i]!.alive));

    const seatNumber = (id: string | null) => {
      if (!id) return null;
      const idx = terminal.players.findIndex(p => p.id === id);
      return idx >= 0 ? idx + 1 : null;
    };
    const outcome = terminal.outcome!;
    const winnerSeats = outcome.winners.map(id => {
      const s = seatNumber(id);
      check(s !== null);
      return s!;
    });
    return {
      members: terminal.players.map(p => seats.find(s => s.seatId === p.id)!.memberId),
      report: reportSchema.parse({
        days: terminal.day,
        outcome: outcome.team,
        winnerSeats,
        seats: terminal.players.map((p, i) => ({
          seat: i + 1,
          alive: p.alive,
          won: winnerSeats.includes(i + 1),
          role: p.role,
        })),
        ballots: terminal.voteResults.map(vote => ({
          day: vote.day,
          kind: vote.kind,
          resultSeat: seatNumber(vote.result),
          tieSeats: vote.ties.map(id => seatNumber(id)).filter((s): s is number => s !== null),
          tally: Object.entries(vote.counts).flatMap(([id, votes]) => {
            const seat = seatNumber(id);
            return seat !== null ? [{ seat, votes }] : [];
          }),
        })),
        deaths: terminal.deaths.map(death => {
          const seat = seatNumber(death.player);
          check(seat !== null);
          return { day: death.day, seat: seat!, source: death.source };
        }),
      }),
    };
  } catch { throw unavailable(); }
}

/** Private post-match recap store for committed Werewolf Game Night tables.
 * Stores only public ballot tallies, dawn/dusk eliminations, and terminal
 * winning/final roles authorized at GAME_OVER. Never retains private night
 * messages, action logs, Thief spares, Seer/Little Girl peeks, Witch/Defender
 * selections, Lovers links, or raw seat IDs. */
export class WerewolfReviewStore {
  readonly directory: string;
  private readonly snapshot: PrivateSignedSnapshot<Index>;
  constructor(root: string, key: Uint8Array, private hooks: { now?: () => number; beforeRename?: () => void } = {}) {
    this.snapshot = new PrivateSignedSnapshot(root, key, {
      directory: 'werewolf-reviews', file: 'reviews', domain: 'OpenTaverns/WerewolfReview/v1',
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
    return completedAt <= now && now - completedAt < werewolfReviewLifetimeMs;
  }
  save(partyId: string, matchId: string, completedAt: number, terminal: Game, seats: readonly Seat[]) {
    const now = this.now();
    check(partyKey.safeParse(partyId).success && matchKey.safeParse(matchId).success &&
      instant.safeParse(completedAt).success && this.live(completedAt, now));
    const row = savedSchema.parse({ kind: 'saved', partyId, matchId, completedAt, ...capture(terminal, seats) });
    const value = this.read();
    const previous = value.entries.find(e => e.matchId === matchId);
    if (previous) { check(isDeepStrictEqual(previous, row)); return 'unchanged' as const; }
    value.entries = value.entries.filter(e => now - e.completedAt < werewolfReviewLifetimeMs);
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
    const expired = value.entries.some(e => now - e.completedAt >= werewolfReviewLifetimeMs || e.completedAt > now);
    if (!expired) return 0;
    const next = value.entries.filter(e => this.live(e.completedAt, now));
    const removed = value.entries.length - next.length;
    this.snapshot.write({ version: 1, entries: next });
    return removed;
  }
}

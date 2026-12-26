import { createHmac } from 'node:crypto';
import { gameIds, type GameId } from '@opentaverns/game-catalog';
import { z } from 'zod';
import { PrivateSignedSnapshot } from './private-signed-snapshot.js';

export const localHistoryVersion = 1 as const;
export const localHistoryLifetimeMs = 90 * 24 * 60 * 60 * 1000;
export const maxEntriesPerOwner = 200;
export const maxOwners = 500;
const snapshotLimit = 2 * 1024 * 1024;

export const outcomeValues = ['win', 'shared-win', 'team-win', 'loss', 'no-winner'] as const;
export type LocalHistoryOutcome = typeof outcomeValues[number];

export const achievementIds = [
  'first-match',
  'first-victory',
  'game-night-guest',
  'shelf-explorer',
  'shared-triumph',
  'five-tables',
] as const;
export type LiveAchievementId = typeof achievementIds[number];

const int = (min: number, max?: number) => {
  const base = z.number().int().min(min);
  return max === undefined ? base : base.max(max);
};

const ownerKeySchema = z.string().regex(/^(?:g|p):[0-9a-f]{32}$/);
const matchIdSchema = z.string().regex(/^[a-f0-9]{24}$/);
const gameIdSchema = z.enum(gameIds as [GameId, ...GameId[]]);

const entrySchema = z.strictObject({
  matchId: matchIdSchema,
  gameId: gameIdSchema,
  completedAt: int(0),
  source: z.enum(['table', 'game-night']),
  partyId: z.string().regex(/^[a-f0-9]{48}$/).optional(),
  playerCount: int(1, 18),
  botCount: int(0, 17),
  outcome: z.enum(outcomeValues),
  winningTeam: z.string().min(1).max(24).optional(),
}).refine(
  entry => (entry.source === 'game-night' ? !!entry.partyId : entry.partyId === undefined),
  'Party attribution mismatch.',
);
export type LocalHistoryEntry = z.infer<typeof entrySchema>;

const indexSchema = z.strictObject({
  version: z.literal(localHistoryVersion),
  owners: z.record(ownerKeySchema, z.array(entrySchema).max(maxEntriesPerOwner)),
}).refine(value => Object.keys(value.owners).length <= maxOwners, 'Owner capacity exceeded.');
type HistoryIndex = z.infer<typeof indexSchema>;

export type LocalHistoryAchievement = {
  id: LiveAchievementId;
  unlocked: boolean;
  unlockedAt: number | null;
};

export type LocalHistoryGameStat = {
  gameId: GameId;
  matches: number;
  wins: number;
  sharedWins: number;
  teamWins: number;
  losses: number;
  noWinners: number;
  lastPlayedAt: number;
};

export type LocalHistoryStats = {
  totals: {
    matches: number;
    wins: number;
    sharedWins: number;
    teamWins: number;
    losses: number;
    noWinners: number;
    gameNightMatches: number;
    distinctGames: number;
  };
  byGame: LocalHistoryGameStat[];
  achievements: LocalHistoryAchievement[];
};

export type SeatInput = {
  id: string;
  bot: boolean;
  token?: string;
};

export type ExtractedOutcome = {
  seatToken: string;
  outcome: LocalHistoryOutcome;
  winningTeam?: string;
};

const isVictory = (outcome: LocalHistoryOutcome) =>
  outcome === 'win' || outcome === 'shared-win' || outcome === 'team-win';

function compareNewest(a: LocalHistoryEntry, b: LocalHistoryEntry) {
  return b.completedAt - a.completedAt || (a.matchId < b.matchId ? 1 : a.matchId > b.matchId ? -1 : 0);
}

/** Extracts human seat outcomes from an authoritative finished match state. */
export function extractPlayerOutcomes(
  gameId: GameId,
  game: unknown,
  seats: readonly SeatInput[],
): ExtractedOutcome[] | null {
  if (!game || typeof game !== 'object') return null;
  const g = game as Record<string, unknown>;
  if (g.phase !== 'GAME_OVER' && g.phase !== 'MATCH_OVER') return null;

  const humans = seats.filter((s): s is SeatInput & { token: string } => !s.bot && !!s.token);
  if (!humans.length) return [];

  if (gameId === 'watchtower') {
    const won = g.result === 'win';
    return humans.map(seat => ({
      seatToken: seat.token,
      outcome: won ? 'team-win' as const : 'loss' as const,
      winningTeam: 'WATCH',
    }));
  }

  if (gameId === 'lanterns' || gameId === 'beacon') {
    const won = g.result === 'win';
    return humans.map(seat => ({
      seatToken: seat.token,
      outcome: won ? 'team-win' as const : 'loss' as const,
      winningTeam: 'CREW',
    }));
  }

  if (gameId === 'blackout') {
    const winner = typeof g.winner === 'string' ? g.winner : null;
    const players = Array.isArray(g.players) ? g.players as { id: string; faction?: string }[] : [];
    return humans.map(seat => {
      if (!winner) return { seatToken: seat.token, outcome: 'no-winner' as const };
      const player = players.find(p => p.id === seat.id);
      return {
        seatToken: seat.token,
        outcome: player?.faction === winner ? 'team-win' as const : 'loss' as const,
        winningTeam: winner,
      };
    });
  }

  if (gameId === 'night-transit') {
    const winner = typeof g.winner === 'string' ? g.winner : null;
    const winners = Array.isArray(g.winners) ? g.winners.filter((x): x is string => typeof x === 'string') : [];
    return humans.map(seat => {
      if (!winner) return { seatToken: seat.token, outcome: 'no-winner' as const };
      return {
        seatToken: seat.token,
        outcome: winners.includes(seat.id) ? 'team-win' as const : 'loss' as const,
        winningTeam: winner,
      };
    });
  }

  if (gameId === 'werewolf') {
    const outcome = g.outcome as { team?: string; winners?: string[] } | null | undefined;
    const team = typeof outcome?.team === 'string' ? outcome.team : 'NO_WINNER';
    const winners = Array.isArray(outcome?.winners) ? outcome.winners : [];
    return humans.map(seat => {
      if (team === 'NO_WINNER') return { seatToken: seat.token, outcome: 'no-winner' as const };
      return {
        seatToken: seat.token,
        outcome: winners.includes(seat.id) ? 'team-win' as const : 'loss' as const,
        winningTeam: team,
      };
    });
  }

  if (gameId === 'cipher') {
    const winner = typeof g.winner === 'string' ? g.winner : null;
    const players = Array.isArray(g.players) ? g.players as { id: string; team?: string }[] : [];
    return humans.map(seat => {
      if (!winner) return { seatToken: seat.token, outcome: 'no-winner' as const };
      const player = players.find(p => p.id === seat.id);
      return {
        seatToken: seat.token,
        outcome: player?.team === winner ? 'team-win' as const : 'loss' as const,
        winningTeam: winner,
      };
    });
  }

  if (gameId === 'hearthlands' || gameId === 'saigon-grid') {
    const winner = typeof g.winner === 'string' ? g.winner : null;
    return humans.map(seat => ({
      seatToken: seat.token,
      outcome: !winner ? 'no-winner' as const : winner === seat.id ? 'win' as const : 'loss' as const,
    }));
  }

  const winners = Array.isArray(g.winners) ? g.winners.filter((x): x is string => typeof x === 'string') : [];
  return humans.map(seat => {
    if (!winners.length) return { seatToken: seat.token, outcome: 'no-winner' as const };
    if (winners.includes(seat.id)) {
      return { seatToken: seat.token, outcome: winners.length > 1 ? 'shared-win' as const : 'win' as const };
    }
    return { seatToken: seat.token, outcome: 'loss' as const };
  });
}

/** Computes summary totals, per-game breakdown, and live achievements from deduplicated entries. */
export function summarizeLocalHistory(entries: readonly LocalHistoryEntry[]): LocalHistoryStats {
  const byGameMap = new Map<GameId, LocalHistoryGameStat>();
  let wins = 0;
  let sharedWins = 0;
  let teamWins = 0;
  let losses = 0;
  let noWinners = 0;
  let gameNightMatches = 0;

  for (const entry of entries) {
    if (entry.source === 'game-night') gameNightMatches++;
    let stat = byGameMap.get(entry.gameId);
    if (!stat) {
      stat = {
        gameId: entry.gameId,
        matches: 0,
        wins: 0,
        sharedWins: 0,
        teamWins: 0,
        losses: 0,
        noWinners: 0,
        lastPlayedAt: entry.completedAt,
      };
      byGameMap.set(entry.gameId, stat);
    }
    stat.matches++;
    if (entry.completedAt > stat.lastPlayedAt) stat.lastPlayedAt = entry.completedAt;
    if (entry.outcome === 'win') { wins++; stat.wins++; }
    else if (entry.outcome === 'shared-win') { sharedWins++; stat.sharedWins++; }
    else if (entry.outcome === 'team-win') { teamWins++; stat.teamWins++; }
    else if (entry.outcome === 'loss') { losses++; stat.losses++; }
    else { noWinners++; stat.noWinners++; }
  }

  const byGame = [...byGameMap.values()].sort(
    (a, b) => b.matches - a.matches || (a.gameId < b.gameId ? -1 : a.gameId > b.gameId ? 1 : 0),
  );

  // Evaluate milestone unlock timestamps chronologically.
  const ordered = [...entries].sort((a, b) => -compareNewest(a, b));
  const distinct = new Set<GameId>();
  const unlockedAt: Record<LiveAchievementId, number | null> = {
    'first-match': null,
    'first-victory': null,
    'game-night-guest': null,
    'shelf-explorer': null,
    'shared-triumph': null,
    'five-tables': null,
  };
  let seenMatches = 0;
  for (const entry of ordered) {
    seenMatches++;
    distinct.add(entry.gameId);
    if (unlockedAt['first-match'] === null) unlockedAt['first-match'] = entry.completedAt;
    if (unlockedAt['first-victory'] === null && isVictory(entry.outcome)) unlockedAt['first-victory'] = entry.completedAt;
    if (unlockedAt['game-night-guest'] === null && entry.source === 'game-night') unlockedAt['game-night-guest'] = entry.completedAt;
    if (unlockedAt['shelf-explorer'] === null && distinct.size >= 3) unlockedAt['shelf-explorer'] = entry.completedAt;
    if (unlockedAt['shared-triumph'] === null && (entry.outcome === 'shared-win' || entry.outcome === 'team-win')) {
      unlockedAt['shared-triumph'] = entry.completedAt;
    }
    if (unlockedAt['five-tables'] === null && seenMatches >= 5) unlockedAt['five-tables'] = entry.completedAt;
  }

  return {
    totals: {
      matches: entries.length,
      wins,
      sharedWins,
      teamWins,
      losses,
      noWinners,
      gameNightMatches,
      distinctGames: byGame.length,
    },
    byGame,
    achievements: achievementIds.map(id => ({
      id,
      unlocked: unlockedAt[id] !== null,
      unlockedAt: unlockedAt[id],
    })),
  };
}

/** Signed single-file store of guest and party-member competitive match summaries. */
export class LocalHistoryStore {
  private readonly key: Buffer;
  private readonly snapshot: PrivateSignedSnapshot<HistoryIndex>;
  private readonly now: () => number;

  constructor(
    directory: string,
    key: Uint8Array,
    options: { now?: () => number; beforeRename?: () => void } = {},
  ) {
    this.key = Buffer.from(key);
    this.now = options.now ?? (() => Date.now());
    this.snapshot = new PrivateSignedSnapshot(
      directory,
      this.key,
      {
        directory: 'local-history',
        file: 'index',
        domain: 'OpenTaverns/LocalHistory/v1',
        limit: snapshotLimit,
        schema: indexSchema,
        empty: () => ({ version: localHistoryVersion, owners: {} }),
      },
      options.beforeRename,
    );
  }

  ownerForGuest(sessionToken: string): string {
    const digest = createHmac('sha256', this.key)
      .update('OpenTaverns/LocalHistory/Guest/v1\0' + sessionToken)
      .digest('hex')
      .slice(0, 32);
    return `g:${digest}`;
  }

  ownerForPartyMember(partyId: string, memberId: string): string {
    const digest = createHmac('sha256', this.key)
      .update(`OpenTaverns/LocalHistory/Party/v1\0${partyId}\0${memberId}`)
      .digest('hex')
      .slice(0, 32);
    return `p:${digest}`;
  }

  private unexpired(index: HistoryIndex, cutoff: number): { next: HistoryIndex; changed: boolean } {
    let changed = false;
    const owners: HistoryIndex['owners'] = {};
    for (const [owner, list] of Object.entries(index.owners)) {
      const kept = list.filter(e => e.completedAt > cutoff);
      if (kept.length !== list.length) changed = true;
      if (kept.length) owners[owner] = kept;
      else changed = true;
    }
    return { next: { version: localHistoryVersion, owners }, changed };
  }

  recordMatch(records: readonly { ownerKey: string; entry: LocalHistoryEntry }[]): boolean {
    if (!records.length) return false;
    const cutoff = this.now() - localHistoryLifetimeMs;
    const { next, changed: pruned } = this.unexpired(this.snapshot.read(), cutoff);
    let mutated = pruned;

    for (const record of records) {
      const parsedOwner = ownerKeySchema.parse(record.ownerKey);
      const parsedEntry = entrySchema.parse(record.entry);
      if (parsedEntry.completedAt <= cutoff) continue;
      const existing = next.owners[parsedOwner] ?? [];
      if (existing.some(e => e.matchId === parsedEntry.matchId)) continue;
      const updated = [parsedEntry, ...existing].sort(compareNewest).slice(0, maxEntriesPerOwner);
      next.owners[parsedOwner] = updated;
      mutated = true;
    }

    if (!mutated) return false;

    const ownerNames = Object.keys(next.owners);
    if (ownerNames.length > maxOwners) {
      const keep = ownerNames
        .map(owner => ({ owner, latest: next.owners[owner]![0]?.completedAt ?? 0 }))
        .sort((a, b) => b.latest - a.latest || (a.owner < b.owner ? -1 : 1))
        .slice(0, maxOwners)
        .map(item => item.owner);
      const trimmed: HistoryIndex['owners'] = {};
      for (const owner of keep) trimmed[owner] = next.owners[owner]!;
      next.owners = trimmed;
    }

    this.snapshot.write(next);
    return true;
  }

  readForOwners(ownerKeys: readonly string[]): LocalHistoryEntry[] {
    if (!ownerKeys.length) return [];
    const cutoff = this.now() - localHistoryLifetimeMs;
    const index = this.snapshot.read();
    const seen = new Map<string, LocalHistoryEntry>();
    for (const ownerKey of ownerKeys) {
      if (!ownerKeySchema.safeParse(ownerKey).success) continue;
      for (const entry of index.owners[ownerKey] ?? []) {
        if (entry.completedAt <= cutoff) continue;
        if (!seen.has(entry.matchId)) seen.set(entry.matchId, entry);
      }
    }
    return [...seen.values()].sort(compareNewest).slice(0, maxEntriesPerOwner);
  }

  clearOwners(ownerKeys: readonly string[]): number {
    if (!ownerKeys.length) return 0;
    const index = this.snapshot.read();
    let cleared = 0;
    const nextOwners = { ...index.owners };
    for (const ownerKey of ownerKeys) {
      const list = nextOwners[ownerKey];
      if (!list) continue;
      cleared += list.length;
      delete nextOwners[ownerKey];
    }
    if (!cleared) return 0;
    this.snapshot.write({ version: localHistoryVersion, owners: nextOwners });
    return cleared;
  }

  prune(): number {
    const index = this.snapshot.read();
    const before = Object.values(index.owners).reduce((sum, list) => sum + list.length, 0);
    const { next, changed } = this.unexpired(index, this.now() - localHistoryLifetimeMs);
    if (!changed) return 0;
    const after = Object.values(next.owners).reduce((sum, list) => sum + list.length, 0);
    this.snapshot.write(next);
    return before - after;
  }
}

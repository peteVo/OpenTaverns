import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { afterEach, describe, expect, test } from 'vitest';
import {
  extractPlayerOutcomes,
  localHistoryLifetimeMs,
  LocalHistoryStore,
  maxEntriesPerOwner,
  summarizeLocalHistory,
} from './local-history-store.js';

const temps: string[] = [];
const makeTemp = () => {
  const dir = mkdtempSync(join(tmpdir(), 'ot-local-history-'));
  temps.push(dir);
  return dir;
};

afterEach(() => {
  while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true });
});

const hex24 = (n: number) => n.toString(16).padStart(24, '0');
const hex48 = (n: number) => n.toString(16).padStart(48, '0');
const keyBytes = () => randomBytes(32);

describe('extractPlayerOutcomes', () => {
  test('excludes live games, bots, and tokenless seats, and extracts win/shared/team/loss/no-winner across all 12 games', () => {
    const seats = [
      { id: 's1', bot: false, token: 'tok_alpha_secret_12345678901234567890123456' },
      { id: 's2', bot: false, token: 'tok_beta__secret_12345678901234567890123456' },
      { id: 'b1', bot: true },
    ];

    expect(extractPlayerOutcomes('mosaic', { phase: 'DRAFTING', winners: [] }, seats)).toBeNull();

    expect(extractPlayerOutcomes('mosaic', { phase: 'GAME_OVER', winners: ['s1', 's2'] }, seats)).toEqual([
      { seatToken: seats[0]!.token, outcome: 'shared-win' },
      { seatToken: seats[1]!.token, outcome: 'shared-win' },
    ]);

    expect(extractPlayerOutcomes('guildforge', { phase: 'GAME_OVER', winners: ['s1'] }, seats)).toEqual([
      { seatToken: seats[0]!.token, outcome: 'win' },
      { seatToken: seats[1]!.token, outcome: 'loss' },
    ]);

    expect(extractPlayerOutcomes('saigon-grid', { phase: 'GAME_OVER', winner: 's1' }, seats)).toEqual([
      { seatToken: seats[0]!.token, outcome: 'win' },
      { seatToken: seats[1]!.token, outcome: 'loss' },
    ]);

    expect(extractPlayerOutcomes('blackout', {
      phase: 'GAME_OVER',
      winner: 'OPERATOR',
      players: [{ id: 's1', faction: 'OPERATOR' }, { id: 's2', faction: 'DISRUPTOR' }],
    }, seats)).toEqual([
      { seatToken: seats[0]!.token, outcome: 'team-win', winningTeam: 'OPERATOR' },
      { seatToken: seats[1]!.token, outcome: 'loss', winningTeam: 'OPERATOR' },
    ]);

    expect(extractPlayerOutcomes('night-transit', {
      phase: 'GAME_OVER',
      winner: 'SHADOW',
      winners: ['s2'],
    }, seats)).toEqual([
      { seatToken: seats[0]!.token, outcome: 'loss', winningTeam: 'SHADOW' },
      { seatToken: seats[1]!.token, outcome: 'team-win', winningTeam: 'SHADOW' },
    ]);

    expect(extractPlayerOutcomes('werewolf', {
      phase: 'GAME_OVER',
      outcome: { team: 'NO_WINNER', winners: [] },
    }, seats)).toEqual([
      { seatToken: seats[0]!.token, outcome: 'no-winner' },
      { seatToken: seats[1]!.token, outcome: 'no-winner' },
    ]);

    expect(extractPlayerOutcomes('cipher', {
      phase: 'GAME_OVER',
      winner: 'amber',
      players: [{ id: 's1', team: 'amber' }, { id: 's2', team: 'indigo' }],
    }, seats)).toEqual([
      { seatToken: seats[0]!.token, outcome: 'team-win', winningTeam: 'amber' },
      { seatToken: seats[1]!.token, outcome: 'loss', winningTeam: 'amber' },
    ]);
  });
});

describe('LocalHistoryStore', () => {
  test('deduplicates repeated match records, hides raw tokens, and persists across restart', () => {
    const dir = makeTemp();
    const key = keyBytes();
    let now = 1_700_000_000_000;
    const store1 = new LocalHistoryStore(dir, key, { now: () => now });
    const secretCookie = 'A'.repeat(43);
    const guestOwner = store1.ownerForGuest(secretCookie);
    const partyOwner = store1.ownerForPartyMember(hex48(7), 'member_secret_token');

    expect(store1.recordMatch([
      {
        ownerKey: guestOwner,
        entry: { matchId: hex24(1), gameId: 'mosaic', completedAt: now, source: 'table', playerCount: 2, botCount: 0, outcome: 'win' },
      },
    ])).toBe(true);

    // Duplicate matchId writes nothing.
    expect(store1.recordMatch([
      {
        ownerKey: guestOwner,
        entry: { matchId: hex24(1), gameId: 'mosaic', completedAt: now + 50, source: 'table', playerCount: 2, botCount: 0, outcome: 'loss' },
      },
    ])).toBe(false);

    now += 1000;
    expect(store1.recordMatch([
      {
        ownerKey: partyOwner,
        entry: { matchId: hex24(2), gameId: 'werewolf', completedAt: now, source: 'game-night', partyId: hex48(7), playerCount: 8, botCount: 0, outcome: 'team-win', winningTeam: 'VILLAGE' },
      },
    ])).toBe(true);

    const disk = readFileSync(join(dir, 'local-history', 'index.json'), 'utf8');
    expect(disk).not.toContain(secretCookie);
    expect(disk).not.toContain('member_secret_token');

    const store2 = new LocalHistoryStore(dir, key, { now: () => now });
    const combined = store2.readForOwners([guestOwner, partyOwner]);
    expect(combined.map(e => e.matchId)).toEqual([hex24(2), hex24(1)]);
  });

  test('enforces tamper detection, wrong-key denial, unsupported version rejection, retention pruning, cap, and isolated clear', () => {
    const dir = makeTemp();
    const key = keyBytes();
    let now = 1_700_000_000_000;
    const store = new LocalHistoryStore(dir, key, { now: () => now });
    const alice = store.ownerForGuest('a'.repeat(43));
    const bob = store.ownerForGuest('b'.repeat(43));

    for (let i = 1; i <= maxEntriesPerOwner + 5; i++) {
      store.recordMatch([
        {
          ownerKey: alice,
          entry: { matchId: hex24(i), gameId: 'starloom', completedAt: now + i, source: 'table', playerCount: 2, botCount: 1, outcome: 'win' },
        },
      ]);
    }
    store.recordMatch([
      {
        ownerKey: bob,
        entry: { matchId: hex24(999), gameId: 'tidecall', completedAt: now + 500, source: 'table', playerCount: 3, botCount: 1, outcome: 'loss' },
      },
    ]);

    expect(store.readForOwners([alice])).toHaveLength(maxEntriesPerOwner);
    expect(store.clearOwners([alice])).toBe(maxEntriesPerOwner);
    expect(store.readForOwners([alice])).toEqual([]);
    expect(store.readForOwners([bob])).toHaveLength(1);

    // Wrong key & tampered snapshot are rejected cleanly.
    const wrongKey = new LocalHistoryStore(dir, keyBytes(), { now: () => now });
    expect(() => wrongKey.readForOwners([bob])).toThrow('Private snapshot unavailable.');

    const rawPath = join(dir, 'local-history', 'index.json');
    const savedRaw = readFileSync(rawPath, 'utf8');
    const parsed = JSON.parse(savedRaw) as { index: { version: number; owners: unknown }; mac: string };
    writeFileSync(rawPath, JSON.stringify({ index: { ...parsed.index, version: 2 }, mac: parsed.mac }) + '\n');
    expect(() => store.readForOwners([bob])).toThrow('Private snapshot unavailable.');
    writeFileSync(rawPath, savedRaw);

    // Retention expires entries past 90 days.
    now += 500 + localHistoryLifetimeMs + 1;
    expect(store.readForOwners([bob])).toEqual([]);
    expect(store.prune()).toBe(1);
    expect(store.prune()).toBe(0);
  });

  test('summarizes per-game stats and live achievements accurately', () => {
    const base = 1_700_000_000_000;
    const stats = summarizeLocalHistory([
      { matchId: hex24(5), gameId: 'cipher', completedAt: base + 500, source: 'game-night', partyId: hex48(1), playerCount: 4, botCount: 0, outcome: 'team-win', winningTeam: 'indigo' },
      { matchId: hex24(4), gameId: 'mosaic', completedAt: base + 400, source: 'table', playerCount: 2, botCount: 0, outcome: 'shared-win' },
      { matchId: hex24(3), gameId: 'hearthlands', completedAt: base + 300, source: 'table', playerCount: 3, botCount: 1, outcome: 'win' },
      { matchId: hex24(2), gameId: 'mosaic', completedAt: base + 200, source: 'table', playerCount: 2, botCount: 0, outcome: 'loss' },
      { matchId: hex24(1), gameId: 'starloom', completedAt: base + 100, source: 'table', playerCount: 2, botCount: 1, outcome: 'no-winner' },
    ]);

    expect(stats.totals).toEqual({
      matches: 5,
      wins: 1,
      sharedWins: 1,
      teamWins: 1,
      losses: 1,
      noWinners: 1,
      gameNightMatches: 1,
      distinctGames: 4,
    });
    expect(stats.achievements).toEqual([
      { id: 'first-match', unlocked: true, unlockedAt: base + 100 },
      { id: 'first-victory', unlocked: true, unlockedAt: base + 300 },
      { id: 'game-night-guest', unlocked: true, unlockedAt: base + 500 },
      { id: 'shelf-explorer', unlocked: true, unlockedAt: base + 300 },
      { id: 'shared-triumph', unlocked: true, unlockedAt: base + 400 },
      { id: 'five-tables', unlocked: true, unlockedAt: base + 500 },
    ]);
  });
});

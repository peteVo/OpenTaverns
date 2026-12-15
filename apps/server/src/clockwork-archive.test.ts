import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { applyAction, createGame, timeoutAction, type Game } from '@opentaverns/clockwork-couriers';
import { nextBotAction, playMatch } from '@opentaverns/clockwork-couriers/simulate';
import { captureClockworkArchive, clockworkHistoryLifetimeMs, readClockworkArchive } from './clockwork-archive';
import { ClockworkArchiveStore } from './clockwork-archive-store';

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

function playSeats(seatCount: number, seed: number): Game {
  return playMatch(seed, seatCount);
}

test('real two- and five-seat Clockwork Couriers matches reconstruct 33 public frames without secret leakage', () => {
  for (const [seed, seatsCount] of [[11, 2], [29, 5]] as const) {
    const game = playSeats(seatsCount, seed);
    const seats = game.players.map((p, i) => ({ seatId: p.id, memberId: `member-${i + 1}` }));
    const completedAt = 1_700_000_000_000;
    const archive = captureClockworkArchive(`match-${seatsCount}`, completedAt, game, seats);
    expect(archive.frames).toBe(33);

    const open = readClockworkArchive(archive, 'member-1', 0, completedAt)!;
    expect(open.board.phase).toBe('PLANNING');
    expect(open.board.revealed).toBeNull();
    expect(open.board.lastTick).toBeNull();

    const revealOne = readClockworkArchive(archive, 'member-1', 1, completedAt)!;
    expect(revealOne.board.phase).toBe('PROGRAM_REVEAL');
    expect(revealOne.board.round).toBe(1);
    expect(revealOne.board.revealed?.length).toBe(seatsCount);
    expect(revealOne.board.lastTick).toBeNull();

    const terminal = readClockworkArchive(archive, 'member-1', 32, completedAt)!;
    expect(terminal.board.phase).toBe('MATCH_OVER');
    expect(terminal.board.round).toBe(8);
    expect(terminal.board.tick).toBe(3);
    expect(terminal.board.lastTick?.id).toBe('8.3');
    expect(terminal.board.winners.length).toBeGreaterThan(0);

    for (let i = 0; i < archive.frames; i++) {
      const f = readClockworkArchive(archive, 'member-2', i, completedAt)!;
      const serialized = JSON.stringify(f);
      expect(serialized).not.toMatch(/"(?:seed|rng|serial|actionLog|connected)"/);
      for (const s of seats) expect(serialized).not.toContain(JSON.stringify(s.seatId));
    }
  }
});

test('incomplete, tampered, or mismatched rosters cannot create Clockwork Couriers replay handles', () => {
  const end = playSeats(2, 5);
  const seats = end.players.map((p, i) => ({ seatId: p.id, memberId: `member-${i + 1}` }));
  const completedAt = 1_700_000_000_000;

  let partial = createGame([{ id: 'p0', name: 'One' }, { id: 'p1', name: 'Two' }], 5);
  for (const p of partial.players) partial = applyAction(partial, p.id, nextBotAction({ ...partial, maxRounds: 8, locked: [], revealed: null, self: { program: null } }, p.id)!);
  expect(() => captureClockworkArchive('partial', completedAt, partial, seats)).toThrow();

  const tampered = structuredClone(end);
  tampered.players[0]!.score += 10;
  expect(() => captureClockworkArchive('tampered', completedAt, tampered, seats)).toThrow();

  expect(() => captureClockworkArchive('wrong-seat', completedAt, end, [
    { seatId: 'other', memberId: 'member-1' },
    seats[1]!,
  ])).toThrow();
});

test('Clockwork archive enforces participant access, immutability, durable persistence, and 30-day retention', () => {
  const game = playSeats(2, 17);
  // Also allow timeout actions inside actionLog by testing a round timeout transition.
  let mixed = createGame([{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Bravo' }], 19, 'FAST');
  mixed = applyAction(mixed, 'a', nextBotAction({ ...mixed, maxRounds: 8, locked: [], revealed: null, self: null }, 'a')!);
  mixed = applyAction(mixed, '@system', timeoutAction(mixed));
  while (mixed.phase !== 'MATCH_OVER') {
    if (mixed.phase === 'PLANNING') {
      mixed = applyAction(mixed, 'a', nextBotAction({ ...mixed, maxRounds: 8, locked: [], revealed: null, self: null }, 'a')!);
      mixed = applyAction(mixed, 'b', nextBotAction({ ...mixed, maxRounds: 8, locked: [], revealed: null, self: null }, 'b')!);
    } else {
      mixed = applyAction(mixed, '@system', timeoutAction(mixed));
    }
  }

  const mixedSeats = mixed.players.map((p, i) => ({ seatId: p.id, memberId: `m-${i + 1}` }));
  const owner = mixedSeats[0]!.memberId;
  const endAt = 1_700_000_000_000;
  const dir = mkdtempSync(join(tmpdir(), 'clockwork-archive-'));
  tempDirs.push(dir);
  const key = randomBytes(32);
  let now = endAt;
  const store = new ClockworkArchiveStore(dir, key, { now: () => now });
  const saved = store.save('match-timeout', endAt, mixed, mixedSeats);
  expect(saved.frames).toBe(33);

  expect(store.list('outsider')).toEqual([]);
  expect(store.getFrame('match-timeout', 'outsider', 0)).toBeNull();
  const copy = store.getFrame('match-timeout', owner, 4)!;
  expect(copy.board.phase).toBe('ROUND_RESULTS');
  copy.board.players[0]!.score = 999;
  expect(store.getFrame('match-timeout', owner, 4)!.board.players[0]!.score).not.toBe(999);

  const reopened = new ClockworkArchiveStore(dir, key, { now: () => now });
  expect(reopened.list(owner).map(m => m.matchId)).toEqual(['match-timeout']);
  expect(reopened.getFrame('match-timeout', owner, 32)!.board.phase).toBe('MATCH_OVER');
  expect(() => reopened.save('match-timeout', endAt, mixed, mixedSeats)).toThrow();

  now = endAt + clockworkHistoryLifetimeMs;
  reopened.prune();
  expect(reopened.list(owner)).toEqual([]);
  expect(reopened.getFrame('match-timeout', owner, 0)).toBeNull();

  const fresh = new ClockworkArchiveStore(dir, key, { now: () => endAt });
  const twoSeats = game.players.map((p, i) => ({ seatId: p.id, memberId: `x-${i + 1}` }));
  fresh.save('match-two', endAt, game, twoSeats);
  expect(fresh.forget('match-two')).toBe(true);
  expect(fresh.list('x-1')).toEqual([]);
});

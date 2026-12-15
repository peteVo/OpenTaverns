import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { applyAction, calculateScores, createGame, project, type Game } from '@opentaverns/wildways';
import { nextBotAction } from '@opentaverns/wildways/simulate';
import { TableStore } from './storage';
import { captureWildwaysArchive, readWildwaysArchive, wildwaysHistoryLifetimeMs } from './wildways-archive';
import { WildwaysArchiveStore } from './wildways-archive-store';

const original = Array.from({ length: 5 }, (_, i) => ({ id: 'seat-opaque-' + i, name: 'Surveyor ' + i }));
const membership = original.map((p, i) => ({ seatId: p.id, memberId: 'member-opaque-' + i }));
const endAt = 90000;

function complete(count: number) {
  let game = createGame(original.slice(0, count), 42);
  const allowed: Game[] = [game];
  while (game.phase !== 'GAME_OVER') {
    const actor = game.active!;
    const action = nextBotAction(project(game), actor)!;
    game = applyAction(game, actor, action);
    allowed.push(game);
  }
  return allowed;
}

function checkFramePrivacy(frame: unknown) {
  const text = JSON.stringify(frame);
  expect(text).not.toMatch(/seat-opaque|member-opaque|"(?:seed|rng|bag|actionLog|connected|serial)"/);
}

test('real two- and five-seat Wildways matches reconstruct exact historical boards without hidden supply', () => {
  for (const count of [2, 5]) {
    const history = complete(count);
    const final = history.at(-1)!;
    final.players[0]!.connected = false;
    const archive = captureWildwaysArchive('sample-match', endAt, final, membership.slice(0, count));
    expect(archive.frames).toBe(history.length);
    for (const [index, state] of history.entries()) {
      const current = readWildwaysArchive(archive, membership[0]!.memberId, index, endAt)!;
      const expectedScores = calculateScores(state.board, state.players, state.milestones);
      expect(current.board.board).toHaveLength(state.board.length);
      expect(current.board.players.map(p => p.score.total)).toEqual(state.players.map(p => expectedScores[p.id]!.total));
      expect(current.board.winners).toEqual(state.winners.map(id => state.players.find(p => p.id === id)!.seat + 1));
      checkFramePrivacy(current);
    }
    expect(readWildwaysArchive(archive, membership[1]!.memberId, 0, endAt)).toEqual(
      readWildwaysArchive(archive, membership[0]!.memberId, 0, endAt),
    );
  }
});

test('unverified or altered Wildways states and rosters cannot create replay handles', () => {
  const past = complete(2);
  const final = past.at(-1)!;
  const originals = membership.slice(0, 2);
  for (const game of [
    past[0]!, past.at(-2)!, { ...final, winners: [] }, { ...final, seed: final.seed + 1 },
    { ...final, actionLog: final.actionLog.slice(1) }, { ...final, round: 99 },
  ]) {
    expect(() => captureWildwaysArchive('sample', endAt, game, originals)).toThrow('Wildways archive unavailable.');
  }
  for (const seats of [
    membership,
    [originals[0]!, originals[0]!],
    [originals[0]!, { ...originals[1]!, seatId: 'late-spectator' }],
    [originals[0]!, { ...originals[1]!, memberId: originals[0]!.memberId }],
  ]) {
    expect(() => captureWildwaysArchive('sample', endAt, final, seats)).toThrow('Wildways archive unavailable.');
  }
});

test('Wildways archive enforces participant access, immutability, durable persistence, and 30-day retention', () => {
  const root = mkdtempSync(join(tmpdir(), 'ot-wildways-'));
  let now = endAt;
  let fail = false;
  const key = Buffer.alloc(32, 41);
  const options = { now: () => now, beforeRename: () => { if (fail) throw Error('interrupted'); } };
  let lock = new TableStore(root, 'fixture-admin-key-not-for-production');
  const terminal = complete(2).at(-1)!;
  const seats = membership.slice(0, 2);
  const member = seats[0]!.memberId;
  try {
    const writer = new WildwaysArchiveStore(root, key, options);
    expect(writer.save('match-one', endAt, terminal, seats)).toBe('saved');
    const before = writer.getFrame('match-one', member, terminal.revision);
    expect(before).not.toBeNull();
    lock.close();
    lock = new TableStore(root, 'fixture-admin-key-not-for-production');
    const reopened = new WildwaysArchiveStore(root, key, options);
    expect(reopened.save('match-one', endAt, terminal, seats)).toBe('unchanged');
    expect(reopened.getFrame('match-one', member, terminal.revision)).toEqual(before);
    expect(reopened.getFrame('match-one', 'spectator', 0)).toBeNull();
    expect(() => new WildwaysArchiveStore(root, Buffer.alloc(32, 9), options).getFrame('match-one', member, 0)).toThrow();

    const file = join(writer.directory, 'history.json');
    const committed = readFileSync(file, 'utf8');
    fail = true;
    expect(() => reopened.save('match-two', endAt, terminal, seats)).toThrow('interrupted');
    expect(readFileSync(file, 'utf8')).toBe(committed);
    fail = false;
    reopened.save('match-two', endAt, terminal, seats);
    expect(reopened.forget('match-one')).toBe(true);
    expect(reopened.getFrame('match-one', member, 0)).toBeNull();
    expect(() => reopened.save('match-one', endAt, terminal, seats)).toThrow();

    now = endAt + wildwaysHistoryLifetimeMs - 1;
    expect(reopened.getFrame('match-two', member, 0)).not.toBeNull();
    expect(reopened.prune()).toBe(0);
    now++;
    expect(reopened.getFrame('match-two', member, 0)).toBeNull();
    expect(reopened.prune()).toBe(2);
    expect(readFileSync(file, 'utf8')).not.toContain('match-two');

    writeFileSync(file, committed.replace('match-one', 'tampered'));
    expect(() => reopened.list(member)).toThrow();
  } finally {
    lock.close();
    rmSync(root, { recursive: true, force: true });
  }
});

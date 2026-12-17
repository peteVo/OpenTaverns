import { chmodSync, lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { applyAction as applyHearth, createGame as createHearth, project as projectHearth, validateGame as validateHearth, type RandomState } from '@opentaverns/hearthlands';
import { nextBotAction as nextHearthBot } from '@opentaverns/hearthlands/simulate';
import { applyAction as applyGrid, createGame as createGrid, project as projectGrid, validateGame as validateGrid } from '@opentaverns/saigon-grid';
import { nextBotAction as nextGridBot } from '@opentaverns/saigon-grid/simulate';
import { simulate as simulateWerewolf } from '@opentaverns/werewolf/simulate';
import { resolveHistoryKey } from './history-keys';
import { HearthlandsReviewStore, hearthlandsReviewLifetimeMs } from './hearthlands-review-store';
import { SaigonGridReviewStore, saigonGridReviewLifetimeMs } from './saigon-grid-review-store';
import { WerewolfReviewStore, werewolfReviewLifetimeMs } from './werewolf-review-store';

function finishHearthlands(seed = 7, privateRandom?: RandomState) {
  const players = [{ id: 's1', name: 'One' }, { id: 's2', name: 'Two' }, { id: 's3', name: 'Three' }];
  let game = createHearth(players, seed, privateRandom);
  let actionsThisTurn = 0, lastTurn = -1, lastActive = '', step = 0;
  while (game.phase !== 'GAME_OVER' && step++ < 5000) {
    if (game.turn !== lastTurn || game.active !== lastActive) { actionsThisTurn = 0; lastTurn = game.turn; lastActive = game.active; }
    const actor = game.phase === 'DISCARD_REQUIRED' ? game.discards[0]! : game.active;
    const action = nextHearthBot(projectHearth(game, actor), actionsThisTurn);
    game = applyHearth(game, actor, action);
    if (['BUILD_TRAIL', 'BUILD_LODGE', 'UPGRADE_HALL', 'SUPPLY_EXCHANGE', 'BUY_CHRONICLE', 'PLAY_CHRONICLE'].includes(action.type)) actionsThisTurn++;
  }
  validateHearth(game);
  expect(game.phase).toBe('GAME_OVER');
  return game;
}

function finishSaigonGrid(seed = 4) {
  const players = [{ id: 'g1', name: 'Ana' }, { id: 'g2', name: 'Binh' }];
  let game = createGrid(players, seed);
  let lastTurn = 0, actionsThisTurn = 0, step = 0;
  while (game.phase !== 'GAME_OVER' && step++ < 8000) {
    if (game.turn !== lastTurn) { lastTurn = game.turn; actionsThisTurn = 0; }
    const actor = game.phase === 'AUCTION' ? game.auction!.active.find(id => id !== game.auction!.leader)! : game.active;
    const action = nextGridBot(projectGrid(game), actor, actionsThisTurn)!;
    game = applyGrid(game, actor, action);
    if (['DEVELOP', 'PROPOSE_TRADE'].includes(action.type)) actionsThisTurn++;
  }
  validateGrid(game);
  expect(game.phase).toBe('GAME_OVER');
  return game;
}

test('resolveHistoryKey persists one master secret with 0o600 and isolates domains and external keys', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ot-hist-keys-'));
  const adminKey = Buffer.alloc(32, 11).toString('base64url');
  const partyKey = Buffer.alloc(32, 22).toString('base64url');
  try {
    expect(resolveHistoryKey(dir, 'a', { disabled: true, forbiddenKeys: [adminKey, partyKey] })).toBeNull();
    expect(readdirSync(dir)).toEqual([]);
    const k1 = resolveHistoryKey(dir, 'hearthlands-review', { disabled: false, forbiddenKeys: [adminKey, partyKey] })!;
    const k2 = resolveHistoryKey(dir, 'saigon-grid-review', { disabled: false, forbiddenKeys: [adminKey, partyKey] })!;
    expect(lstatSync(join(dir, 'history-master-key')).mode & 0o777).toBe(0o600);
    expect(k1.length).toBe(32);
    expect(k1.equals(k2)).toBe(false);
    expect(resolveHistoryKey(dir, 'hearthlands-review', { disabled: false, forbiddenKeys: [adminKey, partyKey] })!.equals(k1)).toBe(true);
    expect(() => resolveHistoryKey(dir, 'hearthlands-review', {
      disabled: false, configuredKey: adminKey, forbiddenKeys: [adminKey, partyKey],
    })).toThrow(/Separate/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('HearthlandsReviewStore validates replay, hides private cards/seeds, enforces expiry & wrong-key denial', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ot-hl-rev-'));
  let now = 1_760_000_000_000;
  const partyId = 'a'.repeat(48), matchId = '1'.repeat(24);
  const key = Buffer.alloc(32, 31);
  const terminal = finishHearthlands(7, [7, 13, 19, 23]);
  const deterministic = finishHearthlands(7);
  const seats = terminal.players.map((p, i) => ({ seatId: p.id, memberId: `member_${i}` }));
  try {
    const store = new HearthlandsReviewStore(dir, key, { now: () => now });
    expect(store.save(partyId, matchId, now, terminal, seats)).toBe('saved');
    expect(store.save(partyId, '4'.repeat(24), now, deterministic, seats)).toBe('saved');
    expect(store.save(partyId, matchId, now, terminal, seats)).toBe('unchanged');
    const disk = readFileSync(join(store.directory, 'reviews.json'), 'utf8');
    expect(disk).not.toContain(terminal.players[0]!.name);
    expect(disk).not.toContain('initialRng');
    expect(disk).not.toContain('actionHistory');
    expect(disk).not.toContain(JSON.stringify(terminal.deck));

    // Rejects live game & tampered winner.
    const live = createHearth([{ id: 's1', name: 'One' }, { id: 's2', name: 'Two' }, { id: 's3', name: 'Three' }], 9);
    expect(() => store.save(partyId, '2'.repeat(24), now, live, seats)).toThrow(/unavailable/);
    const forged = { ...terminal, winner: terminal.players.find(p => p.id !== terminal.winner)!.id };
    expect(() => store.save(partyId, '3'.repeat(24), now, forged, seats)).toThrow(/unavailable/);

    expect(store.list(partyId, 'member_0')).toEqual([
      { matchId, completedAt: now, kind: 'recap' },
      { matchId: '4'.repeat(24), completedAt: now, kind: 'recap' },
    ]);
    expect(store.list(partyId, 'outsider')).toEqual([]);
    const detail = store.review(partyId, matchId, 'member_1')!;
    expect(detail.kind).toBe('recap');
    expect(detail.self).toBe(2);
    expect(detail.report.standings).toHaveLength(3);
    expect(store.review(partyId, matchId, 'outsider')).toBeNull();

    // Wrong key cannot read store.
    const wrong = new HearthlandsReviewStore(dir, Buffer.alloc(32, 99), { now: () => now });
    expect(() => wrong.list(partyId, 'member_0')).toThrow(/unavailable/);

    // Expires cleanly at 30 days.
    now += hearthlandsReviewLifetimeMs;
    expect(store.list(partyId, 'member_0')).toEqual([]);
    expect(store.review(partyId, matchId, 'member_0')).toBeNull();
    expect(store.prune()).toBe(2);
    chmodSync(store.directory, 0o700);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('SaigonGridReviewStore retains public holdings and ledger only, denying outsiders and expiration', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ot-sg-rev-'));
  let now = 1_760_000_000_000;
  const partyId = 'b'.repeat(48), matchId = '2'.repeat(24);
  const key = Buffer.alloc(32, 41);
  const terminal = finishSaigonGrid(4);
  const seats = terminal.players.map((p, i) => ({ seatId: p.id, memberId: `sg_member_${i}` }));
  try {
    const store = new SaigonGridReviewStore(dir, key, { now: () => now });
    expect(store.save(partyId, matchId, now, terminal, seats)).toBe('saved');
    const disk = readFileSync(join(store.directory, 'reviews.json'), 'utf8');
    expect(disk).not.toContain('cityDeck');
    expect(disk).not.toContain('civicDeck');
    expect(disk).not.toContain(terminal.players[0]!.name);
    expect(disk).not.toContain('"rng"');

    const detail = store.review(partyId, matchId, 'sg_member_0')!;
    expect(detail.kind).toBe('recap');
    expect(detail.self).toBe(1);
    expect(detail.report.standings).toHaveLength(2);
    expect(store.review(partyId, matchId, 'intruder')).toBeNull();

    now += saigonGridReviewLifetimeMs;
    expect(store.review(partyId, matchId, 'sg_member_0')).toBeNull();
    expect(store.prune()).toBe(1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('WerewolfReviewStore verifies replay and redacts private night state, actionLog, spares, and truth', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ot-ww-rev-'));
  let now = 1_760_000_000_000;
  const partyId = 'c'.repeat(48), matchId = '3'.repeat(24);
  const key = Buffer.alloc(32, 51);
  const sim = simulateWerewolf(3, 8, { preset: 'POWERS', sheriff: true, revealDeaths: true });
  const terminal = sim.game;
  const seats = terminal.players.map((p, i) => ({ seatId: p.id, memberId: `ww_member_${i}` }));
  try {
    const store = new WerewolfReviewStore(dir, key, { now: () => now });
    expect(store.save(partyId, matchId, now, terminal, seats)).toBe('saved');
    const disk = readFileSync(join(store.directory, 'reviews.json'), 'utf8');
    expect(disk).not.toContain('actionLog');
    expect(disk).not.toContain('spares');
    expect(disk).not.toContain('truth');
    expect(disk).not.toContain('knowledge');
    expect(disk).not.toContain('glimpses');
    expect(disk).not.toContain('wolfChoices');
    expect(disk).not.toContain('Player 1');

    const detail = store.review(partyId, matchId, 'ww_member_4')!;
    expect(detail.kind).toBe('recap');
    expect(detail.self).toBe(5);
    expect(detail.report.seats).toHaveLength(8);
    expect(detail.report.outcome).toBe(terminal.outcome!.team);
    expect(store.review(partyId, matchId, 'outsider')).toBeNull();

    now += werewolfReviewLifetimeMs;
    expect(store.list(partyId, 'ww_member_0')).toEqual([]);
    expect(store.prune()).toBe(1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

import { describe, expect, it } from 'vitest';
import { applyAction, createGame, project } from './index';
import { simulateMatch } from './simulate';

const seats = [
  { id: 'a', name: 'Ada' },
  { id: 'b', name: 'Ben' },
  { id: 'c', name: 'Cora' },
];

describe('Compass engine', () => {
  it('hides opponent hands and enforces the dealer hook', () => {
    let g = createGame(seats, 42);
    // Negative hidden-info check: spectator has null self; players only see their own hand.
    expect(project(g, null).self).toBeNull();
    const bView = project(g, 'b');
    expect(bView.self?.hand.length).toBe(2);
    expect(JSON.stringify(bView.players)).not.toContain('"hand"');

    // Bidding order: left of dealer ('b'), then 'c', then dealer ('a')
    g = applyAction(g, 'b', { type: 'BID', revision: g.revision, bid: 1 });
    g = applyAction(g, 'c', { type: 'BID', revision: g.revision, bid: 0 });
    expect(project(g, 'a').self?.forbiddenBid).toBe(1);
    expect(() => applyAction(g, 'a', { type: 'BID', revision: g.revision, bid: 1 })).toThrow(/Dealer hook/);
    g = applyAction(g, 'a', { type: 'BID', revision: g.revision, bid: 0 });
    expect(g.phase).toBe('PLAY');
  });

  it('completes 1,000 bot matches across 3–6 players with zero errors', () => {
    let done = 0;
    for (let i = 0; i < 1000; i++) {
      const players = 3 + (i % 4);
      const res = simulateMatch(players, i + 1, i % 2 === 0 ? 'standard' : 'casual');
      if (res.phase === 'GAME_OVER' && res.winners.length >= 1) done++;
    }
    expect(done).toBe(1000);
  });
});

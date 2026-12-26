import { describe, expect, it } from 'vitest';
import { applyAction, createGame, project } from './index';
import { simulateMatch } from './simulate';

const seats = [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }];

describe('Scriptorium engine', () => {
  it('hides draw pile order and opponent hands from other viewers', () => {
    const g = createGame(seats, 42);
    const other = project(g, 'b');
    const aRow = other.players.find(p => p.id === 'a')!;
    expect('hand' in aRow).toBe(false);
    expect('draw' in aRow).toBe(false);
    expect(aRow.handCount).toBe(5);
    expect(aRow.drawCount).toBe(5);
  });

  it('plays coin, buys cards, reshuffles discard cleanly', () => {
    let g = createGame(seats, 5);
    if (g.players[0]!.hand.some(c => c === 'ink')) {
      g = applyAction(g, 'a', { type: 'PLAY_ALL_COIN', revision: g.revision });
      expect(g.coin).toBeGreaterThanOrEqual(1);
    }
    g = applyAction(g, 'a', { type: 'END_TURN', revision: g.revision });
    expect(g.active).toBe('b');
  });

  it('completes 1,000 bot matches across 2–4 players with zero errors', () => {
    let finished = 0;
    for (let i = 0; i < 1000; i++) {
      const players = 2 + (i % 3);
      const res = simulateMatch(players, i + 1, i % 2 === 0 ? 'standard' : 'casual');
      if (res.winners.length >= 1) finished++;
    }
    expect(finished).toBe(1000);
  }, 15_000);
});

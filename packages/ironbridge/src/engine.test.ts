import { describe, expect, it } from 'vitest';
import { applyAction, createGame, nextBotAction, project, restoreGame, serializeGame, validateGame } from './index.ts';

describe('ironbridge engine', () => {
  it('hides opponent hands, enforces 2-player limit, and round-trips serialization', () => {
    expect(() => createGame([{ id: 'a', name: 'Ada' }], 1)).toThrow(/exactly 2/);
    const seats = [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }];
    let g = createGame(seats, 9);
    expect(project(g, 'a').self?.hand).toHaveLength(4);
    expect(project(g, null).self).toBeNull();
    const opp = project(g, 'b').players[0] as Record<string, unknown>;
    expect(opp.hand).toBeUndefined();
    const move = nextBotAction(project(g, 'a'))!;
    g = applyAction(g, 'a', move);
    expect(restoreGame(serializeGame(g))).toEqual(g);
    expect(() => applyAction(g, 'b', { ...move, cardId: 'x', revision: g.revision - 1 })).toThrow(/Stale/);
  });

  it('completes 1,000 seeded bot duels with zero deadlocks', () => {
    const seats = [{ id: 'v', name: 'Vanguard' }, { id: 's', name: 'Sappers' }];
    for (let i = 0; i < 1000; i++) {
      let g = createGame(seats, i + 1);
      let steps = 0;
      while (g.phase === 'PLAY') {
        expect(++steps).toBeLessThan(20);
        const action = nextBotAction(project(g, g.active), i % 3 === 0 ? 'casual' : 'standard');
        expect(action).not.toBeNull();
        g = applyAction(g, g.active, action!);
      }
      validateGame(g);
      expect(g.winners.length).toBeGreaterThanOrEqual(1);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { applyAction, createGame, nextBotAction, project, restoreGame, serializeGame, validateGame } from './index.ts';

describe('telegraph engine', () => {
  it('hides secret target patterns from rivals and spectators and round-trips serialization', () => {
    const seats = [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }];
    let g = createGame(seats, 11);
    expect(project(g, 'a').self?.hand).toHaveLength(2);
    expect(project(g, null).self).toBeNull();
    const rivalView = project(g, 'b');
    expect(rivalView.players.find(p => p.id === 'a')?.handCount).toBe(2);
    expect((rivalView.players.find(p => p.id === 'a') as Record<string, unknown>).hand).toBeUndefined();

    g = applyAction(g, 'a', { type: 'SWAP', r1: 0, c1: 0, r2: 0, c2: 1, revision: g.revision });
    expect(restoreGame(serializeGame(g))).toEqual(g);
    expect(() => applyAction(g, 'b', { type: 'ROTATE', row: 0, col: 0, revision: g.revision - 1 })).toThrow(/Stale/);
  });

  it('completes 1,000 seeded bot matches across 2–6 players with zero deadlocks', () => {
    for (let i = 0; i < 1000; i++) {
      const count = 2 + (i % 5);
      const seats = Array.from({ length: count }, (_, idx) => ({ id: `p${idx}`, name: `Op ${idx + 1}` }));
      let g = createGame(seats, i + 1);
      let steps = 0;
      while (g.phase === 'PLAY') {
        expect(++steps).toBeLessThan(100);
        const action = nextBotAction(project(g, g.active), i % 3 === 0 ? 'casual' : 'standard');
        expect(action).not.toBeNull();
        g = applyAction(g, g.active, action!);
      }
      validateGame(g);
      expect(g.winners.length).toBeGreaterThanOrEqual(1);
    }
  });
});

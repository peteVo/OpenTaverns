import { describe, expect, it } from 'vitest';
import { applyAction, createGame, nextBotAction, project, restoreGame, serializeGame, validateGame } from './index.ts';

describe('railwright engine', () => {
  it('hides hands and contracts from rivals/spectators and round-trips serialization', () => {
    const seats = [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }];
    let g = createGame(seats, 5);
    expect(project(g, 'a').self?.contracts).toHaveLength(2);
    expect(project(g, null).self).toBeNull();
    const rival = project(g, 'b').players.find(p => p.id === 'a') as Record<string, unknown>;
    expect(rival.hand).toBeUndefined();
    expect(rival.contracts).toBeUndefined();
    g = applyAction(g, 'a', { type: 'DRAW', revision: g.revision });
    expect(restoreGame(serializeGame(g))).toEqual(g);
    expect(() => applyAction(g, 'b', { type: 'DRAW', revision: g.revision - 1 })).toThrow(/Stale/);
  });

  it('completes 1,000 seeded bot matches across 2–5 players with zero deadlocks', () => {
    for (let i = 0; i < 1000; i++) {
      const count = 2 + (i % 4);
      const seats = Array.from({ length: count }, (_, idx) => ({ id: `p${idx}`, name: `Eng ${idx + 1}` }));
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

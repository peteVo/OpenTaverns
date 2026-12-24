import { describe, expect, it } from 'vitest';
import { applyAction, createGame, nextBotAction, project, restoreGame, serializeGame, validateGame } from './index.ts';

describe('millbrook engine', () => {
  it('blocks occupied slots, rejects stale revisions, and round-trips serialization', () => {
    const seats = [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }];
    let g = createGame(seats, 1);
    g = applyAction(g, 'a', { type: 'PLACE_WORKER', slot: 'forest', revision: g.revision });
    expect(() => applyAction(g, 'b', { type: 'PLACE_WORKER', slot: 'forest', revision: g.revision })).toThrow(/occupied/);
    expect(() => applyAction(g, 'b', { type: 'PLACE_WORKER', slot: 'quarry', revision: g.revision - 1 })).toThrow(/Stale/);
    expect(restoreGame(serializeGame(g))).toEqual(g);
  });

  it('completes 1,000 seeded bot matches across 2–4 players with zero deadlocks', () => {
    for (let i = 0; i < 1000; i++) {
      const count = 2 + (i % 3);
      const seats = Array.from({ length: count }, (_, idx) => ({ id: `p${idx}`, name: `Miller ${idx + 1}` }));
      let g = createGame(seats, i + 1);
      let steps = 0;
      while (g.phase === 'PLAY') {
        expect(++steps).toBeLessThan(60);
        const action = nextBotAction(project(g, g.active), i % 3 === 0 ? 'casual' : 'standard');
        expect(action).not.toBeNull();
        g = applyAction(g, g.active, action!);
      }
      validateGame(g);
      expect(g.winners.length).toBeGreaterThanOrEqual(1);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { applyAction, createGame, nextBotAction, project, restoreGame, serializeGame, validateGame } from './index.ts';

describe('marketbell engine', () => {
  it('hides sealed orders from rivals/spectators and round-trips serialization', () => {
    const seats = [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }];
    let g = createGame(seats, 3);
    g = applyAction(g, 'a', { type: 'SUBMIT_ORDER', commodity: 'spice', side: 'BUY', qty: 1, revision: g.stepRevision });
    expect(project(g, 'a').self?.pendingOrder?.commodity).toBe('spice');
    expect(project(g, null).self).toBeNull();
    const rival = project(g, 'b').players.find(p => p.id === 'a') as Record<string, unknown>;
    expect(rival.pendingOrder).toBeUndefined();
    expect(rival.locked).toBe(true);
    expect(restoreGame(serializeGame(g))).toEqual(g);
    expect(() => applyAction(g, 'b', { type: 'SUBMIT_ORDER', commodity: 'tea', side: 'HOLD', qty: 0, revision: 99 })).toThrow(/Stale/);
  });

  it('completes 1,000 seeded bot matches across 2–6 players with zero deadlocks', () => {
    for (let i = 0; i < 1000; i++) {
      const count = 2 + (i % 5);
      const seats = Array.from({ length: count }, (_, idx) => ({ id: `p${idx}`, name: `Trader ${idx + 1}` }));
      let g = createGame(seats, i + 1);
      let steps = 0;
      while (g.phase === 'ORDER') {
        expect(++steps).toBeLessThan(80);
        const p = g.players.find(pl => pl.pendingOrder === null)!;
        const action = nextBotAction(project(g, p.id), i % 3 === 0 ? 'casual' : 'standard');
        expect(action).not.toBeNull();
        g = applyAction(g, p.id, action!);
      }
      validateGame(g);
      expect(g.winners.length).toBeGreaterThanOrEqual(1);
    }
  });
});

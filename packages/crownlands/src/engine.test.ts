import { describe, expect, it } from 'vitest';
import { applyAction, commandCards, createGame, nextBotAction, project, restoreGame, serializeGame, validateGame } from './index.ts';

describe('crownlands engine', () => {
  it('hides unplayed command hands from rivals and spectators and round-trips serialization', () => {
    const seats = [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }, { id: 'c', name: 'Cy' }];
    let g = createGame(seats, 0);
    expect(project(g, 'a').self?.hand).toEqual([...commandCards]);
    expect(project(g, null).self).toBeNull();
    g = applyAction(g, 'a', { type: 'PLAY_COMMAND', card: 'deploy', province: 'highvale', revision: g.revision });
    const rivalView = project(g, 'b');
    expect(rivalView.players.find(p => p.id === 'a')?.handCount).toBe(4);
    expect((rivalView.players.find(p => p.id === 'a') as Record<string, unknown>).hand).toBeUndefined();
    const restored = restoreGame(serializeGame(g));
    expect(restored).toEqual(g);
    expect(() => applyAction(g, 'b', { type: 'PLAY_COMMAND', card: 'deploy', province: 'highvale', revision: g.revision - 1 })).toThrow(/Stale/);
  });

  it('completes 1,000 seeded bot matches across 2–5 players with zero deadlocks', () => {
    for (let i = 0; i < 1000; i++) {
      const count = 2 + (i % 4);
      const seats = Array.from({ length: count }, (_, idx) => ({ id: `p${idx}`, name: `Ruler ${idx + 1}` }));
      let g = createGame(seats, i + 1);
      let steps = 0;
      while (g.phase === 'PLAY') {
        expect(++steps).toBeLessThan(80);
        const view = project(g, g.active);
        const action = nextBotAction(view, i % 3 === 0 ? 'casual' : 'standard');
        expect(action).not.toBeNull();
        g = applyAction(g, g.active, action!);
      }
      validateGame(g);
      expect(g.winners.length).toBeGreaterThanOrEqual(1);
    }
  });
});

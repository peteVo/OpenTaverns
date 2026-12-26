import { describe, expect, it } from 'vitest';
import { applyAction, createGame, project, restoreGame, serializeGame, validateGame } from './index';
import { runSimulation } from './simulate';

describe('ink-and-ridge engine', () => {
  it('completes 1,000 seeded bot matches across 1, 2, 4, and 8 players with zero deadlocks', () => {
    const start = performance.now();
    for (const players of [1, 2, 4, 8]) {
      const res = runSimulation(250, players, players * 1000);
      expect(res.games).toBe(250);
      expect(res.averageScore).toBeGreaterThan(0);
    }
    expect(performance.now() - start).toBeLessThan(15000);
  }, 20_000);

  it('hides rival pending cell selections until simultaneous resolution', () => {
    const g = createGame([{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }], 17);
    const afterA = applyAction(g, 'a', { type: 'MARK', row: 2, col: 3, revision: g.stepRevision });
    const viewB = project(afterA, 'b');
    const spec = project(afterA, null);

    expect(viewB.players.find(p => p.id === 'a')?.locked).toBe(true);
    expect(viewB.players.find(p => p.id === 'a')?.grid[2]![3]).toBeNull();
    expect(JSON.stringify(spec)).not.toContain('pending');

    const restored = restoreGame(serializeGame(afterA));
    validateGame(restored);
    expect(restored).toEqual(afterA);
  });
});

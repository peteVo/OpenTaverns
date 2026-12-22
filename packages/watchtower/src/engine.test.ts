import { describe, expect, it } from 'vitest';
import { applyAction, createGame, nextBotAction, project, restoreGame, serializeGame, validateGame } from './index';
import { runSimulation } from './simulate';

describe('watchtower engine', () => {
  it('completes 1,000 seeded bot matches across 1–4 players with zero deadlocks or invariant violations', () => {
    const start = performance.now();
    for (const players of [1, 2, 3, 4]) {
      const res = runSimulation(250, players, players * 1000);
      expect(res.games).toBe(250);
    }
    expect(performance.now() - start).toBeLessThan(5000);
  });

  it('keeps rival hands private and round-trips serialization cleanly', () => {
    const g = createGame([{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }], 42);
    const viewA = project(g, 'a');
    const viewB = project(g, 'b');
    const spec = project(g, null);

    expect(viewA.self?.hand).toHaveLength(3);
    expect(viewB.self?.legalCards).toHaveLength(0);
    expect(spec.self).toBeNull();
    expect(JSON.stringify(viewA)).not.toContain(viewB.self!.hand[0]!.id);

    const restored = restoreGame(serializeGame(g));
    validateGame(restored);
    expect(restored).toEqual(g);

    const move = nextBotAction(viewA, 'standard');
    expect(move).not.toBeNull();
    const after = applyAction(g, 'a', move!);
    expect(after.revision).toBe(1);
    validateGame(after);
  });
});

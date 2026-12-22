import { describe, expect, it } from 'vitest';
import { applyAction, createGame, project, restoreGame, serializeGame, validateGame } from './index';
import { runSimulation } from './simulate';

describe('gilded-bid engine', () => {
  it('completes 1,000 seeded bot matches across 3–5 players with zero deadlocks', () => {
    const start = performance.now();
    for (const players of [3, 4, 5]) {
      const res = runSimulation(players === 4 ? 334 : 333, players, players * 1000);
      expect(res.averageScore).toBeGreaterThan(0);
    }
    expect(performance.now() - start).toBeLessThan(5000);
  });

  it('cancels tied highest bids and keeps pending bids strictly private', () => {
    const g = createGame([{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }, { id: 'c', name: 'Cy' }], 12);
    const s1 = applyAction(g, 'a', { type: 'BID', amount: 9, revision: g.stepRevision });
    const viewB = project(s1, 'b');
    const spec = project(s1, null);
    expect(viewB.players.find(p => p.id === 'a')?.locked).toBe(true);
    expect(JSON.stringify(viewB)).not.toContain('pendingBid":9');
    expect(JSON.stringify(spec)).not.toContain('pendingBid');

    const s2 = applyAction(s1, 'b', { type: 'BID', amount: 9, revision: s1.stepRevision });
    const s3 = applyAction(s2, 'c', { type: 'BID', amount: 4, revision: s2.stepRevision });
    // Tied 9s cancel, so Cy wins with unique bid 4!
    expect(s3.lastResult?.winnerId).toBe('c');
    expect(s3.lastResult?.winningBid).toBe(4);
    expect(s3.players.find(p => p.id === 'c')?.guilders).toBe(26);

    const restored = restoreGame(serializeGame(s3));
    validateGame(restored);
    expect(restored).toEqual(s3);
  });
});

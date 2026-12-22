import { describe, expect, it } from 'vitest';
import { generateTournamentPods } from './party-tournament';

const makePlayers = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `p${String(i + 1).padStart(2, '0')}`, name: `Player ${i + 1}`, points: count - i }));

describe('generateTournamentPods', () => {
  it('splits 4–16 players into balanced pods with no 1-player orphans', () => {
    for (const count of [4, 5, 6, 7, 9, 10, 13, 16]) {
      for (const podSize of [2, 3, 4] as const) {
        const plan = generateTournamentPods(makePlayers(count), podSize, 1);
        const flat = plan.pods.flatMap(p => p.playerIds);
        expect(flat).toHaveLength(count);
        expect(new Set(flat).size).toBe(count);
        for (const pod of plan.pods) {
          expect(pod.playerIds.length).toBeGreaterThanOrEqual(2);
          expect(pod.playerIds.length).toBeLessThanOrEqual(podSize === 2 && count % 2 === 1 ? 3 : podSize);
        }
      }
    }
  });

  it('rejects out-of-range player counts and deterministically rotates rounds', () => {
    expect(() => generateTournamentPods(makePlayers(3), 2, 1)).toThrow();
    const r1 = generateTournamentPods(makePlayers(8), 4, 1);
    const r2 = generateTournamentPods(makePlayers(8), 4, 2);
    expect(r1).toEqual(generateTournamentPods(makePlayers(8), 4, 1));
    expect(r2.pods).not.toEqual(r1.pods);
  });
});

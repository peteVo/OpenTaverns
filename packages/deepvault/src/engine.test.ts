import { describe, expect, it } from 'vitest';
import { applyAction, createGame, project, restoreGame, serializeGame, validateGame } from './index';
import { simulate } from './simulate';

const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Delver ${i}` }));

describe('Deepvault engine', () => {
  it('keeps simultaneous PRESS/RETREAT choices sealed from opponents and spectators', () => {
    let g = createGame(seats(3), 12);
    validateGame(g);
    g = applyAction(g, 'p0', { type: 'DECIDE', choice: 'RETREAT', revision: g.stepRevision });
    const p0View = project(g, 'p0');
    const p1View = project(g, 'p1');
    const specView = project(g, null);

    expect(p0View.self?.pending).toBe('RETREAT');
    expect(p1View.self?.pending).toBeNull();
    expect(p1View.players.find(p => p.id === 'p0')?.locked).toBe(true);
    expect('pending' in p1View.players.find(p => p.id === 'p0')!).toBe(false);
    expect('pending' in specView.players.find(p => p.id === 'p0')!).toBe(false);
    expect('deck' in p1View).toBe(false);

    // Second player can lock using the same stepRevision simultaneously.
    g = applyAction(g, 'p1', { type: 'DECIDE', choice: 'PRESS', revision: g.stepRevision });
    expect(restoreGame(serializeGame(g))).toEqual(g);
  });

  it('completes 1,000 seeded matches across 2-5 players without deadlocks or invariant failures', () => {
    let totalBanked = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const n = 2 + (seed % 4);
      const r = simulate(seed, n);
      expect(r.winners.length).toBeGreaterThanOrEqual(1);
      expect(r.banked.every(b => Number.isInteger(b) && b >= 0)).toBe(true);
      totalBanked += r.banked.reduce((a, b) => a + b, 0);
    }
    expect(totalBanked).toBeGreaterThan(5000);
  }, 15_000);
});

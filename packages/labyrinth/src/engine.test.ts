import { describe, expect, it } from 'vitest';
import { applyAction, createGame, project, restoreGame, serializeGame, validateGame } from './index';
import { simulate } from './simulate';

const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Explorer ${i}` }));

describe('Labyrinth engine', () => {
  it('conserves 26 tiles and 12 relics and hides private target order from opponents', () => {
    const g = createGame(seats(3), 101);
    validateGame(g);
    const active = g.active!;
    const other = g.players.find(p => p.id !== active)!.id;
    const activeView = project(g, active);
    const otherView = project(g, other);
    const spectatorView = project(g, null);

    expect(activeView.self?.targets).toHaveLength(3);
    expect(otherView.self?.targets).toHaveLength(3);
    expect(activeView.self?.currentTarget).not.toBe(otherView.self?.currentTarget);
    expect(spectatorView.self).toBeNull();
    for (const p of otherView.players) {
      expect('targets' in p).toBe(false);
      expect(p.remainingCount).toBe(3);
    }
  });

  it('prohibits immediately reversing the previous lane shift and enforces turn phase order', () => {
    let g = createGame(seats(2), 5);
    const first = g.active!;
    expect(() => applyAction(g, first, { type: 'MOVE', row: 0, col: 0, revision: g.revision })).toThrow();
    g = applyAction(g, first, { type: 'SHIFT', axis: 'row', index: 1, dir: 1, orientation: 0, revision: g.revision });
    expect(g.phase).toBe('MOVE');
    g = applyAction(g, first, { type: 'MOVE', row: g.players.find(p => p.id === first)!.pos.row, col: g.players.find(p => p.id === first)!.pos.col, revision: g.revision });
    expect(g.phase).toBe('SHIFT');
    const second = g.active!;
    expect(() => applyAction(g, second, { type: 'SHIFT', axis: 'row', index: 1, dir: -1, orientation: 0, revision: g.revision })).toThrow();
    expect(restoreGame(serializeGame(g))).toEqual(g);
  });

  it('completes 1,000 seeded matches across 2-4 players without deadlocks or invariant failures', () => {
    let totalCollected = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const n = 2 + (seed % 3);
      const r = simulate(seed, n);
      expect(r.winners.length).toBeGreaterThanOrEqual(1);
      expect(r.shifts).toBe(r.moves);
      totalCollected += r.collected.reduce((a, b) => a + b, 0);
    }
    expect(totalCollected).toBeGreaterThan(500);
  }, 20_000);
});

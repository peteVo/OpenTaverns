import { describe, expect, it } from 'vitest';
import { applyAction, createGame, scoreGrid, type CellKind } from './index';
import { simulateMatch } from './simulate';

describe('Courtyard engine', () => {
  it('scores full lines, blossom clusters, adjacent fountains, and empty cells', () => {
    const grid = Array<CellKind | null>(36).fill(null);
    grid[0] = 'blossom'; grid[1] = 'blossom'; grid[2] = 'fountain';
    grid[3] = 'stone'; grid[4] = 'stone'; grid[5] = 'stone';
    // 1 full row (+4), 2 blossoms cluster (+4), 1 fountain adjacent (+3), 30 empty (-30) = -19
    expect(scoreGrid(grid)).toBe(-19);
  });

  it('prevents overlapping placement and supports pebble fallback', () => {
    let g = createGame([{ id: 'solo', name: 'Ada' }], 5);
    g = applyAction(g, 'solo', { type: 'PEBBLE', revision: g.revision, x: 0, y: 0 });
    expect(() => applyAction(g, 'solo', { type: 'PEBBLE', revision: g.revision, x: 0, y: 0 })).toThrow();
  });

  it('completes 1,000 bot matches across 1–5 players with zero errors', () => {
    let finished = 0;
    for (let i = 0; i < 1000; i++) {
      const players = 1 + (i % 5);
      const res = simulateMatch(players, i + 1, i % 2 === 0 ? 'standard' : 'casual');
      if (res.winners.length >= 1) finished++;
    }
    expect(finished).toBe(1000);
  }, 15_000);
});

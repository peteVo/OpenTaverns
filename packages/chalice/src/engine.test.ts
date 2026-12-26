import { describe, expect, it } from 'vitest';
import { applyAction, createGame, project } from './index';
import { simulateMatch } from './simulate';

const seats = [
  { id: 'a', name: 'Ada' },
  { id: 'b', name: 'Ben' },
  { id: 'c', name: 'Cora' },
];

describe('Chalice engine', () => {
  it('conceals unflipped coasters and opponent hands in projections', () => {
    let g = createGame(seats, 11);
    g = applyAction(g, 'a', { type: 'PLACE_COASTER', revision: g.revision, index: 3 }); // skull
    const otherView = project(g, 'b');
    const aRow = otherView.players.find(p => p.id === 'a')!;
    expect(aRow.stackCount).toBe(1);
    expect(aRow.flippedTop).toEqual([]);
    expect('hand' in aRow).toBe(false);
    expect(JSON.stringify(otherView.players)).not.toContain('skull');
    expect(project(g, null).self).toBeNull();
    expect(JSON.stringify(project(g, null))).not.toContain('skull');
    expect(project(g, 'a').self?.stack).toEqual(['skull']);
  });

  it('enforces flipping own stack first and awards bust/win cleanly', () => {
    let g = createGame(seats, 7);
    g = applyAction(g, 'a', { type: 'PLACE_COASTER', revision: g.revision, index: 0 });
    g = applyAction(g, 'b', { type: 'PLACE_COASTER', revision: g.revision, index: 0 });
    g = applyAction(g, 'c', { type: 'PLACE_COASTER', revision: g.revision, index: 0 });
    g = applyAction(g, 'a', { type: 'BID', revision: g.revision, count: 2 });
    g = applyAction(g, 'b', { type: 'PASS', revision: g.revision });
    g = applyAction(g, 'c', { type: 'PASS', revision: g.revision });
    expect(() => applyAction(g, 'a', { type: 'FLIP', revision: g.revision, targetId: 'b' })).toThrow();
    g = applyAction(g, 'a', { type: 'FLIP', revision: g.revision, targetId: 'a' });
    expect(g.revealedRoses).toBe(1);
    g = applyAction(g, 'a', { type: 'FLIP', revision: g.revision, targetId: 'b' });
    expect(g.players.find(p => p.id === 'a')!.points).toBe(1);
  });

  it('completes 1,000 bot matches across 3–6 players with zero errors', () => {
    let wins = 0;
    for (let i = 0; i < 1000; i++) {
      const players = 3 + (i % 4);
      const res = simulateMatch(players, i + 1, i % 2 === 0 ? 'standard' : 'casual');
      if (res.winner) wins++;
    }
    expect(wins).toBe(1000);
  });
});

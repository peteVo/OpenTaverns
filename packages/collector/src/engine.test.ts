import { describe, expect, it } from 'vitest';
import { applyAction, createGame, maxHandSize, project, restoreGame, serializeGame, validateGame } from './index';
import { simulate } from './simulate';

const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i}` }));

describe('Collector engine', () => {
  it('conserves all 35 specimens and hides opponents private hands', () => {
    const g = createGame(seats(3), 42);
    validateGame(g);
    const active = g.active!;
    const other = g.players.find(p => p.id !== active)!.id;
    const activeView = project(g, active);
    const otherView = project(g, other);
    const spectatorView = project(g, null);

    expect(activeView.self?.hand).toHaveLength(2);
    expect(otherView.self?.hand).toHaveLength(2);
    expect(spectatorView.self).toBeNull();
    expect('deck' in activeView).toBe(false);
    expect('seed' in activeView).toBe(false);
    expect('rng' in activeView).toBe(false);
    for (const p of otherView.players) {
      expect('hand' in p).toBe(false);
      expect(p.handCount).toBe(2);
    }
    expect(activeView.players.find(p => p.id === active)!.handCount).toBe(2);
  });

  it('rejects stale revisions, wrong seats, illegal exhibits, and hand overflow', () => {
    let g = createGame(seats(2), 7);
    const actor = g.active!;
    const other = g.players.find(p => p.id !== actor)!.id;

    expect(() => applyAction(g, other, { type: 'DRAFT', slot: 0, revision: g.revision })).toThrow();
    expect(() => applyAction(g, actor, { type: 'DRAFT', slot: 0, revision: g.revision + 1 })).toThrow();
    expect(() => applyAction(g, actor, { type: 'EXHIBIT', cards: [], revision: g.revision })).toThrow();
    expect(() => applyAction(g, actor, { type: 'PASS', revision: g.revision })).toThrow();

    while (g.players.find(p => p.id === actor)!.hand.length < maxHandSize) {
      g = applyAction(g, g.active!, { type: 'DRAFT', slot: 0, revision: g.revision });
      if (g.active !== actor) g = applyAction(g, g.active!, { type: 'DRAFT', slot: 0, revision: g.revision });
    }
    expect(() => applyAction(g, actor, { type: 'DRAFT', slot: 0, revision: g.revision })).toThrow();
  });

  it('serializes and restores cleanly mid-game', () => {
    let g = createGame(seats(4), 19);
    g = applyAction(g, g.active!, { type: 'DRAFT', slot: 1, revision: g.revision });
    const restored = restoreGame(serializeGame(g));
    expect(restored).toEqual(g);
  });

  it('completes 1,000 seeded matches across 2-4 players without deadlocks or invariant failures', () => {
    const counts = { matches: 0, draws: 0, claims: 0 };
    for (let seed = 1; seed <= 1000; seed++) {
      const n = 2 + (seed % 3);
      const r = simulate(seed, n);
      expect(r.winners.length).toBeGreaterThanOrEqual(1);
      expect(r.turns).toBeGreaterThanOrEqual(n);
      expect(r.scores.every(s => Number.isInteger(s) && s >= 0)).toBe(true);
      counts.matches++;
      if (r.winners.length > 1) counts.draws++;
      counts.claims += r.claimedCommissions;
    }
    expect(counts.matches).toBe(1000);
    expect(counts.claims).toBeGreaterThan(200);
  }, 15_000);
});

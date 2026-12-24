import { describe, expect, it } from 'vitest';
import { applyAction, createGame, project, restoreGame, serializeGame } from './index.ts';
import { simulateMatch } from './simulate.ts';

const seats3 = [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }, { id: 'c', name: 'Cia' }];

describe('Lanterns engine', () => {
  it('hides rival and spectator hands strictly in projections', () => {
    const g = createGame(seats3, 42);
    const asA = project(g, 'a');
    const asB = project(g, 'b');
    const asSpec = project(g, null);

    expect(asA.self?.id).toBe('a');
    expect(asA.self?.hand).toHaveLength(9);
    expect(asB.self?.id).toBe('b');
    expect(asB.self?.hand).not.toEqual(asA.self?.hand);
    expect(asSpec.self).toBeNull();
    for (const p of asA.players) {
      expect('hand' in p).toBe(false);
    }
  });

  it('enforces follow-suit legality and rejects wrong cards', () => {
    const g = createGame(seats3, 7);
    const leadCard = g.players[0]!.hand[0]!;
    const afterLead = applyAction(g, 'a', { type: 'PLAY_CARD', cardId: leadCard.id, revision: 0 });
    const bHand = afterLead.players[1]!.hand;
    const offSuit = bHand.find(c => c.suit !== leadCard.suit);
    const onSuit = bHand.find(c => c.suit === leadCard.suit);
    if (offSuit && onSuit) {
      expect(() => applyAction(afterLead, 'b', { type: 'PLAY_CARD', cardId: offSuit.id, revision: 1 })).toThrow(/follow the lead suit/i);
    }
    const legal = project(afterLead, 'b').self!.legalCardIds;
    expect(legal.length).toBeGreaterThan(0);
    const next = applyAction(afterLead, 'b', { type: 'PLAY_CARD', cardId: legal[0]!, revision: 1 });
    expect(next.trick).toHaveLength(2);
  });

  it('detects immediate mission loss when the wrong keeper wins a mission card', () => {
    const g = createGame([{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }], 1);
    // Construct a deterministic trick where b holds mission card amber-7 assigned to a, and b plays it while winning.
    g.players[0]!.hand = [{ id: 'a1', suit: 'amber', rank: 1 }, { id: 'j1', suit: 'jade', rank: 1 }];
    g.players[1]!.hand = [{ id: 'a7', suit: 'amber', rank: 7 }, { id: 'j2', suit: 'jade', rank: 2 }];
    g.missions = [
      { id: 'm-1', type: 'WIN_CARD', assignedTo: 'a', cardId: 'a7', suit: 'amber', rank: 7, completed: false, failed: false },
      { id: 'm-2', type: 'WIN_CARD', assignedTo: 'b', cardId: 'j1', suit: 'jade', rank: 1, completed: false, failed: false },
      { id: 'm-3', type: 'WIN_CARD', assignedTo: 'a', cardId: 'j2', suit: 'jade', rank: 2, completed: false, failed: false },
    ];
    const s1 = applyAction(g, 'a', { type: 'PLAY_CARD', cardId: 'a1', revision: 0 });
    const s2 = applyAction(s1, 'b', { type: 'PLAY_CARD', cardId: 'a7', revision: 1 });
    expect(s2.phase).toBe('GAME_OVER');
    expect(s2.result).toBe('loss');
    expect(s2.winners).toEqual([]);
    expect(s2.missions[0]!.failed).toBe(true);
  });

  it('declares shared crew victory when all 3 missions succeed', () => {
    const g = createGame([{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }], 2);
    g.players[0]!.hand = [{ id: 'a7', suit: 'amber', rank: 7 }];
    g.players[1]!.hand = [{ id: 'a6', suit: 'amber', rank: 6 }];
    g.missions = [
      { id: 'm-1', type: 'WIN_CARD', assignedTo: 'a', cardId: 'a7', suit: 'amber', rank: 7, completed: false, failed: false },
      { id: 'm-2', type: 'WIN_CARD', assignedTo: 'a', cardId: 'a6', suit: 'amber', rank: 6, completed: true, failed: false },
      { id: 'm-3', type: 'WIN_CARD', assignedTo: 'b', cardId: 'j7', suit: 'jade', rank: 7, completed: true, failed: false },
    ];
    const s1 = applyAction(g, 'a', { type: 'PLAY_CARD', cardId: 'a7', revision: 0 });
    const s2 = applyAction(s1, 'b', { type: 'PLAY_CARD', cardId: 'a6', revision: 1 });
    expect(s2.phase).toBe('GAME_OVER');
    expect(s2.result).toBe('win');
    expect(s2.winners).toEqual(['a', 'b']);
  });

  it('round-trips cleanly through JSON serialization and finishes 1,000 seeded bot matches across 2–5p', () => {
    const g = createGame(seats3, 99);
    expect(restoreGame(serializeGame(g))).toEqual(g);

    let wins = 0;
    const t0 = Date.now();
    for (let i = 0; i < 1000; i++) {
      const players = 2 + (i % 4);
      const end = simulateMatch(players, i + 1, 'standard');
      expect(end.phase).toBe('GAME_OVER');
      if (end.result === 'win') {
        wins++;
        expect(end.winners).toHaveLength(players);
      } else {
        expect(end.winners).toEqual([]);
      }
    }
    expect(wins).toBeGreaterThan(0);
    expect(Date.now() - t0).toBeLessThan(5000);
  });
});

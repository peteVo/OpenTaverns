import { describe, expect, it } from 'vitest';
import { gameIds } from '@opentaverns/game-catalog';
import { botSeatName, gameAdapters } from './game-registry';

describe('server game registry', () => {
  it('registers an adapter and non-empty bot label for every catalog game', () => {
    for (const id of gameIds) {
      const adapter = gameAdapters[id];
      expect(adapter).toBeDefined();
      expect(typeof adapter.create).toBe('function');
      expect(typeof adapter.validate).toBe('function');
      expect(typeof adapter.project).toBe('function');
      expect(typeof adapter.deadlineSeconds).toBe('function');
      expect(typeof adapter.apply).toBe('function');
      expect(typeof adapter.botStep).toBe('function');
      expect(botSeatName(id, 0)).toMatch(/^[A-Za-z]+ 1$/);
    }
  });

  it('dispatches apply (with revision check) and botStep for modern games', () => {
    const seats = [{ id: 'a', name: 'Ada', bot: true }, { id: 'b', name: 'Ben', bot: true }];
    for (const id of ['collector', 'labyrinth', 'deepvault', 'watchtower', 'ink-and-ridge', 'crownlands', 'telegraph'] as const) {
      const adapter = gameAdapters[id];
      expect(typeof adapter.apply).toBe('function');
      expect(typeof adapter.botStep).toBe('function');
      const g = adapter.create({ seats, seed: 7, pacing: 'STANDARD' });
      expect(() => adapter.apply!(g, 'a', { type: 'BAD' }, 999)).toThrow();
      const stepped = adapter.botStep!(g, seats, { difficulty: 'standard', botTurn: '', botActionsThisTurn: 0 });
      expect(stepped).not.toBeNull();
      adapter.validate(stepped!.game);
    }
  });
});

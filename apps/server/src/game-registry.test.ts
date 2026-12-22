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
      expect(botSeatName(id, 0)).toMatch(/^[A-Za-z]+ 1$/);
    }
  });
});

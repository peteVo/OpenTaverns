import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { TrioRecapStore } from './trio-recap-store';

describe('TrioRecapStore', () => {
  it('stores and retrieves public standings scoped by partyId', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ot-trio-recap-'));
    try {
      const store = new TrioRecapStore(dir, randomBytes(32));
      const partyA = 'a'.repeat(48);
      const partyB = 'b'.repeat(48);
      store.save({
        partyId: partyA,
        matchId: '1'.repeat(24),
        gameId: 'collector',
        completedAt: Date.now(),
        playerCount: 2,
        standings: [
          { playerName: 'Ada', outcome: 'win' },
          { playerName: 'Ben', outcome: 'loss' },
        ],
      });
      store.save({
        partyId: partyB,
        matchId: '2'.repeat(24),
        gameId: 'deepvault',
        completedAt: Date.now(),
        playerCount: 2,
        standings: [
          { playerName: 'Cy', outcome: 'shared-win' },
          { playerName: 'Di', outcome: 'shared-win' },
        ],
      });
      store.save({
        partyId: partyA,
        matchId: '3'.repeat(24),
        gameId: 'watchtower',
        completedAt: Date.now(),
        playerCount: 1,
        standings: [{ playerName: 'Ada', outcome: 'win' }],
      });
      expect(store.listForParty(partyA)).toHaveLength(2);
      expect(store.listForParty(partyA).map(e => e.gameId).sort()).toEqual(['collector', 'watchtower']);
      expect(store.listForParty(partyB)).toHaveLength(1);
      expect(store.listForParty(partyB)[0]!.gameId).toBe('deepvault');
      expect(store.listForParty('invalid')).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

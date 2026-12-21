import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ReplayConsentStore } from './replay-consent';

describe('ReplayConsentStore', () => {
  it('gates public share behind unanimous human consent and revokes immediately', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ot-share-'));
    try {
      const store = new ReplayConsentStore(dir, randomBytes(32));
      const matchId = 'a'.repeat(24);
      const tokenA = 'A'.repeat(43);
      const tokenB = 'B'.repeat(43);

      store.recordCompleted({
        matchId,
        gameId: 'collector',
        completedAt: Date.now(),
        playerCount: 2,
        humanTokens: [tokenA, tokenB],
        standings: [
          { playerName: 'Alice', outcome: 'win' },
          { playerName: 'Bob', outcome: 'loss' },
        ],
      });

      const s0 = store.getStatus(matchId, tokenA)!;
      expect(s0.allConsented).toBe(false);
      expect(s0.shareId).toBeNull();
      expect(store.getStatus(matchId, 'C'.repeat(43))).toBeNull();

      // Raw tokens must never appear on disk.
      const disk = readFileSync(join(dir, 'shared-replays', 'consents.json'), 'utf8');
      expect(disk).not.toContain(tokenA);
      expect(disk).not.toContain(tokenB);

      const s1 = store.setConsent(matchId, tokenA, true)!;
      expect(s1.consentedCount).toBe(1);
      expect(s1.allConsented).toBe(false);
      expect(s1.shareId).toBeNull();

      const s2 = store.setConsent(matchId, tokenB, true)!;
      expect(s2.allConsented).toBe(true);
      expect(s2.shareId).toMatch(/^[a-f0-9]{32}$/);

      const pub = store.readPublicShare(s2.shareId!)!;
      expect(pub.gameId).toBe('collector');
      expect(pub.standings).toEqual([
        { playerName: 'Alice', outcome: 'win' },
        { playerName: 'Bob', outcome: 'loss' },
      ]);
      expect('consents' in pub).toBe(false);

      // Single player revoking immediately disables the public link.
      const revoked = store.setConsent(matchId, tokenA, false)!;
      expect(revoked.allConsented).toBe(false);
      expect(revoked.shareId).toBeNull();
      expect(store.readPublicShare(s2.shareId!)).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

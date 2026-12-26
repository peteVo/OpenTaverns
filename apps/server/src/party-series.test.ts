import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyPartyCommand, createParty } from './party-model';
import { PartyStore, summarizePartySeries } from './party-store';

describe('Game Night series and rotating host', () => {
  it('tracks multi-round standings, rotates host on completion, and clears cleanly', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ot-series-'));
    try {
      const store = new PartyStore(dir);
      let party = createParty('a'.repeat(48), { id: 'host1', name: 'Alice', role: 'player' });
      store.save(party);
      party = applyPartyCommand(party, 'bob2', { type: 'join', epoch: party.epoch, name: 'Bob', role: 'player' });
      store.save(party);

      const configured = store.setSeries(party.id, 'host1', { targetRounds: 3, rotateHost: true });
      expect(configured.series).toEqual({ targetRounds: 3, rotateHost: true, startIndex: 0 });

      // Launch & complete round 1 -> Alice wins solo (3+1=4), Bob gets participation (1), host rotates to Bob.
      party = applyPartyCommand(configured.party, 'host1', { type: 'ready', epoch: configured.party.epoch, version: 0, ready: true });
      store.save(party);
      const bob = configured.party.members.find(m => m.name === 'Bob')!;
      party = applyPartyCommand(party, bob.id, { type: 'ready', epoch: party.epoch, version: 0, ready: true });
      store.save(party);
      party = applyPartyCommand(party, 'host1', { type: 'vote', epoch: party.epoch, version: 0, gameId: 'mosaic' });
      store.save(party);
      const launched = applyPartyCommand(party, 'host1', { type: 'launch', epoch: party.epoch, revision: party.revision, requestId: 'req1' });
      store.reserveLaunch(launched, { launchId: 'launch1', roomCode: 'ABC123' });
      store.settleLaunch(party.id, { launchId: 'launch1', roomCode: 'ABC123' }, { status: 'committed', matchId: 'match1' });

      const after = store.recordResult(party.id, { launchId: 'launch1', roomCode: 'ABC123', matchId: 'match1' }, { type: 'players', winners: ['Alice'] }, 'f'.repeat(64), 1000);
      expect(after.party.hostId).toBe(bob.id);
      const summary = summarizePartySeries(after.party, after.history ?? [], after.series!);
      expect(summary.completedRounds).toBe(1);
      expect(summary.finished).toBe(false);
      expect(summary.standings[0]).toEqual({ name: 'Alice', points: 4, wins: 1, rounds: 1 });
      expect(summary.standings[1]).toEqual({ name: 'Bob', points: 1, wins: 0, rounds: 1 });

      const cleared = store.setSeries(party.id, bob.id, null);
      expect(cleared.series).toBeUndefined();

      // Multi-game playlist tracks nextPlaylistGame across rounds cleanly.
      const queued = store.setSeries(party.id, bob.id, { targetRounds: 3, rotateHost: false, playlist: ['collector', 'mosaic', 'lanterns'] });
      const qSummary = summarizePartySeries(queued.party, queued.history ?? [], queued.series!);
      expect(qSummary.playlist).toEqual(['collector', 'mosaic', 'lanterns']);
      expect(qSummary.nextPlaylistGame).toBe('collector');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

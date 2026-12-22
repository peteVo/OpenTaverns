import { createHmac, randomBytes } from 'node:crypto';
import { gameIds, type GameId } from '@opentaverns/game-catalog';
import { z } from 'zod';
import { PrivateSignedSnapshot } from './private-signed-snapshot.js';

export const replayConsentVersion = 1 as const;
export const replayConsentLifetimeMs = 90 * 24 * 60 * 60 * 1000;
const maxEntries = 200;
const snapshotLimit = 2 * 1024 * 1024;

const matchIdSchema = z.string().regex(/^[a-f0-9]{24}$/);
const shareIdSchema = z.string().regex(/^[a-f0-9]{32}$/);
const seatHashSchema = z.string().regex(/^[0-9a-f]{32}$/);
const gameIdSchema = z.enum(gameIds as [GameId, ...GameId[]]);

const publicOutcomeSchema = z.strictObject({
  playerName: z.string().min(1).max(24),
  outcome: z.enum(['win', 'shared-win', 'team-win', 'loss', 'no-winner']),
  winningTeam: z.string().min(1).max(24).optional(),
});

const entrySchema = z.strictObject({
  matchId: matchIdSchema,
  shareId: shareIdSchema,
  gameId: gameIdSchema,
  completedAt: z.number().int().min(0),
  playerCount: z.number().int().min(1).max(18),
  standings: z.array(publicOutcomeSchema).min(1).max(18),
  consents: z.record(seatHashSchema, z.boolean()),
});

const storeSchema = z.strictObject({
  version: z.literal(replayConsentVersion),
  entries: z.array(entrySchema).max(maxEntries),
});

export type PublicReplayStanding = z.infer<typeof publicOutcomeSchema>;
export type SharedReplayEntry = z.infer<typeof entrySchema>;
export type SharedReplayPublicView = {
  version: typeof replayConsentVersion;
  shareId: string;
  gameId: GameId;
  completedAt: number;
  playerCount: number;
  standings: PublicReplayStanding[];
};
export type ReplayConsentStatus = {
  matchId: string;
  selfConsented: boolean;
  consentedCount: number;
  requiredCount: number;
  allConsented: boolean;
  shareId: string | null;
};

/** Stores sanitized post-game recaps gated by unanimous human-participant consent.
 * Raw session cookies/tokens are never persisted; seat keys are domain-separated HMACs. */
export class ReplayConsentStore {
  private readonly snapshot: PrivateSignedSnapshot<z.infer<typeof storeSchema>>;
  private readonly hashKey: Buffer;

  constructor(directory: string, key: Buffer) {
    this.hashKey = key;
    this.snapshot = new PrivateSignedSnapshot(directory, key, {
      directory: 'shared-replays',
      file: 'consents',
      domain: 'opentaverns:shared-replays:v1',
      limit: snapshotLimit,
      schema: storeSchema,
      empty: () => ({ version: replayConsentVersion, entries: [] }),
    });
  }

  private hashSeat(token: string) {
    return createHmac('sha256', this.hashKey).update('seat\0').update(token).digest('hex').slice(0, 32);
  }

  private readAll(now = Date.now()) {
    const raw = this.snapshot.read();
    const cutoff = now - replayConsentLifetimeMs;
    return raw.entries.filter(e => e.completedAt >= cutoff);
  }

  private writeAll(entries: SharedReplayEntry[]) {
    this.snapshot.write({ version: replayConsentVersion, entries: entries.slice(-maxEntries) });
  }

  recordCompleted(input: {
    matchId: string;
    gameId: GameId;
    completedAt: number;
    playerCount: number;
    humanTokens: readonly string[];
    standings: readonly PublicReplayStanding[];
  }) {
    if (!input.humanTokens.length || !matchIdSchema.safeParse(input.matchId).success) return;
    const entries = this.readAll(input.completedAt);
    if (entries.some(e => e.matchId === input.matchId)) return;
    const consents: Record<string, boolean> = {};
    for (const token of input.humanTokens) consents[this.hashSeat(token)] = false;
    entries.push({
      matchId: input.matchId,
      shareId: randomBytes(16).toString('hex'),
      gameId: input.gameId,
      completedAt: input.completedAt,
      playerCount: input.playerCount,
      standings: [...input.standings],
      consents,
    });
    this.writeAll(entries);
  }

  private statusFor(entry: SharedReplayEntry, seatHash: string): ReplayConsentStatus {
    const flags = Object.values(entry.consents);
    const consentedCount = flags.filter(Boolean).length;
    const requiredCount = flags.length;
    const allConsented = requiredCount > 0 && consentedCount === requiredCount;
    return {
      matchId: entry.matchId,
      selfConsented: entry.consents[seatHash] === true,
      consentedCount,
      requiredCount,
      allConsented,
      shareId: allConsented ? entry.shareId : null,
    };
  }

  getStatus(matchId: string, seatToken: string, now = Date.now()): ReplayConsentStatus | null {
    const seatHash = this.hashSeat(seatToken);
    const entry = this.readAll(now).find(e => e.matchId === matchId);
    if (!entry || !(seatHash in entry.consents)) return null;
    return this.statusFor(entry, seatHash);
  }

  setConsent(matchId: string, seatToken: string, consented: boolean, now = Date.now()): ReplayConsentStatus | null {
    const seatHash = this.hashSeat(seatToken);
    const entries = this.readAll(now);
    const entry = entries.find(e => e.matchId === matchId);
    if (!entry || !(seatHash in entry.consents)) return null;
    entry.consents[seatHash] = consented;
    this.writeAll(entries);
    return this.statusFor(entry, seatHash);
  }

  readPublicShare(shareId: string, now = Date.now()): SharedReplayPublicView | null {
    if (!shareIdSchema.safeParse(shareId).success) return null;
    const entry = this.readAll(now).find(e => e.shareId === shareId);
    if (!entry) return null;
    const flags = Object.values(entry.consents);
    if (!flags.length || !flags.every(Boolean)) return null;
    return {
      version: replayConsentVersion,
      shareId: entry.shareId,
      gameId: entry.gameId,
      completedAt: entry.completedAt,
      playerCount: entry.playerCount,
      standings: entry.standings.map(s => ({ ...s })),
    };
  }
}

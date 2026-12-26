import { z } from 'zod';
import { PrivateSignedSnapshot } from './private-signed-snapshot.js';

export const trioRecapLifetimeMs = 90 * 24 * 60 * 60 * 1000;
export const standingsRecapGames = [
  'collector', 'labyrinth', 'deepvault',
  'watchtower', 'ink-and-ridge', 'gilded-bid', 'crownlands', 'telegraph', 'railwright', 'millbrook', 'marketbell', 'ironbridge', 'lanterns', 'chalice', 'scriptorium', 'courtyard', 'compass',
] as const;
export type TrioGameId = typeof standingsRecapGames[number];
export const isStandingsRecapGame = (id: string): id is TrioGameId =>
  (standingsRecapGames as readonly string[]).includes(id);

const partyKeySchema = z.string().regex(/^[a-f0-9]{48}$/);
const matchIdSchema = z.string().regex(/^[a-f0-9]{24}$/);
const standingSchema = z.strictObject({
  playerName: z.string().min(1).max(24),
  outcome: z.enum(['win', 'shared-win', 'loss']),
});
const entrySchema = z.strictObject({
  partyId: partyKeySchema,
  matchId: matchIdSchema,
  gameId: z.enum(standingsRecapGames),
  completedAt: z.number().int().min(0),
  playerCount: z.number().int().min(1).max(8),
  standings: z.array(standingSchema).min(1).max(8),
});
const storeSchema = z.strictObject({
  version: z.literal(1),
  entries: z.array(entrySchema).max(120),
});

export type TrioRecapEntry = z.infer<typeof entrySchema>;

/** Records strictly public final standings for completed Game Night matches
 * of Collector, Labyrinth, and Deepvault. Never stores hands, relics, or deck order. */
export class TrioRecapStore {
  private readonly snapshot: PrivateSignedSnapshot<z.infer<typeof storeSchema>>;

  constructor(root: string, key: Uint8Array) {
    this.snapshot = new PrivateSignedSnapshot(root, key, {
      directory: 'trio-recaps',
      file: 'standings',
      domain: 'opentaverns:trio-recaps:v1',
      limit: 512 * 1024,
      schema: storeSchema,
      empty: () => ({ version: 1, entries: [] }),
    });
  }

  save(input: TrioRecapEntry) {
    const parsed = entrySchema.parse(input);
    const cutoff = Date.now() - trioRecapLifetimeMs;
    const current = this.snapshot.read().entries.filter(e => e.completedAt >= cutoff && e.matchId !== parsed.matchId);
    current.push(parsed);
    this.snapshot.write({ version: 1, entries: current.slice(-120) });
  }

  listForParty(partyId: string): TrioRecapEntry[] {
    if (!partyKeySchema.safeParse(partyId).success) return [];
    const cutoff = Date.now() - trioRecapLifetimeMs;
    return this.snapshot.read().entries
      .filter(e => e.partyId === partyId && e.completedAt >= cutoff)
      .sort((a, b) => b.completedAt - a.completedAt);
  }
}

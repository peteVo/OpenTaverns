import catalog from './games.json' with { type: 'json' };

export const gameCatalog = catalog;
export type GameId = keyof typeof gameCatalog;
export const gameIds = Object.keys(gameCatalog) as readonly GameId[];

export const previewGameIds = ['cipher', 'guildforge'] as const;
export type PreviewGameId = typeof previewGameIds[number];
export function isPreviewGame(id: GameId): id is PreviewGameId {
  return id === 'cipher' || id === 'guildforge';
}
// Shared party and production public surfaces use only the released titles.
export const releasedGameIds = gameIds.filter((id): id is Exclude<GameId, PreviewGameId> => !isPreviewGame(id));

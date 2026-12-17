import catalog from './games.json' with { type: 'json' };

export const gameCatalog = catalog;
export type GameId = keyof typeof gameCatalog;
export const gameIds = Object.keys(gameCatalog) as readonly GameId[];

export const newGameIds = ['cipher', 'guildforge'] as const;
export type NewGameId = typeof newGameIds[number];
export function isNewGame(id: GameId): id is NewGameId {
  return id === 'cipher' || id === 'guildforge';
}

// Legacy isolated-preview compatibility helpers; all twelve titles are promoted into normal play.
export const previewGameIds = [] as const;
export type PreviewGameId = typeof previewGameIds[number];
export function isPreviewGame(id: GameId): id is PreviewGameId {
  return (previewGameIds as readonly GameId[]).includes(id);
}
export const releasedGameIds = gameIds;

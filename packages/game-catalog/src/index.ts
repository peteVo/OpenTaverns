import catalog from './games.json' with { type: 'json' };

export const gameCatalog = catalog;
export type GameId = keyof typeof gameCatalog;
export const gameIds = Object.keys(gameCatalog) as readonly GameId[];

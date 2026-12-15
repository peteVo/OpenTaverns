import { createEngine, type Game } from './core.js';
export * from './core.js';
export { nextBotAction } from './bot.js';

/** Browser-safe PRNG strictly for local in-memory solo practice (no node:crypto). */
function browserRandomBelow(game: Game, count: number): number {
  const limit = Math.floor(4294967296 / count) * count;
  let value: number;
  do {
    const c = game.rngCounter++;
    let t = (game.rng[c % 4]! ^ game.rng[(c + 1) % 4]! ^ Math.imul(c + 1, 0x9e3779b1)) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    value = (t ^ (t >>> 14)) >>> 0;
  } while (value >= limit);
  return value % count;
}

export const { createGame, applyAction, replayGame } = createEngine(browserRandomBelow);

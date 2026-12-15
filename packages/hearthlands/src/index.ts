import { createHmac } from 'node:crypto';
import { createEngine, type Game } from './core.js';

export * from './core.js';

function randomBelow(game: Game, count: number): number {
  const key = Buffer.allocUnsafe(16);
  game.rng.forEach((part, i) => key.writeUInt32BE(part, i * 4));
  const limit = Math.floor(4294967296 / count) * count;
  let value: number;
  do value = createHmac('sha256', key).update(String(game.rngCounter++)).digest().readUInt32BE(0);
  while (value >= limit);
  return value % count;
}

export const { createGame, applyAction, replayGame } = createEngine(randomBelow);

import { applyAction, createGame, nextBotAction, project, type Game, type Seat } from './index.ts';

export { nextBotAction };

export function simulateMatch(playerCount: number, seed: number, difficulty: 'casual' | 'standard' = 'standard'): Game {
  const seats: Seat[] = Array.from({ length: playerCount }, (_, i) => ({ id: `k-${i + 1}`, name: `Keeper ${i + 1}` }));
  let game = createGame(seats, seed);
  let guard = 0;
  while (game.phase === 'PLAY' && guard++ < 60) {
    const action = nextBotAction(project(game, game.active), difficulty);
    if (!action || !game.active) throw new Error('Lanterns bot stalled.');
    game = applyAction(game, game.active, action);
  }
  if (game.phase !== 'GAME_OVER') throw new Error('Lanterns match exceeded guard limit.');
  return game;
}

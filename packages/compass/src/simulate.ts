import { applyAction, createGame, nextBotAction, project, type BotDifficulty } from './index.ts';

export function simulateMatch(playerCount: number, seed: number, difficulty: BotDifficulty = 'standard') {
  const seats = Array.from({ length: playerCount }, (_, i) => ({ id: `p${i}`, name: `Bot ${i + 1}` }));
  let g = createGame(seats, seed);
  let steps = 0;
  while (g.phase !== 'GAME_OVER' && steps++ < 400) {
    const move = nextBotAction(project(g, g.active), difficulty);
    if (!move) throw Error(`Bot stalled at rev ${g.revision} phase ${g.phase}`);
    g = applyAction(g, g.active, move);
  }
  return g;
}

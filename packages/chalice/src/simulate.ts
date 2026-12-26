import { applyAction, createGame, nextBotAction, project, type BotDifficulty } from './index.ts';

export function simulateMatch(playerCount: number, seed: number, difficulty: BotDifficulty = 'standard') {
  const seats = Array.from({ length: playerCount }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}` }));
  let g = createGame(seats, seed);
  let steps = 0;
  while (g.phase !== 'GAME_OVER' && steps++ < 400) {
    const actor = g.active!;
    const action = nextBotAction(project(g, actor), difficulty);
    if (!action) throw Error(`Chalice bot stalled at seed ${seed}`);
    g = applyAction(g, actor, action);
  }
  if (g.phase !== 'GAME_OVER') throw Error(`Chalice did not finish within 400 steps (seed ${seed})`);
  return { winner: g.winner, round: g.round, steps };
}

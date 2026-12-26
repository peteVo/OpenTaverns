import { applyAction, createGame, nextBotAction, project, type BotDifficulty } from './index.ts';

export function simulateMatch(playerCount: number, seed: number, difficulty: BotDifficulty = 'standard') {
  const seats = Array.from({ length: playerCount }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}` }));
  let g = createGame(seats, seed);
  let steps = 0;
  while (g.phase !== 'GAME_OVER' && steps++ < 1500) {
    const actor = g.active!;
    const action = nextBotAction(project(g, actor), difficulty);
    if (!action) throw Error(`Scriptorium bot stalled at seed ${seed}`);
    g = applyAction(g, actor, action);
  }
  if (g.phase !== 'GAME_OVER') throw Error(`Scriptorium did not finish within 1500 steps (seed ${seed})`);
  return { winners: g.winners, turn: g.turn, steps };
}

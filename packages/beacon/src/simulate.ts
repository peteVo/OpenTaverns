import { applyAction, createGame, nextBotAction, project, type BotDifficulty } from './index.ts';

export function simulateMatch(playerCount: number, seed: number, difficulty: BotDifficulty = 'standard') {
  const seats = Array.from({ length: playerCount }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}` }));
  let g = createGame(seats, seed);
  let steps = 0;
  while (g.phase !== 'GAME_OVER' && steps++ < 200) {
    let moved = false;
    for (const p of g.players) {
      const action = nextBotAction(project(g, p.id), difficulty);
      if (action) { g = applyAction(g, p.id, action); moved = true; break; }
    }
    if (!moved) throw Error(`Beacon bot stalled at seed ${seed}, phase ${g.phase}`);
  }
  if (g.phase !== 'GAME_OVER') throw Error(`Beacon did not finish (seed ${seed})`);
  return { result: g.result, score: g.score, steps };
}

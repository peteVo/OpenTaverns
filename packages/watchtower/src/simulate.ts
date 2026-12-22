import { applyAction, createGame, nextBotAction, project, validateGame } from './index';

export { nextBotAction };

export function runSimulation(games: number, players = 2, startSeed = 1) {
  let wins = 0;
  let totalWatches = 0;
  const seats = Array.from({ length: players }, (_, i) => ({ id: `bot-${i + 1}`, name: `Defender ${i + 1}` }));
  for (let i = 0; i < games; i++) {
    let g = createGame(seats, startSeed + i);
    let steps = 0;
    while (g.phase === 'DEFEND') {
      const action = nextBotAction(project(g, g.active), 'standard');
      if (!action) throw new Error('Bot deadlock in watchtower.');
      g = applyAction(g, g.active!, action);
      validateGame(g);
      if (++steps > 100) throw new Error('Watchtower exceeded step bound.');
    }
    if (g.result === 'win') wins++;
    totalWatches += g.watch;
  }
  return { games, players, wins, losses: games - wins, averageWatches: totalWatches / games };
}

import { applyAction, createGame, nextBotAction, project, validateGame } from './index';

export { nextBotAction };

export function runSimulation(games: number, players = 4, startSeed = 1) {
  let totalScore = 0;
  const seats = Array.from({ length: players }, (_, i) => ({ id: `bot-${i + 1}`, name: `Surveyor ${i + 1}` }));
  for (let i = 0; i < games; i++) {
    let g = createGame(seats, startSeed + i);
    let steps = 0;
    while (g.phase === 'MARK') {
      const waiter = g.players.find(p => p.pending === null);
      if (!waiter) throw new Error('Bot deadlock in ink-and-ridge.');
      const action = nextBotAction(project(g, waiter.id), 'standard');
      if (!action) throw new Error('Missing bot action in ink-and-ridge.');
      g = applyAction(g, waiter.id, action);
      validateGame(g);
      if (++steps > 100) throw new Error('Ink & Ridge exceeded step bound.');
    }
    totalScore += g.players.reduce((s, p) => s + p.score, 0) / players;
  }
  return { games, players, averageScore: totalScore / games };
}

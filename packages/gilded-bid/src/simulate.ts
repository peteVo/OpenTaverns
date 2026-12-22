import { applyAction, createGame, nextBotAction, project, validateGame } from './index';

export { nextBotAction };

export function runSimulation(games: number, players = 4, startSeed = 1) {
  let totalScore = 0;
  const seats = Array.from({ length: players }, (_, i) => ({ id: `bot-${i + 1}`, name: `Bidder ${i + 1}` }));
  for (let i = 0; i < games; i++) {
    let g = createGame(seats, startSeed + i);
    let steps = 0;
    while (g.phase === 'BID') {
      const waiter = g.players.find(p => p.pendingBid === null);
      if (!waiter) throw new Error('Bot deadlock in gilded-bid.');
      const action = nextBotAction(project(g, waiter.id), 'standard');
      if (!action) throw new Error('Missing bot action in gilded-bid.');
      g = applyAction(g, waiter.id, action);
      validateGame(g);
      if (++steps > 100) throw new Error('Gilded Bid exceeded step bound.');
    }
    totalScore += g.players.reduce((s, p) => s + p.score, 0) / players;
  }
  return { games, players, averageScore: totalScore / games };
}

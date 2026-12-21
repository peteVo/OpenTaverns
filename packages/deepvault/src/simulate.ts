import { applyAction, createGame, nextBotAction, project } from './index';
export { nextBotAction } from './index';

export function simulate(seed: number, players: number) {
  let g = createGame(Array.from({ length: players }, (_, i) => ({ id: 's' + i, name: 'Delver ' + i })), seed);
  let decisions = 0;
  while (g.phase !== 'GAME_OVER') {
    if (decisions > 1000) throw Error('Simulation bound exceeded.');
    const actor = g.players.find(p => p.inCave && p.pending === null);
    if (!actor) throw Error('Deadlocked expedition.');
    const style = (Number(actor.id.slice(1)) + seed) % 3 === 0 ? 'casual' : 'standard';
    const action = nextBotAction(project(g, actor.id), style)!;
    g = applyAction(g, actor.id, action);
    decisions++;
  }
  return {
    winners: g.winners,
    decisions,
    banked: g.players.map(p => p.banked),
  };
}

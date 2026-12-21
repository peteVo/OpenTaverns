import { applyAction, createGame, nextBotAction, project } from './index';
export { nextBotAction } from './index';

export function simulate(seed: number, players: number) {
  let g = createGame(Array.from({ length: players }, (_, i) => ({ id: 's' + i, name: 'Explorer ' + i })), seed);
  let shifts = 0;
  let moves = 0;
  while (g.active) {
    if (g.revision > 300) throw Error('Simulation turn bound exceeded.');
    const actor = g.active;
    const style = (Number(actor.slice(1)) + seed) % 3 === 0 ? 'casual' : 'standard';
    const action = nextBotAction(project(g, actor), style)!;
    if (action.type === 'SHIFT') shifts++;
    if (action.type === 'MOVE') moves++;
    g = applyAction(g, actor, action);
  }
  return {
    winners: g.winners,
    turns: g.turn,
    shifts,
    moves,
    collected: g.players.map(p => p.collected.length),
  };
}

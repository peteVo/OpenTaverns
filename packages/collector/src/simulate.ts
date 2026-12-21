import { applyAction, createGame, nextBotAction, project } from './index';
export { nextBotAction } from './index';

export function simulate(seed: number, players: number) {
  let g = createGame(Array.from({ length: players }, (_, i) => ({ id: 's' + i, name: 'Curator ' + i })), seed);
  let drafts = 0;
  let exhibits = 0;
  while (g.active) {
    if (g.revision > 200) throw Error('Simulation turn bound exceeded.');
    const actor = g.active;
    const style = (Number(actor.slice(1)) + seed) % 3 === 0 ? 'casual' : 'standard';
    const action = nextBotAction(project(g, actor), style)!;
    if (action.type === 'DRAFT') drafts++;
    if (action.type === 'EXHIBIT') exhibits++;
    g = applyAction(g, actor, action);
  }
  const view = project(g);
  return {
    winners: g.winners,
    turns: g.turn,
    drafts,
    exhibits,
    scores: view.players.map(p => p.score),
    claimedCommissions: g.commissions.filter(c => c.claimedBy !== null).length,
  };
}

import { applyAction, calculateShortestPath, cell, createGame, destination, getLegalMoves, need, project, same, timeoutAction, validateGame, type Command, type Coord, type Game, type LockAction, type View } from './index.js';

/** Weighted 49-node search. Other robots add risk, never become hidden obstacles. */
function route(view: View, actor: string, from: Coord, target: Coord): Command[] {
  const blocked = new Set(view.history.slice(-6).flatMap(t => t.movements.filter(m => m.player === actor && ['CONTEST','PRIORITY_TIE','OCCUPIED','SWAP'].includes(m.reason || '')).map(m => cell(m.intended))));
  const frontier = [{position:from, cost:0, path:[] as Command[]}], best = new Map<number,number>([[cell(from),0]]);
  while (frontier.length) {
    frontier.sort((a,b) => a.cost-b.cost || cell(a.position)-cell(b.position));
    const current = frontier.shift()!;
    if (same(current.position,target)) return current.path;
    for (const command of getLegalMoves(view.city,current.position,view.roadworks).filter(c => c !== 'WAIT')) {
      const position = destination(current.position,command);
      const traffic = view.players.filter(p => p.id !== actor).reduce((sum,p) => sum + (same(p.position,position) ? .7 : Math.abs(p.position.x-position.x)+Math.abs(p.position.y-position.y) === 1 ? .12 : 0),0);
      const cost = current.cost + 1 + traffic + (blocked.has(cell(position)) && !same(position,target) ? 4 : 0);
      if (cost >= (best.get(cell(position)) ?? Infinity)) continue;
      best.set(cell(position),cost); frontier.push({position,cost,path:[...current.path,command]});
    }
  }
  return [];
}
export function nextBotAction(view: View, actor: string): LockAction | null {
  const player = view.players.find(p => p.id === actor);
  if (!player || view.phase !== 'PLANNING' || view.locked.includes(actor)) return null;
  let position = {...player.position}, cargo = view.contracts.find(c => c.id === player.cargo);
  const available = view.contracts.filter(c => c.status === 'AVAILABLE');
  const program: LockAction['program'] = {commands:['WAIT','WAIT','WAIT'],priority:null};
  const recentlyBlocked = view.history.slice(-3).some(t => t.movements.some(m => m.player === actor && ['CONTEST','PRIORITY_TIE','OCCUPIED','SWAP'].includes(m.reason || '')));
  // Public collision memory staggers retries so symmetric routes do not jam forever.
  const yieldTicks = recentlyBlocked ? (player.seat + view.round) % 3 : 0;
  const depot = (id: string) => view.city.depots.find(d => d.id === id)!;
  const rivals = view.players.filter(p => p.id !== actor).map(p => {
    const carried = view.contracts.find(c => c.id === p.cargo);
    const target = carried ? depot(carried.destination) : available.map(c => ({c,path:calculateShortestPath(view.city,p.position,depot(c.pickup),view.roadworks)})).sort((a,b) => (a.path?.length || 50)-(b.path?.length || 50))[0]?.c;
    const location = target && 'pickup' in target ? depot(target.pickup) : target;
    const path = location ? route(view,p.id,p.position,location) : [];
    let position = p.position;
    return Array.from({length:3},(_,i) => { position = destination(position,path[i] || 'WAIT'); return position; });
  });
  for (let tick = 0; tick < 3; tick++) {
    if (tick < yieldTicks) continue;
    let target = cargo ? depot(cargo.destination) : null;
    if (!target) {
      const remaining = 24-view.history.length-tick;
      const options = available.map(contract => {
        const pickupPath = route(view,actor,position,depot(contract.pickup));
        const pickupDistance = Math.max(1,pickupPath.length);
        const deliveryDistance = (calculateShortestPath(view.city,depot(contract.pickup),depot(contract.destination),view.roadworks)?.length || 50)-1;
        const rival = Math.min(...view.players.filter(p => p.id !== actor).map(p => Math.abs(p.position.x-depot(contract.pickup).x)+Math.abs(p.position.y-depot(contract.pickup).y)));
        const cost = pickupDistance+deliveryDistance;
        return {contract, utility:contract.value/(cost+.5) * (cost > remaining ? .08 : 1) * (rival < pickupDistance ? .8 : 1)};
      }).sort((a,b) => b.utility-a.utility || a.contract.id.localeCompare(b.contract.id));
      target = options[0] ? depot(options[0].contract.pickup) : null;
    }
    const command = target && !same(position,target) ? route(view,actor,position,target)[0] || 'WAIT' : 'WAIT';
    program.commands[tick] = command;
    const to = destination(position,command);
    // Spend only on a contest predicted from public routes, never secret programs.
    if (program.priority === null && player.passes > 0 && command !== 'WAIT' && rivals.some(path => same(path[tick]!,to))) program.priority = tick as 0|1|2;
    position = to;
    if (cargo) { if (same(position,depot(cargo.destination))) cargo = undefined; }
    else {
      const index = available.findIndex(c => same(position,depot(c.pickup)));
      if (index >= 0) cargo = available.splice(index,1)[0];
    }
  }
  return {type:'LOCK_PROGRAM',round:view.round,program};
}
export function playMatch(seed: number, count: number): Game {
  let game = createGame(Array.from({length:count},(_,i) => ({id:`p${i}`,name:`Courier ${i+1}`})),seed);
  let transitions = 0;
  while (game.phase !== 'MATCH_OVER' && transitions++ < 200) {
    if (game.phase === 'PLANNING') {
      for (const p of game.players) {
        const action = nextBotAction(project(game,p.id),p.id);
        need(action, `Bot stalled at seed ${seed}, round ${game.round}, seat ${p.id}.`);
        game = applyAction(game,p.id,action);
      }
    } else game = applyAction(game,'@system',timeoutAction(game));
    validateGame(game);
    const publicView = project(game);
    need(publicView.self === null && !('programs' in publicView) && !('rng' in publicView) && !('actionLog' in publicView) && (game.phase !== 'PLANNING' || publicView.revealed === null), 'Simulation privacy failure.');
  }
  need(game.phase === 'MATCH_OVER' && game.history.length === 24, `Deadlock at seed ${seed}.`);
  return game;
}
export function simulate(seed = 1, players = 4) {
  const start = performance.now(), game = playMatch(seed,players), moves = game.history.flatMap(t => t.movements);
  const count = (...reasons: string[]) => moves.filter(m => m.reason && reasons.includes(m.reason)).length;
  return {
    seed, players, completed:1, ticks:game.history.length, scores:game.players.map(p => p.score), deliveries:game.players.map(p => p.deliveries),
    contractsByValue:Object.fromEntries([3,5,8].map(value => [value,game.contracts.filter(c => c.status === 'DELIVERED' && c.value === value).length])),
    collisions:count('CONTEST','PRIORITY_TIE','OCCUPIED','SWAP'), blocked:moves.filter(m => !m.moved && m.reason !== 'WAIT').length,
    swaps:count('SWAP'), cycles:moves.filter(m => m.cycle).length, passes:moves.filter(m => m.priority !== 'NONE').length,
    priorityWins:moves.filter(m => m.priority === 'WON' && m.moved).length, priorityContests:moves.filter(m => m.priority === 'WON' || m.priority === 'TIED').length,
    roadworks:count('ROADWORKS'), winners:game.winners.map(id => game.players.find(p => p.id === id)!.seat),
    undelivered:game.players.filter(p => p.cargo).length, invalidActions:0, invariantViolations:0, deadlocks:0, durationMs:performance.now()-start,
  };
}

import { commands, type Action, type Contract, type Game, type Pacing, type Player, type Program, type View } from './types.js';
import { calculateShortestPath, cell, chooseRoadworks, createCity, inside, isConnected, need, random, same, shuffle, validateCityGraph } from './city.js';
import { resolveSimultaneousMovement } from './movement.js';
export * from './types.js';
export * from './city.js';
export * from './movement.js';
export const config = { rounds:8, ticks:3, passes:2, market:4 } as const;
export const contractValue = (distance: number) => distance <= 3 ? 3 : distance <= 5 ? 5 : 8;
export const waitProgram = (): Program => ({ commands:['WAIT','WAIT','WAIT'], priority:null });

export function validateProgram(program: Program, passes: number) {
  need(program && Array.isArray(program.commands) && program.commands.length === 3 && program.commands.every(c => commands.includes(c)), 'Choose exactly three valid commands.');
  need(program.priority === null || Number.isInteger(program.priority) && program.priority >= 0 && program.priority <= 2, 'Attach at most one Priority Pass.');
  if (program.priority !== null) need(passes > 0 && program.commands[program.priority] !== 'WAIT', 'A Priority Pass needs an available token and a movement command.');
}
export function generateContracts(game: Game) {
  while (game.contracts.filter(c => c.status === 'AVAILABLE').length < config.market) {
    const pickups = game.city.depots.filter(d => !game.players.some(p => same(p.position,d)) && !game.contracts.some(c => c.status === 'AVAILABLE' && c.pickup === d.id));
    if (!pickups.length) break;
    const pairs = pickups.flatMap(pickup => game.city.depots.filter(d => d.id !== pickup.id).flatMap(destination => {
      const distance = (calculateShortestPath(game.city, pickup, destination)?.length || 0) - 1;
      return distance >= 2 && distance <= 8 ? [{pickup, destination, distance}] : [];
    }));
    if (!pairs.length) break;
    const pair = pairs[Math.floor(random(game) * pairs.length)]!;
    game.contracts.push({ id:`P${++game.serial}`, pickup:pair.pickup.id, destination:pair.destination.id, distance:pair.distance, value:contractValue(pair.distance), status:'AVAILABLE', carrier:null, createdTick:game.history.length, collectedTick:null, deliveredTick:null });
  }
}
export function calculateStandings(players: Player[]): Player[] {
  return [...players].sort((a,b) => b.score-a.score || b.deliveries-a.deliveries || b.scoredDistance-a.scoredDistance || a.seat-b.seat);
}
export function getWinners(players: Player[]): string[] {
  const best = calculateStandings(players)[0]!;
  return players.filter(p => p.score === best.score && p.deliveries === best.deliveries && p.scoredDistance === best.scoredDistance).map(p => p.id);
}
export function createGame(seats: { id: string; name: string }[], seed = 1, pacing: Pacing = 'RELAXED'): Game {
  need(seats.length >= 2 && seats.length <= 5 && seats.every(s => s.id && s.id !== '@system') && new Set(seats.map(s => s.id)).size === seats.length, 'Clockwork Couriers needs 2–5 distinct players.');
  const city = createCity(seed), rng = { rng:seed >>> 0 };
  const garageIndices = seats.length === 2 ? [0,2] : seats.length === 3 ? [0,1,4] : seats.length === 4 ? [0,1,2,3] : [0,1,2,3,4];
  const starts = shuffle(rng, garageIndices.map(i => city.garages[i]!));
  const game: Game = { gameVersion:1, seed, rng:rng.rng, serial:0, revision:0, planningRevision:0, pacing, phase:'PLANNING', round:1, tick:0, city, roadworks:null,
    players:seats.map((s,i) => ({...s, connected:true, robot:`R${i+1}`, seat:i, position:{...starts[i]!}, cargo:null, score:0, deliveries:0, scoredDistance:0, passes:2})), contracts:[], programs:{}, rounds:[], history:[], winners:[], actionLog:[] };
  game.roadworks = chooseRoadworks(city,game,null); generateContracts(game); validateGame(game); return game;
}
function reveal(game: Game) {
  game.rounds.push({ round:game.round, roadworks:game.roadworks, programs:structuredClone(game.programs) });
  game.phase = 'PROGRAM_REVEAL';
}
export function resolvePickupAndDelivery(game: Game, tick: number) {
  const events: Game['history'][number]['parcels'] = [];
  for (const p of [...game.players].sort((a,b) => a.id.localeCompare(b.id))) {
    const cargo = game.contracts.find(c => c.id === p.cargo);
    if (cargo) {
      const depot = game.city.depots.find(d => d.id === cargo.destination)!;
      if (same(p.position,depot)) {
        cargo.status = 'DELIVERED'; cargo.deliveredTick = tick; p.cargo = null;
        p.score += cargo.value; p.deliveries++; p.scoredDistance += cargo.distance;
        events.push({ type:'DELIVERY', player:p.id, contract:cargo.id, points:cargo.value });
      }
    } else {
      const contract = game.contracts.find(c => c.status === 'AVAILABLE' && same(game.city.depots.find(d => d.id === c.pickup)!,p.position));
      if (contract) { contract.status = 'CARRIED'; contract.carrier = p.id; contract.collectedTick = tick; p.cargo = contract.id; events.push({ type:'PICKUP', player:p.id, contract:contract.id, points:0 }); }
    }
  }
  return events;
}
function resolveTick(game: Game) {
  const tick = game.tick, id = `${game.round}.${tick + 1}`;
  need(tick < 3 && !game.history.some(t => t.id === id), 'This tick already resolved.');
  const movements = resolveSimultaneousMovement(game.players.map(p => {
    const program = game.programs[p.id]!; const priority = program.priority === tick;
    if (priority) { need(p.passes > 0, 'Priority Pass already consumed.'); p.passes--; }
    return { id:p.id, position:p.position, command:program.commands[tick]!, priority };
  }),game.city,game.roadworks);
  for (const m of movements) game.players.find(p => p.id === m.player)!.position = {...m.to};
  const parcels = resolvePickupAndDelivery(game,game.history.length + 1);
  game.tick++;
  game.history.push({ id, round:game.round, tick:game.tick, roadworks:game.roadworks, movements, parcels, scores:Object.fromEntries(game.players.map(p => [p.id,p.score])) });
  generateContracts(game);
  if (game.history.length === 24) { game.phase = 'MATCH_OVER'; game.winners = getWinners(game.players); }
  else game.phase = game.tick === 3 ? 'ROUND_RESULTS' : 'TICK_RESOLUTION';
}
export function timeoutAction(game: Pick<Game,'round'|'phase'|'tick'>): Extract<Action,{type:'TIMEOUT'}> {
  return {type:'TIMEOUT', round:game.round, phase:game.phase, tick:game.tick};
}
export function applyAction(original: Game, actor: string, action: Action): Game {
  need(original.phase !== 'MATCH_OVER', 'This match is over.');
  // Settled events are immutable. Copy mutable rules data without recopying the replay.
  const game: Game = { ...structuredClone({...original, city:null, rounds:[], history:[], actionLog:[]}), city:original.city, rounds:[...original.rounds], history:[...original.history], actionLog:[...original.actionLog] };
  if (action.type === 'LOCK_PROGRAM') {
    const p = game.players.find(p => p.id === actor);
    need(p && game.phase === 'PLANNING' && action.round === game.round && !game.programs[actor], 'This program is locked or its planning window has closed.');
    validateProgram(action.program,p.passes); game.programs[actor] = structuredClone(action.program);
    if (game.players.every(p => game.programs[p.id])) reveal(game);
  } else if (action.type === 'TIMEOUT') {
    need(actor === '@system', 'Only the server can advance the clock.');
    need(action.round === game.round && action.phase === game.phase && action.tick === game.tick, 'That clock transition is stale.');
    switch (game.phase) {
      case 'PLANNING': for (const p of game.players) game.programs[p.id] ||= waitProgram(); reveal(game); break;
      case 'PROGRAM_REVEAL': case 'TICK_RESOLUTION': resolveTick(game); break;
      case 'ROUND_RESULTS': game.round++; game.tick = 0; game.programs = {}; game.roadworks = chooseRoadworks(game.city,game,game.roadworks); game.phase = 'PLANNING'; game.planningRevision = game.revision + 1; break;
    }
  } else throw Error('Unknown Clockwork Couriers action.');
  game.revision++; game.actionLog.push({actor,action:structuredClone(action)}); validateGame(game); return game;
}
export function project(game: Game, viewer: string | null = null): View {
  // Explicit allowlist: no RNG, seed, serial, pending programs or action log.
  return structuredClone({ gameVersion:game.gameVersion, revision:game.revision, planningRevision:game.planningRevision, pacing:game.pacing, phase:game.phase, round:game.round, tick:game.tick, maxRounds:8,
    city:game.city, roadworks:game.roadworks, players:game.players, contracts:game.contracts, rounds:game.rounds, history:game.history, winners:game.winners,
    locked:game.players.filter(p => game.programs[p.id]).map(p => p.id), revealed:game.phase === 'PLANNING' ? null : game.programs,
    self:game.players.some(p => p.id === viewer) ? {program:game.programs[viewer!] || null} : null });
}
export function validateGame(game: Game) {
  need(game.gameVersion === 1 && game.players.length >= 2 && game.players.length <= 5, 'Invalid game or seat count.');
  validateCityGraph(game.city);
  need(!game.roadworks || game.city.edges.some(e => e.id === game.roadworks!.id) && isConnected(game.city.edges,game.roadworks), 'Roadworks must preserve connectivity.');
  need(Number.isInteger(game.round) && game.round >= 1 && game.round <= 8 && Number.isInteger(game.tick) && game.tick >= 0 && game.tick <= 3, 'Invalid clock.');
  need(['PLANNING','PROGRAM_REVEAL','TICK_RESOLUTION','ROUND_RESULTS','MATCH_OVER'].includes(game.phase), 'Invalid phase.');
  need(['PLANNING','PROGRAM_REVEAL'].includes(game.phase) ? game.tick === 0 : game.phase === 'TICK_RESOLUTION' ? game.tick === 1 || game.tick === 2 : game.tick === 3, 'Phase/tick mismatch.');
  need(game.phase !== 'ROUND_RESULTS' || game.round < 8, 'The last round must finish the match.');
  need(Number.isInteger(game.revision) && Number.isInteger(game.planningRevision) && game.planningRevision >= 0 && game.planningRevision <= game.revision, 'Invalid planning revision.');
  need(new Set(game.players.map(p => p.id)).size === game.players.length && new Set(game.players.map(p => p.robot)).size === game.players.length, 'Invalid robot identities.');
  need(game.players.every(p => inside(p.position)) && new Set(game.players.map(p => cell(p.position))).size === game.players.length, 'Robots overlap or leave the city.');
  need(new Set(game.contracts.map(c => c.id)).size === game.contracts.length && game.serial === game.contracts.length, 'Duplicate or missing contracts.');
  const available = game.contracts.filter(c => c.status === 'AVAILABLE');
  need(available.length <= 4 && new Set(available.map(c => c.pickup)).size === available.length, 'The market has duplicate pickups or too many parcels.');
  for (const c of game.contracts) {
    const pickup = game.city.depots.find(d => d.id === c.pickup), target = game.city.depots.find(d => d.id === c.destination);
    need(pickup && target && pickup.id !== target.id && c.distance >= 2 && c.distance <= 8 && c.distance === (calculateShortestPath(game.city,pickup,target)?.length || 0)-1 && c.value === contractValue(c.distance), 'Invalid contract route or value.');
    need(['AVAILABLE','CARRIED','DELIVERED'].includes(c.status) && Number.isInteger(c.createdTick) && c.createdTick >= 0 && c.createdTick <= game.history.length, 'Invalid contract lifecycle.');
    if (c.status === 'AVAILABLE') need(c.carrier === null && c.collectedTick === null && c.deliveredTick === null, 'Available parcel has a carrier.');
    else {
      need(game.players.some(p => p.id === c.carrier) && c.collectedTick !== null && c.collectedTick > c.createdTick && c.collectedTick <= game.history.length, 'Parcel has invalid carrier or pickup.');
      if (c.status === 'CARRIED') need(c.deliveredTick === null && game.players.find(p => p.id === c.carrier)!.cargo === c.id, 'Cargo assignment mismatch.');
      else need(c.deliveredTick !== null && c.deliveredTick > c.collectedTick && c.deliveredTick <= game.history.length, 'Delivery timestamp mismatch.');
    }
  }
  for (const p of game.players) {
    const delivered = game.contracts.filter(c => c.status === 'DELIVERED' && c.carrier === p.id);
    need(p.score === delivered.reduce((n,c) => n+c.value,0) && p.deliveries === delivered.length && p.scoredDistance === delivered.reduce((n,c) => n+c.distance,0), 'Delivery score mismatch.');
    const carried = game.contracts.filter(c => c.status === 'CARRIED' && c.carrier === p.id);
    need(carried.length <= 1 && (p.cargo === null ? !carried.length : carried[0]?.id === p.cargo), 'Cargo capacity mismatch.');
    const spent = game.history.flatMap(t => t.movements).filter(m => m.player === p.id && m.priority !== 'NONE').length;
    need(Number.isInteger(p.passes) && p.passes >= 0 && p.passes <= 2 && p.passes === 2-spent, 'Priority Pass conservation failed.');
    const pending = game.programs[p.id];
    if (pending?.priority !== null && pending?.priority !== undefined && pending.priority >= game.tick) need(p.passes > 0, 'A pending command needs an unspent pass.');
  }
  for (const [id,program] of Object.entries(game.programs)) { need(game.players.some(p => p.id === id), 'Unknown program owner.'); validateProgram(program,2); }
  need(game.phase === 'PLANNING' ? game.tick === 0 && game.rounds.length === game.round-1 : game.players.every(p => game.programs[p.id]) && game.rounds.length === game.round, 'Phase/program mismatch.');
  need(game.history.length === (game.round-1)*3 + game.tick && new Set(game.history.map(t => t.id)).size === game.history.length, 'A tick resolved twice or out of order.');
  game.history.forEach((t,i) => need(t.id === `${Math.floor(i/3)+1}.${i%3+1}` && t.movements.length === game.players.length && new Set(t.movements.map(m => cell(m.to))).size === game.players.length, 'Invalid tick history.'));
  need(game.phase !== 'MATCH_OVER' || game.history.length === 24 && JSON.stringify(game.winners) === JSON.stringify(getWinners(game.players)), 'Invalid final standings.');
}
export const serializeGame = (game: Game) => JSON.stringify(game);
export function restoreGame(text: string): Game { const game = JSON.parse(text) as Game; validateGame(game); return game; }
export function replayGame(seats: {id:string;name:string}[], seed: number, actions: Game['actionLog'], pacing: Pacing = 'RELAXED') { return actions.reduce((game,entry) => applyAction(game,entry.actor,entry.action),createGame(seats,seed,pacing)); }
export function contractForPlayer(view: Pick<View,'contracts'>, player: Player): Contract | undefined { return view.contracts.find(c => c.id === player.cargo); }

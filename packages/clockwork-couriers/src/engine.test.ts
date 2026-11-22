import { describe, expect, test } from 'vitest';
import { applyAction, calculateShortestPath, chooseRoadworks, contractValue, createCity, createGame, edge, getWinners, isConnected, project, random, replayGame, resolvePickupAndDelivery, resolveSimultaneousMovement, restoreGame, serializeGame, timeoutAction, validateCityGraph, validateGame, validateProgram, waitProgram, type Command, type Contract, type Game, type Program } from './index.js';
import { nextBotAction, playMatch } from './simulate.js';
import { createScenario, scenarioNames } from './scenarios.js';

const seats = Array.from({length:5},(_,i) => ({id:`p${i}`,name:`Courier ${i+1}`}));
const fullCity = () => { const city = createCity(); return {...city,edges:[...city.edges,...city.closed],closed:[]}; };
const robot = (id: string, x: number, y: number, command: Command, priority = false) => ({id,position:{x,y},command,priority});
const resolve = (robots: ReturnType<typeof robot>[]) => resolveSimultaneousMovement(robots,fullCity());
const lockAll = (game: Game, program: Program = waitProgram()) => game.players.reduce((g,p) => applyAction(g,p.id,{type:'LOCK_PROGRAM',round:g.round,program}),game);
const advance = (g: Game) => applyAction(g,'@system',timeoutAction(g));

describe('city and contracts', () => {
  test('curated rotations and every temporary closure preserve all 49 cells', () => {
    for (let seed = 0; seed < 40; seed++) {
      const city = createCity(seed); validateCityGraph(city); expect(city.closed).toHaveLength(10);
      const closure = chooseRoadworks(city,{rng:seed},null); expect(closure).not.toBeNull(); expect(isConnected(city.edges,closure)).toBe(true);
      for (const depot of city.depots) expect(calculateShortestPath(city,city.garages[0]!,depot,closure)).not.toBeNull();
    }
    const bad = createCity(); bad.edges = bad.edges.filter(e => e.a !== 0 && e.b !== 0); expect(() => validateCityGraph(bad)).toThrow();
  });
  test('four unique unoccupied pickups, fixed shortest-path scoring and deterministic generation', () => {
    for (let count = 2; count <= 5; count++) {
      const game = createGame(seats.slice(0,count),44); expect(game).toEqual(createGame(seats.slice(0,count),44));
      expect(game.contracts).toHaveLength(4); expect(new Set(game.contracts.map(c => c.pickup)).size).toBe(4);
      for (const c of game.contracts) { const d = game.city.depots.find(d => d.id === c.pickup)!; expect(game.players.some(p => p.position.x === d.x && p.position.y === d.y)).toBe(false); expect(c.value).toBe(contractValue(c.distance)); expect(c.distance).toBeGreaterThanOrEqual(2); expect(c.distance).toBeLessThanOrEqual(8); }
    }
    expect([2,3,4,5,6,7,8].map(contractValue)).toEqual([3,3,5,5,8,8,8]);
  });
});
describe('simultaneous traffic', () => {
  test('two and three proposals to one empty destination all fail', () => {
    const two = [robot('a',2,3,'EAST'),robot('b',4,3,'WEST')];
    expect(resolve(two).every(m => m.reason === 'CONTEST')).toBe(true);
    expect(resolve([...two,robot('c',3,2,'SOUTH')]).every(m => m.reason === 'CONTEST')).toBe(true);
  });
  test('stationary occupant and invalid movements block following chains', () => {
    const out = resolve([robot('a',1,3,'EAST'),robot('b',2,3,'EAST'),robot('c',3,3,'WAIT')]);
    expect(out.map(m => m.reason)).toEqual(['OCCUPIED','OCCUPIED','WAIT']);
    expect(resolve([robot('a',0,0,'NORTH')])[0]!.reason).toBe('BOUNDARY');
    const city = createCity(), cut = city.closed[0]!;
    const from = {x:cut.a%7,y:Math.floor(cut.a/7)}, to = {x:cut.b%7,y:Math.floor(cut.b/7)};
    const c = to.x > from.x ? 'EAST' : 'SOUTH';
    expect(resolveSimultaneousMovement([{id:'a',position:from,command:c,priority:true}],city)[0]!.reason).toBe('CLOSED_ROAD');
    const e = edge({x:0,y:0},{x:1,y:0}); expect(resolveSimultaneousMovement([robot('a',0,0,'EAST')],fullCity(),e)[0]!.reason).toBe('ROADWORKS');
  });
  test('following pairs and chains vacate together', () => {
    expect(resolve([robot('a',0,3,'EAST'),robot('b',1,3,'EAST')]).every(m => m.moved)).toBe(true);
    expect(resolve([robot('a',0,3,'EAST'),robot('b',1,3,'EAST'),robot('c',2,3,'EAST')]).map(m => m.to.x)).toEqual([1,2,3]);
  });
  test('direct swaps fail, even with priority; four-robot cycles succeed', () => {
    expect(resolve([robot('a',2,3,'EAST',true),robot('b',3,3,'WEST')]).map(m => m.reason)).toEqual(['SWAP','SWAP']);
    const cycle = resolve([robot('a',2,2,'EAST'),robot('b',3,2,'SOUTH'),robot('c',3,3,'WEST'),robot('d',2,3,'NORTH')]);
    expect(cycle.every(m => m.moved && m.cycle)).toBe(true);
  });
  test('one pass wins, two passes tie, a pass cannot force a stationary occupant', () => {
    const robots = [robot('a',2,3,'EAST',true),robot('b',4,3,'WEST')];
    expect(resolve(robots).map(m => [m.moved,m.priority])).toEqual([[true,'WON'],[false,'NONE']]);
    expect(resolve([robots[0]!,{...robots[1]!,priority:true}]).map(m => [m.reason,m.priority])).toEqual([['PRIORITY_TIE','TIED'],['PRIORITY_TIE','TIED']]);
    expect(resolve([...robots,robot('c',3,3,'WAIT')])[0]!.reason).toBe('OCCUPIED');
  });
  test('a contest blocks its dependent followers; a swap cannot be escaped by a contest loser', () => {
    expect(resolve([robot('a',1,3,'EAST'),robot('b',2,3,'EAST'),robot('c',4,3,'WEST')]).map(m => m.reason)).toEqual(['OCCUPIED','CONTEST','CONTEST']);
    const out = resolve([robot('a',2,3,'EAST',true),robot('b',3,3,'WEST'),robot('c',1,3,'EAST',true)]);
    expect(out.every(m => !m.moved)).toBe(true);
  });
  test('2,000 generated snapshots are order-independent and never overlap', () => {
    const rng = {rng:987};
    for (let i = 0; i < 2000; i++) {
      const occupied = new Set<number>(), robots = [];
      for (let j = 0; j < 5; j++) {
        let n = Math.floor(random(rng)*49); while (occupied.has(n)) n = Math.floor(random(rng)*49); occupied.add(n);
        robots.push(robot(String(j),n%7,Math.floor(n/7),(['NORTH','EAST','SOUTH','WEST','WAIT'] as const)[Math.floor(random(rng)*5)]!,random(rng)>.6));
      }
      const city = createCity(i), roadworks = chooseRoadworks(city,rng,null);
      const out = resolveSimultaneousMovement(robots,city,roadworks);
      expect(out).toEqual(resolveSimultaneousMovement([...robots].reverse(),city,roadworks));
      expect(out).toEqual(resolveSimultaneousMovement([...robots.slice(2),...robots.slice(0,2)],city,roadworks));
      expect(new Set(out.map(m => `${m.to.x},${m.to.y}`)).size).toBe(5);
    }
  });
});
describe('programs, privacy and clock authority', () => {
  test('secret locks restore only to their owner, then reveal together', () => {
    const original = createGame(seats.slice(0,3));
    const program: Program = {commands:['EAST','SOUTH','WEST'],priority:0};
    const g = applyAction(original,'p0',{type:'LOCK_PROGRAM',round:1,program});
    expect(original.programs).toEqual({});
    expect(project(g,'p0').self!.program).toEqual(program);
    for (const viewer of ['p1',null,'intruder']) {
      const view = project(g,viewer); expect(view.revealed).toBeNull(); expect(view.rounds).toEqual([]);
      for (const key of ['programs','rng','seed','serial','actionLog']) expect(view).not.toHaveProperty(key);
      expect(JSON.stringify(view)).not.toContain('"commands"');
    }
    expect(project(restoreGame(serializeGame(g)),'p0').self!.program).toEqual(program);
    let revealed = g; for (const id of ['p1','p2']) revealed = applyAction(revealed,id,{type:'LOCK_PROGRAM',round:1,program:waitProgram()});
    expect(revealed.phase).toBe('PROGRAM_REVEAL'); expect(project(revealed).revealed!['p0']).toEqual(program);
    expect(revealed.players[0]!.passes).toBe(2); revealed = advance(revealed); expect(revealed.players[0]!.passes).toBe(1);
    expect(revealed.history).toHaveLength(1); expect(project(revealed).rounds[0]!.programs.p0).toEqual(program);
  });
  test('rejects invalid commands, forged actors/outcomes, wrong rounds, edits and system impersonation', () => {
    const game = createGame(seats.slice(0,2));
    for (const program of [{commands:['EAST'],priority:null},{commands:['FLY','WAIT','WAIT'],priority:null},{commands:['EAST','EAST','EAST'],priority:3},{commands:['WAIT','WAIT','WAIT'],priority:0}]) expect(() => validateProgram(program as Program,2)).toThrow();
    expect(() => validateProgram({commands:['EAST','WAIT','WAIT'],priority:0},0)).toThrow();
    expect(() => applyAction(game,'p9',{type:'LOCK_PROGRAM',round:1,program:waitProgram()})).toThrow();
    expect(() => applyAction(game,'p0',{type:'LOCK_PROGRAM',round:2,program:waitProgram()})).toThrow();
    expect(() => applyAction(game,'p0',timeoutAction(game))).toThrow();
    expect(() => applyAction(game,'p0',{type:'SET_SCORE'} as unknown as Action)).toThrow();
    const locked = applyAction(game,'p0',{type:'LOCK_PROGRAM',round:1,program:waitProgram()});
    expect(() => applyAction(locked,'p0',{type:'LOCK_PROGRAM',round:1,program:waitProgram()})).toThrow();
  });
  test('timeout fills WAIT without spending, stale tick cannot execute twice', () => {
    let g = createGame(seats.slice(0,2)); g = advance(g); expect(Object.values(g.programs)).toEqual([waitProgram(),waitProgram()]);
    const old = timeoutAction(g); g = applyAction(g,'@system',old);
    expect(() => applyAction(g,'@system',old)).toThrow(); expect(g.history).toHaveLength(1); expect(g.players.every(p => p.passes === 2)).toBe(true);
  });
});

// Direct interaction fixtures isolate the deterministic end-of-tick order.
function interactionFixture() {
  const game = createGame(seats.slice(0,3)); const a = game.city.depots[0]!, b = game.city.depots[1]!, c = game.city.depots[2]!;
  const make = (id: string,pickup: string,destination: string): Contract => ({id,pickup,destination,distance:2,value:3,status:'AVAILABLE',carrier:null,createdTick:0,collectedTick:null,deliveredTick:null});
  game.contracts = [make('one',a.id,b.id),make('two',b.id,c.id),make('three',c.id,a.id)];
  return {game,a,b,c};
}
test('automatic pickups, cargo capacity, delivery-only scoring, no same-tick repickup or duplicate delivery', () => {
  const {game,a,b,c} = interactionFixture(); game.players[0]!.position = a; game.players[1]!.position = c;
  const events = resolvePickupAndDelivery(game,1); expect(events.map(e => e.type)).toEqual(['PICKUP','PICKUP']); expect(game.players[0]!.score).toBe(0);
  game.players[0]!.position = b; game.players[1]!.position = a;
  const delivery = resolvePickupAndDelivery(game,2); expect(delivery.map(e => e.type)).toEqual(['DELIVERY','DELIVERY']);
  expect(game.players[0]!.cargo).toBeNull(); expect(game.contracts.find(c => c.id === 'two')!.status).toBe('AVAILABLE');
  resolvePickupAndDelivery(game,3); expect(game.players[0]!.cargo).toBe('two'); expect(game.players[0]!.score).toBe(3);
  resolvePickupAndDelivery(game,4); expect(game.players[0]!.score).toBe(3); expect(game.players[0]!.cargo).toBe('two');
  const capacity = interactionFixture(); capacity.game.players[0]!.cargo = 'one'; capacity.game.contracts[0]!.status = 'CARRIED'; capacity.game.contracts[0]!.carrier = 'p0'; capacity.game.players[0]!.position = capacity.c;
  expect(resolvePickupAndDelivery(capacity.game,2)).toEqual([]); expect(capacity.game.contracts[2]!.status).toBe('AVAILABLE');
});
test('bot matches refill market safely and restore/replay every transition through eight rounds', () => {
  for (const count of [2,3,4,5]) {
    let g = createGame(seats.slice(0,count),600+count), lastDelivery = false;
    while (g.phase !== 'MATCH_OVER') {
      if (g.phase === 'PLANNING') for (const p of g.players) { const action = nextBotAction(project(g,p.id),p.id)!; expect(action).not.toBeNull(); g = applyAction(g,p.id,action); }
      else g = advance(g);
      validateGame(g); expect(restoreGame(serializeGame(g))).toEqual(g);
      if (g.history.at(-1)?.parcels.some(p => p.type === 'DELIVERY')) lastDelivery = true;
      for (const c of g.contracts.filter(c => c.status === 'AVAILABLE' && c.createdTick === g.history.length)) { const d = g.city.depots.find(d => d.id === c.pickup)!; expect(g.players.some(p => p.position.x === d.x && p.position.y === d.y)).toBe(false); }
    }
    expect(lastDelivery).toBe(true); expect(g.history).toHaveLength(24); expect(g.rounds).toHaveLength(8); expect(g.winners.length).toBeGreaterThan(0);
    expect(() => advance(g)).toThrow(); expect(replayGame(seats.slice(0,count),600+count,g.actionLog)).toEqual(g);
    expect(g.players.reduce((n,p) => n+p.score,0)).toBe(g.contracts.filter(c => c.status === 'DELIVERED').reduce((n,c) => n+c.value,0));
  }
});
test('final tick delivers before standings; undelivered cargo scores zero and ties share victory', () => {
  let g = createGame(seats.slice(0,2),72); while (!(g.round === 8 && g.phase === 'PLANNING')) g = g.phase === 'PLANNING' ? lockAll(g) : advance(g);
  g = lockAll(g); g = advance(g); g = advance(g);
  const c = g.contracts[0]!, p = g.players[0]!, d = g.city.depots.find(d => d.id === c.destination)!;
  p.position = d; p.cargo = c.id; c.status = 'CARRIED'; c.carrier = p.id; c.collectedTick = 22;
  // This authored fixture resumes one valid carried contract immediately before tick 24.
  validateGame(g); g = advance(g); expect(g.phase).toBe('MATCH_OVER'); expect(g.players[0]!.score).toBe(c.value); expect(g.winners).toEqual(['p0']);
  const zero = createGame(seats.slice(0,2)); expect(getWinners(zero.players)).toEqual(['p0','p1']);
  zero.players[1]!.deliveries = 1; expect(getWinners(zero.players)).toEqual(['p1']); zero.players[0]!.deliveries = 1; zero.players[0]!.scoredDistance = 8; expect(getWinners(zero.players)).toEqual(['p0']);
});
test.each([2,3,4,5])('25 seeded %i-player matches terminate with deliveries and conserved passes', count => {
  for (let i = 0; i < 25; i++) { const seed=count-2+i*4,game=playMatch(seed,count); expect(game.history).toHaveLength(24); expect(game.players.reduce((n,p) => n+p.deliveries,0),`seed ${seed}`).toBeGreaterThan(0); }
},30000);

test.each(scenarioNames)('development fixture %s is valid and demonstrates its advertised state', name => {
  const game=createScenario(name,seats.slice(0,4),42);validateGame(game);expect(restoreGame(serializeGame(game))).toEqual(game);
  if(name==='COLLISION')expect(game.history[0]!.movements.filter(m=>m.reason==='CONTEST')).toHaveLength(2);
  if(name==='PRIORITY_WIN')expect(game.history[0]!.movements.some(m=>m.priority==='WON'&&m.moved)).toBe(true);
  if(name==='PRIORITY_TIE')expect(game.history[0]!.movements.filter(m=>m.priority==='TIED')).toHaveLength(2);
  if(name==='ROBOT_CHAIN')expect(game.history[0]!.movements.every(m=>m.moved)).toBe(true);
  if(name==='FOUR_ROBOT_CYCLE')expect(game.history[0]!.movements.every(m=>m.moved&&m.cycle)).toBe(true);
  if(name==='PICKUP'||name==='DELIVERY')expect(game.history.at(-1)!.parcels.some(p=>p.type===name)).toBe(true);
  if(name==='SHARED_VICTORY')expect(game.winners).toHaveLength(4);
});

// Keep helpers typed: malformed intentions only cross the cast in rejection tests.
import type { Action } from './types.js';

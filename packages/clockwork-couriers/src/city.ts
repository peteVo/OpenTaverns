import { commands, type City, type Command, type Coord, type StreetEdge } from './types.js';

export function need(ok: unknown, message: string): asserts ok { if (!ok) throw Error(message); }
export const cell = (p: Coord) => p.y * 7 + p.x;
export const coordinate = (n: number): Coord => ({ x: n % 7, y: Math.floor(n / 7) });
export const same = (a: Coord, b: Coord) => a.x === b.x && a.y === b.y;
export const inside = (p: Coord) => Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.x < 7 && p.y >= 0 && p.y < 7;
export function edge(a: Coord, b: Coord): StreetEdge {
  const [low, high] = [cell(a), cell(b)].sort((a, b) => a - b);
  return { id: `${low}-${high}`, a: low!, b: high! };
}
export function destination(p: Coord, command: Command): Coord {
  return { x: p.x + (command === 'EAST' ? 1 : command === 'WEST' ? -1 : 0), y: p.y + (command === 'SOUTH' ? 1 : command === 'NORTH' ? -1 : 0) };
}
export function random(state: { rng: number }) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let n = state.rng; n = Math.imul(n ^ n >>> 15, n | 1); n ^= n + Math.imul(n ^ n >>> 7, n | 61);
  return ((n ^ n >>> 14) >>> 0) / 4294967296;
}
export function shuffle<T>(state: { rng: number }, values: readonly T[]): T[] {
  const out = [...values];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random(state) * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}
export function getLegalMoves(city: Pick<City, 'edges'>, from: Coord, roadworks: StreetEdge | null = null): Command[] {
  return commands.filter(c => c === 'WAIT' || inside(destination(from, c)) && city.edges.some(e => e.id === edge(from, destination(from, c)).id && e.id !== roadworks?.id));
}
export function calculateShortestPath(city: Pick<City, 'edges'>, from: Coord, to: Coord, roadworks: StreetEdge | null = null): Coord[] | null {
  if (!inside(from) || !inside(to)) return null;
  const parents = new Map<number, number | null>([[cell(from), null]]), queue = [cell(from)];
  const neighbors = Array.from({ length: 49 }, () => [] as number[]);
  for (const e of city.edges) if (e.id !== roadworks?.id) { neighbors[e.a]!.push(e.b); neighbors[e.b]!.push(e.a); }
  for (let i = 0; i < queue.length; i++) {
    const n = queue[i]!;
    if (n === cell(to)) {
      const path = [n]; let p = parents.get(n);
      while (p !== null && p !== undefined) { path.push(p); p = parents.get(p); }
      return path.reverse().map(coordinate);
    }
    for (const next of neighbors[n]!) if (!parents.has(next)) { parents.set(next, n); queue.push(next); }
  }
  return null;
}
export function isConnected(edges: StreetEdge[], closure: StreetEdge | null = null): boolean {
  const seen = new Set([0]), queue = [0];
  const neighbors = Array.from({ length: 49 }, () => [] as number[]);
  for (const e of edges) if (e.id !== closure?.id) { neighbors[e.a]?.push(e.b); neighbors[e.b]?.push(e.a); }
  for (let i = 0; i < queue.length; i++) for (const n of neighbors[queue[i]!]!) if (!seen.has(n)) { seen.add(n); queue.push(n); }
  return seen.size === 49;
}
export function validateCityGraph(city: City) {
  const all = [...city.edges, ...city.closed];
  need(all.length === 84 && new Set(all.map(e => e.id)).size === 84, 'City streets must partition the 84 grid edges.');
  for (const e of all) need(e.a >= 0 && e.b < 49 && e.a < e.b && e.id === edge(coordinate(e.a), coordinate(e.b)).id && Math.abs(coordinate(e.a).x - coordinate(e.b).x) + Math.abs(coordinate(e.a).y - coordinate(e.b).y) === 1, 'Invalid street edge.');
  need(isConnected(city.edges), 'The city must connect all 49 intersections.');
  need(city.depots.length === 12 && city.garages.length === 5 && new Set(city.depots.map(d => d.id)).size === 12, 'Invalid city locations.');
  need(new Set([...city.depots, ...city.garages].map(cell)).size === 17 && [...city.depots, ...city.garages].every(inside), 'Depots and garages must be distinct.');
}
export function createCity(seed = 1): City {
  const turns = (seed >>> 0) % 4;
  const rotate = (point: Coord): Coord => { let p = point; for (let i = 0; i < turns; i++) p = { x: 6 - p.y, y: p.x }; return p; };
  // Five paired interruptions leave alternate routes on both sides of the city.
  const cuts = [[1,1,2,1],[4,5,5,5],[3,0,3,1],[3,5,3,6],[0,3,1,3],[5,3,6,3],[2,2,2,3],[4,3,4,4],[1,4,2,4],[4,2,5,2]];
  const closed = cuts.map(([x,y,a,b]) => edge(rotate({ x:x!, y:y! }), rotate({ x:a!, y:b! })));
  const edges: StreetEdge[] = [];
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) for (const c of ['EAST','SOUTH'] as const) {
    const p = { x, y }, q = destination(p, c), e = edge(p, q);
    if (inside(q) && !closed.some(cut => cut.id === e.id)) edges.push(e);
  }
  const positions = [[1,0],[3,0],[5,0],[0,2],[2,2],[4,2],[6,2],[1,4],[3,3],[5,4],[2,6],[4,6]];
  const names = ['Brass Market','Lantern Workshop','Copper Station','Gearworks','Glasshouse','Paper Mill','Foundry','Riverside Exchange','Clocktower Square','Observatory','Old Arcade','Tram Depot'];
  const city: City = { edges, closed, depots: positions.map(([x,y],i) => ({ ...rotate({ x:x!, y:y! }), id: `D${i + 1}`, name: names[i]!, icon:i })), garages: [[0,0],[6,0],[6,6],[0,6],[3,6]].map(([x,y]) => rotate({ x:x!, y:y! })) };
  validateCityGraph(city); return city;
}
export function chooseRoadworks(city: City, rng: { rng: number }, previous: StreetEdge | null): StreetEdge | null {
  const safe = city.edges.filter(e => e.id !== previous?.id && isConnected(city.edges, e));
  return safe.length ? safe[Math.floor(random(rng) * safe.length)]! : null;
}

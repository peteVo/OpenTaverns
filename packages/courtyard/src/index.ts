export type CellKind = 'stone' | 'blossom' | 'fountain';
export type Rotation = 0 | 1 | 2 | 3;
export type Phase = 'PLAY' | 'GAME_OVER';
export type BotDifficulty = 'casual' | 'standard';
export const GRID_SIZE = 6;
export const MAX_ROUNDS = 6;

export type PolyCell = { x: number; y: number; kind: CellKind };
export type PolyTile = { id: string; name: string; cells: PolyCell[] };

export type Action =
  | { type: 'PLACE_TILE'; revision: number; offerIndex: number; rotation: Rotation; x: number; y: number }
  | { type: 'PEBBLE'; revision: number; x: number; y: number };

export type Player = {
  id: string;
  name: string;
  connected: boolean;
  grid: (CellKind | null)[];
  score: number;
};

export type Game = {
  gameVersion: 1;
  phase: Phase;
  players: Player[];
  active: string | null;
  round: number;
  turnInRound: number;
  revision: number;
  rng: number;
  ring: PolyTile[];
  gardener: number;
  winners: string[];
  lastSummary: string;
};

export type PlayerView = {
  id: string;
  name: string;
  connected: boolean;
  grid: (CellKind | null)[];
  score: number;
};

export type View = {
  gameVersion: 1;
  phase: Phase;
  players: PlayerView[];
  active: string | null;
  round: number;
  maxRounds: number;
  revision: number;
  offers: PolyTile[];
  ringCount: number;
  winners: string[];
  lastSummary: string;
  self: { id: string } | null;
};

const baseTemplates: { name: string; cells: [number, number, CellKind][] }[] = [
  { name: 'Step', cells: [[0, 0, 'stone'], [1, 0, 'blossom']] },
  { name: 'Spring', cells: [[0, 0, 'fountain'], [1, 0, 'stone']] },
  { name: 'Trio Bar', cells: [[0, 0, 'blossom'], [1, 0, 'stone'], [2, 0, 'blossom']] },
  { name: 'Corner', cells: [[0, 0, 'stone'], [1, 0, 'blossom'], [0, 1, 'fountain']] },
  { name: 'Arbor', cells: [[0, 0, 'blossom'], [1, 0, 'blossom'], [0, 1, 'stone']] },
  { name: 'Square', cells: [[0, 0, 'stone'], [1, 0, 'blossom'], [0, 1, 'blossom'], [1, 1, 'fountain']] },
  { name: 'Tee', cells: [[0, 0, 'stone'], [1, 0, 'fountain'], [2, 0, 'stone'], [1, 1, 'blossom']] },
  { name: 'Ell', cells: [[0, 0, 'blossom'], [0, 1, 'blossom'], [0, 2, 'stone'], [1, 2, 'fountain']] },
  { name: 'Zig', cells: [[0, 0, 'blossom'], [1, 0, 'stone'], [1, 1, 'blossom'], [2, 1, 'stone']] },
  { name: 'Arch', cells: [[0, 0, 'stone'], [1, 0, 'blossom'], [2, 0, 'stone'], [0, 1, 'blossom'], [2, 1, 'fountain']] },
  { name: 'Path', cells: [[0, 0, 'stone'], [1, 0, 'stone'], [2, 0, 'stone'], [3, 0, 'blossom']] },
  { name: 'Bloom', cells: [[1, 0, 'blossom'], [0, 1, 'blossom'], [1, 1, 'fountain'], [2, 1, 'blossom'], [1, 2, 'stone']] },
];

function need(cond: unknown, msg: string): asserts cond {
  if (!cond) throw Error(msg);
}

function nextRand(state: number): [number, number] {
  const s = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 0x100000000, s];
}

function makeBatch(rng: number, batchNo: number): [PolyTile[], number] {
  const list: PolyTile[] = baseTemplates.map((tpl, i) => ({
    id: `t${batchNo}-${i}`,
    name: tpl.name,
    cells: tpl.cells.map(([x, y, kind]) => ({ x, y, kind })),
  }));
  let s = rng;
  for (let i = list.length - 1; i > 0; i--) {
    const [r, ns] = nextRand(s);
    s = ns;
    const j = Math.floor(r * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return [list, s];
}

export function rotateShape(cells: readonly PolyCell[], rotation: Rotation): PolyCell[] {
  const rotated = cells.map(c => {
    if (rotation === 0) return { ...c };
    if (rotation === 1) return { x: -c.y, y: c.x, kind: c.kind };
    if (rotation === 2) return { x: -c.x, y: -c.y, kind: c.kind };
    return { x: c.y, y: -c.x, kind: c.kind };
  });
  const minX = Math.min(...rotated.map(c => c.x));
  const minY = Math.min(...rotated.map(c => c.y));
  return rotated.map(c => ({ x: c.x - minX, y: c.y - minY, kind: c.kind }));
}

export function canPlaceTile(grid: readonly (CellKind | null)[], tile: PolyTile, rotation: Rotation, x: number, y: number): boolean {
  const shape = rotateShape(tile.cells, rotation);
  for (const c of shape) {
    const gx = x + c.x;
    const gy = y + c.y;
    if (gx < 0 || gy < 0 || gx >= GRID_SIZE || gy >= GRID_SIZE) return false;
    if (grid[gy * GRID_SIZE + gx] !== null) return false;
  }
  return true;
}

export function scoreGrid(grid: readonly (CellKind | null)[]): number {
  let pts = 0;
  // Completed rows & cols (+4 each)
  for (let r = 0; r < GRID_SIZE; r++) {
    let full = true;
    for (let c = 0; c < GRID_SIZE; c++) if (grid[r * GRID_SIZE + c] === null) { full = false; break; }
    if (full) pts += 4;
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    let full = true;
    for (let r = 0; r < GRID_SIZE; r++) if (grid[r * GRID_SIZE + c] === null) { full = false; break; }
    if (full) pts += 4;
  }
  // Empty cells (-1 each)
  for (let i = 0; i < grid.length; i++) if (grid[i] === null) pts -= 1;
  // Fountains adjacent to blossom (+3 each)
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (grid[y * GRID_SIZE + x] !== 'fountain') continue;
      if (dirs.some(([dx, dy]) => {
        const nx = x + dx!; const ny = y + dy!;
        return nx >= 0 && ny >= 0 && nx < GRID_SIZE && ny < GRID_SIZE && grid[ny * GRID_SIZE + nx] === 'blossom';
      })) pts += 3;
    }
  }
  // Largest contiguous blossom cluster (+2 per cell)
  const seen = new Uint8Array(grid.length);
  let bestCluster = 0;
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const idx = y * GRID_SIZE + x;
      if (grid[idx] !== 'blossom' || seen[idx]) continue;
      let size = 0;
      const stack = [[x, y]];
      seen[idx] = 1;
      while (stack.length > 0) {
        const [cx, cy] = stack.pop()!;
        size++;
        for (const [dx, dy] of dirs) {
          const nx = cx! + dx!; const ny = cy! + dy!;
          if (nx < 0 || ny < 0 || nx >= GRID_SIZE || ny >= GRID_SIZE) continue;
          const nIdx = ny * GRID_SIZE + nx;
          if (!seen[nIdx] && grid[nIdx] === 'blossom') { seen[nIdx] = 1; stack.push([nx, ny]); }
        }
      }
      if (size > bestCluster) bestCluster = size;
    }
  }
  return pts + bestCluster * 2;
}

function getOffers(g: Pick<Game, 'ring' | 'gardener'>): PolyTile[] {
  const count = Math.min(3, g.ring.length);
  return Array.from({ length: count }, (_, i) => g.ring[(g.gardener + i) % g.ring.length]!);
}

export function createGame(seats: { id: string; name: string }[], seed: number): Game {
  need(seats.length >= 1 && seats.length <= 5 && new Set(seats.map(s => s.id)).size === seats.length, 'Courtyard needs 1–5 distinct players.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const [ring, rng] = makeBatch((seed || 1) >>> 0, 1);
  const emptyGrid = () => Array<CellKind | null>(GRID_SIZE * GRID_SIZE).fill(null);
  const players: Player[] = seats.map(s => ({ id: s.id, name: s.name, connected: true, grid: emptyGrid(), score: scoreGrid(emptyGrid()) }));
  const game: Game = {
    gameVersion: 1,
    phase: 'PLAY',
    players,
    active: players[0]!.id,
    round: 1,
    turnInRound: 0,
    revision: 0,
    rng,
    ring,
    gardener: 0,
    winners: [],
    lastSummary: `${players[0]!.name} selects the first garden tile.`,
  };
  validateGame(game);
  return game;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1 && g.players.length >= 1 && g.players.length <= 5, 'Invalid Courtyard game.');
  need(g.phase === 'PLAY' || g.phase === 'GAME_OVER', 'Invalid Courtyard phase.');
  for (const p of g.players) need(p.grid.length === GRID_SIZE * GRID_SIZE, 'Invalid courtyard grid.');
}

export function applyAction(before: Game, actorId: string, action: Action): Game {
  need(before.phase !== 'GAME_OVER', 'The match is over.');
  need(action.revision === before.revision, 'The table changed. Review the latest state.');
  need(before.active === actorId, 'Wait for your turn.');
  const g = structuredClone(before);
  const p = g.players.find(pl => pl.id === actorId)!;

  if (action.type === 'PLACE_TILE') {
    const offers = getOffers(g);
    need(Number.isInteger(action.offerIndex) && action.offerIndex >= 0 && action.offerIndex < offers.length, 'Choose one of the 3 offered tiles.');
    need([0, 1, 2, 3].includes(action.rotation), 'Invalid rotation.');
    const tile = offers[action.offerIndex]!;
    need(canPlaceTile(p.grid, tile, action.rotation, action.x, action.y), 'That tile overlaps or leaves your courtyard.');
    for (const c of rotateShape(tile.cells, action.rotation)) {
      p.grid[(action.y + c.y) * GRID_SIZE + (action.x + c.x)] = c.kind;
    }
    const ringIdx = (g.gardener + action.offerIndex) % g.ring.length;
    g.ring.splice(ringIdx, 1);
    if (g.ring.length < 3) {
      const [more, nr] = makeBatch(g.rng, g.revision + 2);
      g.rng = nr;
      g.ring.push(...more);
    }
    g.gardener = ringIdx % g.ring.length;
    p.score = scoreGrid(p.grid);
    g.lastSummary = `${p.name} placed ${tile.name}.`;
  } else if (action.type === 'PEBBLE') {
    need(Number.isInteger(action.x) && Number.isInteger(action.y) && action.x >= 0 && action.y >= 0 && action.x < GRID_SIZE && action.y < GRID_SIZE, 'Invalid courtyard cell.');
    const idx = action.y * GRID_SIZE + action.x;
    need(p.grid[idx] === null, 'Cell is already filled.');
    p.grid[idx] = 'stone';
    p.score = scoreGrid(p.grid);
    g.lastSummary = `${p.name} filled a cell with a stone pebble.`;
  } else {
    throw Error('Invalid Courtyard action.');
  }

  g.turnInRound++;
  if (g.turnInRound >= g.players.length) {
    g.turnInRound = 0;
    if (g.round >= MAX_ROUNDS) {
      g.phase = 'GAME_OVER';
      g.active = null;
      const best = Math.max(...g.players.map(pl => pl.score));
      g.winners = g.players.filter(pl => pl.score === best).map(pl => pl.id);
      g.lastSummary = 'Final gardens scored!';
      g.revision++;
      return g;
    }
    g.round++;
  }
  const nextIdx = (g.players.findIndex(pl => pl.id === p.id) + 1) % g.players.length;
  g.active = g.players[nextIdx]!.id;
  g.revision++;
  return g;
}

export function project(g: Game, viewerId?: string | null): View {
  const selfP = g.players.find(p => p.id === viewerId);
  return {
    gameVersion: g.gameVersion,
    phase: g.phase,
    players: g.players.map(p => ({ id: p.id, name: p.name, connected: p.connected, grid: [...p.grid], score: p.score })),
    active: g.active,
    round: g.round,
    maxRounds: MAX_ROUNDS,
    revision: g.revision,
    offers: getOffers(g),
    ringCount: g.ring.length,
    winners: [...g.winners],
    lastSummary: g.lastSummary,
    self: selfP ? { id: selfP.id } : null,
  };
}

export function nextBotAction(v: View, difficulty: BotDifficulty = 'standard'): Action | null {
  if (v.phase !== 'PLAY' || !v.self || v.active !== v.self.id) return null;
  const me = v.players.find(p => p.id === v.self!.id)!;
  let bestAction: Action | null = null;
  let bestScore = -Infinity;
  for (let i = 0; i < v.offers.length; i++) {
    const tile = v.offers[i]!;
    for (const rot of [0, 1, 2, 3] as Rotation[]) {
      const shape = rotateShape(tile.cells, rot);
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          if (!canPlaceTile(me.grid, tile, rot, x, y)) continue;
          const copy = [...me.grid];
          for (const c of shape) copy[(y + c.y) * GRID_SIZE + (x + c.x)] = c.kind;
          const sc = scoreGrid(copy);
          if (difficulty === 'casual') return { type: 'PLACE_TILE', revision: v.revision, offerIndex: i, rotation: rot, x, y };
          if (sc > bestScore) { bestScore = sc; bestAction = { type: 'PLACE_TILE', revision: v.revision, offerIndex: i, rotation: rot, x, y }; }
        }
      }
    }
  }
  if (bestAction) return bestAction;
  const empty = me.grid.findIndex(c => c === null);
  return empty >= 0 ? { type: 'PEBBLE', revision: v.revision, x: empty % GRID_SIZE, y: Math.floor(empty / GRID_SIZE) } : null;
}

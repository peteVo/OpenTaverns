export const terrains = ['forest', 'river', 'ridge', 'village'] as const;
export type Terrain = typeof terrains[number];
export const charters = ['corner-forest', 'center-village', 'ridge-line', 'river-span'] as const;
export type Charter = typeof charters[number];
export const gridSize = 4;
export const maxRounds = 8;

export type CellPos = { row: number; col: number };
export type Grid = (Terrain | null)[][];
export type Seat = { id: string; name: string };
export type Player = Seat & {
  connected: boolean;
  grid: Grid;
  pending: CellPos | null;
  score: number;
};

export type Action = { type: 'MARK'; row: number; col: number; revision: number };

export type Game = {
  gameVersion: 1;
  seed: number;
  rng: number;
  phase: 'MARK' | 'GAME_OVER';
  revision: number;
  stepRevision: number;
  round: number;
  deck: Terrain[];
  currentTerrain: Terrain;
  activeCharters: [Charter, Charter];
  players: Player[];
  winners: string[];
  lastSummary: string;
};

export type PublicPlayer = Seat & {
  connected: boolean;
  grid: Grid;
  locked: boolean;
  score: number;
};

export type View = {
  gameVersion: 1;
  phase: Game['phase'];
  revision: number;
  stepRevision: number;
  round: number;
  maxRounds: number;
  currentTerrain: Terrain;
  activeCharters: [Charter, Charter];
  players: PublicPlayer[];
  self: { id: string; pending: CellPos | null; legal: CellPos[] } | null;
  winners: string[];
  lastSummary: string;
};

function need(ok: unknown, msg: string): asserts ok {
  if (!ok) throw new Error(msg);
}

function rand(g: Game): number {
  g.rng = (g.rng + 0x6d2b79f5) >>> 0;
  let n = g.rng;
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}

function shuffle<T>(g: Game, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand(g) * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

function emptyGrid(): Grid {
  return Array.from({ length: gridSize }, () => Array.from({ length: gridSize }, () => null));
}

export function scoreSheet(grid: Grid, activeCharters: readonly Charter[]): number {
  const seen = Array.from({ length: gridSize }, () => Array<boolean>(gridSize).fill(false));
  let score = 0;

  // Contiguous orthogonal regions of size 2+
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const t = grid[r]![c];
      if (!t || seen[r]![c]) continue;
      const queue: CellPos[] = [{ row: r, col: c }];
      seen[r]![c] = true;
      let size = 0;
      while (queue.length) {
        const cur = queue.pop()!;
        size++;
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nr = cur.row + dr;
          const nc = cur.col + dc;
          if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && !seen[nr]![nc] && grid[nr]![nc] === t) {
            seen[nr]![nc] = true;
            queue.push({ row: nr, col: nc });
          }
        }
      }
      if (size >= 2) score += size * 2;
    }
  }

  // Row and column diversity bonus (+3 for all 4 distinct terrains)
  for (let i = 0; i < gridSize; i++) {
    const rowSet = new Set(grid[i]!.filter((x): x is Terrain => x !== null));
    if (rowSet.size === 4) score += 3;
    const colSet = new Set<Terrain>();
    for (let r = 0; r < gridSize; r++) {
      const v = grid[r]![i];
      if (v) colSet.add(v);
    }
    if (colSet.size === 4) score += 3;
  }

  // Public charters (+4 each)
  for (const ch of activeCharters) {
    if (ch === 'corner-forest' && [grid[0]![0], grid[0]![3], grid[3]![0], grid[3]![3]].includes('forest')) score += 4;
    if (ch === 'center-village' && [grid[1]![1], grid[1]![2], grid[2]![1], grid[2]![2]].includes('village')) score += 4;
    if (ch === 'ridge-line') {
      const hasRow = grid.some(row => row.filter(t => t === 'ridge').length >= 2);
      const hasCol = [0, 1, 2, 3].some(c => [0, 1, 2, 3].filter(r => grid[r]![c] === 'ridge').length >= 2);
      if (hasRow || hasCol) score += 4;
    }
    if (ch === 'river-span') {
      const topBottom = grid[0]!.includes('river') && grid[3]!.includes('river');
      const leftRight = grid.some(r => r[0] === 'river') && grid.some(r => r[3] === 'river');
      if (topBottom || leftRight) score += 4;
    }
  }

  return score;
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length >= 1 && seats.length <= 8 && new Set(seats.map(s => s.id)).size === seats.length, 'Ink & Ridge needs 1–8 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const g: Game = {
    gameVersion: 1,
    seed,
    rng: seed,
    phase: 'MARK',
    revision: 0,
    stepRevision: 0,
    round: 1,
    deck: [],
    currentTerrain: 'forest',
    activeCharters: ['corner-forest', 'center-village'],
    players: seats.map(s => ({ id: s.id, name: s.name, connected: true, grid: emptyGrid(), pending: null, score: 0 })),
    winners: [],
    lastSummary: 'Round 1 begins — mark a matching terrain on your survey sheet.',
  };
  g.deck = shuffle(g, [...terrains, ...terrains]);
  g.currentTerrain = g.deck.pop()!;
  const picked = shuffle(g, [...charters]).slice(0, 2);
  g.activeCharters = [picked[0]!, picked[1]!];
  validateGame(g);
  return g;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1, 'Unsupported game version.');
  need(g.players.length >= 1 && g.players.length <= 8, 'Invalid player count.');
  need(g.round >= 1 && g.round <= maxRounds, 'Invalid round.');
  for (const p of g.players) {
    need(p.grid.length === gridSize && p.grid.every(r => r.length === gridSize), 'Invalid grid shape.');
    if (p.pending) {
      need(p.pending.row >= 0 && p.pending.row < gridSize && p.pending.col >= 0 && p.pending.col < gridSize, 'Pending cell out of bounds.');
      need(p.grid[p.pending.row]![p.pending.col] === null, 'Pending cell already occupied.');
    }
  }
}

export function legalCells(grid: Grid): CellPos[] {
  const out: CellPos[] = [];
  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      if (grid[row]![col] === null) out.push({ row, col });
    }
  }
  return out;
}

export function project(g: Game, viewerId: string | null): View {
  const viewer = viewerId ? g.players.find(p => p.id === viewerId) : null;
  return {
    gameVersion: 1,
    phase: g.phase,
    revision: g.revision,
    stepRevision: g.stepRevision,
    round: g.round,
    maxRounds,
    currentTerrain: g.currentTerrain,
    activeCharters: [...g.activeCharters] as [Charter, Charter],
    players: g.players.map(({ id, name, connected, grid, pending, score }) => ({
      id,
      name,
      connected,
      grid: grid.map(r => [...r]),
      locked: pending !== null,
      score,
    })),
    self: viewer ? {
      id: viewer.id,
      pending: viewer.pending ? { ...viewer.pending } : null,
      legal: g.phase === 'MARK' && viewer.pending === null ? legalCells(viewer.grid) : [],
    } : null,
    winners: [...g.winners],
    lastSummary: g.lastSummary,
  };
}

export function applyAction(original: Game, actorId: string, action: Action): Game {
  need(original.phase === 'MARK', 'Match is over.');
  need(action.revision >= original.stepRevision && action.revision <= original.revision, 'Stale round revision.');
  const g = structuredClone(original);
  const p = g.players.find(x => x.id === actorId);
  need(p && p.pending === null, 'Already locked or invalid seat.');
  need(Number.isInteger(action.row) && action.row >= 0 && action.row < gridSize && Number.isInteger(action.col) && action.col >= 0 && action.col < gridSize, 'Cell out of bounds.');
  need(p.grid[action.row]![action.col] === null, 'Cell already marked.');

  p.pending = { row: action.row, col: action.col };
  g.revision++;

  if (g.players.every(pl => pl.pending !== null)) {
    for (const pl of g.players) {
      const pos = pl.pending!;
      pl.grid[pos.row]![pos.col] = g.currentTerrain;
      pl.pending = null;
      pl.score = scoreSheet(pl.grid, g.activeCharters);
    }
    if (g.round >= maxRounds) {
      g.phase = 'GAME_OVER';
      const top = Math.max(...g.players.map(pl => pl.score));
      g.winners = g.players.filter(pl => pl.score === top).map(pl => pl.id);
      g.lastSummary = `Survey complete! Highest score: ${top}.`;
    } else {
      g.round++;
      g.stepRevision = g.revision;
      g.currentTerrain = g.deck.pop()!;
      g.lastSummary = `Round ${g.round}: draw ${g.currentTerrain} on an empty cell.`;
    }
  }
  validateGame(g);
  return g;
}

export function nextBotAction(view: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  if (view.phase !== 'MARK' || !view.self || view.self.pending !== null || !view.self.legal.length) return null;
  if (difficulty === 'casual') {
    const pos = view.self.legal[0]!;
    return { type: 'MARK', row: pos.row, col: pos.col, revision: view.stepRevision };
  }
  const own = view.players.find(p => p.id === view.self!.id)!;
  let best = view.self.legal[0]!;
  let bestScore = -1;
  for (const pos of view.self.legal) {
    const trial = own.grid.map(r => [...r]);
    trial[pos.row]![pos.col] = view.currentTerrain;
    const s = scoreSheet(trial, view.activeCharters);
    if (s > bestScore) { bestScore = s; best = pos; }
  }
  return { type: 'MARK', row: best.row, col: best.col, revision: view.stepRevision };
}

export function serializeGame(g: Game): string {
  return JSON.stringify(g);
}

export function restoreGame(raw: string): Game {
  const parsed = JSON.parse(raw) as Game;
  validateGame(parsed);
  return parsed;
}

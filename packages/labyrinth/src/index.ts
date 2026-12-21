export const boardSize = 5;
export const maxRounds = 16;
export const movableIndices = [1, 3] as const;
export const relicIds = [
  'compass', 'lantern', 'key', 'quill', 'bell', 'coin',
  'ring', 'shell', 'crown', 'flask', 'feather', 'seal',
] as const;
export type RelicId = typeof relicIds[number];
export type Shape = 'I' | 'L' | 'T';
export type Orientation = 0 | 1 | 2 | 3;
export type Axis = 'row' | 'col';
export type ShiftDir = 1 | -1;
export type Seat = { id: string; name: string };
export type Pos = { row: number; col: number };
export type Tile = { id: string; shape: Shape; orientation: Orientation; relic: RelicId | null };
export type LastShift = { axis: Axis; index: 1 | 3; dir: ShiftDir };
export type Player = Seat & {
  connected: boolean;
  pos: Pos;
  targets: RelicId[];
  collected: RelicId[];
};
export type Action = (
  | { type: 'SHIFT'; axis: Axis; index: 1 | 3; dir: ShiftDir; orientation: Orientation }
  | { type: 'MOVE'; row: number; col: number }
) & { revision: number };

export type Game = {
  gameVersion: 1;
  seed: number;
  rng: number;
  phase: 'SHIFT' | 'MOVE' | 'GAME_OVER';
  active: string | null;
  revision: number;
  turn: number;
  startingSeat: number;
  board: Tile[][];
  spare: Tile;
  lastShift: LastShift | null;
  players: Player[];
  winners: string[];
};

const baseOpenings: Record<Shape, [boolean, boolean, boolean, boolean]> = {
  // [N, E, S, W]
  I: [true, false, true, false],
  L: [true, true, false, false],
  T: [true, true, false, true],
};

export function tileOpenings(shape: Shape, orientation: Orientation) {
  const b = baseOpenings[shape];
  return {
    n: b[(4 - orientation) % 4]!,
    e: b[(5 - orientation) % 4]!,
    s: b[(6 - orientation) % 4]!,
    w: b[(7 - orientation) % 4]!,
  };
}

function need(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}

function rand(g: Game) {
  g.rng = (g.rng + 0x6d2b79f5) >>> 0;
  let n = g.rng;
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}

function shuffle<T>(g: Game, list: T[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand(g) * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

const corners: { row: number; col: number; orientation: Orientation }[] = [
  { row: 0, col: 0, orientation: 1 },
  { row: 4, col: 4, orientation: 3 },
  { row: 0, col: 4, orientation: 2 },
  { row: 4, col: 0, orientation: 0 },
];
const isCorner = (r: number, c: number) => (r === 0 || r === 4) && (c === 0 || c === 4);

export function reachableCells(board: Tile[][], start: Pos): Pos[] {
  const visited = new Set<string>([`${start.row},${start.col}`]);
  const queue: Pos[] = [start];
  const dirs: { dr: number; dc: number; from: 'n' | 'e' | 's' | 'w'; to: 'n' | 'e' | 's' | 'w' }[] = [
    { dr: -1, dc: 0, from: 'n', to: 's' },
    { dr: 0, dc: 1, from: 'e', to: 'w' },
    { dr: 1, dc: 0, from: 's', to: 'n' },
    { dr: 0, dc: -1, from: 'w', to: 'e' },
  ];
  while (queue.length) {
    const curr = queue.shift()!;
    const here = tileOpenings(board[curr.row]![curr.col]!.shape, board[curr.row]![curr.col]!.orientation);
    for (const d of dirs) {
      const nr = curr.row + d.dr;
      const nc = curr.col + d.dc;
      if (nr < 0 || nr >= boardSize || nc < 0 || nc >= boardSize) continue;
      const key = `${nr},${nc}`;
      if (visited.has(key)) continue;
      const next = tileOpenings(board[nr]![nc]!.shape, board[nr]![nc]!.orientation);
      if (here[d.from] && next[d.to]) {
        visited.add(key);
        queue.push({ row: nr, col: nc });
      }
    }
  }
  return [...visited].map(k => {
    const [row, col] = k.split(',').map(Number);
    return { row: row!, col: col! };
  });
}

function isReverseShift(last: LastShift | null, axis: Axis, index: 1 | 3, dir: ShiftDir): boolean {
  return !!last && last.axis === axis && last.index === index && last.dir === -dir;
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length >= 2 && seats.length <= 4 && new Set(seats.map(s => s.id)).size === seats.length && seats.every(s => s.id.length > 0 && s.name.length > 0), 'Labyrinth needs 2–4 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const g: Game = {
    gameVersion: 1,
    seed,
    rng: seed,
    phase: 'SHIFT',
    active: null,
    revision: 0,
    turn: 0,
    startingSeat: 0,
    board: Array.from({ length: boardSize }, () => [] as Tile[]),
    spare: { id: 't25', shape: 'L', orientation: 0, relic: null },
    lastShift: null,
    players: [],
    winners: [],
  };

  // 4 fixed corner L tiles + 22 movable tiles (6 I, 8 L, 8 T) = 26 tiles total.
  let idSeq = 0;
  const movablePool: Tile[] = [
    ...Array.from({ length: 6 }, (): Tile => ({ id: `t${idSeq++}`, shape: 'I', orientation: Math.floor(rand(g) * 4) as Orientation, relic: null })),
    ...Array.from({ length: 8 }, (): Tile => ({ id: `t${idSeq++}`, shape: 'L', orientation: Math.floor(rand(g) * 4) as Orientation, relic: null })),
    ...Array.from({ length: 8 }, (): Tile => ({ id: `t${idSeq++}`, shape: 'T', orientation: Math.floor(rand(g) * 4) as Orientation, relic: null })),
  ];
  const relics = shuffle(g, [...relicIds]);
  for (let i = 0; i < relics.length; i++) movablePool[i]!.relic = relics[i]!;
  shuffle(g, movablePool);

  for (let r = 0; r < boardSize; r++) {
    for (let c = 0; c < boardSize; c++) {
      const corner = corners.find(k => k.row === r && k.col === c);
      if (corner) {
        g.board[r]!.push({ id: `t${idSeq++}`, shape: 'L', orientation: corner.orientation, relic: null });
      } else {
        g.board[r]!.push(movablePool.pop()!);
      }
    }
  }
  g.spare = movablePool.pop()!;

  const deckRelics = shuffle(g, [...relicIds]);
  g.players = seats.map((s, idx) => ({
    ...s,
    connected: true,
    pos: { row: corners[idx]!.row, col: corners[idx]!.col },
    targets: deckRelics.slice(idx * 3, idx * 3 + 3),
    collected: [],
  }));
  g.startingSeat = Math.floor(rand(g) * seats.length);
  g.active = g.players[g.startingSeat]!.id;
  validateGame(g);
  return g;
}

function applyShiftInPlace(g: Game, axis: Axis, index: 1 | 3, dir: ShiftDir, orientation: Orientation) {
  const inserted: Tile = { ...g.spare, orientation };
  if (axis === 'row') {
    if (dir === 1) {
      g.spare = g.board[index]![boardSize - 1]!;
      for (let c = boardSize - 1; c > 0; c--) g.board[index]![c] = g.board[index]![c - 1]!;
      g.board[index]![0] = inserted;
    } else {
      g.spare = g.board[index]![0]!;
      for (let c = 0; c < boardSize - 1; c++) g.board[index]![c] = g.board[index]![c + 1]!;
      g.board[index]![boardSize - 1] = inserted;
    }
    for (const p of g.players) {
      if (p.pos.row === index) p.pos.col = (p.pos.col + dir + boardSize) % boardSize;
    }
  } else {
    if (dir === 1) {
      g.spare = g.board[boardSize - 1]![index]!;
      for (let r = boardSize - 1; r > 0; r--) g.board[r]![index] = g.board[r - 1]![index]!;
      g.board[0]![index] = inserted;
    } else {
      g.spare = g.board[0]![index]!;
      for (let r = 0; r < boardSize - 1; r++) g.board[r]![index] = g.board[r + 1]![index]!;
      g.board[boardSize - 1]![index] = inserted;
    }
    for (const p of g.players) {
      if (p.pos.col === index) p.pos.row = (p.pos.row + dir + boardSize) % boardSize;
    }
  }
  g.lastShift = { axis, index, dir };
}

function legal(g: Game, p: Player): Action[] {
  if (g.phase === 'GAME_OVER' || g.active !== p.id) return [];
  const revision = g.revision;
  if (g.phase === 'SHIFT') {
    const actions: Action[] = [];
    for (const axis of ['row', 'col'] as const) {
      for (const index of movableIndices) {
        for (const dir of [1, -1] as const) {
          if (isReverseShift(g.lastShift, axis, index, dir)) continue;
          for (const orientation of [0, 1, 2, 3] as const) {
            actions.push({ type: 'SHIFT', axis, index, dir, orientation, revision });
          }
        }
      }
    }
    return actions;
  }
  return reachableCells(g.board, p.pos).map(pos => ({ type: 'MOVE' as const, row: pos.row, col: pos.col, revision }));
}

export function applyAction(original: Game, actor: string, action: Action): Game {
  const old = original.players.find(p => p.id === actor);
  need(old && original.phase !== 'GAME_OVER' && original.active === actor && action.revision === original.revision, 'Stale or unavailable turn.');
  const g = structuredClone(original);
  const p = g.players.find(s => s.id === actor)!;

  if (action.type === 'SHIFT') {
    need(g.phase === 'SHIFT', 'Move your pawn now.');
    need((action.axis === 'row' || action.axis === 'col') && (action.index === 1 || action.index === 3) && (action.dir === 1 || action.dir === -1), 'Invalid lane shift.');
    need([0, 1, 2, 3].includes(action.orientation), 'Invalid tile orientation.');
    need(!isReverseShift(g.lastShift, action.axis, action.index, action.dir), 'Cannot immediately reverse the last shift.');
    applyShiftInPlace(g, action.axis, action.index, action.dir, action.orientation);
    g.phase = 'MOVE';
    g.revision++;
  } else if (action.type === 'MOVE') {
    need(g.phase === 'MOVE', 'Shift a corridor lane first.');
    const reachable = reachableCells(g.board, p.pos);
    need(reachable.some(c => c.row === action.row && c.col === action.col), 'That room is not connected to your pawn.');
    p.pos = { row: action.row, col: action.col };
    const nextTarget = p.targets[p.collected.length];
    if (nextTarget && g.board[p.pos.row]![p.pos.col]!.relic === nextTarget) {
      p.collected.push(nextTarget);
      g.board[p.pos.row]![p.pos.col]!.relic = null;
    }
    g.turn++;
    g.revision++;
    const finished = p.collected.length === p.targets.length || g.turn >= maxRounds * g.players.length;
    if (finished) {
      g.phase = 'GAME_OVER';
      g.active = null;
      const top = Math.max(...g.players.map(pl => pl.collected.length));
      g.winners = g.players.filter(pl => pl.collected.length === top).map(pl => pl.id);
    } else {
      g.phase = 'SHIFT';
      g.active = g.players[(g.startingSeat + g.turn) % g.players.length]!.id;
    }
  } else {
    throw Error('Unknown Labyrinth action.');
  }
  validateGame(g);
  return g;
}

export function project(g: Game, viewer?: string | null) {
  const own = g.players.find(p => p.id === viewer);
  return {
    gameVersion: g.gameVersion,
    phase: g.phase,
    active: g.active,
    revision: g.revision,
    round: Math.min(maxRounds, 1 + Math.floor(g.turn / g.players.length)),
    maxRounds,
    board: g.board.map(row => row.map(t => ({ ...t }))),
    spare: { ...g.spare },
    lastShift: g.lastShift ? { ...g.lastShift } : null,
    winners: [...g.winners],
    players: g.players.map(p => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
      pos: { ...p.pos },
      collected: [...p.collected],
      remainingCount: p.targets.length - p.collected.length,
    })),
    self: own ? {
      id: own.id,
      currentTarget: own.targets[own.collected.length] ?? null,
      targets: [...own.targets],
      legal: legal(g, own),
    } : null,
  };
}
export type View = ReturnType<typeof project>;

export function validateGame(g: Game) {
  const n = g.players.length;
  need(g.gameVersion === 1 && n >= 2 && n <= 4 && new Set(g.players.map(p => p.id)).size === n, 'Invalid seats.');
  need(g.board.length === boardSize && g.board.every(r => r.length === boardSize), 'Invalid board size.');
  need(Number.isSafeInteger(g.revision) && g.revision >= 0 && Number.isSafeInteger(g.turn) && g.turn <= maxRounds * n, 'Invalid counters.');
  for (const c of corners) {
    const t = g.board[c.row]![c.col]!;
    need(t.shape === 'L' && t.orientation === c.orientation && t.relic === null, 'Fixed corner mutated.');
  }
  const tileSeen = new Set<string>();
  const relicSeen = new Set<RelicId>();
  const checkTile = (t: Tile) => {
    need(!tileSeen.has(t.id) && ['I', 'L', 'T'].includes(t.shape) && [0, 1, 2, 3].includes(t.orientation), 'Invalid tile.');
    tileSeen.add(t.id);
    if (t.relic !== null) {
      need(relicIds.includes(t.relic) && !relicSeen.has(t.relic), 'Duplicate relic on board.');
      relicSeen.add(t.relic);
    }
  };
  for (const row of g.board) for (const t of row) checkTile(t);
  checkTile(g.spare);
  need(tileSeen.size === boardSize * boardSize + 1, 'Tile conservation failed.');
  const targetSeen = new Set<RelicId>();
  for (const p of g.players) {
    need(p.pos.row >= 0 && p.pos.row < boardSize && p.pos.col >= 0 && p.pos.col < boardSize, 'Invalid pawn position.');
    need(p.targets.length === 3 && p.collected.length <= 3, 'Invalid target count.');
    for (let i = 0; i < p.collected.length; i++) {
      need(p.collected[i] === p.targets[i] && !relicSeen.has(p.collected[i]!), 'Invalid collected relic.');
      relicSeen.add(p.collected[i]!);
    }
    for (const r of p.targets) {
      need(!targetSeen.has(r), 'Duplicate player target.');
      targetSeen.add(r);
    }
  }
  need(relicSeen.size === relicIds.length, 'Relic conservation failed.');
  const over = g.phase === 'GAME_OVER';
  need(over === (g.players.some(p => p.collected.length === 3) || g.turn >= maxRounds * n), 'Invalid game-over state.');
  need(g.active === (over ? null : g.players[(g.startingSeat + g.turn) % n]!.id), 'Invalid active player.');
  void isCorner;
}

function findRelicPos(board: Tile[][], relic: RelicId | null): Pos | null {
  if (!relic) return null;
  for (let r = 0; r < boardSize; r++) {
    for (let c = 0; c < boardSize; c++) {
      if (board[r]![c]!.relic === relic) return { row: r, col: c };
    }
  }
  return null;
}

export function nextBotAction(v: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  const options = v.self?.legal ?? [];
  if (!options.length) return null;
  if (difficulty === 'casual') return options[0]!;
  const me = v.players.find(p => p.id === v.self?.id)!;
  const target = v.self?.currentTarget ?? null;
  if (v.phase === 'MOVE') {
    const goal = findRelicPos(v.board, target);
    if (!goal) return options[0]!;
    return options.reduce((best, a) => {
      if (a.type !== 'MOVE' || best.type !== 'MOVE') return best;
      const dA = Math.abs(a.row - goal.row) + Math.abs(a.col - goal.col);
      const dB = Math.abs(best.row - goal.row) + Math.abs(best.col - goal.col);
      return dA < dB ? a : best;
    });
  }
  const goal = findRelicPos(v.board, target);
  if (!goal) return options[0]!;
  let best = options[0]!;
  let bestDist = Infinity;
  for (const a of options) {
    if (a.type !== 'SHIFT') continue;
    const sim: Game = {
      gameVersion: 1, seed: 0, rng: 0, phase: 'SHIFT', active: me.id, revision: v.revision,
      turn: 0, startingSeat: 0,
      board: v.board.map(r => r.map(t => ({ ...t }))),
      spare: { ...v.spare },
      lastShift: v.lastShift ? { ...v.lastShift } : null,
      players: v.players.map(p => ({ id: p.id, name: p.name, connected: p.connected, pos: { ...p.pos }, targets: [], collected: [...p.collected] })),
      winners: [],
    };
    applyShiftInPlace(sim, a.axis, a.index, a.dir, a.orientation);
    const simMe = sim.players.find(p => p.id === me.id)!;
    const simGoal = findRelicPos(sim.board, target);
    if (!simGoal) continue;
    const reach = reachableCells(sim.board, simMe.pos);
    const dist = Math.min(...reach.map(pos => Math.abs(pos.row - simGoal.row) + Math.abs(pos.col - simGoal.col)));
    if (dist < bestDist) {
      bestDist = dist;
      best = a;
    }
  }
  return best;
}

export const serializeGame = (g: Game) => JSON.stringify(g);
export function restoreGame(raw: string): Game {
  const g = JSON.parse(raw) as Game;
  validateGame(g);
  return g;
}

export const signalTypes = ['dot', 'dash', 'pulse', 'relay'] as const;
export type SignalType = typeof signalTypes[number];

export const patternShapes = ['line-3', 'square-2x2', 'l-shape', 'diag-3'] as const;
export type PatternShape = typeof patternShapes[number];

export const gridSize = 4;
export const targetScore = 4;
export const maxRounds = 12;

export type PatternCard = { id: string; signal: SignalType; shape: PatternShape };
export type Seat = { id: string; name: string };
export type Player = Seat & {
  connected: boolean;
  score: number;
  hand: PatternCard[];
};

export type Action =
  | { type: 'SWAP'; r1: number; c1: number; r2: number; c2: number; revision: number }
  | { type: 'ROTATE'; row: number; col: number; revision: number };

export type Game = {
  gameVersion: 1;
  seed: number;
  rng: number;
  phase: 'PLAY' | 'GAME_OVER';
  revision: number;
  round: number;
  turnInRound: number;
  active: string;
  board: SignalType[][];
  patternSeq: number;
  players: Player[];
  lastClaim: { playerId: string; name: string; shapes: PatternShape[] } | null;
  winners: string[];
  lastSummary: string;
};

export type PublicPlayer = Seat & {
  connected: boolean;
  score: number;
  handCount: number;
};

export type View = {
  gameVersion: 1;
  phase: Game['phase'];
  revision: number;
  round: number;
  maxRounds: number;
  targetScore: number;
  active: string;
  board: SignalType[][];
  players: PublicPlayer[];
  self: { id: string; hand: PatternCard[] } | null;
  lastClaim: Game['lastClaim'];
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

function drawPattern(g: Game, existing: readonly PatternCard[]): PatternCard {
  const taken = new Set(existing.map(p => `${p.signal}:${p.shape}`));
  const pool: { signal: SignalType; shape: PatternShape }[] = [];
  for (const signal of signalTypes) {
    for (const shape of patternShapes) {
      if (!taken.has(`${signal}:${shape}`)) pool.push({ signal, shape });
    }
  }
  const pick = pool[Math.floor(rand(g) * pool.length)] ?? { signal: signalTypes[0], shape: patternShapes[0] };
  return { id: `pat-${g.patternSeq++}`, signal: pick.signal, shape: pick.shape };
}

function buildBoard(g: Game): SignalType[][] {
  const bag: SignalType[] = [];
  for (const s of signalTypes) {
    for (let i = 0; i < 4; i++) bag.push(s);
  }
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rand(g) * (i + 1));
    [bag[i], bag[j]] = [bag[j]!, bag[i]!];
  }
  const board: SignalType[][] = [];
  for (let r = 0; r < gridSize; r++) {
    board.push(bag.slice(r * gridSize, (r + 1) * gridSize));
  }
  return board;
}

export function matchesPattern(board: readonly (readonly SignalType[])[], pattern: { signal: SignalType; shape: PatternShape }): boolean {
  const sig = pattern.signal;
  const at = (r: number, c: number) => board[r]?.[c] === sig;

  if (pattern.shape === 'line-3') {
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c <= gridSize - 3; c++) {
        if (at(r, c) && at(r, c + 1) && at(r, c + 2)) return true;
        if (at(c, r) && at(c + 1, r) && at(c + 2, r)) return true;
      }
    }
    return false;
  }
  if (pattern.shape === 'square-2x2') {
    for (let r = 0; r <= gridSize - 2; r++) {
      for (let c = 0; c <= gridSize - 2; c++) {
        if (at(r, c) && at(r, c + 1) && at(r + 1, c) && at(r + 1, c + 1)) return true;
      }
    }
    return false;
  }
  if (pattern.shape === 'l-shape') {
    for (let r = 0; r <= gridSize - 2; r++) {
      for (let c = 0; c <= gridSize - 2; c++) {
        const count = (at(r, c) ? 1 : 0) + (at(r, c + 1) ? 1 : 0) + (at(r + 1, c) ? 1 : 0) + (at(r + 1, c + 1) ? 1 : 0);
        if (count >= 3) return true;
      }
    }
    return false;
  }
  // diag-3
  for (let r = 0; r <= gridSize - 3; r++) {
    for (let c = 0; c <= gridSize - 3; c++) {
      if (at(r, c) && at(r + 1, c + 1) && at(r + 2, c + 2)) return true;
      if (at(r, c + 2) && at(r + 1, c + 1) && at(r + 2, c)) return true;
    }
  }
  return false;
}

function applyMoveToBoard(board: SignalType[][], action: Action): void {
  if (action.type === 'SWAP') {
    const tmp = board[action.r1]![action.c1]!;
    board[action.r1]![action.c1] = board[action.r2]![action.c2]!;
    board[action.r2]![action.c2] = tmp;
  } else {
    const { row: r, col: c } = action;
    const tl = board[r]![c]!;
    board[r]![c] = board[r + 1]![c]!;
    board[r + 1]![c] = board[r + 1]![c + 1]!;
    board[r + 1]![c + 1] = board[r]![c + 1]!;
    board[r]![c + 1] = tl;
  }
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length >= 2 && seats.length <= 6 && new Set(seats.map(s => s.id)).size === seats.length, 'Telegraph needs 2–6 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const g: Game = {
    gameVersion: 1,
    seed,
    rng: seed,
    phase: 'PLAY',
    revision: 0,
    round: 1,
    turnInRound: 0,
    active: seats[0]!.id,
    board: [],
    patternSeq: 1,
    players: seats.map(s => ({ id: s.id, name: s.name, connected: true, score: 0, hand: [] })),
    lastClaim: null,
    winners: [],
    lastSummary: `Round 1 opens — ${seats[0]!.name} tunes the relay board.`,
  };
  g.board = buildBoard(g);
  for (const p of g.players) {
    p.hand.push(drawPattern(g, p.hand));
    p.hand.push(drawPattern(g, p.hand));
  }
  validateGame(g);
  return g;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1, 'Unsupported game version.');
  need(g.players.length >= 2 && g.players.length <= 6, 'Invalid player count.');
  need(g.round >= 1 && g.round <= maxRounds, 'Invalid round.');
  need(g.players.some(p => p.id === g.active), 'Active player missing.');
  need(g.board.length === gridSize, 'Invalid board rows.');
  const counts: Record<SignalType, number> = { dot: 0, dash: 0, pulse: 0, relay: 0 };
  for (const row of g.board) {
    need(row.length === gridSize, 'Invalid board cols.');
    for (const cell of row) {
      need(typeof cell === 'string' && signalTypes.includes(cell), 'Invalid signal cell.');
      counts[cell]++;
    }
  }
  for (const s of signalTypes) need(counts[s] === 4, 'Signal balance invariant violated.');
  for (const p of g.players) {
    need(Number.isInteger(p.score) && p.score >= 0, 'Invalid score.');
    need(p.hand.length === 2, 'Each operator must hold 2 pattern cards.');
  }
}

export function project(g: Game, viewerId: string | null): View {
  const viewer = viewerId ? g.players.find(p => p.id === viewerId) : null;
  return {
    gameVersion: 1,
    phase: g.phase,
    revision: g.revision,
    round: g.round,
    maxRounds,
    targetScore,
    active: g.active,
    board: g.board.map(row => [...row]),
    players: g.players.map(({ id, name, connected, score, hand }) => ({
      id,
      name,
      connected,
      score,
      handCount: hand.length,
    })),
    self: viewer ? { id: viewer.id, hand: viewer.hand.map(c => ({ ...c })) } : null,
    lastClaim: g.lastClaim ? { ...g.lastClaim, shapes: [...g.lastClaim.shapes] } : null,
    winners: [...g.winners],
    lastSummary: g.lastSummary,
  };
}

export function applyAction(original: Game, actorId: string, action: Action): Game {
  need(original.phase === 'PLAY', 'Match is already over.');
  need(action.revision === original.revision, 'Stale revision.');
  need(actorId === original.active, 'It is not your turn.');

  if (action.type === 'SWAP') {
    for (const n of [action.r1, action.c1, action.r2, action.c2]) {
      need(Number.isInteger(n) && n >= 0 && n < gridSize, 'Cell out of range.');
    }
    const dist = Math.abs(action.r1 - action.r2) + Math.abs(action.c1 - action.c2);
    need(dist === 1, 'Swap requires two orthogonally adjacent cells.');
  } else if (action.type === 'ROTATE') {
    need(Number.isInteger(action.row) && action.row >= 0 && action.row <= gridSize - 2, 'Rotate row out of range.');
    need(Number.isInteger(action.col) && action.col >= 0 && action.col <= gridSize - 2, 'Rotate col out of range.');
  } else {
    throw new Error('Unknown action type.');
  }

  const g = structuredClone(original);
  const p = g.players.find(pl => pl.id === actorId)!;
  applyMoveToBoard(g.board, action);
  g.revision++;

  const claimed: PatternShape[] = [];
  for (let i = 0; i < p.hand.length; i++) {
    const card = p.hand[i]!;
    if (matchesPattern(g.board, card)) {
      claimed.push(card.shape);
      p.score++;
      p.hand[i] = drawPattern(g, p.hand);
    }
  }

  let summary = action.type === 'SWAP'
    ? `${p.name} swapped (${action.r1 + 1},${action.c1 + 1}) ↔ (${action.r2 + 1},${action.c2 + 1})`
    : `${p.name} rotated 2×2 at (${action.row + 1},${action.col + 1})`;

  if (claimed.length > 0) {
    g.lastClaim = { playerId: p.id, name: p.name, shapes: claimed };
    summary += ` — matched ${claimed.length} pattern${claimed.length > 1 ? 's' : ''}!`;
  } else {
    g.lastClaim = null;
    summary += '.';
  }

  if (p.score >= targetScore) {
    g.phase = 'GAME_OVER';
    const top = Math.max(...g.players.map(pl => pl.score));
    g.winners = g.players.filter(pl => pl.score === top).map(pl => pl.id);
    g.lastSummary = `${summary} Signal target reached!`;
  } else {
    g.turnInRound++;
    if (g.turnInRound >= g.players.length) {
      g.turnInRound = 0;
      if (g.round >= maxRounds) {
        g.phase = 'GAME_OVER';
        const top = Math.max(...g.players.map(pl => pl.score));
        g.winners = g.players.filter(pl => pl.score === top).map(pl => pl.id);
        g.lastSummary = `${summary} Transmission complete — top score: ${top}.`;
      } else {
        g.round++;
        g.active = g.players[0]!.id;
        g.lastSummary = `${summary} Round ${g.round} begins.`;
      }
    } else {
      g.active = g.players[g.turnInRound]!.id;
      g.lastSummary = summary;
    }
  }

  validateGame(g);
  return g;
}

function enumerateActions(revision: number): Action[] {
  const actions: Action[] = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if (c + 1 < gridSize) actions.push({ type: 'SWAP', r1: r, c1: c, r2: r, c2: c + 1, revision });
      if (r + 1 < gridSize) actions.push({ type: 'SWAP', r1: r, c1: c, r2: r + 1, c2: c, revision });
    }
  }
  for (let r = 0; r <= gridSize - 2; r++) {
    for (let c = 0; c <= gridSize - 2; c++) {
      actions.push({ type: 'ROTATE', row: r, col: c, revision });
    }
  }
  return actions;
}

export function nextBotAction(view: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  if (view.phase !== 'PLAY' || !view.self || view.active !== view.self.id) return null;
  const actions = enumerateActions(view.revision);
  if (difficulty === 'casual') {
    return actions[view.revision % actions.length] ?? null;
  }
  let bestAction = actions[0]!;
  let bestScore = -1;
  for (const act of actions) {
    const copy = view.board.map(row => [...row]);
    applyMoveToBoard(copy, act);
    let score = 0;
    for (const pat of view.self.hand) {
      if (matchesPattern(copy, pat)) score += 10;
    }
    if (score > bestScore) {
      bestScore = score;
      bestAction = act;
      if (score >= 20) break;
    }
  }
  return bestAction;
}

export function serializeGame(g: Game): string {
  return JSON.stringify(g);
}

export function restoreGame(raw: string): Game {
  const parsed = JSON.parse(raw) as Game;
  validateGame(parsed);
  return parsed;
}

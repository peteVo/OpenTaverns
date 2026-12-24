export const railColors = ['red', 'blue', 'gold', 'green'] as const;
export type RailColor = typeof railColors[number];

export const cities = ['alder', 'bram', 'cove', 'dune', 'elm', 'firth', 'glen', 'haven', 'iron', 'jade'] as const;
export type CityId = typeof cities[number];

export type RouteDef = { id: string; a: CityId; b: CityId; color: RailColor; length: 1 | 2 | 3 };
export const routeDefs: readonly RouteDef[] = [
  { id: 'r1', a: 'alder', b: 'bram', color: 'red', length: 1 },
  { id: 'r2', a: 'alder', b: 'cove', color: 'blue', length: 2 },
  { id: 'r3', a: 'bram', b: 'dune', color: 'gold', length: 2 },
  { id: 'r4', a: 'bram', b: 'elm', color: 'green', length: 1 },
  { id: 'r5', a: 'cove', b: 'elm', color: 'red', length: 2 },
  { id: 'r6', a: 'cove', b: 'firth', color: 'gold', length: 1 },
  { id: 'r7', a: 'dune', b: 'glen', color: 'blue', length: 2 },
  { id: 'r8', a: 'elm', b: 'glen', color: 'red', length: 2 },
  { id: 'r9', a: 'elm', b: 'haven', color: 'blue', length: 1 },
  { id: 'r10', a: 'firth', b: 'haven', color: 'green', length: 2 },
  { id: 'r11', a: 'glen', b: 'iron', color: 'gold', length: 2 },
  { id: 'r12', a: 'haven', b: 'iron', color: 'red', length: 1 },
  { id: 'r13', a: 'haven', b: 'jade', color: 'gold', length: 3 },
  { id: 'r14', a: 'iron', b: 'jade', color: 'green', length: 2 },
  { id: 'r15', a: 'dune', b: 'iron', color: 'green', length: 3 },
];

export const routePoints: Record<1 | 2 | 3, number> = { 1: 1, 2: 2, 3: 4 };
export const maxRounds = 16;

export type Contract = { id: string; from: CityId; to: CityId; bonus: number };
const contractPool: readonly Omit<Contract, 'id'>[] = [
  { from: 'alder', to: 'iron', bonus: 6 },
  { from: 'alder', to: 'jade', bonus: 8 },
  { from: 'bram', to: 'firth', bonus: 5 },
  { from: 'cove', to: 'glen', bonus: 5 },
  { from: 'dune', to: 'haven', bonus: 6 },
  { from: 'firth', to: 'jade', bonus: 6 },
  { from: 'bram', to: 'jade', bonus: 7 },
  { from: 'cove', to: 'iron', bonus: 6 },
  { from: 'alder', to: 'glen', bonus: 5 },
  { from: 'dune', to: 'firth', bonus: 6 },
];

export type Seat = { id: string; name: string };
export type Player = Seat & {
  connected: boolean;
  score: number;
  hand: Record<RailColor, number>;
  contracts: Contract[];
  claimedRoutes: string[];
};

export type Action =
  | { type: 'DRAW'; revision: number }
  | { type: 'CLAIM_ROUTE'; routeId: string; revision: number };

export type Game = {
  gameVersion: 1;
  seed: number;
  rng: number;
  phase: 'PLAY' | 'GAME_OVER';
  revision: number;
  round: number;
  turnInRound: number;
  active: string;
  deck: RailColor[];
  reshuffles: number;
  owners: Record<string, string | null>;
  players: Player[];
  winners: string[];
  lastSummary: string;
};

export type PublicPlayer = Seat & {
  connected: boolean;
  score: number;
  cardCount: number;
  contractCount: number;
  claimedCount: number;
  claimedRoutes: string[];
};

export type View = {
  gameVersion: 1;
  phase: Game['phase'];
  revision: number;
  round: number;
  maxRounds: number;
  active: string;
  deckCount: number;
  owners: Record<string, string | null>;
  players: PublicPlayer[];
  self: { id: string; hand: Record<RailColor, number>; contracts: Contract[] } | null;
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

function buildDeck(g: Game): RailColor[] {
  const deck: RailColor[] = [];
  for (const c of railColors) {
    for (let i = 0; i < 12; i++) deck.push(c);
  }
  return shuffle(g, deck);
}

function drawCard(g: Game): RailColor | null {
  if (g.deck.length === 0) {
    if (g.reshuffles >= 2) return null;
    g.reshuffles++;
    g.deck = buildDeck(g);
  }
  return g.deck.pop() ?? null;
}

export function isConnected(claimedIds: readonly string[], from: CityId, to: CityId): boolean {
  const owned = new Set(claimedIds);
  const adj = new Map<CityId, CityId[]>();
  for (const r of routeDefs) {
    if (!owned.has(r.id)) continue;
    adj.set(r.a, [...(adj.get(r.a) ?? []), r.b]);
    adj.set(r.b, [...(adj.get(r.b) ?? []), r.a]);
  }
  const seen = new Set<CityId>([from]);
  const queue: CityId[] = [from];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === to) return true;
    for (const next of adj.get(cur) ?? []) {
      if (!seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  return false;
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length >= 2 && seats.length <= 5 && new Set(seats.map(s => s.id)).size === seats.length, 'Railwright needs 2–5 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const owners: Record<string, string | null> = {};
  for (const r of routeDefs) owners[r.id] = null;
  const g: Game = {
    gameVersion: 1,
    seed,
    rng: seed,
    phase: 'PLAY',
    revision: 0,
    round: 1,
    turnInRound: 0,
    active: seats[0]!.id,
    deck: [],
    reshuffles: 0,
    owners,
    players: seats.map(s => ({
      id: s.id, name: s.name, connected: true, score: 0,
      hand: { red: 0, blue: 0, gold: 0, green: 0 }, contracts: [], claimedRoutes: [],
    })),
    winners: [],
    lastSummary: `Round 1 — ${seats[0]!.name} opens the rail line.`,
  };
  g.deck = buildDeck(g);
  const contracts = shuffle(g, contractPool.map((c, idx) => ({ ...c, id: `c-${idx + 1}` })));
  for (const p of g.players) {
    for (let i = 0; i < 4; i++) {
      const card = drawCard(g);
      if (card) p.hand[card]++;
    }
    p.contracts = [contracts.pop()!, contracts.pop()!];
  }
  validateGame(g);
  return g;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1, 'Unsupported game version.');
  need(g.players.length >= 2 && g.players.length <= 5, 'Invalid player count.');
  need(g.round >= 1 && g.round <= maxRounds, 'Invalid round.');
  need(g.players.some(p => p.id === g.active), 'Active player missing.');
  for (const p of g.players) {
    need(Number.isInteger(p.score), 'Invalid score.');
    for (const c of railColors) need(Number.isInteger(p.hand[c]) && p.hand[c] >= 0, 'Invalid carriage count.');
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
    active: g.active,
    deckCount: g.deck.length,
    owners: { ...g.owners },
    players: g.players.map(({ id, name, connected, score, hand, contracts, claimedRoutes }) => ({
      id, name, connected, score,
      cardCount: railColors.reduce((s, c) => s + hand[c], 0),
      contractCount: contracts.length,
      claimedCount: claimedRoutes.length,
      claimedRoutes: [...claimedRoutes],
    })),
    self: viewer ? { id: viewer.id, hand: { ...viewer.hand }, contracts: viewer.contracts.map(c => ({ ...c })) } : null,
    winners: [...g.winners],
    lastSummary: g.lastSummary,
  };
}

function finalizeGame(g: Game) {
  g.phase = 'GAME_OVER';
  for (const p of g.players) {
    for (const c of p.contracts) {
      p.score += isConnected(p.claimedRoutes, c.from, c.to) ? c.bonus : -2;
    }
  }
  const maxRoutes = Math.max(...g.players.map(p => p.claimedRoutes.length));
  if (maxRoutes > 0) {
    for (const p of g.players) if (p.claimedRoutes.length === maxRoutes) p.score += 3;
  }
  const top = Math.max(...g.players.map(p => p.score));
  g.winners = g.players.filter(p => p.score === top).map(p => p.id);
}

export function applyAction(original: Game, actorId: string, action: Action): Game {
  need(original.phase === 'PLAY', 'Match is already over.');
  need(action.revision === original.revision, 'Stale revision.');
  need(actorId === original.active, 'It is not your turn.');
  const g = structuredClone(original);
  const p = g.players.find(pl => pl.id === actorId)!;
  g.revision++;

  if (action.type === 'DRAW') {
    const drawn: RailColor[] = [];
    for (let i = 0; i < 2; i++) {
      const c = drawCard(g);
      if (c) { p.hand[c]++; drawn.push(c); }
    }
    g.lastSummary = `${p.name} drew ${drawn.length} carriage card${drawn.length === 1 ? '' : 's'}.`;
  } else if (action.type === 'CLAIM_ROUTE') {
    const route = routeDefs.find(r => r.id === action.routeId);
    need(route, 'Unknown route.');
    need(g.owners[route.id] === null, 'Route already claimed.');
    need(p.hand[route.color] >= route.length, 'Not enough matching carriage cards.');
    p.hand[route.color] -= route.length;
    g.owners[route.id] = p.id;
    p.claimedRoutes.push(route.id);
    p.score += routePoints[route.length];
    g.lastSummary = `${p.name} claimed ${route.a}–${route.b} (+${routePoints[route.length]} pts).`;
  } else {
    throw new Error('Unknown action.');
  }

  const claimedTotal = Object.values(g.owners).filter(Boolean).length;
  const shouldEnd = claimedTotal >= 10 || (g.reshuffles >= 2 && g.deck.length === 0) || (g.turnInRound + 1 >= g.players.length && g.round >= maxRounds);
  if (shouldEnd) {
    finalizeGame(g);
    g.lastSummary += ` Final whistle! Top score: ${Math.max(...g.players.map(pl => pl.score))}.`;
  } else {
    g.turnInRound++;
    if (g.turnInRound >= g.players.length) {
      g.turnInRound = 0;
      g.round++;
    }
    g.active = g.players[g.turnInRound]!.id;
  }
  validateGame(g);
  return g;
}

export function nextBotAction(view: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  if (view.phase !== 'PLAY' || !view.self || view.active !== view.self.id) return null;
  const claimable = routeDefs.filter(r => view.owners[r.id] === null && view.self!.hand[r.color] >= r.length);
  if (claimable.length === 0) return { type: 'DRAW', revision: view.revision };
  if (difficulty === 'casual') {
    return { type: 'CLAIM_ROUTE', routeId: claimable[0]!.id, revision: view.revision };
  }
  const targets = new Set(view.self.contracts.flatMap(c => [c.from, c.to]));
  const best = [...claimable].sort((a, b) => {
    const scoreA = routePoints[a.length] + (targets.has(a.a) || targets.has(a.b) ? 3 : 0);
    const scoreB = routePoints[b.length] + (targets.has(b.a) || targets.has(b.b) ? 3 : 0);
    return scoreB - scoreA;
  })[0]!;
  return { type: 'CLAIM_ROUTE', routeId: best.id, revision: view.revision };
}

export function serializeGame(g: Game): string { return JSON.stringify(g); }
export function restoreGame(raw: string): Game {
  const parsed = JSON.parse(raw) as Game;
  validateGame(parsed);
  return parsed;
}

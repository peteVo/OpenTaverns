export const suits = ['crown', 'chalice', 'folio', 'gem'] as const;
export type Suit = typeof suits[number];
export const maxRounds = 6;
export const startGuilders = 30;

export type Heirloom = { id: string; suit: Suit; value: number };
export type Seat = { id: string; name: string };
export type Player = Seat & {
  connected: boolean;
  guilders: number;
  items: Heirloom[];
  pendingBid: number | null;
  score: number;
};

export type Action = { type: 'BID'; amount: number; revision: number };

export type LotResult = {
  round: number;
  bids: { playerId: string; name: string; amount: number }[];
  winnerId: string | null;
  winningBid: number;
  lotValue: number;
};

export type Game = {
  gameVersion: 1;
  seed: number;
  rng: number;
  phase: 'BID' | 'GAME_OVER';
  revision: number;
  stepRevision: number;
  round: number;
  deck: Heirloom[];
  lot: Heirloom[];
  lastResult: LotResult | null;
  players: Player[];
  winners: string[];
  lastSummary: string;
};

export type PublicPlayer = Seat & {
  connected: boolean;
  guilders: number;
  items: Heirloom[];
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
  lot: Heirloom[];
  lastResult: LotResult | null;
  players: PublicPlayer[];
  self: { id: string; pendingBid: number | null; maxBid: number } | null;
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

export function scorePlayer(guilders: number, items: readonly Heirloom[]): number {
  const base = items.reduce((s, item) => s + item.value, 0);
  const counts: Record<Suit, number> = { crown: 0, chalice: 0, folio: 0, gem: 0 };
  for (const item of items) counts[item.suit]++;
  const pairs = suits.reduce((s, suit) => s + Math.floor(counts[suit] / 2), 0);
  return guilders + base + pairs * 4;
}

function buildDeck(g: Game): Heirloom[] {
  const deck: Heirloom[] = [];
  let seq = 1;
  for (const suit of suits) {
    for (const value of [2, 3, 4, 5, 6]) {
      deck.push({ id: `h-${seq++}`, suit, value });
    }
  }
  return shuffle(g, deck);
}

function drawLot(g: Game): Heirloom[] {
  const size = g.round % 2 === 0 ? 3 : 2;
  return g.deck.splice(0, size);
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length >= 3 && seats.length <= 5 && new Set(seats.map(s => s.id)).size === seats.length, 'Gilded Bid needs 3–5 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const g: Game = {
    gameVersion: 1,
    seed,
    rng: seed,
    phase: 'BID',
    revision: 0,
    stepRevision: 0,
    round: 1,
    deck: [],
    lot: [],
    lastResult: null,
    players: seats.map(s => ({ id: s.id, name: s.name, connected: true, guilders: startGuilders, items: [], pendingBid: null, score: startGuilders })),
    winners: [],
    lastSummary: 'Auction opens — submit a sealed bid for Lot 1.',
  };
  g.deck = buildDeck(g);
  g.lot = drawLot(g);
  validateGame(g);
  return g;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1, 'Unsupported game version.');
  need(g.players.length >= 3 && g.players.length <= 5, 'Invalid player count.');
  need(g.round >= 1 && g.round <= maxRounds, 'Invalid round.');
  for (const p of g.players) {
    need(Number.isInteger(p.guilders) && p.guilders >= 0, 'Invalid guilders.');
    if (p.pendingBid !== null) {
      need(Number.isInteger(p.pendingBid) && p.pendingBid >= 0 && p.pendingBid <= p.guilders, 'Invalid pending bid.');
    }
  }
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
    lot: g.lot.map(h => ({ ...h })),
    lastResult: g.lastResult ? { ...g.lastResult, bids: g.lastResult.bids.map(b => ({ ...b })) } : null,
    players: g.players.map(({ id, name, connected, guilders, items, pendingBid, score }) => ({
      id,
      name,
      connected,
      guilders,
      items: items.map(h => ({ ...h })),
      locked: pendingBid !== null,
      score,
    })),
    self: viewer ? {
      id: viewer.id,
      pendingBid: viewer.pendingBid,
      maxBid: g.phase === 'BID' && viewer.pendingBid === null ? viewer.guilders : 0,
    } : null,
    winners: [...g.winners],
    lastSummary: g.lastSummary,
  };
}

export function applyAction(original: Game, actorId: string, action: Action): Game {
  need(original.phase === 'BID', 'Auction is over.');
  need(action.revision >= original.stepRevision && action.revision <= original.revision, 'Stale round revision.');
  const g = structuredClone(original);
  const p = g.players.find(x => x.id === actorId);
  need(p && p.pendingBid === null, 'Already bid or invalid seat.');
  need(Number.isInteger(action.amount) && action.amount >= 0 && action.amount <= p.guilders, 'Bid out of range.');

  p.pendingBid = action.amount;
  g.revision++;

  if (g.players.every(pl => pl.pendingBid !== null)) {
    const bids = g.players.map(pl => ({ playerId: pl.id, name: pl.name, amount: pl.pendingBid! }));
    const freq = new Map<number, number>();
    for (const b of bids) if (b.amount > 0) freq.set(b.amount, (freq.get(b.amount) ?? 0) + 1);
    const uniquePositive = bids.filter(b => b.amount > 0 && freq.get(b.amount) === 1).sort((a, b) => b.amount - a.amount);
    const win = uniquePositive[0] ?? null;
    const lotValue = g.lot.reduce((s, item) => s + item.value, 0);

    if (win) {
      const winner = g.players.find(pl => pl.id === win.playerId)!;
      winner.guilders -= win.amount;
      winner.items.push(...g.lot);
      g.lastSummary = `${winner.name} won Lot ${g.round} with a unique bid of ${win.amount}g!`;
    } else {
      g.lastSummary = `Lot ${g.round} went unsold — all bids tied or zero.`;
    }
    g.lastResult = { round: g.round, bids, winnerId: win?.playerId ?? null, winningBid: win?.amount ?? 0, lotValue };
    for (const pl of g.players) {
      pl.pendingBid = null;
      pl.score = scorePlayer(pl.guilders, pl.items);
    }

    if (g.round >= maxRounds) {
      g.phase = 'GAME_OVER';
      g.lot = [];
      const top = Math.max(...g.players.map(pl => pl.score));
      g.winners = g.players.filter(pl => pl.score === top).map(pl => pl.id);
      g.lastSummary += ` Auction complete! Winning score: ${top}.`;
    } else {
      g.round++;
      g.stepRevision = g.revision;
      g.lot = drawLot(g);
    }
  }
  validateGame(g);
  return g;
}

export function nextBotAction(view: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  if (view.phase !== 'BID' || !view.self || view.self.pendingBid !== null) return null;
  const maxBid = view.self.maxBid;
  if (maxBid <= 0) return { type: 'BID', amount: 0, revision: view.stepRevision };
  const lotBase = view.lot.reduce((s, item) => s + item.value, 0);
  if (difficulty === 'casual') {
    const amount = Math.min(maxBid, Math.max(0, Math.floor(lotBase / 2)));
    return { type: 'BID', amount, revision: view.stepRevision };
  }
  const own = view.players.find(p => p.id === view.self!.id)!;
  const ownedSuits = new Set(own.items.map(i => i.suit));
  const synergy = view.lot.filter(i => ownedSuits.has(i.suit)).length * 2;
  const raw = Math.min(maxBid, Math.max(1, lotBase + synergy - 2));
  // Slight deterministic variance avoids infinite all-bot ties on round 1.
  const seatOffset = view.players.findIndex(p => p.id === view.self!.id);
  const amount = Math.min(maxBid, Math.max(0, raw + ((seatOffset + view.round) % 3) - 1));
  return { type: 'BID', amount, revision: view.stepRevision };
}

export function serializeGame(g: Game): string {
  return JSON.stringify(g);
}

export function restoreGame(raw: string): Game {
  const parsed = JSON.parse(raw) as Game;
  validateGame(parsed);
  return parsed;
}

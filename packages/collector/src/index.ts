export const suitIds = ['amber', 'botanical', 'ceramic', 'fossil', 'prism'] as const;
export type Suit = typeof suitIds[number];

export const commissionIds = ['trio', 'quartet', 'pair-pair', 'cabinet'] as const;
export type CommissionId = typeof commissionIds[number];

export const maxHandSize = 6;
export const gallerySize = 4;
export const maxRounds = 10;
export const copiesPerSuit = 7;

export type Specimen = { id: string; suit: Suit };
export type Seat = { id: string; name: string };
export type ExhibitRecord = { kind: 'same' | 'mixed'; suits: Suit[]; points: number };
export type Commission = { id: CommissionId; points: number; claimedBy: string | null };
export type Player = Seat & {
  connected: boolean;
  hand: Specimen[];
  showcase: Specimen[];
  exhibits: ExhibitRecord[];
};
export type Action = (
  | { type: 'DRAFT'; slot: number }
  | { type: 'EXHIBIT'; cards: string[] }
  | { type: 'PASS' }
) & { revision: number };

export type Game = {
  gameVersion: 1;
  seed: number;
  rng: number;
  phase: 'TURN' | 'GAME_OVER';
  active: string | null;
  revision: number;
  turn: number;
  startingSeat: number;
  deck: Specimen[];
  gallery: (Specimen | null)[];
  commissions: Commission[];
  players: Player[];
  winners: string[];
};

const commissionPoints: Record<CommissionId, number> = {
  trio: 5,
  quartet: 6,
  'pair-pair': 4,
  cabinet: 4,
};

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

function classifyExhibit(cards: Specimen[]): ExhibitRecord | null {
  if (cards.length < 1 || cards.length > 4) return null;
  const suits = cards.map(c => c.suit);
  const unique = new Set(suits);
  if (unique.size === 1) {
    return { kind: 'same', suits, points: cards.length * cards.length };
  }
  if (unique.size === cards.length && cards.length >= 2) {
    return { kind: 'mixed', suits, points: cards.length + 1 };
  }
  return null;
}

function commissionMet(id: CommissionId, record: ExhibitRecord, showcase: Specimen[]): boolean {
  if (id === 'trio') return record.kind === 'same' && record.suits.length >= 3;
  if (id === 'quartet') return record.kind === 'mixed' && record.suits.length >= 4;
  if (id === 'pair-pair') {
    const counts = new Map<Suit, number>();
    for (const s of showcase) counts.set(s.suit, (counts.get(s.suit) ?? 0) + 1);
    return [...counts.values()].filter(n => n >= 2).length >= 2;
  }
  return showcase.length >= 5;
}

export function playerScore(g: Game, p: Player): number {
  const exhibits = p.exhibits.reduce((sum, r) => sum + r.points, 0);
  const bonus = g.commissions.filter(c => c.claimedBy === p.id).reduce((sum, c) => sum + c.points, 0);
  return exhibits + bonus;
}

function isFinished(g: Game): boolean {
  const n = g.players.length;
  if (g.turn >= maxRounds * n) return true;
  return g.turn > 0 && g.turn % n === 0 && g.deck.length === 0 && g.gallery.every(c => c === null);
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length >= 2 && seats.length <= 4 && new Set(seats.map(s => s.id)).size === seats.length && seats.every(s => s.id.length > 0 && s.name.length > 0), 'Collector needs 2–4 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const g: Game = {
    gameVersion: 1,
    seed,
    rng: seed,
    phase: 'TURN',
    active: null,
    revision: 0,
    turn: 0,
    startingSeat: 0,
    deck: [],
    gallery: Array<Specimen | null>(gallerySize).fill(null),
    commissions: [],
    players: seats.map(({ id, name }) => ({ id, name, connected: true, hand: [], showcase: [], exhibits: [] })),
    winners: [],
  };
  const deck: Specimen[] = [];
  for (const suit of suitIds) {
    for (let i = 0; i < copiesPerSuit; i++) deck.push({ id: `${suit}-${i}`, suit });
  }
  g.deck = shuffle(g, deck);
  const pickedCommissions = shuffle(g, [...commissionIds]).slice(0, 3);
  g.commissions = pickedCommissions.map(id => ({ id, points: commissionPoints[id], claimedBy: null }));
  g.startingSeat = Math.floor(rand(g) * seats.length);
  g.active = g.players[g.startingSeat]!.id;
  for (let i = 0; i < gallerySize; i++) g.gallery[i] = g.deck.pop() ?? null;
  for (const p of g.players) {
    for (let i = 0; i < 2; i++) {
      const card = g.deck.pop();
      if (card) p.hand.push(card);
    }
  }
  validateGame(g);
  return g;
}

function exhibitCombinations(hand: Specimen[]): string[][] {
  const results: string[][] = [];
  const bySuit = new Map<Suit, Specimen[]>();
  for (const card of hand) {
    const list = bySuit.get(card.suit) ?? [];
    list.push(card);
    bySuit.set(card.suit, list);
  }
  for (const list of bySuit.values()) {
    for (let count = 1; count <= Math.min(4, list.length); count++) {
      results.push(list.slice(0, count).map(c => c.id));
    }
  }
  const repBySuit = [...bySuit.values()].map(list => list[0]!);
  if (repBySuit.length >= 2) {
    const m = repBySuit.length;
    for (let mask = 1; mask < (1 << m); mask++) {
      const chosen: string[] = [];
      for (let i = 0; i < m; i++) if (mask & (1 << i)) chosen.push(repBySuit[i]!.id);
      if (chosen.length >= 2 && chosen.length <= 4) results.push(chosen);
    }
  }
  return results;
}

function legal(g: Game, p: Player): Action[] {
  if (g.phase !== 'TURN' || g.active !== p.id) return [];
  const revision = g.revision;
  const actions: Action[] = [];
  if (p.hand.length < maxHandSize) {
    for (let slot = 0; slot < gallerySize; slot++) {
      if (g.gallery[slot] !== null) actions.push({ type: 'DRAFT', slot, revision });
    }
  }
  for (const cards of exhibitCombinations(p.hand)) {
    actions.push({ type: 'EXHIBIT', cards, revision });
  }
  if (!actions.length) actions.push({ type: 'PASS', revision });
  return actions;
}

export function applyAction(original: Game, actor: string, action: Action): Game {
  const old = original.players.find(p => p.id === actor);
  need(old && original.phase === 'TURN' && original.active === actor && action.revision === original.revision, 'Stale or unavailable turn.');
  const g = structuredClone(original);
  const p = g.players.find(s => s.id === actor)!;

  if (action.type === 'DRAFT') {
    need(Number.isInteger(action.slot) && action.slot >= 0 && action.slot < gallerySize, 'Invalid gallery slot.');
    need(p.hand.length < maxHandSize, 'Your hand is full.');
    const card = g.gallery[action.slot];
    need(card != null, 'That gallery slot is empty.');
    p.hand.push(card);
    g.gallery[action.slot] = g.deck.pop() ?? null;
  } else if (action.type === 'EXHIBIT') {
    need(Array.isArray(action.cards) && action.cards.length >= 1 && action.cards.length <= 4 && new Set(action.cards).size === action.cards.length, 'Choose 1–4 unique cards.');
    const chosen: Specimen[] = [];
    for (const id of action.cards) {
      const idx = p.hand.findIndex(c => c.id === id);
      need(idx >= 0, 'Card is not in your hand.');
      chosen.push(p.hand[idx]!);
    }
    const record = classifyExhibit(chosen);
    need(record, 'Exhibit cards of the same suit or 2–4 distinct suits.');
    const chosenIds = new Set(action.cards);
    p.hand = p.hand.filter(c => !chosenIds.has(c.id));
    p.showcase.push(...chosen);
    p.exhibits.push(record);
    for (const commission of g.commissions) {
      if (commission.claimedBy === null && commissionMet(commission.id, record, p.showcase)) {
        commission.claimedBy = p.id;
      }
    }
  } else if (action.type === 'PASS') {
    need(legal(original, old).some(a => a.type === 'PASS'), 'You have a legal draft or exhibit.');
  } else {
    throw Error('Unknown Collector action.');
  }

  g.turn++;
  g.revision++;
  if (isFinished(g)) {
    g.phase = 'GAME_OVER';
    g.active = null;
    const top = Math.max(...g.players.map(pl => playerScore(g, pl)));
    g.winners = g.players.filter(pl => playerScore(g, pl) === top).map(pl => pl.id);
  } else {
    g.active = g.players[(g.startingSeat + g.turn) % g.players.length]!.id;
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
    deckCount: g.deck.length,
    gallery: g.gallery.map(c => (c ? { ...c } : null)),
    commissions: g.commissions.map(c => ({ ...c })),
    winners: [...g.winners],
    players: g.players.map(p => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
      handCount: p.hand.length,
      showcase: p.showcase.map(c => ({ ...c })),
      exhibits: p.exhibits.map(r => ({ kind: r.kind, suits: [...r.suits], points: r.points })),
      score: playerScore(g, p),
    })),
    self: own ? { id: own.id, hand: own.hand.map(c => ({ ...c })), legal: legal(g, own) } : null,
  };
}
export type View = ReturnType<typeof project>;

export function validateGame(g: Game) {
  const n = g.players.length;
  need(g.gameVersion === 1 && n >= 2 && n <= 4 && new Set(g.players.map(p => p.id)).size === n, 'Invalid seats.');
  need(Number.isInteger(g.startingSeat) && g.startingSeat >= 0 && g.startingSeat < n, 'Invalid starting seat.');
  need([g.seed, g.rng].every(x => Number.isInteger(x) && x >= 0 && x <= 0xffffffff), 'Invalid RNG state.');
  need(Number.isSafeInteger(g.revision) && g.revision >= 0 && Number.isSafeInteger(g.turn) && g.turn === g.revision && g.turn <= maxRounds * n, 'Invalid counters.');
  need(g.gallery.length === gallerySize && g.commissions.length === 3 && new Set(g.commissions.map(c => c.id)).size === 3, 'Invalid board layout.');

  const validCardIds = new Set<string>();
  for (const suit of suitIds) for (let i = 0; i < copiesPerSuit; i++) validCardIds.add(`${suit}-${i}`);
  const seen = new Set<string>();
  const addCard = (c: Specimen) => {
    need(validCardIds.has(c.id) && c.id.startsWith(`${c.suit}-`) && !seen.has(c.id), 'Card conservation failed.');
    seen.add(c.id);
  };
  for (const c of g.deck) addCard(c);
  for (const c of g.gallery) if (c) addCard(c);
  for (const p of g.players) {
    need(p.hand.length <= maxHandSize, 'Hand limit exceeded.');
    for (const c of p.hand) addCard(c);
    for (const c of p.showcase) addCard(c);
    const exhibitedCount = p.exhibits.reduce((sum, r) => sum + r.suits.length, 0);
    need(exhibitedCount === p.showcase.length, 'Exhibit record mismatch.');
    for (const r of p.exhibits) {
      const expected = r.kind === 'same' ? r.suits.length * r.suits.length : r.suits.length + 1;
      need(r.points === expected, 'Invalid exhibit points.');
    }
  }
  need(seen.size === validCardIds.size, 'Card count mismatch.');
  const playerIds = new Set(g.players.map(p => p.id));
  for (const c of g.commissions) {
    need(commissionIds.includes(c.id) && c.points === commissionPoints[c.id] && (c.claimedBy === null || playerIds.has(c.claimedBy)), 'Invalid commission.');
  }
  const over = isFinished(g);
  need((g.phase === 'GAME_OVER') === over && g.active === (over ? null : g.players[(g.startingSeat + g.turn) % n]!.id), 'Invalid phase or active seat.');
  const winners = over ? g.players.filter(p => playerScore(g, p) === Math.max(...g.players.map(x => playerScore(g, x)))).map(p => p.id) : [];
  need(JSON.stringify(winners) === JSON.stringify(g.winners), 'Invalid winners.');
}

export function nextBotAction(v: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  const options = v.self?.legal ?? [];
  if (!options.length) return null;
  if (difficulty === 'casual') return options[0]!;
  const hand = v.self?.hand ?? [];
  const counts = new Map<Suit, number>();
  for (const c of hand) counts.set(c.suit, (counts.get(c.suit) ?? 0) + 1);
  const rank = (a: Action): number => {
    if (a.type === 'DRAFT') {
      const card = v.gallery[a.slot];
      if (!card) return -10;
      const owned = counts.get(card.suit) ?? 0;
      return v.round >= maxRounds - 1 ? 1 : 6 + owned * 3;
    }
    if (a.type === 'EXHIBIT') {
      const chosen = a.cards.map(id => hand.find(c => c.id === id)!);
      const record = classifyExhibit(chosen);
      if (!record) return -10;
      const bonus = v.commissions.reduce((sum, c) => {
        if (c.claimedBy !== null) return sum;
        const own = v.players.find(p => p.id === v.self?.id);
        const projected = [...(own?.showcase ?? []), ...chosen];
        return sum + (commissionMet(c.id, record, projected) ? c.points : 0);
      }, 0);
      const urgency = v.round >= maxRounds - 1 || hand.length >= maxHandSize ? 10 : 0;
      return record.points + bonus + urgency - (record.kind === 'same' && record.suits.length === 1 && v.round < maxRounds - 1 ? 8 : 0);
    }
    return -5;
  };
  return options.reduce((best, a) => (rank(a) > rank(best) ? a : best));
}

export const serializeGame = (g: Game) => JSON.stringify(g);
export function restoreGame(raw: string): Game {
  const g = JSON.parse(raw) as Game;
  validateGame(g);
  return g;
}

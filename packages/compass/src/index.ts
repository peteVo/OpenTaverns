export const SUITS = ['sun', 'tide', 'gale', 'ember'] as const;
export type Suit = typeof SUITS[number];
export type Card = { id: string; suit: Suit; rank: number };
export type Phase = 'BID' | 'PLAY' | 'GAME_OVER';
export type BotDifficulty = 'casual' | 'standard';

export type Action =
  | { type: 'BID'; revision: number; bid: number }
  | { type: 'PLAY_CARD'; revision: number; cardId: string };

export type PlayedCard = { playerId: string; card: Card };

export type Player = {
  id: string;
  name: string;
  connected: boolean;
  hand: Card[];
  bid: number | null;
  tricks: number;
  score: number;
};

export type Game = {
  gameVersion: 1;
  phase: Phase;
  players: Player[];
  round: number; // 1..5
  maxRounds: number;
  handSize: number;
  trump: Suit;
  dealerIndex: number;
  active: string;
  trickLeadSuit: Suit | null;
  trick: PlayedCard[];
  deck: Card[];
  revision: number;
  winners: string[];
  lastSummary: string;
};

export type PlayerView = {
  id: string;
  name: string;
  connected: boolean;
  cardCount: number;
  bid: number | null;
  tricks: number;
  score: number;
  isDealer: boolean;
};

export type View = {
  gameVersion: 1;
  phase: Phase;
  players: PlayerView[];
  round: number;
  maxRounds: number;
  handSize: number;
  trump: Suit;
  active: string;
  trickLeadSuit: Suit | null;
  trick: PlayedCard[];
  revision: number;
  winners: string[];
  lastSummary: string;
  self: {
    id: string;
    hand: Card[];
    bid: number | null;
    forbiddenBid: number | null;
    legalCardIds: string[];
  } | null;
};

export const ROUND_HAND_SIZES = [2, 3, 4, 5, 6] as const;

function need(cond: unknown, msg: string): asserts cond {
  if (!cond) throw Error(msg);
}

function nextRand(state: number): [number, number] {
  const s = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 0x100000000, s];
}

function buildDeck(seed: number): Card[] {
  const cards: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      cards.push({ id: `${suit[0]}${rank}`, suit, rank });
    }
  }
  let s = (seed || 1) >>> 0;
  for (let i = cards.length - 1; i > 0; i--) {
    const [r, ns] = nextRand(s);
    s = ns;
    const j = Math.floor(r * (i + 1));
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
  return cards;
}

function sortHand(hand: Card[]): Card[] {
  return [...hand].sort((a, b) => SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) || a.rank - b.rank);
}

function dealRound(g: Game, seed: number): void {
  const handSize = ROUND_HAND_SIZES[g.round - 1]!;
  const deck = buildDeck(seed + g.round * 7919);
  for (const p of g.players) {
    p.hand = sortHand(deck.splice(0, handSize));
    p.bid = null;
    p.tricks = 0;
  }
  const trumpCard = deck.pop();
  g.trump = trumpCard ? trumpCard.suit : SUITS[g.round % SUITS.length]!;
  g.deck = deck;
  g.handSize = handSize;
  g.trick = [];
  g.trickLeadSuit = null;
  g.phase = 'BID';
  g.active = g.players[(g.dealerIndex + 1) % g.players.length]!.id;
}

export function createGame(seats: { id: string; name: string }[], seed: number): Game {
  need(seats.length >= 3 && seats.length <= 6 && new Set(seats.map(s => s.id)).size === seats.length, 'Compass needs 3–6 distinct players.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const g: Game = {
    gameVersion: 1,
    phase: 'BID',
    players: seats.map(s => ({ id: s.id, name: s.name, connected: true, hand: [], bid: null, tricks: 0, score: 0 })),
    round: 1,
    maxRounds: ROUND_HAND_SIZES.length,
    handSize: ROUND_HAND_SIZES[0],
    trump: 'sun',
    dealerIndex: 0,
    active: seats[0]!.id,
    trickLeadSuit: null,
    trick: [],
    deck: [],
    revision: 0,
    winners: [],
    lastSummary: '',
  };
  dealRound(g, seed);
  g.lastSummary = `Round 1 (${g.handSize} cards, trump: ${g.trump}) — ${g.players.find(p => p.id === g.active)!.name} bids first.`;
  validateGame(g);
  return g;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1 && g.players.length >= 3 && g.players.length <= 6, 'Invalid Compass game.');
  need(['BID', 'PLAY', 'GAME_OVER'].includes(g.phase), 'Invalid Compass phase.');
}

function forbiddenBidFor(g: Game, playerId: string): number | null {
  if (g.phase !== 'BID') return null;
  const dealer = g.players[g.dealerIndex]!;
  if (playerId !== dealer.id) return null;
  const others = g.players.filter(p => p.id !== dealer.id);
  if (others.some(p => p.bid === null)) return null;
  const sum = others.reduce((acc, p) => acc + (p.bid ?? 0), 0);
  const forbidden = g.handSize - sum;
  return forbidden >= 0 && forbidden <= g.handSize ? forbidden : null;
}

function legalCardIdsFor(hand: readonly Card[], leadSuit: Suit | null): string[] {
  if (!leadSuit) return hand.map(c => c.id);
  const matching = hand.filter(c => c.suit === leadSuit);
  return (matching.length > 0 ? matching : hand).map(c => c.id);
}

function trickWinner(trick: readonly PlayedCard[], leadSuit: Suit, trump: Suit): string {
  let best = trick[0]!;
  for (let i = 1; i < trick.length; i++) {
    const curr = trick[i]!;
    const bestTrump = best.card.suit === trump;
    const currTrump = curr.card.suit === trump;
    if (currTrump && !bestTrump) best = curr;
    else if (currTrump === bestTrump && curr.card.suit === best.card.suit && curr.card.rank > best.card.rank) best = curr;
    else if (!bestTrump && !currTrump && curr.card.suit === leadSuit && best.card.suit !== leadSuit) best = curr;
  }
  return best.playerId;
}

export function applyAction(before: Game, actorId: string, action: Action): Game {
  need(before.phase !== 'GAME_OVER', 'The match is over.');
  need(action.revision === before.revision, 'The table changed. Review the latest state.');
  need(actorId === before.active, 'It is not your turn.');
  const g: Game = {
    ...before,
    players: before.players.map(p => ({ ...p, hand: [...p.hand] })),
    trick: [...before.trick],
    deck: [...before.deck],
    winners: [...before.winners],
  };
  const idx = g.players.findIndex(p => p.id === actorId);
  need(idx >= 0, 'Only seated players can act.');
  const actor = g.players[idx]!;

  if (g.phase === 'BID') {
    need(action.type === 'BID', 'Place a bid.');
    need(Number.isInteger(action.bid) && action.bid >= 0 && action.bid <= g.handSize, `Bid must be 0–${g.handSize}.`);
    const hook = forbiddenBidFor(g, actorId);
    need(hook === null || action.bid !== hook, `Dealer hook: cannot bid ${hook}.`);
    actor.bid = action.bid;
    const nextIdx = (idx + 1) % g.players.length;
    if (g.players.every(p => p.bid !== null)) {
      g.phase = 'PLAY';
      g.active = g.players[(g.dealerIndex + 1) % g.players.length]!.id;
      g.lastSummary = `Bids locked! ${g.players.find(p => p.id === g.active)!.name} leads trick 1.`;
    } else {
      g.active = g.players[nextIdx]!.id;
      g.lastSummary = `${actor.name} bid ${action.bid}.`;
    }
  } else if (g.phase === 'PLAY') {
    need(action.type === 'PLAY_CARD', 'Play a card.');
    const legal = legalCardIdsFor(actor.hand, g.trickLeadSuit);
    need(legal.includes(action.cardId), 'Must follow the lead suit.');
    const cIdx = actor.hand.findIndex(c => c.id === action.cardId);
    const [card] = actor.hand.splice(cIdx, 1);
    if (!g.trickLeadSuit) g.trickLeadSuit = card!.suit;
    g.trick.push({ playerId: actor.id, card: card! });

    if (g.trick.length === g.players.length) {
      const winnerId = trickWinner(g.trick, g.trickLeadSuit, g.trump);
      const winner = g.players.find(p => p.id === winnerId)!;
      winner.tricks++;
      g.trick = [];
      g.trickLeadSuit = null;

      if (g.players.every(p => p.hand.length === 0)) {
        for (const p of g.players) {
          const diff = Math.abs(p.tricks - (p.bid ?? 0));
          p.score += diff === 0 ? 20 + 10 * (p.bid ?? 0) : -10 * diff;
        }
        if (g.round >= g.maxRounds) {
          g.phase = 'GAME_OVER';
          const top = Math.max(...g.players.map(p => p.score));
          g.winners = g.players.filter(p => p.score === top).map(p => p.id);
          g.lastSummary = `Match over! Winner: ${g.winners.map(id => g.players.find(p => p.id === id)!.name).join(', ')} (${top} pts).`;
        } else {
          g.round++;
          g.dealerIndex = (g.dealerIndex + 1) % g.players.length;
          dealRound(g, (g.revision + 1) * 977 + g.round * 131);
          g.lastSummary = `${winner.name} took the final trick. Round ${g.round} (${g.handSize} cards, trump: ${g.trump}).`;
        }
      } else {
        g.active = winnerId;
        g.lastSummary = `${winner.name} won the trick and leads next.`;
      }
    } else {
      g.active = g.players[(idx + 1) % g.players.length]!.id;
      g.lastSummary = `${actor.name} played ${card!.rank} of ${card!.suit}.`;
    }
  }

  g.revision++;
  return g;
}

export function project(g: Game, viewerId?: string | null): View {
  const selfP = g.players.find(p => p.id === viewerId);
  return {
    gameVersion: g.gameVersion,
    phase: g.phase,
    players: g.players.map((p, i) => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
      cardCount: p.hand.length,
      bid: p.bid,
      tricks: p.tricks,
      score: p.score,
      isDealer: i === g.dealerIndex,
    })),
    round: g.round,
    maxRounds: g.maxRounds,
    handSize: g.handSize,
    trump: g.trump,
    active: g.active,
    trickLeadSuit: g.trickLeadSuit,
    trick: g.trick,
    revision: g.revision,
    winners: g.winners,
    lastSummary: g.lastSummary,
    self: selfP ? {
      id: selfP.id,
      hand: selfP.hand,
      bid: selfP.bid,
      forbiddenBid: forbiddenBidFor(g, selfP.id),
      legalCardIds: g.phase === 'PLAY' && g.active === selfP.id ? legalCardIdsFor(selfP.hand, g.trickLeadSuit) : [],
    } : null,
  };
}

export function nextBotAction(v: View, difficulty: BotDifficulty = 'standard'): Action | null {
  if (v.phase === 'GAME_OVER' || !v.self || v.active !== v.self.id) return null;
  if (v.phase === 'BID') {
    let est = 0;
    if (difficulty === 'standard') {
      for (const c of v.self.hand) {
        if (c.suit === v.trump && c.rank >= 8) est++;
        else if (c.rank >= 11) est++;
      }
    } else {
      est = Math.min(1, v.handSize);
    }
    est = Math.max(0, Math.min(v.handSize, est));
    if (est === v.self.forbiddenBid) est = est < v.handSize ? est + 1 : est - 1;
    return { type: 'BID', revision: v.revision, bid: est };
  }
  const legal = v.self.hand.filter(c => v.self!.legalCardIds.includes(c.id));
  if (!legal.length) return null;
  if (difficulty === 'casual') return { type: 'PLAY_CARD', revision: v.revision, cardId: legal[0]!.id };
  const my = v.players.find(p => p.id === v.self!.id)!;
  const needMore = (my.tricks < (my.bid ?? 0));
  const sorted = [...legal].sort((a, b) => {
    const as = a.suit === v.trump ? 20 + a.rank : a.rank;
    const bs = b.suit === v.trump ? 20 + b.rank : b.rank;
    return needMore ? bs - as : as - bs;
  });
  return { type: 'PLAY_CARD', revision: v.revision, cardId: sorted[0]!.id };
}

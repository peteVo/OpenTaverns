export const suits = ['amber', 'jade', 'cobalt', 'crimson'] as const;
export type Suit = typeof suits[number];
export const trumpSuit: Suit = 'crimson';
export const minPlayers = 2;
export const maxPlayers = 5;

export type LanternCard = { id: string; suit: Suit; rank: number };
export type TrickPlay = { seatId: string; card: LanternCard };
export type Mission = {
  id: string;
  type: 'WIN_CARD';
  assignedTo: string;
  cardId: string;
  suit: Suit;
  rank: number;
  completed: boolean;
  failed: boolean;
};

export type Seat = { id: string; name: string };
export type Player = Seat & { connected: boolean; hand: LanternCard[]; tricksWon: number };
export type Action = { type: 'PLAY_CARD'; cardId: string; revision: number };

export type Game = {
  gameVersion: 1;
  seed: number;
  rng: number;
  phase: 'PLAY' | 'GAME_OVER';
  revision: number;
  trickNumber: number;
  maxTricks: number;
  leadSuit: Suit | null;
  trick: TrickPlay[];
  missions: Mission[];
  players: Player[];
  active: string | null;
  result: 'win' | 'loss' | null;
  winners: string[];
  lastSummary: string;
};

export type PublicPlayer = Seat & { connected: boolean; handCount: number; tricksWon: number };
export type View = {
  gameVersion: 1;
  phase: Game['phase'];
  revision: number;
  trickNumber: number;
  maxTricks: number;
  trump: Suit;
  leadSuit: Suit | null;
  trick: TrickPlay[];
  missions: Mission[];
  players: PublicPlayer[];
  active: string | null;
  self: { id: string; hand: LanternCard[]; legalCardIds: string[] } | null;
  result: Game['result'];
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

export function cardBeats(challenger: LanternCard, leader: LanternCard, leadSuit: Suit): boolean {
  if (challenger.suit === trumpSuit && leader.suit !== trumpSuit) return true;
  if (challenger.suit === leader.suit) return challenger.rank > leader.rank;
  return leader.suit !== trumpSuit && leader.suit !== leadSuit && challenger.suit === leadSuit;
}

export function trickWinner(trick: readonly TrickPlay[], leadSuit: Suit): TrickPlay {
  let best = trick[0]!;
  for (let i = 1; i < trick.length; i++) {
    const play = trick[i]!;
    if (cardBeats(play.card, best.card, leadSuit)) best = play;
  }
  return best;
}

export function legalCardIdsFor(hand: readonly LanternCard[], leadSuit: Suit | null): string[] {
  if (!leadSuit) return hand.map(c => c.id);
  const matching = hand.filter(c => c.suit === leadSuit);
  return (matching.length > 0 ? matching : hand).map(c => c.id);
}

export function createGame(seats: Seat[], seed: number): Game {
  need(
    seats.length >= minPlayers && seats.length <= maxPlayers && new Set(seats.map(s => s.id)).size === seats.length,
    'Lanterns requires 2–5 unique seats.',
  );
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const handSize = Math.floor(28 / seats.length);
  const g: Game = {
    gameVersion: 1,
    seed,
    rng: seed,
    phase: 'PLAY',
    revision: 0,
    trickNumber: 1,
    maxTricks: handSize,
    leadSuit: null,
    trick: [],
    missions: [],
    players: seats.map(s => ({ id: s.id, name: s.name, connected: true, hand: [], tricksWon: 0 })),
    active: seats[0]!.id,
    result: null,
    winners: [],
    lastSummary: `Lantern watch begins — complete all 3 crew missions together. ${seats[0]!.name} leads.`,
  };

  const deck: LanternCard[] = [];
  for (const suit of suits) {
    for (let rank = 1; rank <= 7; rank++) {
      deck.push({ id: `${suit[0]}${rank}`, suit, rank });
    }
  }
  shuffle(g, deck);

  const dealt: LanternCard[] = [];
  for (const p of g.players) {
    p.hand = deck.splice(0, handSize).sort((a, b) => a.suit.localeCompare(b.suit) || a.rank - b.rank);
    dealt.push(...p.hand);
  }

  const candidates = shuffle(g, dealt.filter(c => c.rank >= 6));
  g.missions = candidates.slice(0, 3).map((card, i) => ({
    id: `m-${i + 1}`,
    type: 'WIN_CARD',
    assignedTo: g.players[i % g.players.length]!.id,
    cardId: card.id,
    suit: card.suit,
    rank: card.rank,
    completed: false,
    failed: false,
  }));

  validateGame(g);
  return g;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1, 'Unsupported game version.');
  need(g.players.length >= minPlayers && g.players.length <= maxPlayers, 'Invalid player count.');
  need(g.missions.length === 3, 'Lanterns requires 3 crew missions.');
  need(g.trickNumber >= 1 && g.trickNumber <= g.maxTricks, 'Invalid trick number.');
  need(g.trick.length <= g.players.length, 'Trick exceeds seat count.');
  if (g.phase === 'PLAY') {
    need(g.active !== null && g.players.some(p => p.id === g.active), 'Missing active keeper.');
    need(g.result === null, 'Active game cannot have result.');
  } else {
    need(g.result === 'win' || g.result === 'loss', 'Finished game needs result.');
  }
}

export function project(g: Game, viewerId: string | null): View {
  const viewer = viewerId ? g.players.find(p => p.id === viewerId) : null;
  const isTurn = g.phase === 'PLAY' && !!viewer && g.active === viewer.id;
  return {
    gameVersion: 1,
    phase: g.phase,
    revision: g.revision,
    trickNumber: g.trickNumber,
    maxTricks: g.maxTricks,
    trump: trumpSuit,
    leadSuit: g.leadSuit,
    trick: g.trick.map(t => ({ seatId: t.seatId, card: { ...t.card } })),
    missions: g.missions.map(m => ({ ...m })),
    players: g.players.map(({ id, name, connected, hand, tricksWon }) => ({
      id, name, connected, handCount: hand.length, tricksWon,
    })),
    active: g.active,
    self: viewer ? {
      id: viewer.id,
      hand: viewer.hand.map(c => ({ ...c })),
      legalCardIds: isTurn ? legalCardIdsFor(viewer.hand, g.leadSuit) : [],
    } : null,
    result: g.result,
    winners: [...g.winners],
    lastSummary: g.lastSummary,
  };
}

export function applyAction(original: Game, actorId: string, action: Action): Game {
  need(original.phase === 'PLAY', 'Match is over.');
  need(action.revision === original.revision, 'Stale revision.');
  need(actorId === original.active, 'It is not your turn.');

  const g = structuredClone(original);
  const actorIdx = g.players.findIndex(p => p.id === actorId);
  const p = g.players[actorIdx]!;
  const legal = legalCardIdsFor(p.hand, g.leadSuit);
  need(legal.includes(action.cardId), 'You must follow the lead suit if possible.');
  const cardIdx = p.hand.findIndex(c => c.id === action.cardId);
  need(cardIdx >= 0, 'Card not in hand.');
  const [card] = p.hand.splice(cardIdx, 1);

  if (!g.leadSuit) g.leadSuit = card!.suit;
  g.trick.push({ seatId: actorId, card: card! });
  g.revision++;

  if (g.trick.length < g.players.length) {
    const nextIdx = (actorIdx + 1) % g.players.length;
    g.active = g.players[nextIdx]!.id;
    g.lastSummary = `${p.name} played ${card!.suit} ${card!.rank}.`;
    validateGame(g);
    return g;
  }

  const winPlay = trickWinner(g.trick, g.leadSuit);
  const winPlayer = g.players.find(pl => pl.id === winPlay.seatId)!;
  winPlayer.tricksWon++;

  const cardIdsInTrick = new Set(g.trick.map(t => t.card.id));
  let note = `${winPlayer.name} won trick ${g.trickNumber} with ${winPlay.card.suit} ${winPlay.card.rank}.`;

  for (const m of g.missions) {
    if (!m.completed && !m.failed && cardIdsInTrick.has(m.cardId)) {
      if (winPlay.seatId === m.assignedTo) {
        m.completed = true;
        note += ` Mission complete (${m.suit} ${m.rank})!`;
      } else {
        m.failed = true;
        note += ` Mission lost: ${winPlayer.name} took ${m.suit} ${m.rank}.`;
      }
    }
  }

  if (g.missions.some(m => m.failed)) {
    g.phase = 'GAME_OVER';
    g.active = null;
    g.result = 'loss';
    g.winners = [];
    g.lastSummary = `${note} The crew fell short.`;
  } else if (g.missions.every(m => m.completed)) {
    g.phase = 'GAME_OVER';
    g.active = null;
    g.result = 'win';
    g.winners = g.players.map(pl => pl.id);
    g.lastSummary = `${note} All 3 lanterns lit — crew victory!`;
  } else if (g.trickNumber >= g.maxTricks) {
    g.phase = 'GAME_OVER';
    g.active = null;
    g.result = 'loss';
    g.winners = [];
    g.lastSummary = `${note} Out of tricks before all missions were lit.`;
  } else {
    g.trickNumber++;
    g.trick = [];
    g.leadSuit = null;
    g.active = winPlay.seatId;
    g.lastSummary = note;
  }

  validateGame(g);
  return g;
}

export function nextBotAction(view: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  if (view.phase !== 'PLAY' || !view.self || view.active !== view.self.id) return null;
  const legal = view.self.hand.filter(c => view.self!.legalCardIds.includes(c.id));
  if (!legal.length) return null;

  if (difficulty === 'casual') {
    return { type: 'PLAY_CARD', cardId: legal[0]!.id, revision: view.revision };
  }

  const strength = (c: LanternCard) => (c.suit === trumpSuit ? 20 : 0) + (view.leadSuit && c.suit === view.leadSuit ? 10 : 0) + c.rank;
  const openMissions = view.missions.filter(m => !m.completed && !m.failed);
  const currentWinner = view.leadSuit && view.trick.length > 0 ? trickWinner(view.trick, view.leadSuit) : null;
  const missionInTrick = openMissions.find(m => view.trick.some(t => t.card.id === m.cardId));

  // If a mission card is already in the trick, win it only if assigned to me, else play low.
  if (missionInTrick) {
    if (missionInTrick.assignedTo === view.self.id) {
      const winner = currentWinner ? legal.filter(c => cardBeats(c, currentWinner.card, view.leadSuit!)) : legal;
      const pick = (winner.length ? winner : legal).sort((a, b) => strength(b) - strength(a))[0]!;
      return { type: 'PLAY_CARD', cardId: pick.id, revision: view.revision };
    }
    const safe = currentWinner ? legal.filter(c => !cardBeats(c, currentWinner.card, view.leadSuit!)) : legal;
    const pick = (safe.length ? safe : legal).sort((a, b) => strength(a) - strength(b))[0]!;
    return { type: 'PLAY_CARD', cardId: pick.id, revision: view.revision };
  }

  // If the current leader is assigned one of our held mission cards, feed it to them.
  if (currentWinner) {
    const feed = legal.find(c => openMissions.some(m => m.cardId === c.id && m.assignedTo === currentWinner.seatId) && !cardBeats(c, currentWinner.card, view.leadSuit!));
    if (feed) return { type: 'PLAY_CARD', cardId: feed.id, revision: view.revision };
  }

  // Otherwise avoid leading an unassigned high mission card early; play lowest non-mission card.
  const missionCardIds = new Set(openMissions.map(m => m.cardId));
  const pool = legal.filter(c => !missionCardIds.has(c.id));
  const pick = (pool.length ? pool : legal).sort((a, b) => strength(a) - strength(b))[0]!;
  return { type: 'PLAY_CARD', cardId: pick.id, revision: view.revision };
}

export function serializeGame(g: Game): string {
  return JSON.stringify(g);
}

export function restoreGame(raw: string): Game {
  const parsed = JSON.parse(raw) as Game;
  validateGame(parsed);
  return parsed;
}

export const spanCount = 5;
export const maxClashes = 8;
export type Faction = 'vanguard' | 'sappers';
export type CardKind =
  | 'shieldwall' | 'charge' | 'banner' | 'siege' | 'rally'
  | 'mine' | 'flank' | 'smoke' | 'breach' | 'sabotage';

export type DuelCard = { id: string; kind: CardKind; faction: Faction };
export type Seat = { id: string; name: string };
export type Player = Seat & { connected: boolean; faction: Faction; deck: DuelCard[]; hand: DuelCard[]; controlled: number };
export type Action = { type: 'PLAY_CARD'; cardId: string; span: number; revision: number };

export type Game = {
  gameVersion: 1; seed: number; rng: number; phase: 'PLAY' | 'GAME_OVER';
  revision: number; plays: number; active: string;
  spans: number[]; // -3..+3; >= +2 Vanguard controls, <= -2 Sappers control
  players: [Player, Player];
  winners: string[]; lastSummary: string;
};

export type PublicPlayer = Seat & { connected: boolean; faction: Faction; handCount: number; deckCount: number; controlled: number };
export type View = {
  gameVersion: 1; phase: Game['phase']; revision: number; clash: number; maxClashes: number; active: string;
  spans: number[]; players: [PublicPlayer, PublicPlayer];
  self: { id: string; faction: Faction; hand: DuelCard[] } | null;
  winners: string[]; lastSummary: string;
};

function need(ok: unknown, msg: string): asserts ok { if (!ok) throw new Error(msg); }
function rand(g: Game): number {
  g.rng = (g.rng + 0x6d2b79f5) >>> 0;
  let n = g.rng; n = Math.imul(n ^ (n >>> 15), n | 1); n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}
function shuffle<T>(g: Game, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand(g) * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}
const clamp = (v: number) => Math.max(-3, Math.min(3, v));

function buildDeck(g: Game, faction: Faction): DuelCard[] {
  const kinds: CardKind[] = faction === 'vanguard'
    ? ['shieldwall', 'shieldwall', 'shieldwall', 'charge', 'charge', 'charge', 'banner', 'banner', 'siege', 'siege', 'rally', 'rally']
    : ['mine', 'mine', 'mine', 'flank', 'flank', 'flank', 'smoke', 'smoke', 'breach', 'breach', 'sabotage', 'sabotage'];
  return shuffle(g, kinds.map((kind, i) => ({ id: `${faction[0]}-${i + 1}`, kind, faction })));
}

function updateControls(g: Game) {
  g.players[0].controlled = g.spans.filter(v => v >= 2).length;
  g.players[1].controlled = g.spans.filter(v => v <= -2).length;
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length === 2 && seats[0]!.id !== seats[1]!.id, 'Ironbridge requires exactly 2 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const g: Game = {
    gameVersion: 1, seed, rng: seed, phase: 'PLAY', revision: 0, plays: 0,
    active: seats[0]!.id, spans: [0, 0, 0, 0, 0],
    players: [
      { id: seats[0]!.id, name: seats[0]!.name, connected: true, faction: 'vanguard', deck: [], hand: [], controlled: 0 },
      { id: seats[1]!.id, name: seats[1]!.name, connected: true, faction: 'sappers', deck: [], hand: [], controlled: 0 },
    ],
    winners: [], lastSummary: `Duel opens — ${seats[0]!.name} (Vanguard) takes the first span.`,
  };
  for (const p of g.players) {
    p.deck = buildDeck(g, p.faction);
    p.hand = p.deck.splice(0, 4);
  }
  validateGame(g);
  return g;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1, 'Unsupported game version.');
  need(g.players.length === 2, 'Ironbridge requires 2 players.');
  need(g.spans.length === spanCount, 'Invalid bridge spans.');
  for (const v of g.spans) need(Number.isInteger(v) && v >= -3 && v <= 3, 'Span out of bounds.');
}

export function project(g: Game, viewerId: string | null): View {
  const viewer = viewerId ? g.players.find(p => p.id === viewerId) : null;
  return {
    gameVersion: 1, phase: g.phase, revision: g.revision,
    clash: Math.min(maxClashes, Math.floor(g.plays / 2) + 1), maxClashes,
    active: g.active, spans: [...g.spans],
    players: g.players.map(({ id, name, connected, faction, hand, deck, controlled }) => ({
      id, name, connected, faction, handCount: hand.length, deckCount: deck.length, controlled,
    })) as [PublicPlayer, PublicPlayer],
    self: viewer ? { id: viewer.id, faction: viewer.faction, hand: viewer.hand.map(c => ({ ...c })) } : null,
    winners: [...g.winners], lastSummary: g.lastSummary,
  };
}

function push(spans: number[], idx: number, delta: number) {
  if (idx >= 0 && idx < spanCount) spans[idx] = clamp(spans[idx]! + delta);
}

export function applyAction(original: Game, actorId: string, action: Action): Game {
  need(original.phase === 'PLAY', 'Duel is over.');
  need(action.revision === original.revision, 'Stale revision.');
  need(actorId === original.active, 'It is not your turn.');
  need(Number.isInteger(action.span) && action.span >= 0 && action.span < spanCount, 'Invalid span.');
  const g = structuredClone(original);
  const p = g.players.find(pl => pl.id === actorId)!;
  const cardIdx = p.hand.findIndex(c => c.id === action.cardId);
  need(cardIdx >= 0, 'Card not in hand.');
  const [card] = p.hand.splice(cardIdx, 1);
  const s = action.span;
  const dir = p.faction === 'vanguard' ? 1 : -1;

  switch (card!.kind) {
    case 'shieldwall': push(g.spans, s, 1 * dir); if (g.spans[s]! * dir < 0) push(g.spans, s, 1 * dir); break;
    case 'charge': push(g.spans, s, 2 * dir); break;
    case 'banner': push(g.spans, s, 1 * dir); push(g.spans, s - 1, 1 * dir); break;
    case 'siege': push(g.spans, s, 2 * dir); push(g.spans, s + 1, -1 * dir); break;
    case 'rally': for (let i = 0; i < spanCount; i++) if (i === 0 || i === 2 || i === 4) push(g.spans, i, 1 * dir); break;
    case 'mine': push(g.spans, s, 2 * dir); break;
    case 'flank': push(g.spans, s - 1, 1 * dir); push(g.spans, s + 1, 1 * dir); break;
    case 'smoke': g.spans[s] = 0; push(g.spans, s, 1 * dir); break;
    case 'breach': push(g.spans, s, 1 * dir); if (g.spans[s]! * dir < 0) push(g.spans, s, 1 * dir); break;
    case 'sabotage': push(g.spans, s, 1 * dir); push(g.spans, (s + 2) % spanCount, 1 * dir); break;
  }

  const nextCard = p.deck.pop();
  if (nextCard) p.hand.push(nextCard);
  g.revision++;
  g.plays++;
  updateControls(g);

  const [v, sp] = g.players;
  if (v.controlled >= 3 || sp.controlled >= 3 || g.plays >= maxClashes * 2) {
    g.phase = 'GAME_OVER';
    if (v.controlled > sp.controlled) g.winners = [v.id];
    else if (sp.controlled > v.controlled) g.winners = [sp.id];
    else {
      const balance = g.spans.reduce((a, b) => a + b, 0);
      g.winners = balance > 0 ? [v.id] : balance < 0 ? [sp.id] : [v.id, sp.id];
    }
    g.lastSummary = `${p.name} played ${card!.kind} on Span ${s + 1}. Duel complete! (${v.controlled}–${sp.controlled})`;
  } else {
    g.active = g.players.find(pl => pl.id !== actorId)!.id;
    g.lastSummary = `${p.name} played ${card!.kind} on Span ${s + 1}.`;
  }
  validateGame(g);
  return g;
}

export function nextBotAction(view: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  if (view.phase !== 'PLAY' || !view.self || view.active !== view.self.id || view.self.hand.length === 0) return null;
  if (difficulty === 'casual') {
    return { type: 'PLAY_CARD', cardId: view.self.hand[0]!.id, span: view.revision % spanCount, revision: view.revision };
  }
  const dir = view.self.faction === 'vanguard' ? 1 : -1;
  let bestSpan = 0, bestVal = -99;
  for (let i = 0; i < spanCount; i++) {
    const val = view.spans[i]! * dir;
    const score = val >= 2 ? 0 : val === 1 ? 5 : 3;
    if (score > bestVal) { bestVal = score; bestSpan = i; }
  }
  return { type: 'PLAY_CARD', cardId: view.self.hand[0]!.id, span: bestSpan, revision: view.revision };
}

export function serializeGame(g: Game): string { return JSON.stringify(g); }
export function restoreGame(raw: string): Game {
  const parsed = JSON.parse(raw) as Game;
  validateGame(parsed);
  return parsed;
}

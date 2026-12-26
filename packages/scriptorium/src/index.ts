export type CardId = 'ink' | 'parchment' | 'quill' | 'ledger' | 'charter' | 'press' | 'atelier' | 'guildhall' | 'folio' | 'masterwork';
export type Phase = 'PLAY' | 'GAME_OVER';
export type BotDifficulty = 'casual' | 'standard';

export type CardDef = {
  id: CardId;
  cost: number;
  coin: number;
  draw: number;
  buys: number;
  vp: number;
  autoCoin?: boolean;
};

export const cardDefs: Record<CardId, CardDef> = {
  ink: { id: 'ink', cost: 0, coin: 1, draw: 0, buys: 0, vp: 0, autoCoin: true },
  parchment: { id: 'parchment', cost: 0, coin: 0, draw: 0, buys: 0, vp: 0 },
  quill: { id: 'quill', cost: 2, coin: 1, draw: 1, buys: 0, vp: 0 },
  ledger: { id: 'ledger', cost: 3, coin: 2, draw: 0, buys: 0, vp: 0, autoCoin: true },
  charter: { id: 'charter', cost: 4, coin: 1, draw: 1, buys: 1, vp: 0 },
  press: { id: 'press', cost: 5, coin: 3, draw: 0, buys: 0, vp: 0, autoCoin: true },
  atelier: { id: 'atelier', cost: 4, coin: 1, draw: 0, buys: 0, vp: 2 },
  guildhall: { id: 'guildhall', cost: 6, coin: 3, draw: 1, buys: 1, vp: 0 },
  folio: { id: 'folio', cost: 5, coin: 0, draw: 0, buys: 0, vp: 3 },
  masterwork: { id: 'masterwork', cost: 8, coin: 0, draw: 0, buys: 0, vp: 6 },
};

export const marketCardIds: readonly CardId[] = ['quill', 'ledger', 'charter', 'atelier', 'press', 'guildhall', 'folio', 'masterwork'];

export type Action =
  | { type: 'PLAY_CARD'; revision: number; cardId: CardId }
  | { type: 'PLAY_ALL_COIN'; revision: number }
  | { type: 'BUY_CARD'; revision: number; cardId: CardId }
  | { type: 'END_TURN'; revision: number };

export type Player = {
  id: string;
  name: string;
  connected: boolean;
  draw: CardId[];
  hand: CardId[];
  played: CardId[];
  discard: CardId[];
};

export type Game = {
  gameVersion: 1;
  phase: Phase;
  players: Player[];
  active: string | null;
  turn: number;
  revision: number;
  rng: number;
  coin: number;
  buys: number;
  supply: Record<CardId, number>;
  winners: string[];
  lastSummary: string;
};

export type PlayerView = {
  id: string;
  name: string;
  connected: boolean;
  drawCount: number;
  handCount: number;
  played: CardId[];
  discardCount: number;
  discardTop: CardId | null;
  vp: number;
  deckSize: number;
};

export type View = {
  gameVersion: 1;
  phase: Phase;
  players: PlayerView[];
  active: string | null;
  turn: number;
  revision: number;
  coin: number;
  buys: number;
  supply: Record<CardId, number>;
  emptyPiles: number;
  winners: string[];
  lastSummary: string;
  self: { id: string; hand: CardId[]; played: CardId[]; coin: number; buys: number } | null;
};

function need(cond: unknown, msg: string): asserts cond {
  if (!cond) throw Error(msg);
}

function nextRand(state: number): [number, number] {
  const s = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 0x100000000, s];
}

function shuffle<T>(arr: T[], rng: number): [T[], number] {
  const out = [...arr];
  let s = rng;
  for (let i = out.length - 1; i > 0; i--) {
    const [r, ns] = nextRand(s);
    s = ns;
    const j = Math.floor(r * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return [out, s];
}

function drawCards(p: Player, count: number, rng: number): number {
  let s = rng;
  for (let i = 0; i < count; i++) {
    if (p.draw.length === 0) {
      if (p.discard.length === 0) break;
      const [shuffled, ns] = shuffle(p.discard, s);
      s = ns;
      p.draw = shuffled;
      p.discard = [];
    }
    const card = p.draw.pop();
    if (card) p.hand.push(card);
  }
  return s;
}

function countVp(p: Player): number {
  return [...p.draw, ...p.hand, ...p.played, ...p.discard].reduce((sum, id) => sum + cardDefs[id].vp, 0);
}

function countEmptyPiles(supply: Record<CardId, number>): number {
  return marketCardIds.filter(id => supply[id] <= 0).length;
}

function finishGame(g: Game, summary: string) {
  g.phase = 'GAME_OVER';
  g.active = null;
  const scores = g.players.map(p => ({ id: p.id, vp: countVp(p) }));
  const best = Math.max(...scores.map(s => s.vp));
  g.winners = scores.filter(s => s.vp === best).map(s => s.id);
  g.lastSummary = summary;
}

export function createGame(seats: { id: string; name: string }[], seed: number): Game {
  need(seats.length >= 2 && seats.length <= 4 && new Set(seats.map(s => s.id)).size === seats.length, 'Scriptorium needs 2–4 distinct players.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  let rng = (seed || 1) >>> 0;
  const players: Player[] = seats.map(s => {
    const starter: CardId[] = ['ink', 'ink', 'ink', 'ink', 'ink', 'ink', 'ink', 'parchment', 'parchment', 'parchment'];
    const [deck, nr] = shuffle(starter, rng);
    rng = nr;
    const p: Player = { id: s.id, name: s.name, connected: true, draw: deck, hand: [], played: [], discard: [] };
    rng = drawCards(p, 5, rng);
    return p;
  });
  const game: Game = {
    gameVersion: 1,
    phase: 'PLAY',
    players,
    active: players[0]!.id,
    turn: 1,
    revision: 0,
    rng,
    coin: 0,
    buys: 1,
    supply: {
      ink: 0, parchment: 0,
      quill: 10, ledger: 10, charter: 10, atelier: 10, press: 10, guildhall: 10,
      folio: 8, masterwork: seats.length <= 2 ? 6 : 8,
    },
    winners: [],
    lastSummary: `${players[0]!.name} opens the scriptorium.`,
  };
  validateGame(game);
  return game;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1 && g.players.length >= 2 && g.players.length <= 4, 'Invalid Scriptorium game.');
  need(g.phase === 'PLAY' || g.phase === 'GAME_OVER', 'Invalid Scriptorium phase.');
}

export function applyAction(before: Game, actorId: string, action: Action): Game {
  need(before.phase !== 'GAME_OVER', 'The match is over.');
  need(action.revision === before.revision, 'The table changed. Review the latest state.');
  need(before.active === actorId, 'Wait for your turn.');
  const g = structuredClone(before);
  const p = g.players.find(pl => pl.id === actorId)!;

  if (action.type === 'PLAY_CARD') {
    const idx = p.hand.indexOf(action.cardId);
    need(idx >= 0, 'Card is not in your hand.');
    const def = cardDefs[action.cardId];
    p.hand.splice(idx, 1);
    p.played.push(action.cardId);
    g.coin += def.coin;
    g.buys += def.buys;
    if (def.draw > 0) g.rng = drawCards(p, def.draw, g.rng);
    g.lastSummary = `${p.name} played ${action.cardId}.`;
  } else if (action.type === 'PLAY_ALL_COIN') {
    let playedCount = 0;
    const keep: CardId[] = [];
    for (const cid of p.hand) {
      const def = cardDefs[cid];
      if (def.autoCoin) {
        p.played.push(cid);
        g.coin += def.coin;
        playedCount++;
      } else {
        keep.push(cid);
      }
    }
    need(playedCount > 0, 'No coin cards in hand.');
    p.hand = keep;
    g.lastSummary = `${p.name} played ${playedCount} coin cards (${g.coin} coin).`;
  } else if (action.type === 'BUY_CARD') {
    need(marketCardIds.includes(action.cardId), 'That card cannot be bought.');
    const def = cardDefs[action.cardId];
    need(g.buys > 0, 'No buys remaining.');
    need(g.supply[action.cardId] > 0, 'That supply pile is empty.');
    need(g.coin >= def.cost, `Need ${def.cost} coin.`);
    g.coin -= def.cost;
    g.buys -= 1;
    g.supply[action.cardId] -= 1;
    p.discard.push(action.cardId);
    g.lastSummary = `${p.name} bought ${action.cardId}.`;
    if (g.supply.masterwork === 0 || countEmptyPiles(g.supply) >= 3) {
      finishGame(g, `${p.name} completed the scriptorium!`);
      g.revision++;
      return g;
    }
  } else if (action.type === 'END_TURN') {
    p.discard.push(...p.hand, ...p.played);
    p.hand = [];
    p.played = [];
    g.rng = drawCards(p, 5, g.rng);
    const nextIdx = (g.players.findIndex(pl => pl.id === p.id) + 1) % g.players.length;
    g.active = g.players[nextIdx]!.id;
    g.turn++;
    g.coin = 0;
    g.buys = 1;
    g.lastSummary = `${g.players[nextIdx]!.name}’s turn.`;
  } else {
    throw Error('Invalid Scriptorium action.');
  }

  g.revision++;
  return g;
}

export function project(g: Game, viewerId?: string | null): View {
  const selfP = g.players.find(p => p.id === viewerId);
  return {
    gameVersion: g.gameVersion,
    phase: g.phase,
    players: g.players.map(p => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
      drawCount: p.draw.length,
      handCount: p.hand.length,
      played: [...p.played],
      discardCount: p.discard.length,
      discardTop: p.discard.at(-1) ?? null,
      vp: countVp(p),
      deckSize: p.draw.length + p.hand.length + p.played.length + p.discard.length,
    })),
    active: g.active,
    turn: g.turn,
    revision: g.revision,
    coin: g.coin,
    buys: g.buys,
    supply: { ...g.supply },
    emptyPiles: countEmptyPiles(g.supply),
    winners: [...g.winners],
    lastSummary: g.lastSummary,
    self: selfP ? { id: selfP.id, hand: [...selfP.hand], played: [...selfP.played], coin: g.coin, buys: g.buys } : null,
  };
}

export function nextBotAction(v: View, difficulty: BotDifficulty = 'standard'): Action | null {
  if (v.phase !== 'PLAY' || !v.self || v.active !== v.self.id) return null;
  const hand = v.self.hand;
  const actionable = hand.find(c => !cardDefs[c].autoCoin && (cardDefs[c].coin > 0 || cardDefs[c].draw > 0));
  if (actionable) return { type: 'PLAY_CARD', revision: v.revision, cardId: actionable };
  if (hand.some(c => cardDefs[c].autoCoin)) return { type: 'PLAY_ALL_COIN', revision: v.revision };
  if (v.buys > 0) {
    const order: CardId[] = difficulty === 'casual'
      ? ['folio', 'masterwork', 'ledger', 'quill', 'atelier', 'press', 'charter', 'guildhall']
      : ['masterwork', 'guildhall', 'folio', 'press', 'atelier', 'charter', 'ledger', 'quill'];
    const buy = order.find(id => v.supply[id] > 0 && v.coin >= cardDefs[id].cost);
    if (buy) return { type: 'BUY_CARD', revision: v.revision, cardId: buy };
  }
  return { type: 'END_TURN', revision: v.revision };
}

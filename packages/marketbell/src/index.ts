export const goods = ['spice', 'silk', 'amber', 'tea'] as const;
export type GoodId = typeof goods[number];
export const maxRounds = 6;
export const startCash = 20;

export type Order = { commodity: GoodId; side: 'BUY' | 'SELL' | 'HOLD'; qty: 0 | 1 | 2 };
export type Action = Order & { type: 'SUBMIT_ORDER'; revision: number };
export type Seat = { id: string; name: string };
export type Player = Seat & {
  connected: boolean; cash: number; holdings: Record<GoodId, number>;
  pendingOrder: Order | null; score: number;
};

export type Game = {
  gameVersion: 1; seed: number; rng: number; phase: 'ORDER' | 'GAME_OVER';
  revision: number; stepRevision: number; round: number;
  prices: Record<GoodId, number>;
  news: Record<GoodId, number>;
  lastOrders: { playerId: string; name: string; order: Order }[] | null;
  players: Player[]; winners: string[]; lastSummary: string;
};

export type PublicPlayer = Seat & {
  connected: boolean; cash: number; holdings: Record<GoodId, number>;
  locked: boolean; score: number;
};

export type View = {
  gameVersion: 1; phase: Game['phase']; revision: number; stepRevision: number; round: number; maxRounds: number;
  prices: Record<GoodId, number>; news: Record<GoodId, number>;
  lastOrders: Game['lastOrders'];
  players: PublicPlayer[];
  self: { id: string; pendingOrder: Order | null; cash: number; holdings: Record<GoodId, number> } | null;
  winners: string[]; lastSummary: string;
};

function need(ok: unknown, msg: string): asserts ok { if (!ok) throw new Error(msg); }
function rand(g: Game): number {
  g.rng = (g.rng + 0x6d2b79f5) >>> 0;
  let n = g.rng; n = Math.imul(n ^ (n >>> 15), n | 1); n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}
const clampPrice = (p: number) => Math.max(2, Math.min(14, p));
export function netWorth(cash: number, holdings: Record<GoodId, number>, prices: Record<GoodId, number>): number {
  return cash + goods.reduce((s, id) => s + holdings[id] * prices[id], 0);
}
function rollNews(g: Game): Record<GoodId, number> {
  const news: Record<GoodId, number> = { spice: 0, silk: 0, amber: 0, tea: 0 };
  const up = goods[Math.floor(rand(g) * goods.length)]!;
  let down = goods[Math.floor(rand(g) * goods.length)]!;
  if (down === up) down = goods[(goods.indexOf(up) + 1) % goods.length]!;
  news[up] = 1;
  news[down] = -1;
  return news;
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length >= 2 && seats.length <= 6 && new Set(seats.map(s => s.id)).size === seats.length, 'Marketbell needs 2–6 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const prices: Record<GoodId, number> = { spice: 6, silk: 6, amber: 6, tea: 6 };
  const g: Game = {
    gameVersion: 1, seed, rng: seed, phase: 'ORDER', revision: 0, stepRevision: 0, round: 1,
    prices, news: { spice: 0, silk: 0, amber: 0, tea: 0 }, lastOrders: null,
    players: seats.map((s, idx) => {
      const holdings: Record<GoodId, number> = { spice: 0, silk: 0, amber: 0, tea: 0 };
      holdings[goods[idx % goods.length]!] = 1;
      return { id: s.id, name: s.name, connected: true, cash: startCash, holdings, pendingOrder: null, score: netWorth(startCash, holdings, prices) };
    }),
    winners: [], lastSummary: 'Opening bell — submit a sealed order for Round 1.',
  };
  g.news = rollNews(g);
  validateGame(g);
  return g;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1, 'Unsupported game version.');
  need(g.players.length >= 2 && g.players.length <= 6, 'Invalid player count.');
  need(g.round >= 1 && g.round <= maxRounds, 'Invalid round.');
  for (const id of goods) need(g.prices[id] >= 2 && g.prices[id] <= 14, 'Invalid price.');
  for (const p of g.players) {
    need(Number.isInteger(p.cash) && p.cash >= 0, 'Invalid cash.');
    for (const id of goods) need(Number.isInteger(p.holdings[id]) && p.holdings[id] >= 0, 'Invalid holding.');
  }
}

export function project(g: Game, viewerId: string | null): View {
  const viewer = viewerId ? g.players.find(p => p.id === viewerId) : null;
  return {
    gameVersion: 1, phase: g.phase, revision: g.revision, stepRevision: g.stepRevision, round: g.round, maxRounds,
    prices: { ...g.prices }, news: { ...g.news },
    lastOrders: g.lastOrders ? g.lastOrders.map(e => ({ ...e, order: { ...e.order } })) : null,
    players: g.players.map(({ id, name, connected, cash, holdings, pendingOrder, score }) => ({
      id, name, connected, cash, holdings: { ...holdings }, locked: pendingOrder !== null, score,
    })),
    self: viewer ? { id: viewer.id, pendingOrder: viewer.pendingOrder ? { ...viewer.pendingOrder } : null, cash: viewer.cash, holdings: { ...viewer.holdings } } : null,
    winners: [...g.winners], lastSummary: g.lastSummary,
  };
}

export function applyAction(original: Game, actorId: string, action: Action): Game {
  need(original.phase === 'ORDER', 'Market is closed.');
  need(action.revision >= original.stepRevision && action.revision <= original.revision, 'Stale round revision.');
  need(goods.includes(action.commodity), 'Invalid commodity.');
  need(['BUY', 'SELL', 'HOLD'].includes(action.side), 'Invalid order side.');
  need(action.qty === 0 || action.qty === 1 || action.qty === 2, 'Invalid quantity.');
  const g = structuredClone(original);
  const p = g.players.find(pl => pl.id === actorId);
  need(p && p.pendingOrder === null, 'Already submitted or invalid seat.');
  const qty = action.side === 'HOLD' ? 0 : action.qty;
  const price = g.prices[action.commodity];
  if (action.side === 'BUY') need(p.cash >= price * qty, 'Insufficient cash for order.');
  if (action.side === 'SELL') need(p.holdings[action.commodity] >= qty, 'Insufficient stock to sell.');

  p.pendingOrder = { commodity: action.commodity, side: qty === 0 ? 'HOLD' : action.side, qty };
  g.revision++;

  if (g.players.every(pl => pl.pendingOrder !== null)) {
    const net: Record<GoodId, number> = { spice: 0, silk: 0, amber: 0, tea: 0 };
    const resolved: { playerId: string; name: string; order: Order }[] = [];
    for (const pl of g.players) {
      const o = pl.pendingOrder!;
      resolved.push({ playerId: pl.id, name: pl.name, order: o });
      const pr = g.prices[o.commodity];
      if (o.side === 'BUY' && pl.cash >= pr * o.qty) {
        pl.cash -= pr * o.qty; pl.holdings[o.commodity] += o.qty; net[o.commodity] += o.qty;
      } else if (o.side === 'SELL' && pl.holdings[o.commodity] >= o.qty) {
        pl.cash += pr * o.qty; pl.holdings[o.commodity] -= o.qty; net[o.commodity] -= o.qty;
      }
      pl.pendingOrder = null;
    }
    for (const id of goods) g.prices[id] = clampPrice(g.prices[id] + net[id] + g.news[id]);
    for (const pl of g.players) pl.score = netWorth(pl.cash, pl.holdings, g.prices);
    g.lastOrders = resolved;

    if (g.round >= maxRounds) {
      g.phase = 'GAME_OVER';
      const top = Math.max(...g.players.map(pl => pl.score));
      g.winners = g.players.filter(pl => pl.score === top).map(pl => pl.id);
      g.lastSummary = `Closing bell! Final valuation leader: ${top}g.`;
    } else {
      g.round++;
      g.stepRevision = g.revision;
      g.news = rollNews(g);
      g.lastSummary = `Round ${g.round - 1} orders cleared — prices updated for Round ${g.round}.`;
    }
  }
  validateGame(g);
  return g;
}

export function nextBotAction(view: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  if (view.phase !== 'ORDER' || !view.self || view.self.pendingOrder !== null) return null;
  if (difficulty === 'casual') {
    return { type: 'SUBMIT_ORDER', commodity: 'spice', side: 'HOLD', qty: 0, revision: view.stepRevision };
  }
  const bestUp = goods.find(id => view.news[id] > 0) ?? 'spice';
  const bestDown = goods.find(id => view.news[id] < 0) ?? 'tea';
  if (view.self.holdings[bestDown] >= 1 && view.prices[bestDown] >= 5) {
    return { type: 'SUBMIT_ORDER', commodity: bestDown, side: 'SELL', qty: 1, revision: view.stepRevision };
  }
  if (view.self.cash >= view.prices[bestUp]) {
    return { type: 'SUBMIT_ORDER', commodity: bestUp, side: 'BUY', qty: 1, revision: view.stepRevision };
  }
  return { type: 'SUBMIT_ORDER', commodity: bestUp, side: 'HOLD', qty: 0, revision: view.stepRevision };
}

export function serializeGame(g: Game): string { return JSON.stringify(g); }
export function restoreGame(raw: string): Game {
  const parsed = JSON.parse(raw) as Game;
  validateGame(parsed);
  return parsed;
}

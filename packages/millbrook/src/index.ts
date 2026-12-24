export const seasons = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = typeof seasons[number];
export const slotIds = ['forest', 'quarry', 'granary', 'market', 'guildhall', 'chapel', 'sawmill', 'farm'] as const;
export type SlotId = typeof slotIds[number];

export type Resources = { wood: number; stone: number; grain: number; coin: number };
export type Building = { id: string; name: string; cost: Partial<Resources>; pts: number };

const buildingDeckDef: readonly Omit<Building, 'id'>[] = [
  { name: 'Granary Loft', cost: { wood: 2, coin: 1 }, pts: 3 },
  { name: 'Stone Well', cost: { stone: 2 }, pts: 3 },
  { name: 'Timber Mill', cost: { wood: 2, stone: 1 }, pts: 4 },
  { name: 'Baker House', cost: { wood: 1, stone: 1, coin: 2 }, pts: 4 },
  { name: 'Bridge Arch', cost: { stone: 2, coin: 2 }, pts: 5 },
  { name: 'Guild Barn', cost: { wood: 3, coin: 1 }, pts: 5 },
  { name: 'Clock Tower', cost: { wood: 2, stone: 2, coin: 1 }, pts: 6 },
  { name: 'Abbey Hall', cost: { stone: 3, coin: 2 }, pts: 6 },
  { name: 'Sawhouse', cost: { wood: 2 }, pts: 3 },
  { name: 'River Dock', cost: { wood: 1, coin: 2 }, pts: 3 },
  { name: 'Masonry Yard', cost: { stone: 2, wood: 1 }, pts: 4 },
  { name: 'Town Bell', cost: { stone: 2, coin: 1 }, pts: 4 },
];

export type Seat = { id: string; name: string };
export type Player = Seat & { connected: boolean; score: number; workersLeft: number; resources: Resources; built: number };
export type Action = { type: 'PLACE_WORKER'; slot: SlotId; buildId?: string | null; revision: number };

export type Game = {
  gameVersion: 1; seed: number; rng: number; phase: 'PLAY' | 'GAME_OVER';
  revision: number; seasonIdx: number; startPlayer: string; active: string;
  occupied: Record<SlotId, string | null>;
  deck: Building[]; market: Building[];
  players: Player[]; winners: string[]; lastSummary: string;
};

export type View = {
  gameVersion: 1; phase: Game['phase']; revision: number; season: Season; seasonNumber: number; maxSeasons: number;
  startPlayer: string; active: string; occupied: Record<SlotId, string | null>;
  market: Building[]; players: Player[]; self: { id: string; resources: Resources; workersLeft: number } | null;
  winners: string[]; lastSummary: string;
};

function need(ok: unknown, msg: string): asserts ok { if (!ok) throw new Error(msg); }
function rand(g: Game): number {
  g.rng = (g.rng + 0x6d2b79f5) >>> 0;
  let n = g.rng; n = Math.imul(n ^ (n >>> 15), n | 1); n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}
function emptyOccupied(): Record<SlotId, string | null> {
  return { forest: null, quarry: null, granary: null, market: null, guildhall: null, chapel: null, sawmill: null, farm: null };
}
export function canAfford(r: Resources, b: Building): boolean {
  return r.wood >= (b.cost.wood ?? 0) && r.stone >= (b.cost.stone ?? 0) && r.grain >= (b.cost.grain ?? 0) && r.coin >= (b.cost.coin ?? 0);
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length >= 2 && seats.length <= 4 && new Set(seats.map(s => s.id)).size === seats.length, 'Millbrook needs 2–4 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const g: Game = {
    gameVersion: 1, seed, rng: seed, phase: 'PLAY', revision: 0, seasonIdx: 0,
    startPlayer: seats[0]!.id, active: seats[0]!.id, occupied: emptyOccupied(), deck: [], market: [],
    players: seats.map(s => ({ id: s.id, name: s.name, connected: true, score: 0, workersLeft: 2, resources: { wood: 1, stone: 1, grain: 1, coin: 1 }, built: 0 })),
    winners: [], lastSummary: `Spring begins — ${seats[0]!.name} places a worker.`,
  };
  const deck = buildingDeckDef.map((b, i) => ({ ...b, id: `b-${i + 1}` }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand(g) * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  g.market = deck.splice(0, 4);
  g.deck = deck;
  validateGame(g);
  return g;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1, 'Unsupported game version.');
  need(g.players.length >= 2 && g.players.length <= 4, 'Invalid player count.');
  need(g.seasonIdx >= 0 && g.seasonIdx < seasons.length, 'Invalid season.');
  for (const p of g.players) {
    need(p.workersLeft >= 0 && p.workersLeft <= 2, 'Invalid workersLeft.');
    need(p.resources.wood >= 0 && p.resources.stone >= 0 && p.resources.grain >= 0 && p.resources.coin >= 0, 'Negative resources.');
  }
}

export function project(g: Game, viewerId: string | null): View {
  const viewer = viewerId ? g.players.find(p => p.id === viewerId) : null;
  return {
    gameVersion: 1, phase: g.phase, revision: g.revision, season: seasons[g.seasonIdx]!,
    seasonNumber: g.seasonIdx + 1, maxSeasons: seasons.length,
    startPlayer: g.startPlayer, active: g.active, occupied: { ...g.occupied },
    market: g.market.map(b => ({ ...b, cost: { ...b.cost } })),
    players: g.players.map(p => ({ ...p, resources: { ...p.resources } })),
    self: viewer ? { id: viewer.id, resources: { ...viewer.resources }, workersLeft: viewer.workersLeft } : null,
    winners: [...g.winners], lastSummary: g.lastSummary,
  };
}

export function applyAction(original: Game, actorId: string, action: Action): Game {
  need(original.phase === 'PLAY', 'Match is over.');
  need(action.revision === original.revision, 'Stale revision.');
  need(actorId === original.active, 'It is not your turn.');
  need(slotIds.includes(action.slot), 'Invalid slot.');
  const g = structuredClone(original);
  const p = g.players.find(pl => pl.id === actorId)!;
  need(p.workersLeft > 0, 'No workers remaining.');
  need(g.occupied[action.slot] === null, 'Slot already occupied this season.');

  g.occupied[action.slot] = p.id;
  p.workersLeft--;
  g.revision++;

  switch (action.slot) {
    case 'forest': p.resources.wood += 2; break;
    case 'quarry': p.resources.stone += 2; break;
    case 'granary': p.resources.grain += 2; break;
    case 'market': p.resources.coin += 2; p.resources.grain += 1; break;
    case 'guildhall': p.resources.wood += 1; p.resources.stone += 1; p.resources.coin += 1; break;
    case 'chapel': p.score += 2; g.startPlayer = p.id; break;
    case 'sawmill': p.resources.wood += 1; p.resources.coin += 1; break;
    case 'farm': p.resources.grain += 1; p.resources.coin += 1; break;
  }

  let builtNote = '';
  if (action.buildId) {
    const idx = g.market.findIndex(b => b.id === action.buildId);
    need(idx >= 0, 'Unknown building contract.');
    const b = g.market[idx]!;
    need(canAfford(p.resources, b), 'Cannot afford building.');
    p.resources.wood -= b.cost.wood ?? 0;
    p.resources.stone -= b.cost.stone ?? 0;
    p.resources.grain -= b.cost.grain ?? 0;
    p.resources.coin -= b.cost.coin ?? 0;
    p.score += b.pts;
    p.built++;
    g.market.splice(idx, 1);
    const nextB = g.deck.pop();
    if (nextB) g.market.push(nextB);
    builtNote = ` and built ${b.name} (+${b.pts} pts)`;
  }

  if (g.players.every(pl => pl.workersLeft === 0)) {
    for (const pl of g.players) {
      if (pl.resources.grain >= 1) pl.resources.grain--;
      else pl.score = Math.max(0, pl.score - 1);
    }
    if (g.seasonIdx >= seasons.length - 1) {
      g.phase = 'GAME_OVER';
      const top = Math.max(...g.players.map(pl => pl.score));
      g.winners = g.players.filter(pl => pl.score === top).map(pl => pl.id);
      g.lastSummary = `${p.name} used ${action.slot}${builtNote}. Winter ends — top score: ${top}!`;
    } else {
      g.seasonIdx++;
      g.occupied = emptyOccupied();
      for (const pl of g.players) pl.workersLeft = 2;
      g.active = g.startPlayer;
      g.lastSummary = `${p.name} used ${action.slot}${builtNote}. Grain upkeep paid — ${seasons[g.seasonIdx]} begins!`;
    }
  } else {
    const currIdx = g.players.findIndex(pl => pl.id === actorId);
    for (let s = 1; s <= g.players.length; s++) {
      const cand = g.players[(currIdx + s) % g.players.length]!;
      if (cand.workersLeft > 0) { g.active = cand.id; break; }
    }
    g.lastSummary = `${p.name} placed a worker at ${action.slot}${builtNote}.`;
  }
  validateGame(g);
  return g;
}

export function nextBotAction(view: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  if (view.phase !== 'PLAY' || !view.self || view.active !== view.self.id) return null;
  const open = slotIds.filter(s => view.occupied[s] === null);
  if (open.length === 0) return null;
  if (difficulty === 'casual') return { type: 'PLACE_WORKER', slot: open[0]!, buildId: null, revision: view.revision };
  const slot = (view.self.resources.grain === 0 && open.includes('granary')) ? 'granary'
    : open.includes('chapel') ? 'chapel'
      : open.includes('guildhall') ? 'guildhall'
        : open[0]!;
  const after = { ...view.self.resources };
  if (slot === 'forest') after.wood += 2;
  else if (slot === 'quarry') after.stone += 2;
  else if (slot === 'granary') after.grain += 2;
  else if (slot === 'market') { after.coin += 2; after.grain += 1; }
  else if (slot === 'guildhall') { after.wood++; after.stone++; after.coin++; }
  else if (slot === 'sawmill') { after.wood++; after.coin++; }
  else if (slot === 'farm') { after.grain++; after.coin++; }
  const build = [...view.market].filter(b => canAfford(after, b)).sort((a, b) => b.pts - a.pts)[0] ?? null;
  return { type: 'PLACE_WORKER', slot, buildId: build?.id ?? null, revision: view.revision };
}

export function serializeGame(g: Game): string { return JSON.stringify(g); }
export function restoreGame(raw: string): Game {
  const parsed = JSON.parse(raw) as Game;
  validateGame(parsed);
  return parsed;
}

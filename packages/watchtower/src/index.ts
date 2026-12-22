export const trackIds = ['gate', 'wall', 'beacon', 'stores'] as const;
export type TrackId = typeof trackIds[number];
export const maxIntegrity = 6;
export const maxWatches = 8;

export type DutyKind = 'fortify' | 'rally' | 'scout' | 'mend';
export type DutyCard = { id: string; kind: DutyKind; track: TrackId | 'any'; power: number };
export type Threat = { id: string; track: TrackId; damage: number };
export type Seat = { id: string; name: string };
export type Player = Seat & { connected: boolean; hand: DutyCard[] };

export type Action =
  | { type: 'PLAY_CARD'; cardId: string; track: TrackId; revision: number }
  | { type: 'REST'; revision: number };

export type Game = {
  gameVersion: 1;
  seed: number;
  rng: number;
  phase: 'DEFEND' | 'GAME_OVER';
  revision: number;
  watch: number;
  integrity: Record<TrackId, number>;
  threatDeck: Threat[];
  activeThreat: Threat | null;
  dutyDeck: DutyCard[];
  discard: DutyCard[];
  players: Player[];
  active: string | null;
  turnsTakenInWatch: number;
  result: 'win' | 'loss' | null;
  winners: string[];
  lastSummary: string;
};

export type PublicPlayer = Seat & { connected: boolean; handCount: number };
export type View = {
  gameVersion: 1;
  phase: Game['phase'];
  revision: number;
  watch: number;
  maxWatches: number;
  maxIntegrity: number;
  integrity: Record<TrackId, number>;
  activeThreat: Threat | null;
  threatRemaining: number;
  dutyRemaining: number;
  active: string | null;
  players: PublicPlayer[];
  self: { id: string; hand: DutyCard[]; legalCards: string[] } | null;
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

function makeThreatDeck(g: Game): Threat[] {
  const deck: Threat[] = [];
  for (let i = 0; i < maxWatches; i++) {
    const track = trackIds[i % trackIds.length]!;
    deck.push({ id: `threat-${i + 1}`, track, damage: i >= 4 ? 2 : 1 });
  }
  return shuffle(g, deck);
}

function makeDutyDeck(g: Game): DutyCard[] {
  const deck: DutyCard[] = [];
  let seq = 1;
  for (const track of trackIds) {
    deck.push({ id: `duty-${seq++}`, kind: 'fortify', track, power: 2 });
    deck.push({ id: `duty-${seq++}`, kind: 'mend', track, power: 1 });
    deck.push({ id: `duty-${seq++}`, kind: 'fortify', track: 'any', power: 1 });
  }
  for (let i = 0; i < 4; i++) deck.push({ id: `duty-${seq++}`, kind: 'rally', track: 'any', power: 1 });
  for (let i = 0; i < 4; i++) deck.push({ id: `duty-${seq++}`, kind: 'scout', track: 'any', power: 1 });
  return shuffle(g, deck);
}

function drawDuty(g: Game, p: Player, count = 1) {
  while (count-- > 0 && p.hand.length < 4) {
    if (!g.dutyDeck.length && g.discard.length) {
      g.dutyDeck = shuffle(g, g.discard.splice(0));
    }
    const card = g.dutyDeck.pop();
    if (!card) break;
    p.hand.push(card);
  }
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length >= 1 && seats.length <= 4 && new Set(seats.map(s => s.id)).size === seats.length, 'Watchtower needs 1–4 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const g: Game = {
    gameVersion: 1,
    seed,
    rng: seed,
    phase: 'DEFEND',
    revision: 0,
    watch: 1,
    integrity: { gate: 4, wall: 4, beacon: 4, stores: 4 },
    threatDeck: [],
    activeThreat: null,
    dutyDeck: [],
    discard: [],
    players: seats.map(s => ({ id: s.id, name: s.name, connected: true, hand: [] })),
    active: seats[0]!.id,
    turnsTakenInWatch: 0,
    result: null,
    winners: [],
    lastSummary: 'Night watch begins. Keep the tower standing through 8 watches.',
  };
  g.threatDeck = makeThreatDeck(g);
  g.dutyDeck = makeDutyDeck(g);
  g.activeThreat = g.threatDeck.pop() ?? null;
  for (const p of g.players) drawDuty(g, p, 3);
  validateGame(g);
  return g;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1, 'Unsupported game version.');
  need(g.players.length >= 1 && g.players.length <= 4, 'Invalid player count.');
  for (const id of trackIds) {
    const val = g.integrity[id];
    need(Number.isInteger(val) && val >= 0 && val <= maxIntegrity, `Invalid integrity for ${id}.`);
  }
  need(g.watch >= 1 && g.watch <= maxWatches + 1, 'Invalid watch number.');
  if (g.phase === 'DEFEND') {
    need(g.active !== null && g.players.some(p => p.id === g.active), 'Missing active defender.');
    need(g.result === null, 'Active game cannot have result.');
  } else {
    need(g.result === 'win' || g.result === 'loss', 'Finished game needs result.');
  }
}

export function project(g: Game, viewerId: string | null): View {
  const viewer = viewerId ? g.players.find(p => p.id === viewerId) : null;
  return {
    gameVersion: 1,
    phase: g.phase,
    revision: g.revision,
    watch: Math.min(g.watch, maxWatches),
    maxWatches,
    maxIntegrity,
    integrity: { ...g.integrity },
    activeThreat: g.activeThreat ? { ...g.activeThreat } : null,
    threatRemaining: g.threatDeck.length,
    dutyRemaining: g.dutyDeck.length,
    active: g.active,
    players: g.players.map(({ id, name, connected, hand }) => ({ id, name, connected, handCount: hand.length })),
    self: viewer ? {
      id: viewer.id,
      hand: viewer.hand.map(c => ({ ...c })),
      legalCards: g.phase === 'DEFEND' && g.active === viewer.id ? viewer.hand.map(c => c.id) : [],
    } : null,
    result: g.result,
    winners: [...g.winners],
    lastSummary: g.lastSummary,
  };
}

function endMatch(g: Game, result: 'win' | 'loss', summary: string) {
  g.phase = 'GAME_OVER';
  g.active = null;
  g.result = result;
  g.winners = result === 'win' ? g.players.map(p => p.id) : [];
  g.lastSummary = summary;
}

export function applyAction(original: Game, actorId: string, action: Action): Game {
  need(original.phase === 'DEFEND', 'Match is over.');
  need(original.active === actorId && action.revision === original.revision, 'Stale or unavailable turn.');
  const g = structuredClone(original);
  const p = g.players.find(x => x.id === actorId)!;

  if (action.type === 'REST') {
    drawDuty(g, p, 2);
    g.lastSummary = `${p.name} rested and drew duty cards.`;
  } else {
    need(trackIds.includes(action.track), 'Invalid track.');
    const idx = p.hand.findIndex(c => c.id === action.cardId);
    need(idx >= 0, 'Card not in hand.');
    const [card] = p.hand.splice(idx, 1);
    g.discard.push(card!);
    const bonus = card!.track === 'any' || card!.track === action.track ? card!.power : 1;
    if (card!.kind === 'rally') {
      for (const tid of trackIds) g.integrity[tid] = Math.min(maxIntegrity, g.integrity[tid] + 1);
      g.lastSummary = `${p.name} rallied all sections (+1 each).`;
    } else if (card!.kind === 'scout') {
      if (g.activeThreat && g.activeThreat.damage > 0) g.activeThreat.damage = Math.max(0, g.activeThreat.damage - 1);
      g.integrity[action.track] = Math.min(maxIntegrity, g.integrity[action.track] + 1);
      g.lastSummary = `${p.name} scouted the threat (-1 dmg) and reinforced ${action.track}.`;
    } else {
      g.integrity[action.track] = Math.min(maxIntegrity, g.integrity[action.track] + bonus);
      g.lastSummary = `${p.name} reinforced ${action.track} (+${bonus}).`;
    }
    drawDuty(g, p, 1);
  }

  g.revision++;
  g.turnsTakenInWatch++;

  if (g.turnsTakenInWatch >= g.players.length) {
    // Resolve the night watch threat once every defender has acted.
    if (g.activeThreat && g.activeThreat.damage > 0) {
      g.integrity[g.activeThreat.track] = Math.max(0, g.integrity[g.activeThreat.track] - g.activeThreat.damage);
      g.lastSummary += ` Threat struck ${g.activeThreat.track} (-${g.activeThreat.damage}).`;
    }
    const collapsed = trackIds.filter(id => g.integrity[id] === 0).length;
    if (collapsed >= 2) {
      endMatch(g, 'loss', `The watchtower fell after ${collapsed} sections collapsed on watch ${g.watch}.`);
      validateGame(g);
      return g;
    }
    if (g.watch >= maxWatches) {
      endMatch(g, 'win', 'Dawn breaks! The watchtower held through all 8 watches.');
      validateGame(g);
      return g;
    }
    g.watch++;
    g.turnsTakenInWatch = 0;
    g.activeThreat = g.threatDeck.pop() ?? null;
  }

  const nextIdx = (g.players.findIndex(x => x.id === actorId) + 1) % g.players.length;
  g.active = g.players[nextIdx]!.id;
  validateGame(g);
  return g;
}

export function nextBotAction(view: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  if (view.phase !== 'DEFEND' || !view.self || view.active !== view.self.id) return null;
  if (!view.self.hand.length) return { type: 'REST', revision: view.revision };
  const lowestTrack = [...trackIds].sort((a, b) => view.integrity[a] - view.integrity[b])[0]!;
  if (difficulty === 'casual') {
    const first = view.self.hand[0]!;
    return { type: 'PLAY_CARD', cardId: first.id, track: first.track === 'any' ? lowestTrack : first.track, revision: view.revision };
  }
  const target = view.activeThreat && view.activeThreat.damage > 0 && view.integrity[view.activeThreat.track] <= 2
    ? view.activeThreat.track
    : lowestTrack;
  const best = view.self.hand.find(c => c.kind === 'rally' || c.track === target)
    ?? view.self.hand.find(c => c.kind === 'scout')
    ?? view.self.hand[0]!;
  return { type: 'PLAY_CARD', cardId: best.id, track: target, revision: view.revision };
}

export function serializeGame(g: Game): string {
  return JSON.stringify(g);
}

export function restoreGame(raw: string): Game {
  const parsed = JSON.parse(raw) as Game;
  validateGame(parsed);
  return parsed;
}

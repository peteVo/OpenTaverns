export const maxExpeditions = 5;
export const hazardTypes = ['flood', 'quake', 'gas', 'bats', 'dark'] as const;
export type HazardType = typeof hazardTypes[number];
export type Choice = 'PRESS' | 'RETREAT';
export type Card =
  | { id: string; kind: 'treasure'; value: number }
  | { id: string; kind: 'artifact'; value: number }
  | { id: string; kind: 'hazard'; hazard: HazardType };
export type Seat = { id: string; name: string };
export type Player = Seat & {
  connected: boolean;
  banked: number;
  carried: number;
  inCave: boolean;
  pending: Choice | null;
};
export type Action = { type: 'DECIDE'; choice: Choice; revision: number };
export type Game = {
  gameVersion: 1;
  seed: number;
  rng: number;
  phase: 'DECIDE' | 'GAME_OVER';
  revision: number;
  stepRevision: number;
  expedition: number;
  deck: Card[];
  trail: Card[];
  trailGems: number;
  trailArtifacts: number;
  lastSummary: string;
  players: Player[];
  winners: string[];
};

const treasureValues = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16];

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

function buildDeck(g: Game, expedition: number): Card[] {
  const deck: Card[] = [];
  treasureValues.forEach((value, idx) => deck.push({ id: `e${expedition}-t${idx}`, kind: 'treasure', value }));
  for (let i = 0; i < 3; i++) deck.push({ id: `e${expedition}-a${i}`, kind: 'artifact', value: expedition >= 4 ? 8 : 5 });
  for (const hazard of hazardTypes) {
    for (let i = 0; i < 3; i++) deck.push({ id: `e${expedition}-h-${hazard}-${i}`, kind: 'hazard', hazard });
  }
  return shuffle(g, deck);
}

function revealCard(g: Game, active: Player[]): { collapsed: boolean; note: string } {
  const card = g.deck.pop();
  if (!card) return { collapsed: true, note: 'deck-empty' };
  const priorHazards = new Set(g.trail.filter(c => c.kind === 'hazard').map(c => c.hazard));
  g.trail.push(card);
  if (card.kind === 'treasure') {
    const share = Math.floor(card.value / active.length);
    const rem = card.value % active.length;
    for (const p of active) p.carried += share;
    g.trailGems += rem;
    return { collapsed: false, note: `treasure:${card.value}:${share}:${rem}` };
  }
  if (card.kind === 'artifact') {
    g.trailArtifacts += card.value;
    return { collapsed: false, note: `artifact:${card.value}` };
  }
  if (priorHazards.has(card.hazard)) {
    return { collapsed: true, note: `collapse:${card.hazard}` };
  }
  return { collapsed: false, note: `hazard:${card.hazard}` };
}

function startExpedition(g: Game) {
  g.deck = buildDeck(g, g.expedition);
  g.trail = [];
  g.trailGems = 0;
  g.trailArtifacts = 0;
  for (const p of g.players) {
    p.carried = 0;
    p.inCave = true;
    p.pending = null;
  }
  revealCard(g, g.players);
  g.stepRevision = g.revision;
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length >= 2 && seats.length <= 5 && new Set(seats.map(s => s.id)).size === seats.length && seats.every(s => s.id.length > 0 && s.name.length > 0), 'Deepvault needs 2–5 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const g: Game = {
    gameVersion: 1,
    seed,
    rng: seed,
    phase: 'DECIDE',
    revision: 0,
    stepRevision: 0,
    expedition: 1,
    deck: [],
    trail: [],
    trailGems: 0,
    trailArtifacts: 0,
    lastSummary: 'expedition-start',
    players: seats.map(s => ({ ...s, connected: true, banked: 0, carried: 0, inCave: true, pending: null })),
    winners: [],
  };
  startExpedition(g);
  validateGame(g);
  return g;
}

function finishExpedition(g: Game, reason: string) {
  for (const p of g.players) {
    p.carried = 0;
    p.inCave = false;
    p.pending = null;
  }
  g.lastSummary = reason;
  if (g.expedition >= maxExpeditions) {
    g.phase = 'GAME_OVER';
    const top = Math.max(...g.players.map(p => p.banked));
    g.winners = g.players.filter(p => p.banked === top).map(p => p.id);
  } else {
    g.expedition++;
    startExpedition(g);
    g.lastSummary = reason;
  }
}

export function applyAction(original: Game, actor: string, action: Action): Game {
  const old = original.players.find(p => p.id === actor);
  need(old && original.phase === 'DECIDE' && old.inCave && old.pending === null, 'You cannot lock a choice right now.');
  need(action.type === 'DECIDE' && (action.choice === 'PRESS' || action.choice === 'RETREAT'), 'Choose PRESS or RETREAT.');
  need(action.revision >= original.stepRevision && action.revision <= original.revision, 'Stale decision step.');

  const g = structuredClone(original);
  const p = g.players.find(s => s.id === actor)!;
  p.pending = action.choice;
  g.revision++;

  const active = g.players.filter(pl => pl.inCave);
  if (active.every(pl => pl.pending !== null)) {
    const retreaters = active.filter(pl => pl.pending === 'RETREAT');
    const pressers = active.filter(pl => pl.pending === 'PRESS');
    if (retreaters.length > 0) {
      const share = Math.floor(g.trailGems / retreaters.length);
      g.trailGems = g.trailGems % retreaters.length;
      const artifactBonus = retreaters.length === 1 ? g.trailArtifacts : 0;
      if (retreaters.length === 1) g.trailArtifacts = 0;
      for (const r of retreaters) {
        r.banked += r.carried + share + artifactBonus;
        r.carried = 0;
        r.inCave = false;
        r.pending = null;
      }
    }
    for (const pr of pressers) pr.pending = null;
    if (pressers.length === 0) {
      finishExpedition(g, 'all-retreated');
    } else {
      const result = revealCard(g, pressers);
      if (result.collapsed) {
        finishExpedition(g, result.note);
      } else {
        g.lastSummary = result.note;
        g.stepRevision = g.revision;
      }
    }
  }
  validateGame(g);
  return g;
}

export function project(g: Game, viewer?: string | null) {
  const own = g.players.find(p => p.id === viewer);
  return {
    gameVersion: g.gameVersion,
    phase: g.phase,
    revision: g.revision,
    stepRevision: g.stepRevision,
    expedition: g.expedition,
    maxExpeditions,
    deckCount: g.deck.length,
    trail: g.trail.map(c => ({ ...c })),
    trailGems: g.trailGems,
    trailArtifacts: g.trailArtifacts,
    lastSummary: g.lastSummary,
    winners: [...g.winners],
    players: g.players.map(p => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
      banked: p.banked,
      carried: p.carried,
      inCave: p.inCave,
      // Strict secrecy: never leak PRESS/RETREAT choice to opponents or spectators.
      locked: p.inCave && p.pending !== null,
    })),
    self: own ? {
      id: own.id,
      inCave: own.inCave,
      pending: own.pending,
      legal: g.phase === 'DECIDE' && own.inCave && own.pending === null
        ? ([{ type: 'DECIDE', choice: 'PRESS', revision: g.stepRevision }, { type: 'DECIDE', choice: 'RETREAT', revision: g.stepRevision }] as Action[])
        : [],
    } : null,
  };
}
export type View = ReturnType<typeof project>;

export function validateGame(g: Game) {
  const n = g.players.length;
  need(g.gameVersion === 1 && n >= 2 && n <= 5 && new Set(g.players.map(p => p.id)).size === n, 'Invalid seats.');
  need(g.expedition >= 1 && g.expedition <= maxExpeditions && g.trailGems >= 0 && g.trailArtifacts >= 0, 'Invalid expedition counters.');
  need(Number.isSafeInteger(g.revision) && g.revision >= 0 && g.stepRevision <= g.revision, 'Invalid revision state.');
  for (const p of g.players) {
    need(p.banked >= 0 && p.carried >= 0, 'Negative loot.');
    need(p.inCave || p.pending === null, 'Out-of-cave player has pending choice.');
  }
  const over = g.phase === 'GAME_OVER';
  need(over === (g.expedition === maxExpeditions && g.players.every(p => !p.inCave)), 'Invalid phase.');
  const winners = over ? g.players.filter(p => p.banked === Math.max(...g.players.map(x => x.banked))).map(p => p.id) : [];
  need(JSON.stringify(winners) === JSON.stringify(g.winners), 'Invalid winners.');
}

export function nextBotAction(v: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  const legal = v.self?.legal ?? [];
  if (!legal.length) return null;
  if (difficulty === 'casual') {
    const retreat = legal.find(a => a.choice === 'RETREAT')!;
    const press = legal.find(a => a.choice === 'PRESS')!;
    return v.trail.length >= 4 ? retreat : press;
  }
  const hazards = v.trail.filter(c => c.kind === 'hazard').length;
  const me = v.players.find(p => p.id === v.self?.id)!;
  const shouldRetreat = hazards >= 3 || (hazards >= 2 && me.carried >= 6) || me.carried + v.trailGems >= 14;
  return legal.find(a => a.choice === (shouldRetreat ? 'RETREAT' : 'PRESS')) ?? legal[0]!;
}

export const serializeGame = (g: Game) => JSON.stringify(g);
export function restoreGame(raw: string): Game {
  const g = JSON.parse(raw) as Game;
  validateGame(g);
  return g;
}

export const provinceIds = ['northmarch', 'highvale', 'ironford', 'sunreach', 'westmere', 'crownkeep'] as const;
export type ProvinceId = typeof provinceIds[number];

export const commandCards = ['deploy', 'march', 'tax', 'reinforce', 'decree'] as const;
export type CommandCard = typeof commandCards[number];

export const maxRounds = 4;
export const commandsPerRound = 2;

export const adjacency: Record<ProvinceId, readonly ProvinceId[]> = {
  northmarch: ['highvale', 'sunreach'],
  highvale: ['northmarch', 'ironford', 'westmere'],
  ironford: ['highvale', 'crownkeep'],
  sunreach: ['northmarch', 'westmere'],
  westmere: ['sunreach', 'highvale', 'crownkeep'],
  crownkeep: ['westmere', 'ironford'],
};

export type Seat = { id: string; name: string };
export type Player = Seat & {
  connected: boolean;
  score: number;
  hand: CommandCard[];
  playsThisRound: number;
};

export type Action = {
  type: 'PLAY_COMMAND';
  card: CommandCard;
  province: ProvinceId;
  revision: number;
};

export type ScoringEntry = {
  province: ProvinceId;
  winnerIds: string[];
  points: number;
  secondIds: string[];
};

export type Game = {
  gameVersion: 1;
  seed: number;
  phase: 'PLAY' | 'GAME_OVER';
  revision: number;
  round: number;
  turnOrder: number;
  active: string;
  decreeHolder: string | null;
  influence: Record<ProvinceId, Record<string, number>>;
  players: Player[];
  lastScoring: { round: number; entries: ScoringEntry[] } | null;
  winners: string[];
  lastSummary: string;
};

export type PublicPlayer = Seat & {
  connected: boolean;
  score: number;
  handCount: number;
  playsThisRound: number;
};

export type View = {
  gameVersion: 1;
  phase: Game['phase'];
  revision: number;
  round: number;
  maxRounds: number;
  commandsPerRound: number;
  active: string;
  decreeHolder: string | null;
  influence: Record<ProvinceId, Record<string, number>>;
  players: PublicPlayer[];
  self: { id: string; hand: CommandCard[]; playsThisRound: number } | null;
  lastScoring: { round: number; entries: ScoringEntry[] } | null;
  winners: string[];
  lastSummary: string;
};

function need(ok: unknown, msg: string): asserts ok {
  if (!ok) throw new Error(msg);
}

function emptyInfluence(seats: readonly Seat[]): Record<ProvinceId, Record<string, number>> {
  const out = {} as Record<ProvinceId, Record<string, number>>;
  for (const prov of provinceIds) {
    out[prov] = {};
    for (const s of seats) out[prov][s.id] = 0;
  }
  return out;
}

export function createGame(seats: Seat[], seed: number): Game {
  need(seats.length >= 2 && seats.length <= 5 && new Set(seats.map(s => s.id)).size === seats.length, 'Crownlands needs 2–5 unique seats.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const startIdx = seed % seats.length;
  const g: Game = {
    gameVersion: 1,
    seed,
    phase: 'PLAY',
    revision: 0,
    round: 1,
    turnOrder: startIdx,
    active: seats[startIdx]!.id,
    decreeHolder: null,
    influence: emptyInfluence(seats),
    players: seats.map(s => ({
      id: s.id,
      name: s.name,
      connected: true,
      score: 0,
      hand: [...commandCards],
      playsThisRound: 0,
    })),
    lastScoring: null,
    winners: [],
    lastSummary: `Round 1 begins — ${seats[startIdx]!.name} to command.`,
  };
  validateGame(g);
  return g;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1, 'Unsupported game version.');
  need(g.players.length >= 2 && g.players.length <= 5, 'Invalid player count.');
  need(g.round >= 1 && g.round <= maxRounds, 'Invalid round.');
  need(g.players.some(p => p.id === g.active), 'Active player missing.');
  for (const p of g.players) {
    need(Number.isInteger(p.score) && p.score >= 0, 'Invalid score.');
    need(p.playsThisRound >= 0 && p.playsThisRound <= commandsPerRound, 'Invalid playsThisRound.');
    need(p.hand.length + p.playsThisRound === commandCards.length, 'Hand count invariant failed.');
    need(new Set(p.hand).size === p.hand.length, 'Duplicate command card in hand.');
  }
  for (const prov of provinceIds) {
    for (const p of g.players) {
      const val = g.influence[prov][p.id];
      need(typeof val === 'number' && Number.isInteger(val) && val >= 0, 'Invalid influence.');
    }
  }
}

export function project(g: Game, viewerId: string | null): View {
  const viewer = viewerId ? g.players.find(p => p.id === viewerId) : null;
  const influence = {} as Record<ProvinceId, Record<string, number>>;
  for (const prov of provinceIds) influence[prov] = { ...g.influence[prov] };
  return {
    gameVersion: 1,
    phase: g.phase,
    revision: g.revision,
    round: g.round,
    maxRounds,
    commandsPerRound,
    active: g.active,
    decreeHolder: g.decreeHolder,
    influence,
    players: g.players.map(({ id, name, connected, score, hand, playsThisRound }) => ({
      id,
      name,
      connected,
      score,
      handCount: hand.length,
      playsThisRound,
    })),
    self: viewer ? { id: viewer.id, hand: [...viewer.hand], playsThisRound: viewer.playsThisRound } : null,
    lastScoring: g.lastScoring ? { round: g.lastScoring.round, entries: g.lastScoring.entries.map(e => ({ ...e, winnerIds: [...e.winnerIds], secondIds: [...e.secondIds] })) } : null,
    winners: [...g.winners],
    lastSummary: g.lastSummary,
  };
}

function scoreProvinces(g: Game): ScoringEntry[] {
  const entries: ScoringEntry[] = [];
  for (const prov of provinceIds) {
    const scores = g.players.map(p => ({ id: p.id, val: g.influence[prov][p.id] ?? 0 }));
    const topVal = Math.max(...scores.map(s => s.val));
    if (topVal <= 0) {
      entries.push({ province: prov, winnerIds: [], points: 0, secondIds: [] });
      continue;
    }
    const leaders = scores.filter(s => s.val === topVal).map(s => s.id);
    let winnerIds = leaders;
    let points = leaders.length === 1 ? 4 : 2;
    if (leaders.length > 1 && g.decreeHolder && leaders.includes(g.decreeHolder)) {
      winnerIds = [g.decreeHolder];
      points = 4;
    }
    for (const id of winnerIds) {
      g.players.find(p => p.id === id)!.score += points;
    }
    const secondIds: string[] = [];
    if (g.players.length >= 3 && winnerIds.length === 1) {
      const remaining = scores.filter(s => s.id !== winnerIds[0] && s.val > 0);
      if (remaining.length > 0) {
        const secondVal = Math.max(...remaining.map(s => s.val));
        for (const r of remaining) {
          if (r.val === secondVal) {
            secondIds.push(r.id);
            g.players.find(p => p.id === r.id)!.score += 1;
          }
        }
      }
    }
    entries.push({ province: prov, winnerIds, points, secondIds });
  }
  return entries;
}

export function applyAction(original: Game, actorId: string, action: Action): Game {
  need(original.phase === 'PLAY', 'Match is already over.');
  need(action.revision === original.revision, 'Stale revision.');
  need(actorId === original.active, 'It is not your turn.');
  need(commandCards.includes(action.card), 'Invalid command card.');
  need(provinceIds.includes(action.province), 'Invalid province.');

  const g = structuredClone(original);
  const p = g.players.find(pl => pl.id === actorId);
  need(p && p.hand.includes(action.card), 'Command card not in hand.');
  need(p.playsThisRound < commandsPerRound, 'No commands remaining this round.');

  p.hand = p.hand.filter(c => c !== action.card);
  p.playsThisRound++;
  g.revision++;

  let summary = `${p.name} played ${action.card}`;
  if (action.card === 'deploy') {
    g.influence[action.province][actorId] = (g.influence[action.province][actorId] ?? 0) + 2;
    summary += ` (+2 in ${action.province}).`;
  } else if (action.card === 'march') {
    g.influence[action.province][actorId] = (g.influence[action.province][actorId] ?? 0) + 1;
    for (const adj of adjacency[action.province]) {
      g.influence[adj][actorId] = (g.influence[adj][actorId] ?? 0) + 1;
    }
    summary += ` (+1 in ${action.province} & adjacent).`;
  } else if (action.card === 'tax') {
    p.score += 2;
    summary += ' (+2 pts).';
  } else if (action.card === 'reinforce') {
    const present = (g.influence[action.province][actorId] ?? 0) > 0;
    const gain = present ? 3 : 1;
    g.influence[action.province][actorId] = (g.influence[action.province][actorId] ?? 0) + gain;
    summary += ` (+${gain} in ${action.province}).`;
  } else if (action.card === 'decree') {
    p.score += 2;
    g.decreeHolder = actorId;
    summary += ' (+2 pts & tiebreaker).';
  }

  const allDone = g.players.every(pl => pl.playsThisRound >= commandsPerRound);
  if (allDone) {
    if (g.round === 2 || g.round === 4) {
      const entries = scoreProvinces(g);
      g.lastScoring = { round: g.round, entries };
      summary += ` Round ${g.round} provinces scored!`;
    }
    if (g.round >= maxRounds) {
      g.phase = 'GAME_OVER';
      const top = Math.max(...g.players.map(pl => pl.score));
      g.winners = g.players.filter(pl => pl.score === top).map(pl => pl.id);
      g.lastSummary = `${summary} Final score leader: ${top} pts.`;
    } else {
      g.round++;
      g.decreeHolder = null;
      for (const pl of g.players) {
        pl.hand = [...commandCards];
        pl.playsThisRound = 0;
      }
      g.turnOrder = (g.turnOrder + 1) % g.players.length;
      g.active = g.players[g.turnOrder]!.id;
      g.lastSummary = `${summary} Round ${g.round} begins — hands recycled.`;
    }
  } else {
    const currIdx = g.players.findIndex(pl => pl.id === actorId);
    for (let step = 1; step <= g.players.length; step++) {
      const next = g.players[(currIdx + step) % g.players.length]!;
      if (next.playsThisRound < commandsPerRound) {
        g.active = next.id;
        break;
      }
    }
    g.lastSummary = summary;
  }

  validateGame(g);
  return g;
}

export function nextBotAction(view: View, difficulty: 'casual' | 'standard' = 'standard'): Action | null {
  if (view.phase !== 'PLAY' || !view.self || view.active !== view.self.id || view.self.hand.length === 0) return null;
  const selfId = view.self.id;
  const hand = view.self.hand;

  if (difficulty === 'casual') {
    const card = hand[(view.revision + view.round) % hand.length]!;
    const province = provinceIds[(view.revision + view.round) % provinceIds.length]!;
    return { type: 'PLAY_COMMAND', card, province, revision: view.revision };
  }

  let best: { card: CommandCard; province: ProvinceId; value: number } | null = null;
  for (const card of hand) {
    for (const province of provinceIds) {
      let value = 0;
      const own = view.influence[province][selfId] ?? 0;
      const rivalMax = Math.max(0, ...view.players.filter(p => p.id !== selfId).map(p => view.influence[province][p.id] ?? 0));
      if (card === 'march') {
        value = 1 + adjacency[province].length * 1.1;
      } else if (card === 'reinforce') {
        value = own > 0 ? 3.2 : 0.8;
      } else if (card === 'deploy') {
        value = own + 2 >= rivalMax && own <= rivalMax ? 2.8 : 2.1;
      } else if (card === 'decree') {
        value = view.round === 2 || view.round === 4 ? 3.1 : 2.2;
      } else if (card === 'tax') {
        value = 2.0;
      }
      if (!best || value > best.value) best = { card, province, value };
    }
  }
  return best ? { type: 'PLAY_COMMAND', card: best.card, province: best.province, revision: view.revision } : null;
}

export function serializeGame(g: Game): string {
  return JSON.stringify(g);
}

export function restoreGame(raw: string): Game {
  const parsed = JSON.parse(raw) as Game;
  validateGame(parsed);
  return parsed;
}

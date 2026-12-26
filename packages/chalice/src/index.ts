export type Coaster = 'rose' | 'skull';
export type Phase = 'OPENING' | 'STACK_OR_BID' | 'BIDDING' | 'REVEAL' | 'GAME_OVER';
export type BotDifficulty = 'casual' | 'standard';

export type Action =
  | { type: 'PLACE_COASTER'; revision: number; index: number }
  | { type: 'BID'; revision: number; count: number }
  | { type: 'PASS'; revision: number }
  | { type: 'FLIP'; revision: number; targetId: string };

export type Player = {
  id: string;
  name: string;
  connected: boolean;
  hand: Coaster[];
  stack: Coaster[];
  flipped: number; // number of coasters revealed from top of stack
  points: number;
  eliminated: boolean;
  passed: boolean;
};

export type Game = {
  gameVersion: 1;
  phase: Phase;
  players: Player[];
  active: string | null;
  round: number;
  revision: number;
  rng: number;
  openingDone: string[];
  currentBid: number;
  challenger: string | null;
  revealedRoses: number;
  winner: string | null;
  lastSummary: string;
};

export type PlayerView = {
  id: string;
  name: string;
  connected: boolean;
  handCount: number;
  stackCount: number;
  flippedTop: Coaster[]; // coasters revealed from the top of stack (most recent first)
  unflippedCount: number;
  points: number;
  eliminated: boolean;
  passed: boolean;
};

export type View = {
  gameVersion: 1;
  phase: Phase;
  players: PlayerView[];
  active: string | null;
  round: number;
  revision: number;
  totalStacked: number;
  currentBid: number;
  challenger: string | null;
  revealedRoses: number;
  winner: string | null;
  lastSummary: string;
  self: {
    id: string;
    hand: Coaster[];
    stack: Coaster[];
    mustFlipSelf: boolean;
    canPlace: boolean;
    minBid: number;
    maxBid: number;
  } | null;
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

function totalStacked(g: Pick<Game, 'players'>) {
  return g.players.reduce((sum, p) => sum + (p.eliminated ? 0 : p.stack.length), 0);
}

function alivePlayers(g: Pick<Game, 'players'>) {
  return g.players.filter(p => !p.eliminated);
}

function nextAliveId(players: readonly Player[], fromId: string, skipPassed = false): string {
  const start = players.findIndex(p => p.id === fromId);
  for (let i = 1; i <= players.length; i++) {
    const p = players[(start + i) % players.length]!;
    if (!p.eliminated && (!skipPassed || !p.passed)) return p.id;
  }
  return fromId;
}

function resetRound(g: Game, starterId: string, summary: string) {
  for (const p of g.players) {
    if (p.eliminated) { p.hand = []; p.stack = []; p.flipped = 0; p.passed = true; continue; }
    p.hand = [...p.hand, ...p.stack];
    p.stack = [];
    p.flipped = 0;
    p.passed = false;
  }
  const alive = alivePlayers(g);
  if (alive.length <= 1) {
    g.phase = 'GAME_OVER';
    g.active = null;
    g.winner = alive[0]?.id ?? null;
    g.lastSummary = summary;
    return;
  }
  const starter = g.players.find(p => p.id === starterId && !p.eliminated) ?? alive[0]!;
  g.round++;
  g.phase = 'OPENING';
  g.openingDone = [];
  g.active = starter.id;
  g.currentBid = 0;
  g.challenger = null;
  g.revealedRoses = 0;
  g.lastSummary = summary;
}

export function createGame(seats: { id: string; name: string }[], seed: number): Game {
  need(seats.length >= 3 && seats.length <= 6 && new Set(seats.map(s => s.id)).size === seats.length, 'Chalice needs 3–6 distinct players.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const players: Player[] = seats.map(s => ({
    id: s.id,
    name: s.name,
    connected: true,
    hand: ['rose', 'rose', 'rose', 'skull'],
    stack: [],
    flipped: 0,
    points: 0,
    eliminated: false,
    passed: false,
  }));
  const game: Game = {
    gameVersion: 1,
    phase: 'OPENING',
    players,
    active: players[0]!.id,
    round: 1,
    revision: 0,
    rng: (seed || 1) >>> 0,
    openingDone: [],
    currentBid: 0,
    challenger: null,
    revealedRoses: 0,
    winner: null,
    lastSummary: 'Opening round — each player places 1 hidden coaster.',
  };
  validateGame(game);
  return game;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1 && g.players.length >= 3 && g.players.length <= 6, 'Invalid Chalice game.');
  need(['OPENING', 'STACK_OR_BID', 'BIDDING', 'REVEAL', 'GAME_OVER'].includes(g.phase), 'Invalid Chalice phase.');
  for (const p of g.players) {
    need(p.flipped >= 0 && p.flipped <= p.stack.length, 'Invalid flipped count.');
    need(p.points >= 0 && p.points <= 2, 'Invalid points.');
  }
}

export function applyAction(before: Game, actorId: string, action: Action): Game {
  need(before.phase !== 'GAME_OVER', 'The match is over.');
  need(action.revision === before.revision, 'The table changed. Review the latest state.');
  need(before.active === actorId, 'Wait for your turn.');
  const g = structuredClone(before);
  const actor = g.players.find(p => p.id === actorId)!;
  need(!actor.eliminated, 'Eliminated players cannot act.');
  const stacked = totalStacked(g);

  if (g.phase === 'OPENING') {
    need(action.type === 'PLACE_COASTER', 'Place a hidden coaster to open.');
    need(Number.isInteger(action.index) && action.index >= 0 && action.index < actor.hand.length, 'Choose a valid coaster.');
    const [coaster] = actor.hand.splice(action.index, 1);
    actor.stack.push(coaster!);
    g.openingDone.push(actor.id);
    const aliveCount = alivePlayers(g).length;
    if (g.openingDone.length >= aliveCount) {
      g.phase = 'STACK_OR_BID';
      g.active = nextAliveId(g.players, actor.id);
      g.lastSummary = 'All coasters set — stack another or start bidding.';
    } else {
      g.active = nextAliveId(g.players, actor.id);
      g.lastSummary = `${actor.name} placed a hidden coaster.`;
    }
  } else if (g.phase === 'STACK_OR_BID') {
    if (action.type === 'PLACE_COASTER') {
      need(actor.hand.length > 0, 'No coasters left in hand.');
      need(Number.isInteger(action.index) && action.index >= 0 && action.index < actor.hand.length, 'Choose a valid coaster.');
      const [coaster] = actor.hand.splice(action.index, 1);
      actor.stack.push(coaster!);
      g.lastSummary = `${actor.name} added a hidden coaster.`;
      let next = nextAliveId(g.players, actor.id);
      // Avoid stalling if the next player also has an empty hand: bidding opens when everyone ran out.
      if (alivePlayers(g).every(p => p.hand.length === 0)) {
        g.phase = 'BIDDING';
        g.currentBid = 1;
        g.challenger = actor.id;
        next = nextAliveId(g.players, actor.id);
        g.lastSummary = `${actor.name} placed the last coaster — bidding begins at 1.`;
      }
      g.active = next;
    } else if (action.type === 'BID') {
      need(Number.isInteger(action.count) && action.count >= 1 && action.count <= stacked, `Bid must be 1–${stacked}.`);
      g.currentBid = action.count;
      g.challenger = actor.id;
      g.revealedRoses = 0;
      if (action.count === stacked) {
        g.phase = 'REVEAL';
        g.active = actor.id;
        g.lastSummary = `${actor.name} bid all ${action.count} — reveal!`;
      } else {
        g.phase = 'BIDDING';
        g.active = nextAliveId(g.players, actor.id, true);
        g.lastSummary = `${actor.name} bids ${action.count} Roses.`;
      }
    } else {
      throw Error('Place a coaster or make a bid.');
    }
  } else if (g.phase === 'BIDDING') {
    if (action.type === 'BID') {
      need(Number.isInteger(action.count) && action.count > g.currentBid && action.count <= stacked, `Raise above ${g.currentBid} (max ${stacked}).`);
      g.currentBid = action.count;
      g.challenger = actor.id;
      if (action.count === stacked) {
        g.phase = 'REVEAL';
        g.active = actor.id;
        g.lastSummary = `${actor.name} bid the max (${action.count}) — reveal!`;
      } else {
        g.active = nextAliveId(g.players, actor.id, true);
        g.lastSummary = `${actor.name} raises to ${action.count}.`;
      }
    } else if (action.type === 'PASS') {
      actor.passed = true;
      const remaining = alivePlayers(g).filter(p => !p.passed);
      if (remaining.length <= 1) {
        g.phase = 'REVEAL';
        g.active = g.challenger ?? remaining[0]!.id;
        g.lastSummary = `${actor.name} passed — ${g.players.find(p => p.id === g.active)!.name} reveals ${g.currentBid}.`;
      } else {
        g.active = nextAliveId(g.players, actor.id, true);
        g.lastSummary = `${actor.name} passed.`;
      }
    } else {
      throw Error('Raise the bid or pass.');
    }
  } else if (g.phase === 'REVEAL') {
    need(action.type === 'FLIP', 'Flip a coaster.');
    const target = g.players.find(p => p.id === action.targetId && !p.eliminated);
    need(target && target.flipped < target.stack.length, 'Choose a player with an unflipped coaster.');
    const mustSelf = actor.flipped < actor.stack.length;
    need(!mustSelf || target.id === actor.id, 'Flip all of your own coasters first.');
    const coaster = target.stack[target.stack.length - 1 - target.flipped]!;
    target.flipped++;
    if (coaster === 'skull') {
      const pool = [...actor.hand, ...actor.stack];
      const [r, nextRng] = nextRand(g.rng);
      g.rng = nextRng;
      const dropIdx = Math.floor(r * pool.length);
      pool.splice(dropIdx, 1);
      actor.hand = pool;
      actor.stack = [];
      actor.flipped = 0;
      if (actor.hand.length === 0) actor.eliminated = true;
      const summary = target.id === actor.id
        ? `${actor.name} flipped their own Skull and lost a coaster!`
        : `${actor.name} hit ${target.name}’s Skull and lost a coaster!`;
      resetRound(g, target.eliminated ? actor.id : target.id, summary);
    } else {
      g.revealedRoses++;
      if (g.revealedRoses >= g.currentBid) {
        actor.points++;
        if (actor.points >= 2) {
          g.phase = 'GAME_OVER';
          g.active = null;
          g.winner = actor.id;
          g.lastSummary = `${actor.name} revealed ${g.revealedRoses} Roses and wins Chalice!`;
        } else {
          resetRound(g, actor.id, `${actor.name} met the bid (${g.currentBid}) and scores 1 point!`);
        }
      } else {
        g.lastSummary = `${actor.name} flipped a Rose (${g.revealedRoses}/${g.currentBid}).`;
      }
    }
  }

  g.revision++;
  return g;
}

export function project(g: Game, viewerId?: string | null): View {
  const selfP = g.players.find(p => p.id === viewerId);
  const stacked = totalStacked(g);
  return {
    gameVersion: g.gameVersion,
    phase: g.phase,
    players: g.players.map(p => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
      handCount: p.hand.length,
      stackCount: p.stack.length,
      flippedTop: p.stack.slice(p.stack.length - p.flipped).reverse(),
      unflippedCount: p.stack.length - p.flipped,
      points: p.points,
      eliminated: p.eliminated,
      passed: p.passed,
    })),
    active: g.active,
    round: g.round,
    revision: g.revision,
    totalStacked: stacked,
    currentBid: g.currentBid,
    challenger: g.challenger,
    revealedRoses: g.revealedRoses,
    winner: g.winner,
    lastSummary: g.lastSummary,
    self: selfP && !selfP.eliminated ? {
      id: selfP.id,
      hand: [...selfP.hand],
      stack: [...selfP.stack],
      mustFlipSelf: selfP.flipped < selfP.stack.length,
      canPlace: selfP.hand.length > 0 && (g.phase === 'OPENING' || g.phase === 'STACK_OR_BID'),
      minBid: g.phase === 'BIDDING' ? g.currentBid + 1 : 1,
      maxBid: stacked,
    } : null,
  };
}

export function nextBotAction(v: View, difficulty: BotDifficulty = 'standard'): Action | null {
  if (v.phase === 'GAME_OVER' || !v.self || v.active !== v.self.id) return null;
  const self = v.self;
  const roseIdx = self.hand.indexOf('rose');
  const safePlaceIdx = roseIdx >= 0 ? roseIdx : 0;

  if (v.phase === 'OPENING') {
    const idx = difficulty === 'casual' ? (v.revision % self.hand.length) : safePlaceIdx;
    return { type: 'PLACE_COASTER', revision: v.revision, index: idx };
  }
  if (v.phase === 'STACK_OR_BID') {
    const hasSkullInOwnStack = self.stack.includes('skull');
    const ownRoses = self.stack.filter(c => c === 'rose').length;
    if (self.canPlace && (v.totalStacked < v.players.filter(p => !p.eliminated).length + 1 || (hasSkullInOwnStack && difficulty === 'standard' && ownRoses === 0))) {
      return { type: 'PLACE_COASTER', revision: v.revision, index: difficulty === 'casual' ? (v.revision % self.hand.length) : safePlaceIdx };
    }
    const targetBid = hasSkullInOwnStack ? 1 : Math.min(v.totalStacked, Math.max(1, ownRoses));
    return { type: 'BID', revision: v.revision, count: targetBid };
  }
  if (v.phase === 'BIDDING') {
    const hasSkullInOwnStack = self.stack.includes('skull');
    const maxSafe = hasSkullInOwnStack ? 0 : Math.min(self.maxBid, self.stack.length + (difficulty === 'casual' ? 1 : 0));
    if (self.minBid <= self.maxBid && self.minBid <= maxSafe && v.currentBid < Math.ceil(v.totalStacked * 0.65)) {
      return { type: 'BID', revision: v.revision, count: self.minBid };
    }
    return { type: 'PASS', revision: v.revision };
  }
  if (v.phase === 'REVEAL') {
    if (self.mustFlipSelf) return { type: 'FLIP', revision: v.revision, targetId: self.id };
    const targets = v.players.filter(p => !p.eliminated && p.id !== self.id && p.unflippedCount > 0);
    const chosen = targets[v.revision % targets.length] ?? v.players.find(p => !p.eliminated && p.unflippedCount > 0);
    return chosen ? { type: 'FLIP', revision: v.revision, targetId: chosen.id } : null;
  }
  return null;
}

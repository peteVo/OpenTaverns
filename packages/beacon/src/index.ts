import { beaconPacks, foldWord, normalizeStem, type Locale, type WordEntry } from './packs.ts';
export type { Locale } from './packs.ts';

export type Phase = 'CLUE' | 'GUESS' | 'REVEAL' | 'GAME_OVER';
export type BotDifficulty = 'casual' | 'standard';

export type Action =
  | { type: 'SUBMIT_CLUE'; revision: number; clue: string }
  | { type: 'GUESS'; revision: number; guess: string }
  | { type: 'PASS'; revision: number }
  | { type: 'NEXT_ROUND'; revision: number };

export type Player = {
  id: string;
  name: string;
  connected: boolean;
  pendingClue: string | null;
};

export type RoundRecord = {
  round: number;
  word: string;
  guesserId: string;
  guess: string | null;
  correct: boolean;
  clues: { playerId: string; clue: string; canceled: boolean }[];
};

export type Game = {
  gameVersion: 1;
  locale: Locale;
  phase: Phase;
  players: Player[];
  round: number;
  maxRounds: number;
  guesserIndex: number;
  score: number;
  revision: number;
  deck: WordEntry[];
  current: WordEntry;
  result: 'win' | 'loss' | null;
  lastRound: RoundRecord | null;
  lastSummary: string;
};

export type PlayerView = {
  id: string;
  name: string;
  connected: boolean;
  isGuesser: boolean;
  submitted: boolean;
};

export type View = {
  gameVersion: 1;
  locale: Locale;
  phase: Phase;
  players: PlayerView[];
  round: number;
  maxRounds: number;
  guesserId: string;
  score: number;
  targetScore: number;
  revision: number;
  secretWord: string | null; // strictly null for guesser & spectators until REVEAL/GAME_OVER
  visibleClues: string[]; // surviving unique clues during GUESS, empty before
  lastRound: RoundRecord | null;
  result: 'win' | 'loss' | null;
  lastSummary: string;
  self: {
    id: string;
    isGuesser: boolean;
    submitted: boolean;
    ownClue: string | null;
  } | null;
};

export const TARGET_SCORE = 6;
export const MAX_ROUNDS = 8;

function need(cond: unknown, msg: string): asserts cond {
  if (!cond) throw Error(msg);
}

function nextRand(state: number): [number, number] {
  const s = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 0x100000000, s];
}

function shuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  let s = (seed || 1) >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    const [r, ns] = nextRand(s);
    s = ns;
    const j = Math.floor(r * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function validSingleWord(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const w = raw.trim().normalize('NFC');
  return w.length >= 2 && w.length <= 24 && /^\p{L}[\p{L}\p{M}-]*$/u.test(w);
}

function filterClues(players: readonly Player[], guesserId: string) {
  const entries = players
    .filter(p => p.id !== guesserId && p.pendingClue !== null)
    .map(p => ({ playerId: p.id, clue: p.pendingClue!, key: normalizeStem(p.pendingClue!) }));
  const counts = new Map<string, number>();
  for (const e of entries) counts.set(e.key, (counts.get(e.key) ?? 0) + 1);
  return entries.map(({ playerId, clue, key }) => ({
    playerId,
    clue,
    canceled: (counts.get(key) ?? 0) > 1,
  }));
}

export function createGame(seats: { id: string; name: string }[], seed: number, locale: Locale = 'en'): Game {
  need(seats.length >= 3 && seats.length <= 8 && new Set(seats.map(s => s.id)).size === seats.length, 'Beacon needs 3–8 distinct players.');
  need(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Invalid seed.');
  const deck = shuffle([...(beaconPacks[locale] ?? beaconPacks.en)], seed);
  const current = deck.pop()!;
  const game: Game = {
    gameVersion: 1,
    locale,
    phase: 'CLUE',
    players: seats.map(s => ({ id: s.id, name: s.name, connected: true, pendingClue: null })),
    round: 1,
    maxRounds: MAX_ROUNDS,
    guesserIndex: 0,
    score: 0,
    revision: 0,
    deck,
    current,
    result: null,
    lastRound: null,
    lastSummary: `Round 1 — clue-givers secretly send 1 word for ${seats[0]!.name}.`,
  };
  validateGame(game);
  return game;
}

export function validateGame(g: Game): void {
  need(g.gameVersion === 1 && g.players.length >= 3 && g.players.length <= 8, 'Invalid Beacon game.');
  need(['CLUE', 'GUESS', 'REVEAL', 'GAME_OVER'].includes(g.phase), 'Invalid Beacon phase.');
}

function advanceRound(g: Game) {
  if (g.round >= g.maxRounds) {
    g.phase = 'GAME_OVER';
    g.result = g.score >= TARGET_SCORE ? 'win' : 'loss';
    g.lastSummary = g.result === 'win' ? `Crew victory! ${g.score} / ${g.maxRounds} beacons lit.` : `Crew fell short: ${g.score} / ${g.maxRounds}.`;
    return;
  }
  g.round++;
  g.guesserIndex = (g.guesserIndex + 1) % g.players.length;
  g.current = g.deck.pop() ?? beaconPacks[g.locale][g.round % beaconPacks[g.locale].length]!;
  for (const p of g.players) p.pendingClue = null;
  g.phase = 'CLUE';
  g.lastSummary = `Round ${g.round} — send secret clues for ${g.players[g.guesserIndex]!.name}.`;
}

export function applyAction(before: Game, actorId: string, action: Action): Game {
  need(before.phase !== 'GAME_OVER', 'The match is over.');
  need(action.revision === before.revision, 'The table changed. Review the latest state.');
  const g: Game = { ...before, players: before.players.map(p => ({ ...p })), deck: [...before.deck] };
  const guesser = g.players[g.guesserIndex]!;
  const actor = g.players.find(p => p.id === actorId);
  need(actor, 'Only seated players can act.');

  if (g.phase === 'CLUE') {
    need(action.type === 'SUBMIT_CLUE', 'Submit a one-word clue.');
    need(actor.id !== guesser.id, 'The Guesser cannot submit a clue.');
    need(actor.pendingClue === null, 'You already locked your clue.');
    need(validSingleWord(action.clue), 'Enter one clean word (2–24 letters).');
    const clean = action.clue.trim().normalize('NFC');
    need(normalizeStem(clean) !== normalizeStem(g.current.word), 'Clue cannot match the secret word.');
    actor.pendingClue = clean;
    const allDone = g.players.every(p => p.id === guesser.id || p.pendingClue !== null);
    if (allDone) {
      const checked = filterClues(g.players, guesser.id);
      const survivors = checked.filter(c => !c.canceled);
      if (survivors.length === 0) {
        g.lastRound = { round: g.round, word: g.current.word, guesserId: guesser.id, guess: null, correct: false, clues: checked };
        g.phase = 'REVEAL';
        g.lastSummary = 'All clues collided and canceled! No clues left for the Guesser.';
      } else {
        g.phase = 'GUESS';
        g.lastSummary = `${survivors.length} unique clue(s) delivered to ${guesser.name}!`;
      }
    } else {
      g.lastSummary = `${actor.name} locked a secret clue.`;
    }
  } else if (g.phase === 'GUESS') {
    need(actor.id === guesser.id, 'Only the Guesser may answer.');
    const checked = filterClues(g.players, guesser.id);
    if (action.type === 'PASS') {
      g.lastRound = { round: g.round, word: g.current.word, guesserId: guesser.id, guess: null, correct: false, clues: checked };
      g.phase = 'REVEAL';
      g.lastSummary = `${guesser.name} passed. The word was ${g.current.word}.`;
    } else if (action.type === 'GUESS') {
      need(validSingleWord(action.guess), 'Enter a one-word guess.');
      const clean = action.guess.trim().normalize('NFC');
      const correct = foldWord(clean) === foldWord(g.current.word) || normalizeStem(clean) === normalizeStem(g.current.word);
      if (correct) g.score++;
      g.lastRound = { round: g.round, word: g.current.word, guesserId: guesser.id, guess: clean, correct, clues: checked };
      g.phase = 'REVEAL';
      g.lastSummary = correct
        ? `${guesser.name} nailed "${g.current.word}"! (${g.score}/${g.maxRounds})`
        : `${guesser.name} guessed "${clean}" — the word was "${g.current.word}".`;
    } else {
      throw Error('Guess or pass.');
    }
  } else if (g.phase === 'REVEAL') {
    need(action.type === 'NEXT_ROUND', 'Advance to the next round.');
    advanceRound(g);
  }

  g.revision++;
  return g;
}

export function project(g: Game, viewerId?: string | null): View {
  const guesser = g.players[g.guesserIndex]!;
  const selfP = g.players.find(p => p.id === viewerId);
  const isGuesser = !!selfP && selfP.id === guesser.id;
  const canSeeSecret = (!!selfP && !isGuesser) || g.phase === 'REVEAL' || g.phase === 'GAME_OVER';
  const checked = g.phase === 'GUESS' || g.phase === 'REVEAL' || g.phase === 'GAME_OVER' ? filterClues(g.players, guesser.id) : [];
  return {
    gameVersion: g.gameVersion,
    locale: g.locale,
    phase: g.phase,
    players: g.players.map(p => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
      isGuesser: p.id === guesser.id,
      submitted: p.pendingClue !== null,
    })),
    round: g.round,
    maxRounds: g.maxRounds,
    guesserId: guesser.id,
    score: g.score,
    targetScore: TARGET_SCORE,
    revision: g.revision,
    secretWord: canSeeSecret ? g.current.word : null,
    visibleClues: g.phase === 'GUESS' ? checked.filter(c => !c.canceled).map(c => c.clue) : [],
    lastRound: g.lastRound,
    result: g.result,
    lastSummary: g.lastSummary,
    self: selfP ? {
      id: selfP.id,
      isGuesser,
      submitted: selfP.pendingClue !== null,
      ownClue: selfP.pendingClue,
    } : null,
  };
}

const foldedPackCache = new Map<Locale, { entry: WordEntry; foldedClues: string[] }[]>();
function foldedPack(locale: Locale) {
  let cached = foldedPackCache.get(locale);
  if (!cached) {
    cached = beaconPacks[locale].map(entry => ({ entry, foldedClues: entry.clues.map(foldWord) }));
    foldedPackCache.set(locale, cached);
  }
  return cached;
}

export function nextBotAction(v: View, difficulty: BotDifficulty = 'standard'): Action | null {
  if (v.phase === 'GAME_OVER' || !v.self) return null;
  if (v.phase === 'CLUE' && !v.self.isGuesser && !v.self.submitted && v.secretWord) {
    const entry = beaconPacks[v.locale].find(e => e.word === v.secretWord);
    const clues = entry?.clues ?? ['signal', 'spark', 'light', 'guide'];
    const seatIdx = v.players.findIndex(p => p.id === v.self!.id);
    const offset = difficulty === 'casual' ? 0 : Math.max(0, seatIdx);
    const pick = clues[(offset + v.round) % clues.length]!;
    return { type: 'SUBMIT_CLUE', revision: v.revision, clue: pick };
  }
  if (v.phase === 'GUESS' && v.self.isGuesser) {
    const clues = new Set(v.visibleClues.map(foldWord));
    let best: WordEntry | null = null;
    let bestHits = 0;
    for (const { entry, foldedClues } of foldedPack(v.locale)) {
      let hits = 0;
      for (const c of foldedClues) if (clues.has(c)) hits++;
      if (hits > bestHits) { bestHits = hits; best = entry; }
    }
    if (best && (difficulty === 'standard' || bestHits >= 1)) return { type: 'GUESS', revision: v.revision, guess: best.word };
    return { type: 'PASS', revision: v.revision };
  }
  if (v.phase === 'REVEAL' && v.self.isGuesser) return { type: 'NEXT_ROUND', revision: v.revision };
  return null;
}

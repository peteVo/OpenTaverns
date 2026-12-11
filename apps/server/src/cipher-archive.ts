import { isDeepStrictEqual } from 'node:util';
import { applyAction, project, validateGame, type Game } from '@opentaverns/cipher';

type Seat = { seatId: string; memberId: string };
type PrivateRecord = { opening: Game; log: Game['log']; seats: Seat[] };
export type CipherArchive = Readonly<{ matchId: string; completedAt: number; frames: number }>;
const records = new WeakMap<CipherArchive, PrivateRecord>();
const id = (v: string) => typeof v === 'string' && v.length <= 64 && /^[A-Za-z0-9_-]+$/.test(v);
const unavailable = () => Error('Cipher archive unavailable.');
function replay(opening: Game, log: Game['log'], frame: number) {
  let game = opening;
  for (const step of log.slice(0, frame)) game = applyAction(game, step.actor, step.action);
  return game;
}

/** In-memory, server-only authoritative capture. A future adapter must bind
 * an authenticated member to a frozen playing seat (never a client identity).
 * No durable storage or route; the handle contains no opening/key/evidence. */
export function captureCipherArchive(matchId: string, completedAt: number, terminal: Game, seats: readonly Seat[]): CipherArchive {
  if (!id(matchId) || !Number.isSafeInteger(completedAt) || completedAt < 0 ||
      terminal.phase !== 'GAME_OVER' || !Array.isArray(terminal.players) ||
      !Array.isArray(terminal.log) || terminal.log.length > 360 ||
      terminal.players.length < 4 || terminal.players.length > 10 || seats.length !== terminal.players.length ||
      new Set(seats.map(s => s.seatId)).size !== seats.length ||
      new Set(seats.map(s => s.memberId)).size !== seats.length ||
      !seats.every(s => id(s.seatId) && id(s.memberId) && terminal.players.some(p => p.id === s.seatId))) throw unavailable();
  try {
    validateGame(terminal);
    if (!terminal.players.every(p => p.name.length <= 64)) throw unavailable();
    const players = terminal.players.map(({ id, name, team, master }) => ({ id, name, team, master, connected: true }));
    const opening: Game = { gameVersion: terminal.gameVersion, locale: terminal.locale, players, phase: 'CLUE',
      words: [...terminal.words], key: [...terminal.key], revealed: Array<boolean>(20).fill(false), first: terminal.first, active: terminal.first,
      turn: 1, revision: 0, clue: null, winner: null, reason: null, log: [] };
    const log = terminal.log.map(({ actor, action }) => ({ actor, action: { ...action } }));
    const final = replay(opening, log, log.length);
    if (!isDeepStrictEqual(final, { ...terminal, players: terminal.players.map(p => ({ ...p, connected: true })) })) throw unavailable();
    const handle = Object.freeze({ matchId, completedAt, frames: log.length });
    records.set(handle, { opening, log, seats: seats.map(({ seatId, memberId }) => ({ seatId, memberId })) });
    return handle;
  } catch { throw unavailable(); }
}

/** Public-board mode is still participant-only; viewer key exists only in
 * own-seat mode and only for an original clue master. No full post-game reveal. */
export function readCipherArchive(archive: CipherArchive, memberId: string, frame: number, mode: 'public' | 'viewer' = 'public') {
  const r = records.get(archive);
  if (!r || !id(memberId) || !Number.isInteger(frame) || frame < 0 || frame > r.log.length ||
      (mode !== 'public' && mode !== 'viewer')) return null;
  const seat = r.seats.find(s => s.memberId === memberId);
  if (!seat) return null;
  const v = project(replay(r.opening, r.log, frame), mode === 'viewer' ? seat.seatId : null);
  return { matchId: archive.matchId, completedAt: archive.completedAt, frame, frames: archive.frames,
    version: v.gameVersion, locale: v.locale, phase: v.phase, first: v.first, active: v.active, turn: v.turn,
    players: v.players.map(({ name, team, master }) => ({ name, team, master })),
    cells: v.cells, clue: v.clue, winner: v.winner, reason: v.reason,
    self: v.self ? { team: v.self.team, master: v.self.master, key: v.self.key } : null };
}

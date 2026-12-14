import { isDeepStrictEqual } from 'node:util';
import { applyAction, calculateScore, createGame, project, type Game } from '@opentaverns/starloom';

export const starloomHistoryLifetimeMs = 30 * 24 * 3600 * 1000;
type OriginalSeat = { seatId: string; memberId: string };
export type StarloomArchive = Readonly<{ matchId: string; completedAt: number; frames: number }>;
const unavailable = () => Error('Starloom archive unavailable.');
const validId = (id: string) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);

function frame(game: Game) {
  const view = project(game);
  const numberOf = (id: string | null) => id === null ? null : view.players.find(p => p.id === id)!.seat + 1;
  const event = view.history.at(-1)!;
  const action = event.type === 'ROUND_START' ? { type: event.type }
    : { seat: numberOf(event.actor), automatic: event.automatic, discoveries: event.claims,
      ...(event.type === 'DRAFT' ? { type: event.type,
        track: event.activation.track, color: event.activation.die.color, rolled: event.activation.die.value,
        adjusted: event.activation.value, focus: event.activation.focus,
        steps: event.activation.steps.map(s => ({ stage: s.stage, instrument: s.instrument?.type ?? null, output: s.output })) }
      : event.type === 'BUY' ? { type: event.type, instrument: event.instrument.type } : { type: event.type }),
    };
  return {
    version: view.gameVersion, phase: view.phase, round: view.round, active: numberOf(view.active),
    players: view.players.map(p => ({ seat: p.seat + 1, name: p.name, resources: p.resources, focus: p.focus,
      instruments: p.instruments.map(i => i.type), score: calculateScore(view,p) })),
    dice: view.dice.map((die, slot) => ({ slot: slot + 1, color: die.color, value: die.value, status: die.status, owner: numberOf(die.owner) })),
    market: view.market.map(i => i.type),
    discoveries: view.discoveries.map(d => ({type: d.type, claimant: numberOf(d.claimant)})),
    winners: view.winners.map(numberOf), action,
  };
}

type Record = { members: ReadonlySet<string>; snapshots: ReturnType<typeof frame>[] };
const records = new WeakMap<StarloomArchive, Record>();

/** Trusted local capture only. The caller must attest the authoritative terminal
 * snapshot and original all-human roster. Client IDs and current lobby viewers
 * are not valid membership evidence. No endpoint or durable storage. */
export function captureStarloomArchive(matchId: string, completedAt: number, terminal: Game, seats: readonly OriginalSeat[]): StarloomArchive {
  if (!validId(matchId) || !Number.isSafeInteger(completedAt) || completedAt < 0 ||
      terminal?.phase !== 'GAME_OVER' || terminal.gameVersion !== 1 || !Array.isArray(terminal.players) ||
      terminal.players.length < 2 || terminal.players.length > 5 || !Array.isArray(terminal.actionLog) ||
      terminal.actionLog.length !== 18 * terminal.players.length + 5 ||
      !Number.isInteger(terminal.seed) || terminal.seed < 0 || terminal.seed > 0xffffffff ||
      !Array.isArray(seats) || seats.length !== terminal.players.length ||
      new Set(seats.map(s => s.seatId)).size !== seats.length ||
      new Set(seats.map(s => s.memberId)).size !== seats.length ||
      !seats.every(s => validId(s.seatId) && validId(s.memberId) && terminal.players.some(p => p.id === s.seatId)) ||
      !terminal.players.every(p => typeof p.name === 'string' && p.name.length > 0 && p.name.length <= 64)) throw unavailable();
  try {
    let game = createGame(terminal.players.map(({ id,name })=>({id,name})), terminal.seed);
    const snapshots = [frame(game)];
    for (const {actor,action} of terminal.actionLog) {
      game = applyAction(game, actor, action);
      snapshots.push(frame(game));
    }
    const normalized = {...terminal,players:terminal.players.map(p=>({...p,connected:true}))};
    if (game.phase !== 'GAME_OVER' || !isDeepStrictEqual(game,normalized)) throw unavailable();
    const handle = Object.freeze({matchId,completedAt,frames:snapshots.length});
    records.set(handle,{members:new Set(seats.map(s=>s.memberId)),snapshots});
    return handle;
  } catch { throw unavailable(); }
}

/** The live game has one public board, not secret player-specific replay frames.
 * Only original participants are admitted here, even for the final board. */
export function readStarloomArchive(archive: StarloomArchive, memberId: string, index: number, now: number) {
  const record=records.get(archive);
  if (!record || !validId(memberId) || !record.members.has(memberId) ||
      !Number.isSafeInteger(index) || index < 0 || index >= record.snapshots.length ||
      !Number.isSafeInteger(now) || now < archive.completedAt || now - archive.completedAt >= starloomHistoryLifetimeMs) return null;
  return { ...archive, frame:index, board:structuredClone(record.snapshots[index]!) };
}

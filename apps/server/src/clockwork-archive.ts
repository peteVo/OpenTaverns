import { isDeepStrictEqual } from 'node:util';
import { applyAction, createGame, project, type Game, type Pacing } from '@opentaverns/clockwork-couriers';

export const clockworkHistoryLifetimeMs = 30 * 24 * 3600 * 1000;
type OriginalSeat = { seatId: string; memberId: string };
export type ClockworkArchive = Readonly<{ matchId: string; completedAt: number; frames: number }>;

const unavailable = () => Error('Clockwork Couriers archive unavailable.');
const validId = (id: string) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
const pacings: readonly Pacing[] = ['RELAXED', 'STANDARD', 'FAST'];

function frame(game: Game) {
  const view = project(game);
  const numberOf = (id: string | null) => (id === null ? null : view.players.find(p => p.id === id)!.seat + 1);
  const tickRecord = view.phase === 'PROGRAM_REVEAL' || view.phase === 'PLANNING' ? null : (view.history.at(-1) ?? null);
  return {
    version: view.gameVersion,
    phase: view.phase,
    round: view.round,
    tick: view.tick,
    roadworks: view.roadworks ? { id: view.roadworks.id, a: view.roadworks.a, b: view.roadworks.b } : null,
    depots: view.city.depots.map(d => ({ id: d.id, name: d.name, x: d.x, y: d.y })),
    players: view.players.map(p => ({
      seat: p.seat + 1,
      name: p.name,
      robot: p.robot,
      position: { x: p.position.x, y: p.position.y },
      cargo: p.cargo,
      score: p.score,
      deliveries: p.deliveries,
      scoredDistance: p.scoredDistance,
      passes: p.passes,
    })),
    contracts: view.contracts
      .filter(c => c.status !== 'DELIVERED')
      .map(c => ({
        id: c.id,
        pickup: c.pickup,
        destination: c.destination,
        distance: c.distance,
        value: c.value,
        status: c.status as 'AVAILABLE' | 'CARRIED',
        carrier: numberOf(c.carrier),
      })),
    deliveredCount: view.contracts.filter(c => c.status === 'DELIVERED').length,
    revealed: view.revealed
      ? view.players.map(p => ({
          seat: p.seat + 1,
          commands: [...view.revealed![p.id]!.commands] as [string, string, string],
          priority: view.revealed![p.id]!.priority,
        }))
      : null,
    lastTick: tickRecord
      ? {
          id: tickRecord.id,
          round: tickRecord.round,
          tick: tickRecord.tick,
          movements: tickRecord.movements
            .map(m => ({
              seat: numberOf(m.player)!,
              from: { x: m.from.x, y: m.from.y },
              to: { x: m.to.x, y: m.to.y },
              command: m.command,
              moved: m.moved,
              reason: m.reason,
              priority: m.priority,
            }))
            .sort((a, b) => a.seat - b.seat),
          parcels: tickRecord.parcels.map(ev => ({
            type: ev.type,
            seat: numberOf(ev.player)!,
            contract: ev.contract,
            points: ev.points,
          })),
        }
      : null,
    winners: view.winners.map(id => numberOf(id)!),
  };
}

type RecordData = { members: ReadonlySet<string>; snapshots: ReturnType<typeof frame>[] };
const records = new WeakMap<ClockworkArchive, RecordData>();

/** Trusted local capture only. Caller supplies authoritative terminal state and original human seats. */
export function captureClockworkArchive(matchId: string, completedAt: number, terminal: Game, seats: readonly OriginalSeat[]): ClockworkArchive {
  if (
    !validId(matchId) || !Number.isSafeInteger(completedAt) || completedAt < 0 ||
    terminal?.phase !== 'MATCH_OVER' || terminal.gameVersion !== 1 || !pacings.includes(terminal.pacing) ||
    !Array.isArray(terminal.players) || terminal.players.length < 2 || terminal.players.length > 5 ||
    !Array.isArray(terminal.history) || terminal.history.length !== 24 ||
    !Array.isArray(terminal.rounds) || terminal.rounds.length !== 8 ||
    !Array.isArray(terminal.actionLog) || terminal.actionLog.length < 32 || terminal.actionLog.length > 80 ||
    !Number.isInteger(terminal.seed) || terminal.seed < 0 || terminal.seed > 0xffffffff ||
    !Array.isArray(seats) || seats.length !== terminal.players.length ||
    new Set(seats.map(s => s.seatId)).size !== seats.length ||
    new Set(seats.map(s => s.memberId)).size !== seats.length ||
    !seats.every(s => validId(s.seatId) && validId(s.memberId) && terminal.players.some(p => p.id === s.seatId)) ||
    !terminal.players.every(p => typeof p.name === 'string' && p.name.length > 0 && p.name.length <= 64)
  ) {
    throw unavailable();
  }
  try {
    let game = createGame(terminal.players.map(({ id, name }) => ({ id, name })), terminal.seed, terminal.pacing);
    const snapshots = [frame(game)];
    for (const { actor, action } of terminal.actionLog) {
      game = applyAction(game, actor, action);
      // Never snapshot intermediate PLANNING locks before every courier has locked for the round.
      if (game.phase !== 'PLANNING') snapshots.push(frame(game));
    }
    const normalized = { ...terminal, players: terminal.players.map(p => ({ ...p, connected: true })) };
    if (game.phase !== 'MATCH_OVER' || snapshots.length !== 33 || !isDeepStrictEqual(game, normalized)) {
      throw unavailable();
    }
    const handle = Object.freeze({ matchId, completedAt, frames: snapshots.length });
    records.set(handle, { members: new Set(seats.map(s => s.memberId)), snapshots });
    return handle;
  } catch {
    throw unavailable();
  }
}

export function readClockworkArchive(archive: ClockworkArchive, memberId: string, index: number, now: number) {
  const record = records.get(archive);
  if (
    !record || !validId(memberId) || !record.members.has(memberId) ||
    !Number.isSafeInteger(index) || index < 0 || index >= record.snapshots.length ||
    !Number.isSafeInteger(now) || now < archive.completedAt || now - archive.completedAt >= clockworkHistoryLifetimeMs
  ) {
    return null;
  }
  return { ...archive, frame: index, board: structuredClone(record.snapshots[index]!) };
}

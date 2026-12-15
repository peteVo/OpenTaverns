import { isDeepStrictEqual } from 'node:util';
import { applyAction, config, createGame, project, type Game } from '@opentaverns/wildways';

export const wildwaysHistoryLifetimeMs = 30 * 24 * 3600 * 1000;
type OriginalSeat = { seatId: string; memberId: string };
export type WildwaysArchive = Readonly<{ matchId: string; completedAt: number; frames: number }>;
const unavailable = () => Error('Wildways archive unavailable.');
const validId = (id: string) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);

function frame(game: Game) {
  const view = project(game);
  const numberOf = (id: string | null) => (id === null ? null : view.players.find(p => p.id === id)!.seat + 1);
  const event = view.history.at(-1);
  return {
    version: view.gameVersion,
    phase: view.phase,
    round: view.round,
    turn: view.turn,
    active: numberOf(view.active),
    players: view.players.map(p => ({
      seat: p.seat + 1,
      name: p.name,
      markersLeft: p.markersLeft,
      score: p.score,
    })),
    board: view.board.map(tile => ({
      habitat: tile.habitat,
      route: tile.route,
      ports: [...tile.ports],
      landmark: tile.landmark,
      x: tile.x,
      y: tile.y,
      orientation: tile.orientation,
      marker: tile.marker ? { owner: numberOf(tile.marker.owner)!, mode: tile.marker.mode } : null,
    })),
    market: view.market.map(offer =>
      offer ? { slot: offer.slot + 1, habitat: offer.tile.habitat, route: offer.tile.route, landmark: offer.tile.landmark } : null,
    ),
    milestones: view.milestones.map(m => ({ id: m.id, claimedBy: numberOf(m.claimedBy), claimedTurn: m.claimedTurn })),
    winners: view.winners.map(id => numberOf(id)!),
    action: event
      ? { type: 'PLACE' as const, seat: numberOf(event.actor)!, x: event.x, y: event.y, marker: event.marker, claims: [...event.claims] }
      : { type: 'OPENING' as const },
  };
}

type RecordData = { members: ReadonlySet<string>; snapshots: ReturnType<typeof frame>[] };
const records = new WeakMap<WildwaysArchive, RecordData>();

/** Trusted local capture only. Caller supplies authoritative terminal state and original human seats. */
export function captureWildwaysArchive(matchId: string, completedAt: number, terminal: Game, seats: readonly OriginalSeat[]): WildwaysArchive {
  const expectedMoves = Array.isArray(terminal?.players) ? config.turnsByPlayers[terminal.players.length] : undefined;
  if (
    !validId(matchId) || !Number.isSafeInteger(completedAt) || completedAt < 0 ||
    terminal?.phase !== 'GAME_OVER' || terminal.gameVersion !== 1 || !Array.isArray(terminal.players) ||
    !expectedMoves || !Array.isArray(terminal.actionLog) ||
    terminal.actionLog.length !== expectedMoves * terminal.players.length ||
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
    let game = createGame(terminal.players.map(({ id, name }) => ({ id, name })), terminal.seed);
    const snapshots = [frame(game)];
    for (const { actor, action } of terminal.actionLog) {
      game = applyAction(game, actor, action);
      snapshots.push(frame(game));
    }
    const normalized = { ...terminal, players: terminal.players.map(p => ({ ...p, connected: true })) };
    if (game.phase !== 'GAME_OVER' || !isDeepStrictEqual(game, normalized)) throw unavailable();
    const handle = Object.freeze({ matchId, completedAt, frames: snapshots.length });
    records.set(handle, { members: new Set(seats.map(s => s.memberId)), snapshots });
    return handle;
  } catch {
    throw unavailable();
  }
}

export function readWildwaysArchive(archive: WildwaysArchive, memberId: string, index: number, now: number) {
  const record = records.get(archive);
  if (
    !record || !validId(memberId) || !record.members.has(memberId) ||
    !Number.isSafeInteger(index) || index < 0 || index >= record.snapshots.length ||
    !Number.isSafeInteger(now) || now < archive.completedAt || now - archive.completedAt >= wildwaysHistoryLifetimeMs
  ) {
    return null;
  }
  return { ...archive, frame: index, board: structuredClone(record.snapshots[index]!) };
}

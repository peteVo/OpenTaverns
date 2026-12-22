import { applyAction, createGame, project, type Action, type Game, type View } from '@opentaverns/blackout';
import { nextBotAction } from '@opentaverns/blackout/simulate';

export const learner = 'learner';
export type Practice = { game: Game; attempt: number; error: boolean };
type Command = { type: 'restart'; seed: number } |
  ({ attempt: number; revision: number } & ({ type: 'play'; action: Action } | { type: 'crew'; difficulty?: 'casual' | 'standard' }));

export function startBlackoutPractice(seed: number, attempt = 0): Practice {
  const keys = [learner, 'crew-1', 'crew-2', 'crew-3', 'crew-4'];
  return { game: createGame(keys.map(id => ({ id, name: id })), seed), attempt, error: false };
}

const leadActions: Partial<Record<View['phase'], Action>> = {
  INCIDENT_REVEAL: { type: 'ACK_INCIDENT' },
  BRIEFING: { type: 'START_ASSIGNMENT' },
  ASSIGNMENT: { type: 'LOCK_ASSIGNMENT' },
  RESOLUTION: { type: 'ADVANCE_RESOLUTION' },
  ROUND_END: { type: 'END_ROUND' },
};

export function learnerDecision(v: View): 'confirm' | 'lead' | 'response' | 'vote' | null {
  if (!v.self) return null;
  if (v.phase === 'ROLE_REVEAL' && !v.self.confirmed) return 'confirm';
  if (v.phase === 'SECRET_ACTION' && v.self.assignedOrder && !v.self.lockedResponse) return 'response';
  if (v.phase === 'AUDIT_VOTE' && !v.self.voted) return 'vote';
  if (v.lead === learner && leadActions[v.phase]) return 'lead';
  return null;
}

function botStep(game: Game, difficulty: 'casual' | 'standard' = 'standard') {
  // Compute one seat's move at a time. Never give the bot the full game, the
  // learner's projection, another seat's response, or the unrevealed deck.
  for (const seat of game.players) {
    if (seat.id === learner) continue;
    let move = nextBotAction(project(game, seat.id), seat.id);
    if (move && difficulty === 'casual' && game.round % 2 === 1 && move.type === 'LOCK_RESPONSE' && move.response === 'INTERFERE') {
      move = { type: 'LOCK_RESPONSE', response: 'STABILIZE' };
    }
    if (move) return applyAction(game, seat.id, move);
  }
  return null;
}

// Give the human Shift Lead every valid five-seat assignment, not only the
// bot's default. In a five-seat shift exactly one crew member sits out.
export function teamOptions(view: View): [string[], string[]][] {
  if (view.phase !== 'ASSIGNMENT' || view.lead !== learner || !view.orders) return [];
  const [a, b] = view.orders, ids = view.players.map(p => p.id);
  if (ids.length !== 5 || a.teamSize !== 2 || b.teamSize !== 2) return [];
  const pairs = (pool: string[]) => pool.flatMap((id, i) => pool.slice(i + 1).map(next => [id, next]));
  return pairs(ids).flatMap(first => pairs(ids.filter(id => !first.includes(id))).map((second): [string[], string[]] => [first, second]));
}

export function blackoutPracticeView(state: Practice) {
  const view = project(state.game, learner);
  const own = view.players.find(p => p.id === learner)!;
  const decision = learnerDecision(view);
  const ability: Extract<Action, { type: 'USE_ABILITY' }>[] = [];
  if (!own.abilityUsed) {
    const orders = view.orders ?? [];
    const candidates: Extract<Action, { type: 'USE_ABILITY' }>[] = own.profession === 'Auditor' || own.profession === 'Forecast Analyst'
      ? [{ type: 'USE_ABILITY' }] : orders.map((_, order) => ({ type: 'USE_ABILITY', order }));
    for (const move of candidates) {
      // Engine legality is authoritative; this check does not return the draft
      // state or reveal the outcome of an ability before it is committed.
      try { applyAction(state.game, learner, move); ability.push(move); } catch { /* not legal in this phase */ }
    }
  }
  const action = decision === 'lead' ? leadActions[view.phase]
    : decision === 'confirm' ? ({ type: 'CONFIRM_ROLE' } as const) : undefined;
  const teams = teamOptions(view);
  const hasTeams = view.orders?.every(order => order.responders.length === order.teamSize) ?? false;
  return { view, own, decision, action, ability, teams, hasTeams };
}

export function blackoutPracticeReducer(state: Practice, command: Command): Practice {
  if (command.type === 'restart') return startBlackoutPractice(command.seed, state.attempt + 1);
  if (command.attempt !== state.attempt || command.revision !== state.game.revision || state.game.phase === 'GAME_OVER') return state;
  try {
    let { game } = state;
    if (command.type === 'play') {
      if (command.action.type === 'TIMEOUT') return state;
      game = applyAction(game, learner, command.action);
    } else {
      if (learnerDecision(project(game, learner))) return state;
      const phase = game.phase;
      for (let n = 0; n < 16 && game.phase === phase; n++) {
        const next = botStep(game, command.difficulty);
        if (!next) throw Error('No crew action');
        game = next;
      }
    }
    return { ...state, game, error: false };
  } catch { return { ...state, error: true }; }
}

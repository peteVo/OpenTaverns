import { applyAction, board, createGame, project, type Game } from '@opentaverns/saigon-grid';

const learner = 'learner';
type State = { game: Game; attempt: number; skipped: boolean };
type Command = { type: 'retry' | 'skip' } | { type: 'roll' | 'purchase'; attempt: number; revision: number };

export function createSaigonTutorial(attempt = 0): State {
  return { game: createGame([{ id: learner, name: 'Learner' }, { id: 'guide', name: 'Guide' }], 3), attempt, skipped: false };
}

export function saigonView(state: State) {
  const view = project(state.game);
  const player = view.players.find(p => p.id === learner)!;
  const holding = view.holdings.find(h => h.space === player.position);
  return {
    attempt: state.attempt, revision: view.revision,
    step: state.skipped ? 'skipped' : holding?.owner === learner && holding.acquired === 'purchase' ? 'complete'
      : view.phase === 'PURCHASE_DECISION' ? 'purchase' : 'roll',
    street: view.dice ? board[player.position]!.name : null, dice: view.dice,
    balance: player.credits, price: board[player.position]?.price ?? null,
    upkeep: view.ledger.find(e => e.reason === 'CITY_UPKEEP' && e.payer === learner)?.amount ?? 0,
    paid: view.ledger.find(e => e.reason === 'HOLDING_PURCHASE' && e.payer === learner)?.amount ?? 0,
  };
}

export function saigonReducer(state: State, command: Command): State {
  if (command.type === 'retry') return createSaigonTutorial(state.attempt + 1);
  const v = saigonView(state);
  if (v.step === 'complete' || state.skipped) return state;
  if (command.type === 'skip') return { ...state, skipped: true };
  if (!('revision' in command) || command.revision !== v.revision || command.attempt !== state.attempt || command.type !== v.step) return state;
  const game = applyAction(state.game, learner, { type: command.type === 'roll' ? 'ROLL' : 'PURCHASE' });
  return { ...state, game };
}

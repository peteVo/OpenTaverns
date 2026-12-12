import { applyAction, board, createGame, project, type Action, type Game } from '@opentaverns/saigon-grid';

const learner = 'learner', guide = 'guide';
type State = { game: Game; attempt: number; skipped: boolean; learnerDice: Game['dice'] };
type Step = 'roll' | 'purchase' | 'end' | 'guide';
type Command = { type: 'retry' | 'skip' } | { type: Step; attempt: number; revision: number };

export function createSaigonTutorial(attempt = 0): State {
  // A fixed two-turn teaching fixture: both players reach the same street without doubles.
  return { game: createGame([{ id: learner, name: 'Learner' }, { id: guide, name: 'Guide' }], 88), attempt, skipped: false, learnerDice: null };
}

export function saigonView(state: State) {
  const view = project(state.game);
  const player = view.players.find(p => p.id === learner)!;
  const purchase = view.ledger.find(e => e.reason === 'HOLDING_PURCHASE' && e.payer === learner);
  const fee = view.ledger.find(e => e.reason === 'USAGE_FEE' && e.payer === guide && e.recipient === learner && e.asset === purchase?.asset);
  const step = state.skipped ? 'skipped' : fee ? 'complete' : view.active === guide ? 'guide'
    : purchase ? 'end' : view.phase === 'PURCHASE_DECISION' ? 'purchase' : 'roll';
  return {
    attempt: state.attempt, revision: view.revision, step,
    street: state.learnerDice ? board[player.position]!.name : null, dice: state.learnerDice,
    guideDice: fee ? view.dice : null, fee: fee?.amount ?? 0,
    balance: player.credits, price: board[player.position]?.price ?? null,
    upkeep: view.ledger.find(e => e.reason === 'CITY_UPKEEP' && e.payer === learner)?.amount ?? 0,
    paid: purchase?.amount ?? 0,
  } as const;
}

const actions: Record<Step, Action> = {
  roll: { type: 'ROLL' }, purchase: { type: 'PURCHASE' }, end: { type: 'END_TURN' }, guide: { type: 'ROLL' },
};
export function saigonReducer(state: State, command: Command): State {
  if (command.type === 'retry') return createSaigonTutorial(state.attempt + 1);
  const v = saigonView(state);
  if (v.step === 'complete' || state.skipped) return state;
  if (command.type === 'skip') return { ...state, skipped: true };
  if (!('revision' in command) || command.revision !== v.revision || command.attempt !== state.attempt || command.type !== v.step) return state;
  const game = applyAction(state.game, command.type === 'guide' ? guide : learner, actions[command.type]);
  return { ...state, game, learnerDice: command.type === 'roll' ? game.dice : state.learnerDice };
}

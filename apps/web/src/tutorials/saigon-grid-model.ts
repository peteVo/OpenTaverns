import { applyAction, board, createGame, project, type Action, type Game } from '@opentaverns/saigon-grid';

const learner = 'learner', guide = 'guide';
type State = { game: Game; attempt: number; skipped: boolean; learnerDice: Game['dice'] };
type Step = 'roll' | 'purchase' | 'end' | 'guide' | 'bid' | 'guideBid' | 'raise' | 'guideWithdraw';
type Choice = 'auction' | 'withdraw';
type Command = { type: 'retry' | 'skip' } | { type: Step | Choice; attempt: number; revision: number };

export function createSaigonTutorial(attempt = 0): State {
  // A fixed two-turn teaching fixture: both players reach the same street without doubles.
  return { game: createGame([{ id: learner, name: 'Learner' }, { id: guide, name: 'Guide' }], 88), attempt, skipped: false, learnerDice: null };
}

export function saigonView(state: State) {
  const view = project(state.game);
  const player = view.players.find(p => p.id === learner)!;
  const purchase = view.ledger.find(e => e.reason === 'HOLDING_PURCHASE' && e.payer === learner);
  const fee = view.ledger.find(e => e.reason === 'USAGE_FEE' && e.payer === guide && e.recipient === learner && e.asset === purchase?.asset);
  const settled = view.ledger.find(e => e.reason === 'AUCTION_PURCHASE');
  const current = view.auction;
  const step: Step | 'skipped' | 'complete' | 'auctionComplete' = state.skipped ? 'skipped'
    : settled ? 'auctionComplete'
    : current ? (current.revision === 0 ? 'bid' : current.revision === 1 ? 'guideBid'
      : current.leader === guide ? 'raise' : 'guideWithdraw')
    : fee ? 'complete' : view.active === guide ? 'guide'
    : purchase ? 'end' : view.phase === 'PURCHASE_DECISION' ? 'purchase' : 'roll';
  return {
    attempt: state.attempt, revision: view.revision, step,
    street: state.learnerDice ? board[player.position]!.name : null, dice: state.learnerDice,
    guideDice: fee ? view.dice : null, fee: fee?.amount ?? 0,
    balance: player.credits, price: board[player.position]?.price ?? null,
    upkeep: view.ledger.find(e => e.reason === 'CITY_UPKEEP' && e.payer === learner)?.amount ?? 0,
    paid: purchase?.amount ?? 0,
    auction: current ? { minimum: current.minimum, bid: current.bid, leader: current.leader === learner ? 'you' : current.leader === guide ? 'guide' : null } : null,
    auctionResult: settled ? { won: settled.payer === learner, amount: settled.amount } : null,
  } as const;
}

const actions: Record<'roll' | 'purchase' | 'end' | 'guide' | 'auction', Action> = {
  roll: { type: 'ROLL' }, purchase: { type: 'PURCHASE' }, end: { type: 'END_TURN' }, guide: { type: 'ROLL' }, auction: { type: 'DECLINE' },
};
export function saigonReducer(state: State, command: Command): State {
  if (command.type === 'retry') return createSaigonTutorial(state.attempt + 1);
  const v = saigonView(state);
  if (v.step === 'complete' || v.step === 'auctionComplete' || state.skipped) return state;
  if (command.type === 'skip') return { ...state, skipped: true };
  if (!('revision' in command) || command.revision !== v.revision || command.attempt !== state.attempt) return state;
  const type = command.type;
  if (type !== v.step && !(type === 'auction' && v.step === 'purchase') && !(type === 'withdraw' && v.step === 'raise')) return state;
  const auction = state.game.auction;
  if (type === 'bid' || type === 'guideBid' || type === 'raise' || type === 'guideWithdraw' || type === 'withdraw') {
    if (!auction) return state;
    const actor = type === 'guideBid' || type === 'guideWithdraw' ? guide : learner;
    const action: Action = type === 'guideWithdraw' || type === 'withdraw'
      ? { type: 'WITHDRAW', revision: auction.revision }
      : { type: 'BID', revision: auction.revision, amount: auction.minimum };
    return { ...state, game: applyAction(state.game, actor, action) };
  }
  const game = applyAction(state.game, type === 'guide' ? guide : learner, actions[type]);
  return { ...state, game, learnerDice: command.type === 'roll' ? game.dice : state.learnerDice };
}

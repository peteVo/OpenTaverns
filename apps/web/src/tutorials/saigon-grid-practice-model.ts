import { applyAction, board, createGame, economy, project, type Action, type Game } from '@opentaverns/saigon-grid';
import { nextBotAction } from '@opentaverns/saigon-grid/bot';

export const learner = 'learner', opponent = 'opponent';
export type Practice = { game: Game; attempt: number; botWork: number; error: boolean };
type Command = { type: 'move'; action: Action; revision: number; attempt: number }
  | { type: 'opponent'; revision: number; attempt: number; difficulty?: 'casual' | 'standard' }
  | { type: 'restart'; seed: number };

export function startGridPractice(seed: number, attempt = 0): Practice {
  return { game: createGame([{ id: learner, name: learner }, { id: opponent, name: opponent }], seed),
    attempt, botWork: 0, error: false };
}
export function practiceActor(game: Game) {
  if (game.phase === 'GAME_OVER') return null;
  if (game.phase === 'AUCTION') {
    const { active, leader } = game.auction!;
    return active.includes(learner) && leader !== learner ? learner : opponent;
  }
  return game.trade?.to ?? game.active;
}

function applyBot(game: Game, botWork: number, difficulty: 'casual' | 'standard' = 'standard') {
  const view = project(game);
  let preferred = nextBotAction(view, opponent, botWork);
  if (difficulty === 'casual' && game.phase === 'MAIN_ACTION' && (preferred?.type === 'DEVELOP' || preferred?.type === 'PROPOSE_TRADE')) {
    preferred = { type: 'END_TURN' };
  }
  // A preferred debt sale can be unavailable (e.g. not enough development pieces
  // to downgrade a Landmark). Try other engine-validated liquidation options.
  const backup: Action[] = game.phase === 'DEBT_RESOLUTION' && game.debt?.debtor === opponent
    ? [...view.holdings.filter(h => h.owner === opponent).flatMap<Action>(h => [
      { type: 'SELL_DEVELOPMENT', asset: h.space }, { type: 'TAKE_LOAN', asset: h.space },
    ]), { type: 'DECLARE_INSOLVENT' }] : [];
  for (const action of preferred ? [preferred, ...backup] : backup) {
    try { return { game: applyAction(game, opponent, action), action }; } catch { /* try another legal move */ }
  }
  throw Error('No legal opponent move');
}

export function gridPracticeReducer(state: Practice, command: Command): Practice {
  if (command.type === 'restart') return startGridPractice(command.seed, state.attempt + 1);
  if (state.attempt !== command.attempt || state.game.revision !== command.revision) return state;
  const actor = practiceActor(state.game);
  try {
    if (command.type === 'move' && actor === learner) {
      // If the bot is waiting for a trade response, only that response takes precedence.
      if (state.game.trade?.to === learner && state.game.phase !== 'AUCTION' &&
          !['ACCEPT_TRADE', 'REJECT_TRADE', 'COUNTER_TRADE'].includes(command.action.type)) return state;
      const game = applyAction(state.game, learner, command.action);
      return { ...state, game, botWork: game.turn === state.game.turn ? state.botWork : 0, error: false };
    }
    if (command.type === 'opponent' && actor === opponent) {
      let { game, botWork } = state;
      // Yield after a small batch. Auctions and incoming trade offers stop as soon
      // as the learner can respond; a long opponent turn can be continued again.
      for (let i = 0; i < 24 && practiceActor(game) === opponent; i++) {
        const step = applyBot(game, botWork, command.difficulty);
        botWork = step.game.turn !== game.turn ? 0
          : botWork + Number(step.action.type === 'DEVELOP' || step.action.type === 'PROPOSE_TRADE');
        game = step.game;
      }
      return { ...state, game, botWork, error: false };
    }
  } catch { return { ...state, error: true }; }
  return state;
}

export function gridPracticeView({ game }: Practice) {
  const view = project(game);
  const self = view.players[0]!;
  const actor = practiceActor(game);
  const purchase = view.pendingAsset === null ? null : board[view.pendingAsset]!;
  const trade = view.phase === 'AUCTION' || view.phase === 'GAME_OVER' ? null : view.trade;
  const incoming = trade?.to === learner ? trade : null;
  const management = actor === learner && !incoming && (view.phase === 'MAIN_ACTION' || view.phase === 'DEBT_RESOLUTION');
  const confirm = (action: Action) => {
    try { applyAction(game, learner, action); return true; } catch { return false; }
  };
  return { view, self, actor, purchase, trade, incoming, management,
    review: self.reviewTurns > 0 && view.active === learner && view.phase === 'ROLL_REQUIRED',
    reviewAffordable: self.credits >= economy.reviewExitFee,
    acceptTrade: incoming ? confirm({ type: 'ACCEPT_TRADE', trade: incoming.id, revision: incoming.revision }) : false,
    holdings: view.holdings.filter(h => h.owner === learner).map(h => {
      const candidates = ['DEVELOP', 'SELL_DEVELOPMENT', 'TAKE_LOAN', 'REPAY_LOAN'] as const;
      return { ...h, actions: management ? candidates.filter(type => confirm({ type, asset: h.space })) : [] };
    }),
  };
}

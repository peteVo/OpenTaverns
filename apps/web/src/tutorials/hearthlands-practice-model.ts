import { applyAction, createGame, nextBotAction, project, total, validateGame, type Action, type Game } from '@opentaverns/hearthlands/browser';

export const learner = 'practice-player';
export const botIds = ['practice-bot-1', 'practice-bot-2'] as const;

export type Practice = {
  game: Game;
  match: number;
  step: number;
  botTurn: number;
  botActive: string;
  botActions: number;
  error: string;
};

type Command =
  | { type: 'move'; action: Action; step: number }
  | { type: 'bot'; step: number; difficulty?: 'casual' | 'standard' }
  | { type: 'restart'; seed: number; names: readonly [string, string, string] };

export function startHearthlandsPractice(
  seed: number,
  names: readonly [string, string, string] = ['You', 'Wren', 'Alder'],
  match = 1,
): Practice {
  const game = createGame(
    [{ id: learner, name: names[0] }, { id: botIds[0], name: names[1] }, { id: botIds[1], name: names[2] }],
    seed,
  );
  return { game, match, step: 0, botTurn: game.turn, botActive: game.active, botActions: 0, error: '' };
}

export function practiceBotActor(game: Game): string | null {
  if (game.phase === 'GAME_OVER') return null;
  if (game.phase === 'DISCARD_REQUIRED') return game.discards.find(id => id !== learner) ?? null;
  if (game.phase === 'MAIN_ACTION' && game.offer && game.offer.to !== learner) return game.offer.to;
  return game.active !== learner ? game.active : null;
}

const countedBotActions = new Set(['BUILD_TRAIL', 'BUILD_LODGE', 'UPGRADE_HALL', 'SUPPLY_EXCHANGE', 'BUY_CHRONICLE', 'PLAY_CHRONICLE']);

export function hearthlandsPracticeReducer(state: Practice, command: Command): Practice {
  if (command.type === 'restart') return startHearthlandsPractice(command.seed, command.names, state.match + 1);
  if (command.step !== state.step || state.game.phase === 'GAME_OVER') return state;

  if (command.type === 'move') {
    const allowed = state.game.phase === 'DISCARD_REQUIRED'
      ? state.game.discards.includes(learner) && command.action.type === 'DISCARD'
      : state.game.offer?.to === learner && ['ACCEPT_OFFER', 'REJECT_OFFER'].includes(command.action.type)
        || state.game.active === learner;
    if (!allowed) return state;
    try {
      const game = applyAction(state.game, learner, command.action);
      validateGame(game);
      return { ...state, game, step: state.step + 1, error: '' };
    } catch (error) {
      return { ...state, error: error instanceof Error ? error.message : 'That action could not be completed.' };
    }
  }

  const actor = practiceBotActor(state.game);
  if (!actor) return state;
  const resetCount = state.botTurn !== state.game.turn || state.botActive !== state.game.active;
  const botActions = resetCount ? 0 : state.botActions;
  const botView = project(state.game, actor);
  let action: Action;
  if (botView.offer && botView.offer.to === actor) {
    action = { type: total(botView.offer.offered) > total(botView.offer.requested) ? 'ACCEPT_OFFER' : 'REJECT_OFFER', offer: botView.offer.id };
  } else if (command.difficulty === 'casual' && botView.phase === 'MAIN_ACTION' && botActions >= 1) {
    action = { type: 'END_TURN' };
  } else {
    action = nextBotAction(botView, botActions);
  }
  const game = applyAction(state.game, actor, action);
  validateGame(game);
  return {
    ...state,
    game,
    step: state.step + 1,
    botTurn: game.turn,
    botActive: game.active,
    botActions: countedBotActions.has(action.type) ? botActions + 1 : botActions,
    error: '',
  };
}

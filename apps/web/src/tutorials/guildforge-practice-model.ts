import {applyAction, createGame, nextBotAction, project, type Action, type Game} from '@opentaverns/guildforge';

export const learner = 'learner';
export const practiceBot = 'practice-bot';
const seats = [learner, practiceBot].map(id => ({id, name:id}));

function settle(game: Game): Game {
  for (let steps = 0; steps < 128; steps++) {
    if (game.phase === 'GAME_OVER' || game.active !== practiceBot) return game;
    const action = nextBotAction(project(game, practiceBot), 'renown');
    if (!action) throw Error('Guildforge practice opponent has no legal action.');
    game = applyAction(game, practiceBot, action);
  }
  throw Error('Guildforge practice opponent exceeded the turn bound.');
}
export const createGuildforgePractice = (seed: number) => settle(createGame(seats, seed));
export const guildforgePracticeView = (game: Game) => project(game, learner);
export function playGuildforgePractice(game: Game, action: Action): Game {
  const view = guildforgePracticeView(game);
  if (game.active !== learner || !view.self?.legal.some(candidate => candidate.revision === action.revision &&
    candidate.type === action.type && ('card' in candidate ? 'card' in action && candidate.card === action.card : !('card' in action)))) return game;
  return settle(applyAction(game, learner, action));
}

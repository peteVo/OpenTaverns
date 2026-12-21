import { applyAction, createGame, nextBotAction, project, type Action, type Game } from '@opentaverns/guildforge';
import type { BotDifficulty } from './PracticeDifficultyBar';

export const learner = 'learner';
export const practiceBot = 'practice-bot';
const seats = [learner, practiceBot].map(id => ({ id, name: id }));

function casualBotAction(legal: Action[]): Action | null {
  return legal.find(a => a.type === 'PLAY')
    ?? legal.find(a => a.type === 'CHOOSE' && a.card !== null)
    ?? legal.find(a => a.type === 'CHOOSE')
    ?? legal.find(a => a.type === 'MARKET')
    ?? legal.find(a => a.type === 'BUY')
    ?? legal.find(a => a.type === 'END')
    ?? null;
}

function settle(game: Game, difficulty: BotDifficulty): Game {
  for (let steps = 0; steps < 128; steps++) {
    if (game.phase === 'GAME_OVER' || game.active !== practiceBot) return game;
    const view = project(game, practiceBot);
    const action = difficulty === 'casual'
      ? casualBotAction(view.self?.legal ?? [])
      : nextBotAction(view, 'renown');
    if (!action) throw Error('Guildforge practice opponent has no legal action.');
    game = applyAction(game, practiceBot, action);
  }
  throw Error('Guildforge practice opponent exceeded the turn bound.');
}

export const createGuildforgePractice = (seed: number, difficulty: BotDifficulty = 'standard') =>
  settle(createGame(seats, seed), difficulty);

export const guildforgePracticeView = (game: Game) => project(game, learner);

export function playGuildforgePractice(game: Game, action: Action, difficulty: BotDifficulty = 'standard'): Game {
  const view = guildforgePracticeView(game);
  if (game.active !== learner || !view.self?.legal.some(candidate => candidate.revision === action.revision &&
    candidate.type === action.type && ('card' in candidate ? 'card' in action && candidate.card === action.card : !('card' in action)))) return game;
  return settle(applyAction(game, learner, action), difficulty);
}

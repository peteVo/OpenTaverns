import { applyAction, createGame, project, type Action, type Game } from '@opentaverns/starloom';
import { nextBotAction } from '@opentaverns/starloom/simulate';
import type { BotDifficulty } from './PracticeDifficultyBar';

export const player = 'learner', opponent = 'opponent';
export type PracticeAction = Exclude<Action, { type: 'TIMEOUT' }>;

function casualBotAction(game: Game): PracticeAction {
  const v = project(game);
  if (v.phase === 'DICE_DRAFT') {
    const die = v.dice.find(d => d.status === 'AVAILABLE');
    if (!die) throw Error('Missing available die');
    return { type: 'DRAFT_DIE', round: v.round, revision: v.revision, die: die.id, track: 'Observation', focus: 0 };
  }
  return { type: 'PASS_PURCHASE', round: v.round, revision: v.revision };
}

function advance(game: Game, difficulty: BotDifficulty) {
  for (let steps = 0; game.active === opponent && steps < 3; steps++) {
    const move = difficulty === 'casual' ? casualBotAction(game) : nextBotAction(project(game), opponent);
    if (!move) throw Error('Missing bot move');
    game = applyAction(game, opponent, move);
  }
  if (game.active === opponent) throw Error('Bot step bound exceeded');
  return game;
}

export function startPractice(seed: number, difficulty: BotDifficulty = 'standard') {
  return advance(createGame([{ id: player, name: 'Learner' }, { id: opponent, name: 'Opponent' }], seed), difficulty);
}

export function playPractice(game: Game, move: PracticeAction, difficulty: BotDifficulty = 'standard') {
  return advance(applyAction(game, player, move), difficulty);
}

export function nextPracticeRound(game: Game, revision: number, difficulty: BotDifficulty = 'standard') {
  if (game.phase !== 'ROUND_RESULTS') throw Error('No round results');
  return advance(applyAction(game, '@system', { type: 'TIMEOUT', phase: 'ROUND_RESULTS', round: game.round, revision }), difficulty);
}

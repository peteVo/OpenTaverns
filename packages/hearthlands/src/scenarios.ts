import { applyAction, createGame, project, validateGame, type Game } from './index.js';
import { nextBotAction } from './simulate.js';

export const scenarioNames = ['FINAL_RESULT'] as const;
export type ScenarioName = typeof scenarioNames[number];

/** Build a terminal Hearthlands state exclusively from seeded bot play. */
export function createScenario(name: ScenarioName, seats: { id: string; name: string }[], seed = 482913): Game {
  if (name !== 'FINAL_RESULT') throw Error('Unknown Hearthlands scenario.');
  for (let offset = 0; offset < 20; offset++) {
    let game = createGame(seats, (seed + offset) >>> 0);
    let actions = 0;
    let actionsThisTurn = 0;
    let lastTurn = -1;
    let lastActive = '';
    while (game.phase !== 'GAME_OVER' && actions < 12000) {
      if (game.turn !== lastTurn || game.active !== lastActive) {
        actionsThisTurn = 0;
        lastTurn = game.turn;
        lastActive = game.active;
      }
      const actor = game.phase === 'DISCARD_REQUIRED' ? game.discards[0]! : game.active;
      const action = nextBotAction(project(game, actor), actionsThisTurn);
      game = applyAction(game, actor, action);
      if (['BUILD_TRAIL', 'BUILD_LODGE', 'UPGRADE_HALL', 'SUPPLY_EXCHANGE', 'BUY_CHRONICLE', 'PLAY_CHRONICLE'].includes(action.type)) {
        actionsThisTurn++;
      }
      actions++;
    }
    if (game.phase === 'GAME_OVER') {
      validateGame(game);
      return game;
    }
  }
  throw Error(`Could not build Hearthlands ${name} scenario.`);
}

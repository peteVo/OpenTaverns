import { applyAction, createGame, longestRoute, project, renown, validateGame } from './index.js';
import { nextBotAction } from './bot.js';
export { nextBotAction } from './bot.js';

export function simulate(seed: number, count = 6, maxActions = 12000) {
  let game = createGame(Array.from({ length: count }, (_, i) => ({ id: `bot${i}`, name: `Bot ${i + 1}` })), seed);
  let actions = 0, actionsThisTurn = 0, lastTurn = -1, lastActive = '';
  while (game.phase !== 'GAME_OVER' && actions < maxActions) {
    if (game.turn !== lastTurn || game.active !== lastActive) { actionsThisTurn = 0; lastTurn = game.turn; lastActive = game.active; }
    const actor = game.phase === 'DISCARD_REQUIRED' ? game.discards[0]! : game.active;
    const action = nextBotAction(project(game, actor), actionsThisTurn);
    try { game = applyAction(game, actor, action); validateGame(game); }
    catch (error) { throw Error(`Seed ${seed}, event ${game.eventNumber}, turn ${game.turn}, ${actor}, ${JSON.stringify(action)}: ${(error as Error).message}`); }
    if (['BUILD_TRAIL','BUILD_LODGE','UPGRADE_HALL','SUPPLY_EXCHANGE','BUY_CHRONICLE','PLAY_CHRONICLE'].includes(action.type)) actionsThisTurn++;
    actions++;
  }
  if (game.phase !== 'GAME_OVER') throw Error(`Seed ${seed}: no winner after ${actions} actions / ${game.turn} turns; ${game.players.map(p => `${p.id}: ${renown(game,p.id)} renown, ${game.sites.filter(s => s.owner===p.id).length} sites, ${game.links.filter(l => l.owner===p.id).length} trails, ${JSON.stringify(p.inventory)}`).join('; ')}`);
  return { seed, count, actions, turns: game.turn, winner: game.winner, route: longestRoute(game, game.winner!) };
}
if (process.argv[1]?.endsWith('simulate.ts')) {
  const games = Number(process.argv[process.argv.indexOf('--games') + 1]) || 100;
  const players = Number(process.argv[process.argv.indexOf('--players') + 1]) || 6;
  const startSeed = Number(process.argv[process.argv.indexOf('--seed') + 1]) || 1;
  const results = Array.from({ length: games }, (_, i) => simulate(i + startSeed, players));
  console.log(`OpenTaverns / Hearthlands simulation\nGames completed: ${results.length}/${games}\nAverage turns: ${Math.round(results.reduce((n, r) => n + r.turns, 0) / games)}\nShortest game: ${Math.min(...results.map(r => r.turns))}\nLongest game: ${Math.max(...results.map(r => r.turns))}`);
}

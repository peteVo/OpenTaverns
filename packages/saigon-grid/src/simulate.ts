import { applyAction, board, createGame, districts, ownsDistrict, project, validateGame, type Game } from './index.js';
import { nextBotAction } from './bot.js';
export { nextBotAction } from './bot.js';

export function simulate(seed: number, count = 4, maxActions = 20000) {
  const started = performance.now();
  let game: Game = createGame(Array.from({ length: count }, (_, i) => ({ id: `bot${i}`, name: `Bot ${i + 1}` })), seed);
  let actions = 0, auctions = 0, trades = 0, bankruptcies = 0, developments = 0, actionsThisTurn = 0, lastTurn = 0;
  let cashSamples = 0, cashTotal = 0, insolvencyTurnTotal = 0;
  const completedDistricts = new Set<string>();
  while (game.phase !== 'GAME_OVER' && actions < maxActions) {
    if (game.turn !== lastTurn) { lastTurn = game.turn; actionsThisTurn = 0; }
    const actor = game.phase === 'AUCTION' ? game.auction!.active.find(id => id !== game.auction!.leader)! : game.active;
    const action = nextBotAction(project(game), actor, actionsThisTurn);
    if (!action) throw Error(`Seed ${seed}, revision ${game.revision}, phase ${game.phase}: bot could not act.`);
    try { game = applyAction(game, actor, action); validateGame(game); }
    catch (error) { throw Error(`Seed ${seed}, revision ${game.revision}, phase ${game.phase}, active ${game.active}, ${actor}, players ${JSON.stringify(game.players.map(p => ({ id:p.id, credits:p.credits, eliminated:p.eliminated })))}, position ${game.players.find(p => p.id === actor)?.position}, ${JSON.stringify(action)}: ${(error as Error).message}`); }
    auctions += action.type === 'DECLINE' ? 1 : 0;
    trades += action.type === 'ACCEPT_TRADE' ? 1 : 0;
    bankruptcies += action.type === 'DECLARE_INSOLVENT' ? 1 : 0;
    developments += action.type === 'DEVELOP' ? 1 : 0;
    if (['DEVELOP','PROPOSE_TRADE'].includes(action.type)) actionsThisTurn++;
    if (action.type === 'DECLARE_INSOLVENT') insolvencyTurnTotal += game.turn;
    for (const p of game.players) for (const district of districts) if (ownsDistrict(game, p.id, district)) completedDistricts.add(`${p.id}:${district}`);
    if (game.turn !== lastTurn) { const activePlayers = game.players.filter(p => !p.eliminated); cashTotal += activePlayers.reduce((sum,p) => sum + p.credits, 0) / activePlayers.length; cashSamples++; }
    actions++;
  }
  if (game.phase !== 'GAME_OVER') throw Error(`Seed ${seed}: no winner after ${actions} actions and ${game.turn} turns. ${game.players.map(p => `${p.name}: ${p.credits} Credits, ${game.holdings.filter(h => h.owner === p.id).length} Holdings, ${game.holdings.filter(h => h.owner === p.id).reduce((n,h) => n + h.development, 0)} Developments, ${p.eliminated ? 'out' : 'active'}`).join('; ')}`);
  const purchases = game.ledger.filter(entry => entry.reason === 'HOLDING_PURCHASE' || entry.reason === 'AUCTION_PURCHASE');
  const auctionPurchases = purchases.filter(entry => entry.reason === 'AUCTION_PURCHASE');
  const usageFees = game.ledger.filter(entry => entry.reason === 'USAGE_FEE');
  return { seed, actions, turns: game.turn, auctions, trades, bankruptcies, acquisitions: purchases.length, developments, winner: game.winner,
    districtCompletions: completedDistricts.size, averageCash: Math.round(cashTotal / Math.max(1,cashSamples)), auctionValuePercent: auctionPurchases.length ? Math.round(100 * auctionPurchases.reduce((sum,entry) => sum + entry.amount / board[entry.asset!]!.price!, 0) / auctionPurchases.length) : 0,
    usageFeeTotal: usageFees.reduce((sum,entry) => sum + entry.amount, 0), averageInsolvencyTurn: bankruptcies ? Math.round(insolvencyTurnTotal / bankruptcies) : 0, durationMs: Math.round(performance.now() - started),
    acquisitionByAsset: Object.fromEntries(board.filter(space => space.price).map(space => [space.name, purchases.filter(entry => entry.asset === space.id).length])),
  };
}

if (process.argv[1]?.endsWith('simulate.ts')) {
  const games = Number(process.argv[process.argv.indexOf('--games') + 1]) || 100;
  const players = Number(process.argv[process.argv.indexOf('--players') + 1]) || 4;
  const seed = Number(process.argv[process.argv.indexOf('--seed') + 1]) || 1;
  const results = Array.from({ length: games }, (_, i) => simulate(seed + i, players));
  const average = (key: 'turns' | 'auctions' | 'trades' | 'bankruptcies' | 'acquisitions' | 'developments') => Math.round(results.reduce((sum,r) => sum + r[key], 0) / results.length);
  console.log(`Saigon Grid: ${games}/${games} complete\nAverage turns ${average('turns')} · auctions ${average('auctions')} · trades ${average('trades')} · insolvencies ${average('bankruptcies')} · acquisitions ${average('acquisitions')} · Developments ${average('developments')}`);
}

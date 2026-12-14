import { board, economy, ownsDistrict, type Action, type View } from './index.js';

export function nextBotAction(game: View, actor: string, actionsThisTurn = 0): Action | null {
  const self = game.players.find(p => p.id === actor)!;
  if (self.eliminated) return null;
  if (game.trade?.to === actor && game.phase !== 'AUCTION') {
    const trade = game.trade;
    const proposer = game.players.find(p => p.id === trade.from)!;
    if (proposer.credits < trade.give.credits || self.credits < trade.receive.credits || trade.give.assets.some(id => game.holdings.find(h => h.space === id)?.owner !== trade.from) || trade.receive.assets.some(id => game.holdings.find(h => h.space === id)?.owner !== actor)) return { type: 'REJECT_TRADE', trade: trade.id };
    const receives = trade.give.credits + trade.give.assets.reduce((n, id) => n + board[id]!.price!, 0);
    const gives = trade.receive.credits + trade.receive.assets.reduce((n, id) => n + board[id]!.price!, 0);
    return receives >= gives * 1.05 ? { type: 'ACCEPT_TRADE', trade: trade.id, revision: trade.revision } : { type: 'REJECT_TRADE', trade: trade.id };
  }
  if (game.phase === 'AUCTION') {
    const auction = game.auction!;
    if (!auction.active.includes(actor) || auction.leader === actor) return null;
    const space = board[auction.asset]!;
    const strategic = space.district && game.holdings.filter(h => board[h.space]?.district === space.district && h.owner === actor).length;
    const ceiling = Math.min(self.credits - 100, Math.round(space.price! * (strategic ? 1.2 : .85)));
    if (auction.minimum <= ceiling) return { type: 'BID', amount: Math.min(ceiling, Math.max(auction.minimum, auction.bid + 25)), revision: auction.revision };
    return { type: 'WITHDRAW', revision: auction.revision };
  }
  if (game.phase === 'DEBT_RESOLUTION' && game.debt?.debtor === actor) {
    const developed = game.holdings.filter(h => h.owner === actor && h.development).sort((a,b) => a.development - b.development);
    if (developed.length) return { type: 'SELL_DEVELOPMENT', asset: developed.at(-1)!.space };
    const loan = game.holdings.filter(h => h.owner === actor && !h.loan).sort((a,b) => board[b.space]!.price! - board[a.space]!.price!)[0];
    if (loan) return { type: 'TAKE_LOAN', asset: loan.space };
    return { type: 'DECLARE_INSOLVENT' };
  }
  if (game.active !== actor) return null;
  if (game.phase === 'ROLL_REQUIRED') return self.reviewTurns && (self.reviewPasses || self.credits > 300) ? self.reviewPasses ? { type: 'USE_REVIEW_PASS' } : { type: 'PAY_REVIEW' } : { type: 'ROLL' };
  if (game.phase === 'PURCHASE_DECISION') { const space = board[game.pendingAsset!]!; const peers = game.holdings.filter(h => board[h.space]?.district === space.district && h.owner === actor).length; return self.credits >= space.price! + (peers ? 60 : 120) ? { type: 'PURCHASE' } : { type: 'DECLINE' }; }
  if (game.phase !== 'MAIN_ACTION') return null;
  if (actionsThisTurn < 2) {
    const candidate = game.holdings.find(h => h.owner === actor && board[h.space]?.district && ownsDistrict(game, actor, board[h.space]!.district!) && h.development < 4 && (h.development === 3 ? game.landmarkSupply > 0 : game.developmentSupply > 0) && game.holdings.filter(other => board[other.space]?.district === board[h.space]!.district).every(other => !other.loan) && h.development === Math.min(...game.holdings.filter(other => board[other.space]?.district === board[h.space]!.district).map(other => other.development)) && self.credits > economy.developmentCost[board[h.space]!.district!]! + 120);
    if (candidate) return { type: 'DEVELOP', asset: candidate.space };
  }
  if (game.trade?.from === actor) return { type: 'END_TURN' };
  if (actionsThisTurn < 1 && !game.trade) {
    const wanted = game.holdings.find(h => h.owner && h.owner !== actor && board[h.space]?.district && game.holdings.filter(other => board[other.space]?.district === board[h.space]!.district && other.owner === actor).length >= 1 && h.development === 0);
    if (wanted && self.credits > Math.round(board[wanted.space]!.price! * 1.45) + 100) return { type: 'PROPOSE_TRADE', to: wanted.owner!, give: { credits: Math.round(board[wanted.space]!.price! * 1.3), assets: [] }, receive: { credits: 0, assets: [wanted.space] } };
  }
  return { type: 'END_TURN' };
}

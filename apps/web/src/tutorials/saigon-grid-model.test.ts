import { describe, expect, it } from 'vitest';
import { createSaigonTutorial, saigonReducer, saigonView } from './saigon-grid-model';

describe('Saigon Grid practice deed', () => {
  const start = createSaigonTutorial();
  const roll = { type: 'roll', attempt: 0, revision: 0 } as const;
  const purchase = { type: 'purchase', attempt: 0, revision: 1 } as const;
  it('charges upkeep on the actual roll, then buys the street at the printed price', () => {
    const rolled = saigonReducer(start, roll);
    expect(saigonView(rolled)).toMatchObject({ step: 'purchase', dice: [4, 6], balance: 862, upkeep: 38, price: 220, street: 'Võ Văn Tần', paid: 0 });
    const purchased = saigonReducer(rolled, purchase);
    expect(saigonView(purchased)).toMatchObject({ step: 'end', balance: 642, paid: 220, revision: 2 });
    expect(saigonReducer(purchased, { type: 'guide', attempt: 0, revision: 2 })).toBe(purchased);
    const passed = saigonReducer(purchased, { type: 'end', attempt: 0, revision: 2 });
    expect(saigonView(passed)).toMatchObject({ step: 'guide', revision: 3, dice: [4, 6], fee: 0, guideDice: null });
    expect(passed.game.active).toBe('guide');
    const done = saigonReducer(passed, { type: 'guide', attempt: 0, revision: 3 });
    expect(saigonView(done)).toMatchObject({ step: 'complete', balance: 664, paid: 220, revision: 4, guideDice: [4, 6], fee: 22 });
    expect(done.game.ledger).toContainEqual(expect.objectContaining({ reason: 'USAGE_FEE', payer: 'guide', recipient: 'learner', amount: 22, asset: 10 }));
    expect(done.game.holdings.find(h => h.space === 10)).toMatchObject({ owner: 'learner', acquired: 'purchase' });
    expect(saigonReducer(done, purchase)).toBe(done);
  });
  it('rejects premature and stale actions, and skipping does not play', () => {
    expect(saigonReducer(start, { ...purchase, revision: 0 })).toBe(start);
    const skipped = saigonReducer(start, { type: 'skip' });
    expect(skipped.game).toBe(start.game);
    expect(saigonReducer(skipped, roll)).toBe(skipped);
    const retry = saigonReducer(skipped, { type: 'retry' });
    expect(saigonReducer(retry, roll)).toBe(retry);
    expect(saigonView(retry)).toMatchObject({ step: 'roll', balance: 900, attempt: 1 });
  });
  it('charges only the winner after a real auction; the learner can raise or withdraw', () => {
    const play = (state: ReturnType<typeof createSaigonTutorial>, type:'auction'|'bid'|'guideBid'|'raise'|'withdraw'|'guideWithdraw') =>
      saigonReducer(state, {type,attempt:state.attempt,revision:state.game.revision});
    const opened = play(saigonReducer(start, roll), 'auction');
    expect(saigonView(opened)).toMatchObject({step:'bid',balance:862,auction:{minimum:10,bid:0,leader:null}});
    expect(saigonReducer(opened, purchase)).toBe(opened);
    const leading = play(opened, 'bid');
    expect(saigonView(leading)).toMatchObject({step:'guideBid',balance:862,auction:{minimum:20,bid:10,leader:'you'}});
    expect(play(leading, 'withdraw')).toBe(leading);
    const decision = play(leading, 'guideBid');
    expect(saigonView(decision)).toMatchObject({step:'raise',balance:862,auction:{minimum:30,bid:20,leader:'guide'}});
    const loss = play(decision,'withdraw'), raised = play(decision,'raise');
    expect(saigonView(raised)).toMatchObject({step:'guideWithdraw',balance:862,auction:{bid:30,leader:'you'}});
    const win = play(raised,'guideWithdraw');
    expect(saigonView(loss)).toMatchObject({step:'auctionComplete',balance:862,auction:null,auctionResult:{won:false,amount:20}});
    expect(saigonView(win)).toMatchObject({step:'auctionComplete',balance:832,auction:null,auctionResult:{won:true,amount:30}});
    expect(loss.game.holdings.find(h=>h.space===10)).toMatchObject({owner:'guide',acquired:'auction'});
    expect(win.game.holdings.find(h=>h.space===10)).toMatchObject({owner:'learner',acquired:'auction'});
    for (const [result,payer] of [[win,'learner'],[loss,'guide']] as const)
      expect(result.game.ledger.filter(e=>e.reason==='AUCTION_PURCHASE')).toEqual([expect.objectContaining({payer, asset:10})]);
    expect(play(win,'guideWithdraw')).toBe(win);
  });
  it('only exposes lesson facts, never hidden supplies or raw event history', () => {
    expect(Object.keys(saigonView(start)).sort()).toEqual(['attempt','auction','auctionResult','balance','dice','fee','guideDice','paid','price','revision','step','street','upkeep'].sort());
  });
});

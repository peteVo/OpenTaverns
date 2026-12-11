import { describe, expect, it } from 'vitest';
import { createSaigonTutorial, saigonReducer, saigonView } from './saigon-grid-model';

describe('Saigon Grid practice deed', () => {
  const start = createSaigonTutorial();
  const roll = { type: 'roll', attempt: 0, revision: 0 } as const;
  const purchase = { type: 'purchase', attempt: 0, revision: 1 } as const;
  it('charges upkeep on the actual roll, then buys the street at the printed price', () => {
    const rolled = saigonReducer(start, roll);
    expect(saigonView(rolled)).toMatchObject({ step: 'purchase', dice: [4, 6], balance: 862, upkeep: 38, price: 220, street: 'Võ Văn Tần', paid: 0 });
    const done = saigonReducer(rolled, purchase);
    expect(saigonView(done)).toMatchObject({ step: 'complete', balance: 642, paid: 220, revision: 2 });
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
  it('only exposes lesson facts, never hidden supplies or raw event history', () => {
    expect(Object.keys(saigonView(start)).sort()).toEqual(['attempt','balance','dice','paid','price','revision','step','street','upkeep'].sort());
  });
});

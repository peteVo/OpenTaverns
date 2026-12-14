import { expect, test } from 'vitest';
import { project, validateGame, type Action } from '@opentaverns/saigon-grid';
import { nextBotAction } from '@opentaverns/saigon-grid/bot';
import { gridPracticeReducer, gridPracticeView, learner, opponent, practiceActor, startGridPractice, type Practice } from './saigon-grid-practice-model';

const ticket = (s: Practice) => ({ revision: s.game.revision, attempt: s.attempt });
const advance = (s: Practice) => gridPracticeReducer(s, { ...ticket(s), type: 'opponent' });
const play = (s: Practice, action: Action) => gridPracticeReducer(s, { ...ticket(s), type: 'move', action });

test.each([1, 7, 42, 256, 975, 12345])('seed %i completes a full two-seat match', seed => {
  let s = startGridPractice(seed);
  let humanWork = 0, lastTurn = 1;
  for (let i = 0; i < 2500 && s.game.phase !== 'GAME_OVER'; i++) {
    if (s.game.turn !== lastTurn) { lastTurn = s.game.turn; humanWork = 0; }
    const before = s;
    if (practiceActor(s.game) === opponent) s = advance(s);
    else {
      const action = nextBotAction(project(s.game), learner, humanWork)!;
      expect(action).toBeTruthy();
      if (action.type === 'DEVELOP' || action.type === 'PROPOSE_TRADE') humanWork++;
      s = play(s, action);
    }
    expect(s.error).toBe(false);
    expect(s.game.revision).toBeGreaterThan(before.game.revision);
    validateGame(s.game);
  }
  expect(s.game.phase).toBe('GAME_OVER');
  expect(s.game.players.filter(p => !p.eliminated).map(p => p.id)).toEqual([s.game.winner]);
  expect(s.game.ledger.some(entry => ['HOLDING_PURCHASE', 'AUCTION_PURCHASE'].includes(entry.reason))).toBe(true);
});

test('rejects repeated and previous-match inputs and exposes only the public projection', () => {
  const initial = startGridPractice(42);
  expect(advance(initial)).toBe(initial);
  const command = { type: 'move', action: { type: 'ROLL' }, ...ticket(initial) } as const;
  const rolled = gridPracticeReducer(initial, command);
  expect(rolled.game.revision).toBe(1);
  expect(gridPracticeReducer(rolled, command)).toBe(rolled);
  const restarted = gridPracticeReducer(rolled, { type: 'restart', seed: 1 });
  expect(gridPracticeReducer(restarted, command)).toBe(restarted);
  expect(Object.keys(gridPracticeView(rolled).view)).not.toEqual(expect.arrayContaining(['rng', 'cityDeck', 'civicDeck']));
  expect(gridPracticeView(rolled).view).not.toHaveProperty('rng');
  expect(gridPracticeView(rolled).view).not.toHaveProperty('cityDeck');
  expect(gridPracticeView(rolled).view).not.toHaveProperty('civicDeck');
});

test('auction and trade give the learner a real choice, not an automatic decision', () => {
  const rolled = play(startGridPractice(88), { type: 'ROLL' });
  expect(rolled.game.phase).toBe('PURCHASE_DECISION');
  const auction = play(rolled, { type: 'DECLINE' });
  expect(advance(auction)).toBe(auction);
  const bid = play(auction, { type: 'BID', amount: auction.game.auction!.minimum, revision: auction.game.auction!.revision });
  const reply = advance(bid);
  expect(reply.game.revision).toBeGreaterThan(bid.game.revision);
  expect(practiceActor(reply.game)).toBe(learner);
  expect(reply.game.auction?.leader).toBe(opponent);
  expect(reply.game.players[0]!.credits).toBe(auction.game.players[0]!.credits);
  const withdrawn = play(reply, { type: 'WITHDRAW', revision: reply.game.auction!.revision });
  expect(withdrawn.game.holdings.find(h => h.space === auction.game.auction!.asset)?.owner).toBe(opponent);

  const offered = play(withdrawn, { type: 'PROPOSE_TRADE', to: opponent,
    give: { credits: 1, assets: [] }, receive: { credits: 0, assets: [auction.game.auction!.asset] } });
  expect(practiceActor(offered.game)).toBe(opponent);
  expect(advance(offered).game.trade).toBeNull();
  expect(advance(offered).game.active).toBe(learner);
});

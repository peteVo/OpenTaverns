import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createTidecallTutorial as create, tidecallTutorialReducer as act, tidecallTutorialView as view } from './tidecall-model';

const select = (card: string) => ({ type: 'select-card', card }) as const;
const confirmation = (state: ReturnType<typeof create>) => {
  const { attempt, revision, draftVersion } = view(state);
  return { type: 'confirm', attempt, revision, draftVersion } as const;
};

test('Tidecall uses the deterministic public Sun lead and projects only the learner hand', () => {
  const shown = view(create());
  assert.deepEqual(shown, view(create()));
  assert.equal(shown.round, 1);
  assert.equal(shown.trick, 1);
  assert.equal(shown.leadSuit, 'SUN');
  assert.deepEqual(shown.trickCards, [{ learner: false, suit: 'SUN', rank: 13 }]);
  assert.equal(shown.hand.length, 3);
  assert.deepEqual(shown.hand.filter(card => card.suit === 'SUN'), [{ id: 'SUN-1', suit: 'SUN', rank: 1 }]);
  for (const hidden of ['game', 'deck', 'tideOrder', 'random', 'rng', 'players', 'actionLog', 'history']) {
    assert.equal(Object.hasOwn(shown, hidden), false);
  }
  assert.equal(JSON.stringify(shown).includes('SUN-13'), false);
});

test('missing, unknown, and off-suit cards cannot spend a card or advance the trick', () => {
  const initial = create();
  const before = view(initial);
  assert.equal(view(act(initial, confirmation(initial))).feedback, 'choose-card');
  assert.equal(view(act(initial, select('SUN-13'))).feedback, 'invalid-card');
  const offSuit = before.hand.find(card => card.suit !== 'SUN')!;
  const staged = act(initial, select(offSuit.id));
  assert.equal(view(staged).canConfirm, true);
  const rejected = view(act(staged, confirmation(staged)));
  assert.equal(rejected.feedback, 'follow-suit');
  assert.equal(rejected.phase, 'playing');
  assert.equal(rejected.revision, before.revision);
  assert.deepEqual(rejected.trickCards, before.trickCards);
  assert.deepEqual(rejected.hand, before.hand);
});

test('a matching card plays once through the headless engine and completes the lesson', () => {
  const initial = create();
  const staged = act(initial, select('SUN-1'));
  const command = confirmation(staged);
  const completed = act(staged, command);
  const result = view(completed);
  assert.equal(result.phase, 'complete');
  assert.equal(result.revision, view(initial).revision + 1);
  assert.deepEqual(result.trickCards, [...view(initial).trickCards, { learner: true, suit: 'SUN', rank: 1 }]);
  assert.deepEqual(result.hand, view(initial).hand.filter(card => card.id !== 'SUN-1'));
  assert.equal(act(completed, command), completed);
  assert.equal(view(staged).hand.length, 3);
});

test('draft changes, stale engine revision and retry invalidate an old confirmation', () => {
  const initial = create();
  const offSuit = view(initial).hand.find(card => card.suit !== 'SUN')!;
  const a = act(initial, select(offSuit.id));
  const command = confirmation(a);
  const b = act(a, select('SUN-1'));
  assert.equal(view(b).revision, command.revision);
  assert.equal(act(b, command), b);
  assert.equal(act(b, { ...confirmation(b), revision: command.revision + 1 }), b);
  assert.equal(view(b).hand.length, 3);
  const reset = act(b, { type: 'retry' });
  assert.deepEqual(view(reset), { ...view(initial), attempt: 1 });
  const retry = act(reset, select(offSuit.id));
  assert.equal(act(retry, command), retry);
});

test('skip does not play or complete a selected card', () => {
  const staged = act(create(), select('SUN-1'));
  const state = act(staged, { type: 'skip' });
  assert.equal(view(state).phase, 'skipped');
  assert.equal(view(state).selectedCard, null);
  assert.equal(view(state).hand.length, 3);
  assert.equal(view(state).trickCards.length, 1);
  assert.equal(act(state, confirmation(staged)), state);
});

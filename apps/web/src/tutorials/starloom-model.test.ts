import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createStarloomTutorial as create, starloomTutorialReducer as act, starloomTutorialView as view } from './starloom-model';

const die = (die: string) => ({ type: 'select-die', die }) as const;
const focus = (focus: -1 | 0 | 1) => ({ type: 'select-focus', focus }) as const;
const confirmation = (state: ReturnType<typeof create>) => {
  const { attempt, revision, draftVersion } = view(state);
  return { type: 'confirm', attempt, revision, draftVersion } as const;
};

test('Starloom lesson has the deterministic seed-7 dice and an allowlisted view', () => {
  const initial = view(create());
  assert.deepEqual(initial, view(create()));
  assert.deepEqual(initial.dice[0], { id: 'r1-d1', color: 'Azure', value: 4, available: true });
  assert.equal(initial.focusRemaining, 2);
  assert.deepEqual(initial.resources, { insight: 1, energy: 1, prestige: 0 });
  for (const hidden of ['game', 'seed', 'rng', 'actionLog', 'history', 'deck', 'players']) {
    assert.equal(Object.hasOwn(initial, hidden), false);
  }
});

test('preview teaches the real Focus threshold without spending a token or die', () => {
  const initial = create();
  const azure = act(initial, die('r1-d1'));
  assert.equal(view(azure).preview?.output.insight, 2);
  const lower = act(azure, focus(-1));
  assert.equal(view(lower).preview?.adjustedValue, 3);
  assert.equal(view(lower).preview?.output.insight, 1);
  const failed = view(act(lower, confirmation(lower)));
  assert.equal(failed.feedback, 'earn-two-insight');
  assert.equal(failed.phase, 'playing');
  assert.equal(failed.revision, 0);
  assert.equal(failed.focusRemaining, 2);
  assert.deepEqual(failed.dice, view(initial).dice);
  assert.deepEqual(failed.resources, view(initial).resources);
});

test('invalid die, boundary Focus and a valid non-Observation draft cannot spend resources', () => {
  const initial = create();
  assert.equal(view(act(initial, confirmation(initial))).feedback, 'choose-die');
  assert.equal(view(act(initial, die('not-a-die'))).feedback, 'invalid-die');
  const low = act(initial, die('r1-d2'));
  assert.deepEqual(view(low).legalFocus, [0, 1]);
  assert.equal(view(act(low, focus(-1))).feedback, 'invalid-focus');
  const high = act(initial, die('r1-d3'));
  assert.deepEqual(view(high).legalFocus, [-1, 0]);
  assert.equal(view(act(high, focus(1))).feedback, 'invalid-focus');
  const research = act(high, { type: 'select-track', track: 'Research' });
  assert.equal(view(research).preview?.output.energy, 2);
  const failed = view(act(research, confirmation(research)));
  assert.equal(failed.feedback, 'earn-two-insight');
  assert.deepEqual(failed.resources, view(initial).resources);
});

test('the real engine awards two Insight and spends only the confirmed Focus', () => {
  const stage = act(act(create(), die('r1-d1')), focus(1));
  const command = confirmation(stage);
  const completed = act(stage, command);
  const result = view(completed);
  assert.equal(result.phase, 'complete');
  assert.equal(result.earnedInsight, 2);
  assert.equal(result.resources.insight, 3);
  assert.equal(result.focusRemaining, 1);
  assert.equal(result.revision, 1);
  assert.equal(result.dice[0]?.available, false);
  assert.equal(act(completed, command), completed);
});

test('changed Focus and retry invalidate stale complete-draft confirmations; skip is distinct', () => {
  const initial = create();
  const selected = act(initial, die('r1-d1'));
  const original = confirmation(selected);
  const focused = act(selected, focus(1));
  assert.equal(view(focused).revision, original.revision);
  assert.equal(act(focused, original), focused);
  assert.equal(view(focused).focusRemaining, 2);
  const skipped = act(focused, { type: 'skip' });
  assert.equal(view(skipped).phase, 'skipped');
  assert.equal(view(skipped).earnedInsight, 0);
  assert.equal(act(skipped, confirmation(focused)), skipped);
  const retry = act(skipped, { type: 'retry' });
  assert.deepEqual(view(retry), { ...view(initial), attempt: 1 });
  const restaged = act(retry, die('r1-d1'));
  assert.equal(act(restaged, original), restaged);
  const done = view(act(restaged, confirmation(restaged)));
  assert.equal(done.phase, 'complete');
  assert.equal(done.earnedInsight, 2);
  assert.equal(done.focusRemaining, 2);
});

import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createMosaicTutorial, mosaicTutorialReducer as act, mosaicTutorialView as view } from './mosaic-model';

const choose = (offerId: string) => ({ type: 'select', offerId }) as const;
const place = (cell: number) => ({ type: 'place', cell }) as const;
const confirm = (attempt = 0, revision = 0, draftVersion = 3) => ({ type: 'confirm', attempt, revision, draftVersion }) as const;

test('Mosaic tutorial has a deterministic and narrowly projected fixture', () => {
  const lesson = view(createMosaicTutorial());
  assert.deepEqual(lesson, view(createMosaicTutorial()));
  assert.deepEqual(lesson.market[0]?.tiles.map(tile => tile.family), ['Ochre', 'Ochre']);
  assert.equal(lesson.revision, 0);
  assert.equal(lesson.board.filter(Boolean).length, 0);
  assert.equal(lesson.guideTurns, 0);
  assert.equal(lesson.canConfirm, false);
  for (const hidden of ['bag', 'rng', 'seed', 'actionLog', 'history']) assert.equal(Object.hasOwn(lesson, hidden), false);
});

test('invalid diagonal and occupied placements cannot spend tiles or advance progress', () => {
  const init = createMosaicTutorial();
  assert.equal(view(act(init, place(12))).feedback, 'choose-palette');
  const first = act(act(init, choose('palette-1')), place(12));
  assert.deepEqual(view(first).legalCells, [7, 11, 13, 17]);
  for (const cell of [18, 12, 25, -1, 13.5]) {
    const invalid = view(act(first, place(cell)));
    assert.equal(invalid.feedback, 'invalid-cell');
    assert.equal(invalid.phase, 'playing');
    assert.equal(invalid.revision, 0);
    assert.deepEqual(invalid.market, view(init).market);
    assert.deepEqual(invalid.preview, view(first).preview);
  }
  assert.equal(view(act(first, confirm(0, 0, 2))).feedback, 'place-two');
  assert.equal(view(act(first, { type: 'undo' })).placements.length, 0);
});

test('a legal nonmatching pair is a preview only, not a completed lesson', () => {
  const init = createMosaicTutorial();
  const offer = view(init).market.find(p => p && p.tiles[0].family !== p.tiles[1].family)!;
  const staged = act(act(act(init, choose(offer.id)), place(12)), place(13));
  const result = view(act(staged, confirm()));
  assert.equal(result.feedback, 'match-families');
  assert.equal(result.phase, 'playing');
  assert.equal(result.revision, 0);
  assert.deepEqual(result.market, view(init).market);
  assert.deepEqual(result.board, view(init).board);
  assert.equal(result.guideTurns, 0);
});

test('a real score objective completes exactly once and the guide response is deterministic', () => {
  const init = createMosaicTutorial();
  const staged = act(act(act(init, choose('palette-1')), place(12)), place(11));
  assert.equal(view(staged).connectionPoints, 2);
  assert.equal(view(staged).revision, 0);
  assert.equal(act(staged, confirm(0, 1)), staged);
  assert.equal(act(staged, confirm(1)), staged);
  const done = act(staged, confirm());
  const shown = view(done);
  assert.equal(shown.phase, 'complete');
  assert.equal(shown.revision, 2);
  assert.equal(shown.connectionPoints, 2);
  assert.equal(shown.guideTurns, 1);
  assert.equal(shown.guideBoard.filter(Boolean).length, 2);
  assert.deepEqual(shown, view(act(staged, confirm())));
  assert.equal(act(done, confirm()), done);
  assert.equal(view(staged).revision, 0);
});

test('skip does not complete or score; retry creates an empty new attempt', () => {
  const init = createMosaicTutorial();
  const stage = (s: typeof init) => act(act(act(s, choose('palette-1')), place(12)), place(13));
  const skipped = act(stage(init), { type: 'skip' });
  assert.equal(view(skipped).phase, 'skipped');
  assert.equal(view(skipped).connectionPoints, 0);
  assert.equal(view(skipped).placements.length, 0);
  assert.equal(act(skipped, confirm()), skipped);
  const retry = act(skipped, { type: 'retry' });
  assert.deepEqual(view(retry), { ...view(init), attempt: 1 });
  const restored = stage(retry);
  assert.equal(act(restored, confirm()), restored);
  assert.equal(view(act(restored, confirm(1))).phase, 'complete');
});

test('confirmation for a previous arrangement cannot commit a newer draft', () => {
  const init = createMosaicTutorial();
  const pairA = act(act(act(init, choose('palette-1')), place(12)), place(13));
  const { attempt, revision, draftVersion } = view(pairA);
  const oldConfirmation = confirm(attempt, revision, draftVersion);
  const pairB = act(act(pairA, { type: 'undo' }), place(17));
  assert.equal(view(pairB).attempt, attempt);
  assert.equal(view(pairB).revision, revision);
  assert.notEqual(view(pairB).draftVersion, draftVersion);
  assert.notDeepEqual(view(pairA).preview, view(pairB).preview);
  const unchanged = act(pairB, oldConfirmation);
  assert.equal(unchanged, pairB);
  assert.deepEqual(view(unchanged).market, view(init).market);
  assert.deepEqual(view(unchanged).board, view(init).board);
  assert.equal(view(unchanged).phase, 'playing');
  assert.equal(view(act(pairB, confirm(attempt, revision, view(pairB).draftVersion))).phase, 'complete');
});

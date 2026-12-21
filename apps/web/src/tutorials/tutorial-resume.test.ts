import { expect, test } from 'vitest';
import {
  TUTORIAL_RESUME_KEY,
  clearTutorialResume,
  readTutorialResume,
  saveTutorialResume,
  type HearthlandsTutorialCheckpoint,
} from './tutorial-resume';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
}

test('round-trips valid checkpoints only on explicit save/read/clear', () => {
  const store = memoryStorage();
  expect(readTutorialResume(store)).toBeNull();
  expect(store.data.size).toBe(0);

  const trail: HearthlandsTutorialCheckpoint = {
    version: 1,
    gameId: 'hearthlands',
    stage: 'trail',
    setupSite: 3,
    builtTrail: null,
  };
  expect(saveTutorialResume(trail, store)).toBe(true);
  expect(readTutorialResume(store)).toEqual(trail);

  const done: HearthlandsTutorialCheckpoint = {
    version: 1,
    gameId: 'hearthlands',
    stage: 'done',
    setupSite: 3,
    builtTrail: 7,
  };
  expect(saveTutorialResume(done, store)).toBe(true);
  expect(readTutorialResume(store)).toEqual(done);

  clearTutorialResume(store);
  expect(store.data.size).toBe(0);
  expect(readTutorialResume(store)).toBeNull();
});

test('rejects malformed, oversized, or inconsistent saved checkpoints', () => {
  const store = memoryStorage();
  for (const bad of [
    'not-json',
    '{}',
    JSON.stringify({ version: 2, gameId: 'hearthlands', stage: 'trail', setupSite: 0, builtTrail: null }),
    JSON.stringify({ version: 1, gameId: 'hearthlands', stage: 'done', setupSite: 0, builtTrail: null }),
    JSON.stringify({ version: 1, gameId: 'hearthlands', stage: 'trail', setupSite: 0, builtTrail: 2 }),
    JSON.stringify({ version: 1, gameId: 'hearthlands', stage: 'trail', setupSite: -1, builtTrail: null }),
    'x'.repeat(600),
  ]) {
    store.data.set(TUTORIAL_RESUME_KEY, bad);
    expect(readTutorialResume(store)).toBeNull();
  }
});

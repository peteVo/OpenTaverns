import { describe, expect, test } from 'vitest';
import { gameIds } from '@opentaverns/game-catalog';
import {
  clearLearningMilestones,
  learningStorageKey,
  loadLearningMilestones,
  parseLearningMilestones,
  playablePracticeIds,
  summarizeLearningMilestones,
  toggleLearningMilestone,
} from '../learning-milestones.js';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
}

describe('learning-milestones', () => {
  test('sanitizes invalid or unsupported payloads and excludes Werewolf solo practice', () => {
    expect(playablePracticeIds).not.toContain('werewolf');
    expect(playablePracticeIds).toHaveLength(gameIds.length - 1);

    expect(parseLearningMilestones(null)).toEqual({ version: 1, lessons: [], practices: [] });
    expect(parseLearningMilestones('{bad')).toEqual({ version: 1, lessons: [], practices: [] });
    expect(parseLearningMilestones(JSON.stringify({ version: 2, lessons: ['mosaic'], practices: [] }))).toEqual({
      version: 1, lessons: [], practices: [],
    });
    expect(parseLearningMilestones(JSON.stringify({
      version: 1,
      lessons: ['mosaic', 'mosaic', 'invalid-game', 'werewolf'],
      practices: ['werewolf', 'tidecall', 'unknown'],
    }))).toEqual({
      version: 1,
      lessons: ['werewolf', 'mosaic'],
      practices: ['tidecall'],
    });
  });

  test('toggles, summarizes, persists, and clears learning progress cleanly', () => {
    const storage = memoryStorage();
    let state = loadLearningMilestones(storage);

    state = toggleLearningMilestone(state, 'practice', 'werewolf', storage);
    expect(state.practices).toEqual([]);

    state = toggleLearningMilestone(state, 'lesson', 'mosaic', storage);
    state = toggleLearningMilestone(state, 'practice', 'tidecall', storage);
    state = toggleLearningMilestone(state, 'lesson', 'cipher', storage);

    expect(loadLearningMilestones(storage)).toEqual({
      version: 1,
      lessons: ['mosaic', 'cipher'],
      practices: ['tidecall'],
    });

    expect(summarizeLearningMilestones(state)).toEqual({
      lessonCount: 2,
      practiceCount: 1,
      distinctGames: 3,
      achievements: [
        { id: 'first-lesson', unlocked: true },
        { id: 'first-practice', unlocked: true },
        { id: 'workshop-explorer', unlocked: true },
      ],
    });

    state = toggleLearningMilestone(state, 'lesson', 'cipher', storage);
    expect(state.lessons).toEqual(['mosaic']);
    expect(summarizeLearningMilestones(state).achievements.find(a => a.id === 'workshop-explorer')?.unlocked).toBe(false);

    const cleared = clearLearningMilestones(storage);
    expect(cleared).toEqual({ version: 1, lessons: [], practices: [] });
    expect(storage.getItem(learningStorageKey)).toBeNull();
  });
});

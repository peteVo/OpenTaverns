import { gameIds, type GameId } from '@opentaverns/game-catalog';

export const learningStorageKey = 'opentaverns.learning.v1';
export const playablePracticeIds = gameIds.filter((id): id is GameId => id !== 'werewolf');

export type LearningMilestoneState = {
  version: 1;
  lessons: GameId[];
  practices: GameId[];
};

export type LearningAchievementId = 'first-lesson' | 'first-practice' | 'workshop-explorer';

export type LearningMilestoneSummary = {
  lessonCount: number;
  practiceCount: number;
  distinctGames: number;
  achievements: { id: LearningAchievementId; unlocked: boolean }[];
};

const emptyState = (): LearningMilestoneState => ({ version: 1, lessons: [], practices: [] });

function sanitizeIds(raw: unknown, allowed: readonly GameId[]): GameId[] {
  if (!Array.isArray(raw)) return [];
  const chosen = new Set<GameId>();
  for (const item of raw) {
    if (typeof item === 'string' && (allowed as readonly string[]).includes(item)) {
      chosen.add(item as GameId);
    }
  }
  return allowed.filter(id => chosen.has(id));
}

export function parseLearningMilestones(raw: string | null): LearningMilestoneState {
  if (!raw) return emptyState();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return emptyState();
    const record = parsed as Record<string, unknown>;
    if (record.version !== 1) return emptyState();
    return {
      version: 1,
      lessons: sanitizeIds(record.lessons, gameIds),
      practices: sanitizeIds(record.practices, playablePracticeIds),
    };
  } catch {
    return emptyState();
  }
}

export function loadLearningMilestones(storage?: Pick<Storage, 'getItem'>): LearningMilestoneState {
  try {
    const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    return target ? parseLearningMilestones(target.getItem(learningStorageKey)) : emptyState();
  } catch {
    return emptyState();
  }
}

export function toggleLearningMilestone(
  state: LearningMilestoneState,
  kind: 'lesson' | 'practice',
  gameId: GameId,
  storage?: Pick<Storage, 'setItem'>,
): LearningMilestoneState {
  const allowed = kind === 'lesson' ? gameIds : playablePracticeIds;
  if (!(allowed as readonly string[]).includes(gameId)) return state;
  const list = kind === 'lesson' ? state.lessons : state.practices;
  const exists = list.includes(gameId);
  const nextList = exists
    ? list.filter(id => id !== gameId)
    : allowed.filter(id => id === gameId || list.includes(id));
  const next: LearningMilestoneState = {
    version: 1,
    lessons: kind === 'lesson' ? nextList : state.lessons,
    practices: kind === 'practice' ? nextList : state.practices,
  };
  try {
    const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    target?.setItem(learningStorageKey, JSON.stringify(next));
  } catch { /* Ignore quota or private-storage restrictions. */ }
  return next;
}

export function clearLearningMilestones(storage?: Pick<Storage, 'removeItem'>): LearningMilestoneState {
  try {
    const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    target?.removeItem(learningStorageKey);
  } catch { /* Ignore storage errors during reset. */ }
  return emptyState();
}

export function summarizeLearningMilestones(state: LearningMilestoneState): LearningMilestoneSummary {
  const distinct = new Set<GameId>([...state.lessons, ...state.practices]);
  return {
    lessonCount: state.lessons.length,
    practiceCount: state.practices.length,
    distinctGames: distinct.size,
    achievements: [
      { id: 'first-lesson', unlocked: state.lessons.length >= 1 },
      { id: 'first-practice', unlocked: state.practices.length >= 1 },
      { id: 'workshop-explorer', unlocked: distinct.size >= 3 },
    ],
  };
}

export const TUTORIAL_RESUME_KEY = 'opentaverns.tutorial-resume.v1';

export type HearthlandsTutorialCheckpoint = {
  version: 1;
  gameId: 'hearthlands';
  stage: 'trail' | 'done';
  setupSite: number;
  builtTrail: number | null;
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function isValidCheckpoint(value: unknown): value is HearthlandsTutorialCheckpoint {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  if (v.version !== 1 || v.gameId !== 'hearthlands') return false;
  if (v.stage !== 'trail' && v.stage !== 'done') return false;
  if (typeof v.setupSite !== 'number' || !Number.isInteger(v.setupSite) || v.setupSite < 0 || v.setupSite > 200) return false;
  if (v.builtTrail !== null && (typeof v.builtTrail !== 'number' || !Number.isInteger(v.builtTrail) || v.builtTrail < 0 || v.builtTrail > 200)) return false;
  if (v.stage === 'done' && v.builtTrail === null) return false;
  if (v.stage === 'trail' && v.builtTrail !== null) return false;
  return true;
}

export function readTutorialResume(storage: StorageLike | null = defaultStorage()): HearthlandsTutorialCheckpoint | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(TUTORIAL_RESUME_KEY);
    if (!raw || raw.length > 512) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidCheckpoint(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveTutorialResume(checkpoint: HearthlandsTutorialCheckpoint, storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage || !isValidCheckpoint(checkpoint)) return false;
  try {
    storage.setItem(TUTORIAL_RESUME_KEY, JSON.stringify(checkpoint));
    return true;
  } catch {
    return false;
  }
}

export function clearTutorialResume(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(TUTORIAL_RESUME_KEY);
  } catch {
    // Ignore storage denial.
  }
}

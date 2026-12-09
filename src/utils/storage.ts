import { GameProgress, LevelId, LevelProgress, StudentProfile } from '../types/game';

const STORAGE_KEY = 'elephants_adventure_3d_progress_v1';

function createEmptyLevelProgress(unlocked: boolean): LevelProgress {
  return {
    completed: false,
    unlocked,
    score: 0,
    bonusPoints: 0,
    correctCount: 0,
    incorrectCount: 0,
    answeredIds: [],
    starEarned: false,
    records: {},
  };
}

export function createInitialProgress(profile: StudentProfile | null = null): GameProgress {
  return {
    profile,
    levels: {
      1: createEmptyLevelProgress(true),
      2: createEmptyLevelProgress(false),
      3: createEmptyLevelProgress(false),
      4: createEmptyLevelProgress(false),
    },
    friendshipTrophy: false,
    lastPlayedLevel: 1,
  };
}

export function loadProgress(): GameProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress(null);
    const parsed = JSON.parse(raw) as GameProgress;
    if (!parsed || !parsed.levels) return createInitialProgress(null);
    return parsed;
  } catch {
    return createInitialProgress(null);
  }
}

export function saveProgress(progress: GameProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearProgress(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function resetLevelProgress(progress: GameProgress, levelId: LevelId): GameProgress {
  const prev = progress.levels[levelId];
  return {
    ...progress,
    levels: {
      ...progress.levels,
      [levelId]: {
        ...createEmptyLevelProgress(prev.unlocked),
      },
    },
  };
}

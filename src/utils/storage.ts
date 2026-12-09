import {
  GameProgress,
  getMasteryBadge,
  LevelId,
  LevelProgress,
  StudentProfile,
  StudentSubmission,
} from '../types/game';

const STORAGE_KEY = 'elephants_adventure_3d_progress_v1';
const ROSTER_KEY = 'elephants_adventure_teacher_roster_v1';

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

// =============================================================================
// TEACHER ROSTER & ACTIVITY COLLECTION HELPERS
// =============================================================================

export function buildStudentSubmission(progress: GameProgress): StudentSubmission | null {
  if (!progress.profile) return null;
  const levelIds: LevelId[] = [1, 2, 3, 4];
  const totalScore = levelIds.reduce((sum, id) => sum + progress.levels[id].score, 0);
  const totalCorrect = levelIds.reduce((sum, id) => sum + progress.levels[id].correctCount, 0);
  const totalIncorrect = levelIds.reduce((sum, id) => sum + progress.levels[id].incorrectCount, 0);
  const totalAnswered = levelIds.reduce(
    (sum, id) => sum + progress.levels[id].answeredIds.length,
    0
  );
  const starsEarned = levelIds.filter((id) => progress.levels[id].starEarned).length;
  const percentage = Math.round((totalScore / 800) * 100);
  const badge = getMasteryBadge(percentage);

  const normalizedId = `${progress.profile.name.trim().toLowerCase()}__${progress.profile.studentClass
    .trim()
    .toLowerCase()}`;

  const activities = levelIds.flatMap((id) => Object.values(progress.levels[id].records));

  return {
    id: normalizedId,
    name: progress.profile.name.trim(),
    studentClass: progress.profile.studentClass.trim(),
    updatedAt: new Date().toISOString(),
    totalScore,
    maxScore: 800,
    percentage,
    masteryLabel: badge.label,
    totalCorrect,
    totalIncorrect,
    totalAnswered,
    starsEarned,
    friendshipTrophy: progress.friendshipTrophy,
    levelScores: {
      1: {
        score: progress.levels[1].score,
        correct: progress.levels[1].correctCount,
        incorrect: progress.levels[1].incorrectCount,
        answered: progress.levels[1].answeredIds.length,
        completed: progress.levels[1].completed,
      },
      2: {
        score: progress.levels[2].score,
        correct: progress.levels[2].correctCount,
        incorrect: progress.levels[2].incorrectCount,
        answered: progress.levels[2].answeredIds.length,
        completed: progress.levels[2].completed,
      },
      3: {
        score: progress.levels[3].score,
        correct: progress.levels[3].correctCount,
        incorrect: progress.levels[3].incorrectCount,
        answered: progress.levels[3].answeredIds.length,
        completed: progress.levels[3].completed,
      },
      4: {
        score: progress.levels[4].score,
        correct: progress.levels[4].correctCount,
        incorrect: progress.levels[4].incorrectCount,
        answered: progress.levels[4].answeredIds.length,
        completed: progress.levels[4].completed,
      },
    },
    activities,
  };
}

export function loadTeacherRoster(): StudentSubmission[] {
  try {
    const raw = window.localStorage.getItem(ROSTER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StudentSubmission[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTeacherRoster(roster: StudentSubmission[]): void {
  try {
    window.localStorage.setItem(ROSTER_KEY, JSON.stringify(roster));
  } catch {
    // Ignore
  }
}

export function upsertStudentToRoster(submission: StudentSubmission): StudentSubmission[] {
  const roster = loadTeacherRoster();
  const idx = roster.findIndex((s) => s.id === submission.id);
  const next = [...roster];
  if (idx >= 0) {
    next[idx] = submission;
  } else {
    next.unshift(submission);
  }
  saveTeacherRoster(next);
  return next;
}

export function importSubmissionsToRoster(incoming: StudentSubmission[]): StudentSubmission[] {
  const roster = loadTeacherRoster();
  const map = new Map<string, StudentSubmission>();
  roster.forEach((s) => map.set(s.id, s));
  incoming.forEach((s) => {
    if (s && s.name && s.levelScores) {
      const id = s.id || `${s.name.trim().toLowerCase()}__${(s.studentClass || '').trim().toLowerCase()}`;
      map.set(id, { ...s, id });
    }
  });
  const merged = Array.from(map.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  saveTeacherRoster(merged);
  return merged;
}

export function removeStudentFromRoster(id: string): StudentSubmission[] {
  const next = loadTeacherRoster().filter((s) => s.id !== id);
  saveTeacherRoster(next);
  return next;
}

export function clearTeacherRoster(): StudentSubmission[] {
  saveTeacherRoster([]);
  return [];
}

function escapeCsv(val: string | number | boolean): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRosterToCsv(roster: StudentSubmission[]): string {
  const headers = [
    'Student Name',
    'Class',
    'Level 1 (Vocab)',
    'Level 2 (Grammar)',
    'Level 3 (Past Tense)',
    'Level 4 (Reading)',
    'Total Score',
    'Max Score',
    'Percentage (%)',
    'Achievement',
    'Questions Answered',
    'Correct',
    'Incorrect',
    'Stars Earned',
    'Friendship Trophy',
    'Last Updated',
  ];

  const rows = roster.map((s) => [
    s.name,
    s.studentClass,
    s.levelScores[1]?.score ?? 0,
    s.levelScores[2]?.score ?? 0,
    s.levelScores[3]?.score ?? 0,
    s.levelScores[4]?.score ?? 0,
    s.totalScore,
    s.maxScore,
    s.percentage,
    s.masteryLabel,
    s.totalAnswered,
    s.totalCorrect,
    s.totalIncorrect,
    s.starsEarned,
    s.friendshipTrophy ? 'Yes' : 'No',
    new Date(s.updatedAt).toLocaleString(),
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
}

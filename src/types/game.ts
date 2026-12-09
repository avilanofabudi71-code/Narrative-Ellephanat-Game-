export type LevelId = 1 | 2 | 3 | 4;

export type QuestionFormat =
  | 'multiple-choice'
  | 'scramble'
  | 'true-false'
  | 'match'
  | 'sequence'
  | 'short-answer';

export type Difficulty = 'easy' | 'medium' | 'challenging';

export type StationVisualTheme =
  | 'animal-rabbit'
  | 'animal-monkey'
  | 'animal-frog'
  | 'animal-fox-tiger'
  | 'animal-duck-swan'
  | 'bridge-gate'
  | 'valley-stone'
  | 'castle-elephant-friends'
  | 'castle-ugly-duckling';

export interface MatchPair {
  id: string;
  left: string;
  right: string;
}

export interface Question {
  id: string;
  level: LevelId;
  stationIndex: number; // Maps to a 3D interactive station in the level (0..4)
  format: QuestionFormat;
  difficulty: Difficulty;
  category: string;
  prompt: string;
  contextSentence?: string;
  pronounceText?: string;
  englishDefinition?: string;
  indonesianHint: string;
  // Multiple-choice / true-false
  options?: string[];
  correctAnswer: string; // For scramble: space-joined sentence; for sequence: "0|1|2|3"; for match: "ok"
  // Scramble
  scrambledWords?: string[];
  // Match
  matchPairs?: MatchPair[];
  // Sequence
  sequenceItems?: { id: string; text: string }[];
  correctSequenceIds?: string[];
  // Short answer acceptable variants (lowercase trimmed)
  acceptableAnswers?: string[];
  // Reading mission tag for Level 4
  mission?: 'A' | 'B';
  explanation: string;
}

export interface StoryPassage {
  mission: 'A' | 'B';
  title: string;
  subtitle: string;
  indonesianTitle: string;
  moralValue: string;
  sections: {
    structureLabel: 'Orientation' | 'Complication' | 'Resolution';
    indonesianLabel: string;
    paragraphs: string[];
  }[];
}

export interface StationMeta {
  index: number;
  title: string;
  subtitle: string;
  npcName: string;
  theme: StationVisualTheme;
  position: [number, number, number];
  mission?: 'A' | 'B';
}

export interface LevelConfig {
  id: LevelId;
  title: string;
  subtitle: string;
  indonesianSubtitle: string;
  focus: string;
  rewardName: string;
  passScore: number; // Minimum score out of 200 to unlock next level (120 = 60%)
  description: string;
  stations: StationMeta[];
}

export interface AnswerRecord {
  questionId: string;
  level: LevelId;
  prompt: string;
  studentAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  usedHint: boolean;
  pointsEarned: number;
  explanation: string;
}

export interface LevelProgress {
  completed: boolean;
  unlocked: boolean;
  score: number;
  bonusPoints: number;
  correctCount: number;
  incorrectCount: number;
  answeredIds: string[];
  starEarned: boolean;
  records: Record<string, AnswerRecord>;
}

export interface StudentProfile {
  name: string;
  studentClass: string;
  createdAt: string;
}

export interface GameProgress {
  profile: StudentProfile | null;
  levels: Record<LevelId, LevelProgress>;
  friendshipTrophy: boolean;
  lastPlayedLevel: LevelId;
}

export interface StudentSubmission {
  id: string;
  ownerUid?: string;
  source?: 'local' | 'cloud';
  name: string;
  studentClass: string;
  updatedAt: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  masteryLabel: string;
  totalCorrect: number;
  totalIncorrect: number;
  totalAnswered: number;
  starsEarned: number;
  friendshipTrophy: boolean;
  levelScores: Record<LevelId, {
    score: number;
    correct: number;
    incorrect: number;
    answered: number;
    completed: boolean;
  }>;
  activities: AnswerRecord[];
}

export interface VocabCard {
  word: string;
  category: 'Animals' | 'Feelings' | 'Character Traits' | 'Actions';
  indonesian: string;
  definition: string;
  example: string;
}

export interface VerbPair {
  v1: string;
  v2: string;
  type: 'Regular' | 'Irregular';
  indonesian: string;
  example: string;
}

export function getMasteryBadge(percentage: number): {
  label: string;
  indonesian: string;
  description: string;
  tone: 'emerald' | 'sky' | 'amber' | 'orange' | 'rose';
} {
  if (percentage >= 90) {
    return {
      label: 'Excellent',
      indonesian: 'Sangat Baik Sekali',
      description: 'Outstanding mastery of vocabulary, grammar, past tense, and reading comprehension!',
      tone: 'emerald',
    };
  }
  if (percentage >= 80) {
    return {
      label: 'Very Good',
      indonesian: 'Sangat Baik',
      description: 'Strong understanding of English for Nusantara Chapters 1 and 2.',
      tone: 'sky',
    };
  }
  if (percentage >= 70) {
    return {
      label: 'Good',
      indonesian: 'Baik',
      description: 'Solid progress! Review a few tricky questions to reach mastery.',
      tone: 'amber',
    };
  }
  if (percentage >= 60) {
    return {
      label: 'Developing',
      indonesian: 'Cukup / Berkembang',
      description: 'Good effort! Practice the study guide and replay stations to boost confidence.',
      tone: 'orange',
    };
  }
  return {
    label: 'Needs More Practice',
    indonesian: 'Perlu Latihan Lebih',
    description: 'Keep exploring with the Elephant! Use the Study Guide and try again.',
    tone: 'rose',
  };
}

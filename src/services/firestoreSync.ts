import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { LEVEL_CONFIGS } from '../data/questions';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  TEACHER_ADMIN_EMAIL,
} from '../firebase';
import {
  AnswerRecord,
  GameProgress,
  getMasteryBadge,
  LevelId,
  StudentSubmission,
} from '../types/game';
import { buildStudentSubmission, createInitialProgress } from '../utils/storage';

// Blueprint-synchronized regex and bounds (firebase-blueprint.json)
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const MASTERY_LABELS = [
  'Excellent',
  'Very Good',
  'Good',
  'Developing',
  'Needs More Practice',
] as const;

function sanitizeId(raw: string, fallback = 'student-record', maxLen = 128): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  const base = cleaned || fallback;
  return base.slice(0, maxLen);
}

function clampText(raw: string | undefined, maxLen: number, fallback: string): string {
  const trimmed = (raw ?? '').trim();
  const value = trimmed.length > 0 ? trimmed : fallback;
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

function clampInt(val: number | undefined, min: number, max: number): number {
  const n = Math.round(Number(val) || 0);
  return Math.max(min, Math.min(max, n));
}

function toIsoDate(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

export interface SubmissionDocPayload {
  ownerUid: string;
  name: string;
  studentClass: string;
  totalScore: number;
  maxScore: 800;
  percentage: number;
  masteryLabel: string;
  totalCorrect: number;
  totalIncorrect: number;
  totalAnswered: number;
  starsEarned: number;
  friendshipTrophy: boolean;
  l1Score: number;
  l1Correct: number;
  l1Incorrect: number;
  l1Answered: number;
  l1Completed: boolean;
  l2Score: number;
  l2Correct: number;
  l2Incorrect: number;
  l2Answered: number;
  l2Completed: boolean;
  l3Score: number;
  l3Correct: number;
  l3Incorrect: number;
  l3Answered: number;
  l3Completed: boolean;
  l4Score: number;
  l4Correct: number;
  l4Incorrect: number;
  l4Answered: number;
  l4Completed: boolean;
}

function toSubmissionFields(sub: StudentSubmission, ownerUid: string): SubmissionDocPayload {
  const l1Correct = clampInt(sub.levelScores[1]?.correct, 0, 20);
  const l1Incorrect = clampInt(sub.levelScores[1]?.incorrect, 0, 20);
  const l1Answered = clampInt(l1Correct + l1Incorrect, 0, 20);

  const l2Correct = clampInt(sub.levelScores[2]?.correct, 0, 20);
  const l2Incorrect = clampInt(sub.levelScores[2]?.incorrect, 0, 20);
  const l2Answered = clampInt(l2Correct + l2Incorrect, 0, 20);

  const l3Correct = clampInt(sub.levelScores[3]?.correct, 0, 20);
  const l3Incorrect = clampInt(sub.levelScores[3]?.incorrect, 0, 20);
  const l3Answered = clampInt(l3Correct + l3Incorrect, 0, 20);

  const l4Correct = clampInt(sub.levelScores[4]?.correct, 0, 20);
  const l4Incorrect = clampInt(sub.levelScores[4]?.incorrect, 0, 20);
  const l4Answered = clampInt(l4Correct + l4Incorrect, 0, 20);

  const totalCorrect = clampInt(l1Correct + l2Correct + l3Correct + l4Correct, 0, 80);
  const totalIncorrect = clampInt(l1Incorrect + l2Incorrect + l3Incorrect + l4Incorrect, 0, 80);
  const totalAnswered = clampInt(totalCorrect + totalIncorrect, 0, 80);

  const totalScore = clampInt(sub.totalScore, 0, 800);
  const percentage = clampInt(sub.percentage, 0, 100);
  const label = MASTERY_LABELS.includes(sub.masteryLabel as (typeof MASTERY_LABELS)[number])
    ? sub.masteryLabel
    : getMasteryBadge(percentage).label;

  return {
    ownerUid: sanitizeId(ownerUid, 'student'),
    name: clampText(sub.name, 80, 'Student Explorer'),
    studentClass: clampText(sub.studentClass, 80, 'VIII-A · SMP Negeri 4 Jember'),
    totalScore,
    maxScore: 800,
    percentage,
    masteryLabel: label,
    totalCorrect,
    totalIncorrect,
    totalAnswered,
    starsEarned: clampInt(sub.starsEarned, 0, 4),
    friendshipTrophy: Boolean(sub.friendshipTrophy),
    l1Score: clampInt(sub.levelScores[1]?.score, 0, 200),
    l1Correct,
    l1Incorrect,
    l1Answered,
    l1Completed: Boolean(sub.levelScores[1]?.completed),
    l2Score: clampInt(sub.levelScores[2]?.score, 0, 200),
    l2Correct,
    l2Incorrect,
    l2Answered,
    l2Completed: Boolean(sub.levelScores[2]?.completed),
    l3Score: clampInt(sub.levelScores[3]?.score, 0, 200),
    l3Correct,
    l3Incorrect,
    l3Answered,
    l3Completed: Boolean(sub.levelScores[3]?.completed),
    l4Score: clampInt(sub.levelScores[4]?.score, 0, 200),
    l4Correct,
    l4Incorrect,
    l4Answered,
    l4Completed: Boolean(sub.levelScores[4]?.completed),
  };
}

function docToStudentSubmission(
  docId: string,
  data: Record<string, unknown>,
  activities: AnswerRecord[] = []
): StudentSubmission {
  const l1Score = Number(data.l1Score ?? 0);
  const l2Score = Number(data.l2Score ?? 0);
  const l3Score = Number(data.l3Score ?? 0);
  const l4Score = Number(data.l4Score ?? 0);
  const totalScore = Number(data.totalScore ?? l1Score + l2Score + l3Score + l4Score);
  const percentage = Number(data.percentage ?? Math.round((totalScore / 800) * 100));

  return {
    id: docId,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : docId,
    source: 'cloud',
    name: String(data.name ?? 'Student Explorer'),
    studentClass: String(data.studentClass ?? 'VIII-A · SMP Negeri 4 Jember'),
    updatedAt: toIsoDate(data.updatedAt),
    totalScore,
    maxScore: 800,
    percentage,
    masteryLabel: String(data.masteryLabel ?? getMasteryBadge(percentage).label),
    totalCorrect: Number(data.totalCorrect ?? 0),
    totalIncorrect: Number(data.totalIncorrect ?? 0),
    totalAnswered: Number(data.totalAnswered ?? 0),
    starsEarned: Number(data.starsEarned ?? 0),
    friendshipTrophy: Boolean(data.friendshipTrophy),
    levelScores: {
      1: {
        score: l1Score,
        correct: Number(data.l1Correct ?? 0),
        incorrect: Number(data.l1Incorrect ?? 0),
        answered: Number(data.l1Answered ?? 0),
        completed: Boolean(data.l1Completed),
      },
      2: {
        score: l2Score,
        correct: Number(data.l2Correct ?? 0),
        incorrect: Number(data.l2Incorrect ?? 0),
        answered: Number(data.l2Answered ?? 0),
        completed: Boolean(data.l2Completed),
      },
      3: {
        score: l3Score,
        correct: Number(data.l3Correct ?? 0),
        incorrect: Number(data.l3Incorrect ?? 0),
        answered: Number(data.l3Answered ?? 0),
        completed: Boolean(data.l3Completed),
      },
      4: {
        score: l4Score,
        correct: Number(data.l4Correct ?? 0),
        incorrect: Number(data.l4Incorrect ?? 0),
        answered: Number(data.l4Answered ?? 0),
        completed: Boolean(data.l4Completed),
      },
    },
    activities,
  };
}

export interface FirebaseAuthState {
  authReady: boolean;
  user: User | null;
  isTeacher: boolean;
  signingIn: boolean;
  authError: string | null;
  signIn: () => Promise<User | null>;
  signOut: () => Promise<void>;
}

export function useFirebaseAuth(): FirebaseAuthState {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isTeacher, setIsTeacher] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser || !nextUser.emailVerified) {
        setIsTeacher(false);
        setAuthReady(true);
        return;
      }

      if (nextUser.email === TEACHER_ADMIN_EMAIL) {
        setIsTeacher(true);
        setAuthReady(true);
        return;
      }

      try {
        const adminDoc = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsTeacher(adminDoc.exists());
      } catch {
        setIsTeacher(false);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const signIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const signedIn = await signInWithGoogle();
      return signedIn;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
      return null;
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOutUser();
  };

  return {
    authReady,
    user,
    isTeacher,
    signingIn,
    authError,
    signIn,
    signOut: handleSignOut,
  };
}

export async function syncSubmissionToFirestore(
  submissionId: string,
  ownerUid: string,
  submission: StudentSubmission
): Promise<void> {
  const safeSubId = sanitizeId(submissionId, ownerUid);
  const safeOwnerUid = sanitizeId(ownerUid, safeSubId);
  if (!VALID_ID_REGEX.test(safeSubId) || !VALID_ID_REGEX.test(safeOwnerUid)) {
    throw new Error('Invalid submission ID format.');
  }

  const docPath = `submissions/${safeSubId}`;
  const docRef = doc(db, 'submissions', safeSubId);
  const fields = toSubmissionFields(submission, safeOwnerUid);

  let exists = false;
  try {
    const existingSnap = await getDoc(docRef);
    exists = existingSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  if (exists) {
    try {
      const { ownerUid: _omitOwner, ...updatableFields } = fields;
      await updateDoc(docRef, {
        ...updatableFields,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  } else {
    try {
      await setDoc(docRef, {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }
}

export async function syncActivityToFirestore(
  submissionId: string,
  ownerUid: string,
  record: AnswerRecord
): Promise<void> {
  const safeSubId = sanitizeId(submissionId, ownerUid);
  const safeOwnerUid = sanitizeId(ownerUid, safeSubId);
  const safeQuestionId = sanitizeId(record.questionId, 'Q01', 32);
  const docPath = `submissions/${safeSubId}/activities/${safeQuestionId}`;
  const docRef = doc(db, 'submissions', safeSubId, 'activities', safeQuestionId);

  const payload = {
    questionId: safeQuestionId,
    level: clampInt(record.level, 1, 4),
    prompt: clampText(record.prompt, 500, 'Question prompt'),
    studentAnswer: clampText(record.studentAnswer, 600, '(no answer)'),
    correctAnswer: clampText(record.correctAnswer, 600, '(answer)'),
    isCorrect: Boolean(record.isCorrect),
    usedHint: Boolean(record.usedHint),
    pointsEarned: record.isCorrect ? 10 : 0,
    explanation: clampText(record.explanation, 600, 'Check the Study Guide for details.'),
  };

  let exists = false;
  try {
    const snap = await getDoc(docRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  if (exists) {
    try {
      const { questionId: _omitQid, ...updatable } = payload;
      await updateDoc(docRef, {
        ...updatable,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  } else {
    try {
      await setDoc(docRef, {
        ownerUid: safeOwnerUid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }
}

export async function syncProgressAndRecordToCloud(
  uid: string,
  progress: GameProgress,
  record?: AnswerRecord
): Promise<void> {
  const sub = buildStudentSubmission(progress);
  if (!sub) return;
  await syncSubmissionToFirestore(uid, uid, sub);
  if (record) {
    await syncActivityToFirestore(uid, uid, record);
  }
}

export async function fetchSubmissionActivitiesFromCloud(
  submissionId: string
): Promise<AnswerRecord[]> {
  const safeSubId = sanitizeId(submissionId);
  const colPath = `submissions/${safeSubId}/activities`;
  try {
    const q = query(collection(db, 'submissions', safeSubId, 'activities'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          questionId: String(data.questionId ?? d.id),
          level: clampInt(Number(data.level ?? 1), 1, 4) as LevelId,
          prompt: String(data.prompt ?? ''),
          studentAnswer: String(data.studentAnswer ?? ''),
          correctAnswer: String(data.correctAnswer ?? ''),
          isCorrect: Boolean(data.isCorrect),
          usedHint: Boolean(data.usedHint),
          pointsEarned: Number(data.pointsEarned ?? 0),
          explanation: String(data.explanation ?? ''),
        } satisfies AnswerRecord;
      })
      .sort((a, b) => a.questionId.localeCompare(b.questionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function fetchOwnCloudProgress(uid: string): Promise<GameProgress | null> {
  const safeUid = sanitizeId(uid);
  const docPath = `submissions/${safeUid}`;
  let data: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(doc(db, 'submissions', safeUid));
    if (!snap.exists()) return null;
    data = snap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  if (!data) return null;
  const activities = await fetchSubmissionActivitiesFromCloud(safeUid);
  const restored = createInitialProgress({
    name: String(data.name ?? 'Student Explorer'),
    studentClass: String(data.studentClass ?? 'VIII-A · SMP Negeri 4 Jember'),
    createdAt: toIsoDate(data.createdAt),
  });

  for (const act of activities) {
    const lvl = restored.levels[act.level];
    if (lvl) {
      lvl.records[act.questionId] = act;
    }
  }

  let highestPlayed: LevelId = 1;
  ([1, 2, 3, 4] as LevelId[]).forEach((lvlId) => {
    const lp = restored.levels[lvlId];
    const recs = Object.values(lp.records);
    if (recs.length > 0) {
      lp.answeredIds = recs.map((r) => r.questionId);
      lp.correctCount = recs.filter((r) => r.isCorrect).length;
      lp.incorrectCount = recs.filter((r) => !r.isCorrect).length;
      lp.score = lp.correctCount * 10;
      const passed = lp.score >= LEVEL_CONFIGS[lvlId].passScore;
      lp.completed = passed || Boolean(data?.[`l${lvlId}Completed`]);
      lp.starEarned = lp.completed;
      highestPlayed = lvlId;
    } else {
      lp.score = Number(data?.[`l${lvlId}Score`] ?? 0);
      lp.correctCount = Number(data?.[`l${lvlId}Correct`] ?? 0);
      lp.incorrectCount = Number(data?.[`l${lvlId}Incorrect`] ?? 0);
      lp.completed = Boolean(data?.[`l${lvlId}Completed`]);
      lp.starEarned = lp.completed;
    }

    if (lp.completed && lvlId < 4) {
      restored.levels[(lvlId + 1) as LevelId].unlocked = true;
    }
  });

  restored.friendshipTrophy = Boolean(data.friendshipTrophy) || restored.levels[4].completed;
  restored.lastPlayedLevel = highestPlayed;
  return restored;
}

export function mergeLocalAndCloudProgress(
  local: GameProgress,
  cloud: GameProgress
): GameProgress {
  const merged = createInitialProgress(local.profile ?? cloud.profile);
  let lastLevel: LevelId = cloud.lastPlayedLevel;

  ([1, 2, 3, 4] as LevelId[]).forEach((lvlId) => {
    const combinedRecords = {
      ...cloud.levels[lvlId].records,
      ...local.levels[lvlId].records,
    };
    const recs = Object.values(combinedRecords);
    const lp = merged.levels[lvlId];
    lp.records = combinedRecords;
    lp.answeredIds = recs.map((r) => r.questionId);
    lp.correctCount = recs.filter((r) => r.isCorrect).length;
    lp.incorrectCount = recs.filter((r) => !r.isCorrect).length;
    lp.score = lp.correctCount * 10;
    const passed = lp.score >= LEVEL_CONFIGS[lvlId].passScore;
    lp.completed = passed || cloud.levels[lvlId].completed || local.levels[lvlId].completed;
    lp.starEarned = lp.completed;
    if (recs.length > 0) lastLevel = lvlId;
    if (lp.completed && lvlId < 4) {
      merged.levels[(lvlId + 1) as LevelId].unlocked = true;
    }
  });

  merged.friendshipTrophy =
    cloud.friendshipTrophy || local.friendshipTrophy || merged.levels[4].completed;
  merged.lastPlayedLevel = lastLevel;
  return merged;
}

export function subscribeTeacherSubmissions(
  onData: (submissions: StudentSubmission[]) => void
): () => void {
  const q = query(
    collection(db, 'submissions'),
    orderBy('updatedAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => docToStudentSubmission(d.id, d.data()));
      onData(rows);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'submissions');
    }
  );
}

export async function importSubmissionsToCloud(
  submissions: StudentSubmission[]
): Promise<number> {
  let count = 0;
  for (const sub of submissions) {
    const subId = sanitizeId(
      sub.id || `${sub.name}-${sub.studentClass}`,
      `student-${Date.now()}`
    );
    const ownerUid = sanitizeId(sub.ownerUid || subId, subId);
    await syncSubmissionToFirestore(subId, ownerUid, sub);
    for (const act of sub.activities || []) {
      await syncActivityToFirestore(subId, ownerUid, act);
    }
    count++;
  }
  return count;
}

export async function deleteCloudSubmission(submissionId: string): Promise<void> {
  const safeSubId = sanitizeId(submissionId);
  const activities = await fetchSubmissionActivitiesFromCloud(safeSubId);
  for (const act of activities) {
    const actId = sanitizeId(act.questionId, 'Q01', 32);
    const actPath = `submissions/${safeSubId}/activities/${actId}`;
    try {
      await deleteDoc(doc(db, 'submissions', safeSubId, 'activities', actId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, actPath);
    }
  }
  const subPath = `submissions/${safeSubId}`;
  try {
    await deleteDoc(doc(db, 'submissions', safeSubId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, subPath);
  }
}

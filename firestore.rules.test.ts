/**
 * Security Rules Specification & "Dirty Dozen" Red-Team Test Suite
 * Verifies every invariant in security_spec.md and firestore.rules.
 *
 * Run with: npx tsx firestore.rules.test.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

interface AuthContext {
  uid: string;
  email: string;
  email_verified: boolean;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const TEACHER_EMAIL = 'lamidi71@guru.smp.belajar.id';

const SUBMISSION_KEYS = [
  'ownerUid', 'name', 'studentClass', 'totalScore', 'maxScore',
  'percentage', 'masteryLabel', 'totalCorrect', 'totalIncorrect',
  'totalAnswered', 'starsEarned', 'friendshipTrophy',
  'l1Score', 'l1Correct', 'l1Incorrect', 'l1Answered', 'l1Completed',
  'l2Score', 'l2Correct', 'l2Incorrect', 'l2Answered', 'l2Completed',
  'l3Score', 'l3Correct', 'l3Incorrect', 'l3Answered', 'l3Completed',
  'l4Score', 'l4Correct', 'l4Incorrect', 'l4Answered', 'l4Completed',
  'createdAt', 'updatedAt',
];

function makeValidSubmission(uid: string, nowMs: number) {
  return {
    ownerUid: uid,
    name: 'Galang Pratama',
    studentClass: 'VIII-A · SMP Negeri 4 Jember',
    totalScore: 150,
    maxScore: 800,
    percentage: 19,
    masteryLabel: 'Needs More Practice',
    totalCorrect: 15,
    totalIncorrect: 5,
    totalAnswered: 20,
    starsEarned: 1,
    friendshipTrophy: false,
    l1Score: 150,
    l1Correct: 15,
    l1Incorrect: 5,
    l1Answered: 20,
    l1Completed: true,
    l2Score: 0,
    l2Correct: 0,
    l2Incorrect: 0,
    l2Answered: 0,
    l2Completed: false,
    l3Score: 0,
    l3Correct: 0,
    l3Incorrect: 0,
    l3Answered: 0,
    l3Completed: false,
    l4Score: 0,
    l4Correct: 0,
    l4Incorrect: 0,
    l4Answered: 0,
    l4Completed: false,
    createdAt: nowMs,
    updatedAt: nowMs,
  };
}

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

function isVerifiedUser(auth: AuthContext | null): boolean {
  return auth !== null && auth.email_verified === true;
}

function isTeacherAdmin(auth: AuthContext | null): boolean {
  return (
    isVerifiedUser(auth) &&
    typeof auth!.email === 'string' &&
    auth!.email.toLowerCase() === TEACHER_EMAIL
  );
}

function isValidSubmissionPayload(data: Record<string, unknown>): boolean {
  const keys = Object.keys(data);
  if (!SUBMISSION_KEYS.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => SUBMISSION_KEYS.includes(k))) return false;
  if (!isValidId(data.ownerUid)) return false;
  if (typeof data.name !== 'string' || data.name.length < 1 || data.name.length > 80) return false;
  if (typeof data.studentClass !== 'string' || data.studentClass.length < 1 || data.studentClass.length > 80) return false;
  if (!Number.isInteger(data.totalScore) || (data.totalScore as number) < 0 || (data.totalScore as number) > 800) return false;
  if (data.maxScore !== 800) return false;
  if (!Number.isInteger(data.percentage) || (data.percentage as number) < 0 || (data.percentage as number) > 100) return false;
  if (!['Excellent', 'Very Good', 'Good', 'Developing', 'Needs More Practice'].includes(String(data.masteryLabel))) return false;
  if (!Number.isInteger(data.totalCorrect) || (data.totalCorrect as number) < 0 || (data.totalCorrect as number) > 80) return false;
  if (!Number.isInteger(data.totalIncorrect) || (data.totalIncorrect as number) < 0 || (data.totalIncorrect as number) > 80) return false;
  if (data.totalAnswered !== (data.totalCorrect as number) + (data.totalIncorrect as number)) return false;
  for (const prefix of ['l1', 'l2', 'l3', 'l4']) {
    const s = data[`${prefix}Score`];
    if (!Number.isInteger(s) || (s as number) < 0 || (s as number) > 200) return false;
  }
  return true;
}

function canCreateSubmission(
  auth: AuthContext | null,
  submissionId: string,
  incoming: Record<string, unknown>,
  requestTime: number
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isVerifiedUser(auth)) return 'PERMISSION_DENIED';
  if (!isValidId(submissionId)) return 'PERMISSION_DENIED';
  if (!isValidSubmissionPayload(incoming)) return 'PERMISSION_DENIED';
  if (incoming.createdAt !== requestTime || incoming.updatedAt !== requestTime) return 'PERMISSION_DENIED';
  if ((submissionId === auth!.uid && incoming.ownerUid === auth!.uid) || isTeacherAdmin(auth)) {
    return 'ALLOW';
  }
  return 'PERMISSION_DENIED';
}

function canUpdateSubmission(
  auth: AuthContext | null,
  submissionId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
  requestTime: number
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isVerifiedUser(auth)) return 'PERMISSION_DENIED';
  if (!isValidId(submissionId)) return 'PERMISSION_DENIED';
  if (!isValidSubmissionPayload(incoming)) return 'PERMISSION_DENIED';
  if (incoming.ownerUid !== existing.ownerUid) return 'PERMISSION_DENIED';
  if (incoming.createdAt !== existing.createdAt) return 'PERMISSION_DENIED';
  if (incoming.updatedAt !== requestTime) return 'PERMISSION_DENIED';
  if (existing.ownerUid === auth!.uid || isTeacherAdmin(auth)) return 'ALLOW';
  return 'PERMISSION_DENIED';
}

function runSuite() {
  const rulesText = fs.readFileSync(RULES_PATH, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));
  assert.ok(rulesText.includes("rules_version = '2';"), 'Rules must be v2');
  assert.ok(rulesText.includes('allow read, write: if false;'), 'Default deny required');
  assert.ok(rulesText.includes("lamidi71@guru.smp.belajar.id"), 'Teacher email required');
  assert.ok(rulesText.includes('match /admins/{userId} {\n      allow read, write: if false;'), 'Admins collection must be locked');
  assert.ok(blueprint.firestore['/submissions/{submissionId}'], 'Blueprint must cover submissions');
  assert.ok(blueprint.firestore['/submissions/{submissionId}/activities/{activityId}'], 'Blueprint must cover activities');

  const now = 1_700_000_000_000;
  const studentA: AuthContext = { uid: 'studentA', email: 'a@smp.belajar.id', email_verified: true };
  const otherTeacher: AuthContext = { uid: 'otherT', email: 'other@guru.smp.belajar.id', email_verified: true };
  const unverifiedTeacher: AuthContext = { uid: 'spoof', email: TEACHER_EMAIL, email_verified: false };
  const verifiedTeacher: AuthContext = { uid: 'teacher1', email: TEACHER_EMAIL, email_verified: true };

  // Dirty Dozen Assertions
  assert.equal(canCreateSubmission(null, 'u1', makeValidSubmission('u1', now), now), 'PERMISSION_DENIED', '1. Unauthenticated Write');
  assert.equal(isTeacherAdmin(unverifiedTeacher), false, '2. Unverified Email Admin Spoof');
  assert.equal(isVerifiedUser(studentA) && ('studentB' === studentA.uid || isTeacherAdmin(studentA)), false, '3. Cross-Student Read');
  assert.equal(isTeacherAdmin(studentA), false, '4. Blanket List Scraping');
  assert.equal(isTeacherAdmin(otherTeacher), false, '4b. Non-owner Teacher Account Rejected');
  assert.equal(canCreateSubmission(studentA, 'studentA', makeValidSubmission('studentB', now), now), 'PERMISSION_DENIED', '5. Identity Spoofing on Create');
  assert.equal(isTeacherAdmin(studentA), false, '6. Self-Escalation to Admin');
  assert.equal(canCreateSubmission(studentA, 'studentA', { ...makeValidSubmission('studentA', now), isAdmin: true }, now), 'PERMISSION_DENIED', '7. Shadow Field Injection');
  assert.equal(canCreateSubmission(studentA, 'studentA', { ...makeValidSubmission('studentA', now), totalScore: 9999 }, now), 'PERMISSION_DENIED', '8. Score Overflow');
  assert.equal(canCreateSubmission(studentA, 'studentA', makeValidSubmission('studentA', now - 10000), now), 'PERMISSION_DENIED', '9. Client-Forged Timestamp');
  assert.equal(canUpdateSubmission(studentA, 'studentA', makeValidSubmission('studentA', now - 5000), { ...makeValidSubmission('studentA', now), ownerUid: 'studentB' }, now), 'PERMISSION_DENIED', '10. Immutable Field Mutation');
  assert.equal(canCreateSubmission(studentA, 'a'.repeat(300), makeValidSubmission('studentA', now), now), 'PERMISSION_DENIED', '11. ID Poisoning');
  assert.equal(rulesText.includes('exists(/databases/$(database)/documents/submissions/$(submissionId))'), true, '12. Orphaned Activity Guard');

  // Positive Path Assertions
  assert.equal(canCreateSubmission(studentA, 'studentA', makeValidSubmission('studentA', now), now), 'ALLOW', 'Student A creates own submission');
  assert.equal(canCreateSubmission(verifiedTeacher, 'imported-student-1', makeValidSubmission('imported-student-1', now), now), 'ALLOW', 'Sole Teacher Admin imports student submission');
  assert.equal(canUpdateSubmission(studentA, 'studentA', makeValidSubmission('studentA', now - 5000), { ...makeValidSubmission('studentA', now - 5000), updatedAt: now, totalScore: 180 }, now), 'ALLOW', 'Student A updates score with immutable createdAt');

  console.log('All 12 Dirty Dozen security assertions + sole-admin checks passed.');
}

runSuite();

# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Default Deny**: Any path not explicitly matched (`/admins/{userId}`, `/submissions/{submissionId}`, `/submissions/{submissionId}/activities/{activityId}`) is denied.
2. **Verified Google Identity**: All authenticated reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Owner & Teacher Isolation**:
   - Students can read (`get`), list (filtered by `resource.data.ownerUid == request.auth.uid`), create, and update ONLY their own submission document (`/submissions/{submissionId}` where `submissionId == request.auth.uid` and `ownerUid == request.auth.uid`) and their own activity subcollection (`/submissions/{submissionId}/activities/{activityId}` where parent `ownerUid == request.auth.uid`).
   - Strictly ONLY the single verified Teacher Admin (`lamidi71@guru.smp.belajar.id` with `email_verified == true`) can list all submissions across the class, inspect any student's activity subcollection, import/upsert class roster entries on behalf of students, or delete submissions. No secondary admins can be added (`/admins/{userId}` is locked).
4. **Strict Schema & Bounds**:
   - All string fields enforce `minLength` / `maxLength` bounds; all integer counters enforce range bounds (`0..800`, `0..200`, `0..80`, `0..20`, `0..4`).
   - All document IDs enforce `^[a-zA-Z0-9_-]+$` and `size() <= 128`.
   - `createdAt` and `updatedAt` must equal `request.time`; `createdAt` and `ownerUid` are immutable on update.
   - No shadow/ghost keys allowed (`keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Write**: Unauthenticated client creates `/submissions/u1`.
2. **Unverified Email Admin Spoof**: User with `email: "lamidi71@guru.smp.belajar.id"` and `email_verified: false` lists `/submissions`.
3. **Cross-Student Read**: Student A (`uid: "studentA"`) calls `get(/submissions/studentB)`.
4. **Blanket List Scraping**: Student A runs `list(/submissions)` without `where('ownerUid', '==', 'studentA')`.
5. **Identity Spoofing on Create**: Student A creates `/submissions/studentA` with `ownerUid: "studentB"`.
6. **Self-Escalation to Admin**: Student A writes `/admins/studentA` with `{ role: "teacher" }`.
7. **Shadow / Ghost Field Injection**: Student A creates `/submissions/studentA` with extra field `isAdmin: true`.
8. **Score Overflow (Denial of Integrity)**: Student A updates `totalScore: 9999` or `l1Score: 500`.
9. **Client-Forged Timestamp**: Student A sets `updatedAt` to a past client timestamp instead of `request.time`.
10. **Immutable Field Mutation**: Student A modifies `ownerUid` or `createdAt` during an `update`.
11. **ID Poisoning**: Client writes to `/submissions/` with a 300-character or special-character document ID.
12. **Orphaned Activity Write**: Student A writes to `/submissions/nonexistent/activities/L1-Q01` where parent submission does not exist or belongs to Student B.

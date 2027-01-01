# Socratix Grade 5 — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **User Profile Isolation (`/users/{userId}`)**: A user can only read, create, or update their own profile document (`userId == request.auth.uid`). `uid` and `createdAt` are immutable after creation; `grade` must be `5`.
2. **Classroom Ownership (`/classrooms/{classroomId}`)**: Only a verified authenticated user can create a classroom with `teacherId == request.auth.uid`. Only the owning teacher can read, list, update, or delete their classrooms. `teacherId` and `createdAt` are immutable.
3. **Teacher-Owned Roster (`/classrooms/{classroomId}/roster/{studentId}`)**: Master Gate enforces parent classroom ownership (`ownsClassroom(classroomId)`). Only the owning teacher can list, create, update, or delete student roster records and their issued `HS-*` / `PH-*` access codes.
4. **Exact-Key Access Passes (`/accessPasses/{passKey}`)**: `allow list: if false` prevents any scraping or discovery of student/parent codes. Authenticated users can only `get` an exact `passKey` (`{joinCode}_{HS|PH-XXXX}`) issued by the teacher. Only the owning teacher (`ownsClassroom(classroomId)`) can create, update, or delete access passes. Contains zero PII (no email/phone/address).
5. **Exact-Key Class Board (`/classBoards/{boardKey}`)**: `allow list: if false` prevents discovery. Authenticated users who hold a valid student pass containing `boardKey` can `get` the bounded assignment snapshot. Only the owning teacher can create, update, or delete the board.
6. **Master Gate on Assignments (`/classrooms/{classroomId}/assignments/{assignmentId}`)**: An assignment cannot exist without an existing parent classroom owned by `request.auth.uid`. `classroomId`, `teacherId`, and `createdAt` are immutable. Once `status == 'archived'`, updates are permanently locked.
7. **Master Gate on Student Progress (`/classrooms/{classroomId}/progress/{progressId}`)**: Student progress records belong strictly to an existing parent classroom. `masteryScore` must be an integer `0..100`. Once `status == 'mastered'`, terminal state locking prevents modification.
8. **Personal Socratic Sessions (`/learningSessions/{sessionId}`)**: Strictly owned by `ownerId == request.auth.uid`. List queries must match `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on User Create**: Extra `isAdmin: true` field in `/users/{uid}`.
2. **Identity Spoofing on Classroom Create**: Setting `teacherId` to another user's UID.
3. **Unverified Email Write**: Authenticated token with `email_verified: false` creating a classroom.
4. **ID Poisoning**: Document ID containing invalid characters or exceeding 128 chars (`classroomId = "bad/id$123"`).
5. **Orphaned Assignment Create**: Creating an assignment under a non-existent `classroomId`.
6. **Cross-Teacher Subcollection Access**: Teacher B attempting to create/read a roster student or assignment inside Teacher A's classroom.
7. **Unbounded Array Denial-of-Wallet**: `questionPrompts` array with > 10 entries in `/assignments`.
8. **Type Poisoning in Array**: `questionPrompts` containing a non-string first element (`[12345]`).
9. **Client Timestamp Forgery**: Setting `createdAt` to a past timestamp instead of `request.time`.
10. **Immutable Field Mutation**: Updating `teacherId` or `createdAt` on an existing classroom or access pass.
11. **Terminal State Bypass**: Updating an assignment whose `status` is already `'archived'`.
12. **Blanket List Scraping**: Attempting `list` on `/accessPasses`, `/classBoards`, `/classCodes`, or unscoped `/classrooms` / `/learningSessions`.

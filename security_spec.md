# StudyMate Security Specification (Payload-First TDD)

## 1. Data Invariants

1. **Strict Ownership & PII Isolation**: Every user profile (`/users/{userId}`) and every user subcollection (`/users/{userId}/<col>/{docId}`) is readable, queryable, writable, and deletable ONLY by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Parent Existence Gate**: Subcollection documents (`timetables`, `tasks`, `reminders`, `events`, `examinations`, `studySessions`, `studyTechniques`, `flashcards`, `quizzes`, `notes`, `attachments`, `habits`, `attendance`, `expenses`, `notifications`) cannot be created unless the parent `/users/{userId}` document exists.
3. **Immutable Ownership & Timestamps**: `ownerId` (or `uid` on `/users/{userId}`) and `createdAt` are immutable after creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. **Strict Key Allowlists & Size Bounds**: Every document enforces exact `keys().hasAll(...)` and `keys().hasOnly(...)` checks on create and `affectedKeys().hasOnly(...)` on update, plus string `.size()` and array `.size()` limits to prevent shadow-field injection and resource poisoning.
5. **Terminal State Locking**: A `studySessions` record with `status == 'completed'` is terminal and cannot be modified afterward.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)

1. **Unauthenticated Read/Write**: Reading `/users/userA/tasks/t1` with `auth == null`.
2. **Unverified Email Write**: Creating `/users/userA/tasks/t1` when `auth.uid == 'userA'` and `auth.token.email_verified == false`.
3. **Cross-User PII Read**: Reading `/users/userB` as `auth.uid == 'userA'`.
4. **Cross-User List Scraping**: Listing `/users/userB/tasks` as `auth.uid == 'userA'`.
5. **Identity Spoofing on Create**: Creating `/users/userA/tasks/t1` with `ownerId: 'userB'` while authenticated as `userA`.
6. **Shadow Ghost Field Injection**: Creating `/users/userA/tasks/t1` with an extra field `isAdmin: true`.
7. **ID Poisoning**: Creating `/users/userA/tasks/invalid$id..with.dots` violating `^[a-zA-Z0-9_\-]+$`.
8. **Resource Poisoning (Oversized String)**: Creating `/users/userA/notes/n1` with `title` exceeding 180 chars or `content` exceeding 20,000 chars.
9. **Client Timestamp Forgery**: Creating `/users/userA/expenses/e1` with a client-forged `createdAt` instead of `request.time`.
10. **Immutable Field Tampering**: Updating `/users/userA/tasks/t1` attempting to mutate `ownerId` or `createdAt`.
11. **Terminal State Mutation**: Updating `/users/userA/studySessions/s1` once `existing().status == 'completed'`.
12. **Array Type/Size Poisoning**: Creating `/users/userA/habits/h1` with `completedDates` containing > 366 elements or non-string element `[123]`.

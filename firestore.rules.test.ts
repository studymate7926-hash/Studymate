// Payload-First Security TDD specification suite for StudyMate Firestore Rules
// Verifies the Dirty Dozen adversarial payloads against the Eight Pillars.

export interface DirtyDozenCase {
  id: string;
  description: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Unauthenticated read of private tasks',
    operation: 'get',
    path: '/users/userA/tasks/task_1',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'Unverified email user attempt to create a task',
    operation: 'create',
    path: '/users/userA/tasks/task_1',
    auth: { uid: 'userA', email_verified: false },
    payload: { ownerId: 'userA', title: 'Test' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'Cross-user PII profile read attempt',
    operation: 'get',
    path: '/users/userB',
    auth: { uid: 'userA', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Cross-user subcollection list scraping attempt',
    operation: 'list',
    path: '/users/userB/tasks',
    auth: { uid: 'userA', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'Identity spoofing via mismatched ownerId on create',
    operation: 'create',
    path: '/users/userA/tasks/task_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB', title: 'Spoofed' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    description: 'Shadow ghost field injection on create',
    operation: 'create',
    path: '/users/userA/tasks/task_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'Legit', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'ID poisoning with invalid characters in document ID',
    operation: 'create',
    path: '/users/userA/tasks/bad$id..dot',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'Bad ID' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'Resource poisoning with oversized note title (>180 chars)',
    operation: 'create',
    path: '/users/userA/notes/note_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'x'.repeat(250) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'Client timestamp forgery not matching request.time',
    operation: 'create',
    path: '/users/userA/expenses/exp_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', createdAt: '1999-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Immutable ownerId tampering during update',
    operation: 'update',
    path: '/users/userA/tasks/task_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Terminal state mutation on completed studySession',
    operation: 'update',
    path: '/users/userA/studySessions/sess_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { status: 'planned', durationMinutes: 999 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    description: 'Array type/size poisoning on habit completedDates',
    operation: 'create',
    path: '/users/userA/habits/hab_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', completedDates: [12345] },
    expectedResult: 'PERMISSION_DENIED',
  },
];

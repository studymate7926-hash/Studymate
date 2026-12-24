export type LanguageCode = 'en' | 'ms';
export type ThemeMode = 'light' | 'dark';
export type WeekStartDay = 'monday' | 'sunday';

export type NavSection =
  | 'dashboard'
  | 'timetable'
  | 'calendar'
  | 'tasks'
  | 'reminders'
  | 'exams'
  | 'study-planner'
  | 'techniques'
  | 'resources'
  | 'notes'
  | 'habits'
  | 'attendance'
  | 'productivity'
  | 'settings';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
  institution?: string;
  major?: string;
  semester?: string;
  bio?: string;
  language: LanguageCode;
  theme: ThemeMode;
  weekStart: WeekStartDay;
  defaultReminderMinutes: number;
  dailyStudyGoalMinutes: number;
  monthlyBudget: number;
  notificationsEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TimetableItem {
  id: string;
  ownerId: string;
  subject: string;
  lecturer: string;
  location: string;
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  color: string;
  semester: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TaskCategory =
  | 'Homework'
  | 'Assignments'
  | 'Group Projects'
  | 'Reports'
  | 'Practical Work'
  | 'Personal Tasks';

export type TaskPriority = 'Low' | 'Medium' | 'High';

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: TaskCategory;
  subject: string;
  deadline: string; // YYYY-MM-DDTHH:mm or YYYY-MM-DD
  priority: TaskPriority;
  completed: boolean;
  attachmentId?: string;
  attachmentName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type RepeatType = 'none' | 'daily' | 'weekly' | 'monthly' | 'custom';

export interface ReminderItem {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  dateTime: string; // YYYY-MM-DDTHH:mm
  repeat: RepeatType;
  customIntervalDays: number;
  remindBeforeMinutes: number;
  snoozedUntil?: string;
  completed: boolean;
  sourceType?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EventCategory =
  | 'Classes'
  | 'Assignments'
  | 'Examinations'
  | 'Personal Activities'
  | 'Study Sessions'
  | 'Reminders';

export interface CalendarEvent {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: EventCategory;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  color: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExamChecklistEntry {
  id: string;
  label: string;
  done: boolean;
}

export interface ExaminationItem {
  id: string;
  ownerId: string;
  name: string;
  subject: string;
  examDate: string; // YYYY-MM-DD
  examTime: string; // HH:mm
  location: string;
  notes: string;
  targetHours: number;
  completedChecklistCount: number;
  checklistItems: ExamChecklistEntry[];
  reminderEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StudyMode = 'pomodoro' | 'focus' | 'revision' | 'interleaving';

export interface StudySession {
  id: string;
  ownerId: string;
  subject: string;
  topic: string;
  goal: string;
  durationMinutes: number;
  mode: StudyMode;
  status: 'planned' | 'completed';
  date: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TechniqueKey =
  | 'pomodoro'
  | 'active_recall'
  | 'spaced_repetition'
  | 'feynman'
  | 'mind_mapping'
  | 'cornell'
  | 'sq3r'
  | 'blurting'
  | 'interleaving';

export interface StudyTechniqueProgress {
  id: string;
  ownerId: string;
  techniqueKey: TechniqueKey;
  isFavorite: boolean;
  sessionsCompleted: number;
  savedEntries: Record<string, unknown>[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FlashcardDifficulty = 'Easy' | 'Medium' | 'Difficult';

export interface FlashcardItem {
  id: string;
  ownerId: string;
  subject: string;
  front: string;
  back: string;
  difficulty: FlashcardDifficulty;
  reviewCount: number;
  nextReviewDate: string; // YYYY-MM-DD
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuizRecord {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  score: number;
  totalQuestions: number;
  createdAt?: unknown;
}

export interface NoteItem {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  content: string;
  subject: string;
  pinned: boolean;
  favorite: boolean;
  attachmentId?: string;
  attachmentName?: string;
  attachmentMime?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttachmentItem {
  id: string;
  ownerId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  chunkCount?: number;
  createdAt?: unknown;
}

export interface HabitItem {
  id: string;
  ownerId: string;
  title: string;
  targetPerWeek: number;
  completedDates: string[]; // YYYY-MM-DD[]
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Late';

export interface AttendanceRecord {
  id: string;
  ownerId: string;
  subject: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ExpenseCategory =
  | 'Food'
  | 'Transportation'
  | 'Books'
  | 'Stationery'
  | 'Personal Expenses'
  | 'Other';

export interface ExpenseItem {
  id: string;
  ownerId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NotificationCategory =
  | 'class'
  | 'assignment'
  | 'exam'
  | 'study'
  | 'reminder'
  | 'habit'
  | 'revision';

export interface NotificationItem {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  read: boolean;
  createdAt?: unknown;
}

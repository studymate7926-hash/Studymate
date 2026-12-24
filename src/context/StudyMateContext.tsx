import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import {
  getSoundTone,
  isSoundEnabled,
  playAlertSound,
  setSoundEnabled as persistSoundEnabled,
  setSoundTone as persistSoundTone,
  setupAudioUnlock,
  toLocalDateInput,
  type AlertKind,
  type AlertTone,
} from '../lib/sound.ts';
import type {
  AttendanceRecord,
  CalendarEvent,
  ExaminationItem,
  FlashcardItem,
  HabitItem,
  LanguageCode,
  NavSection,
  NoteItem,
  NotificationCategory,
  NotificationItem,
  QuizRecord,
  ReminderItem,
  StudySession,
  StudyTechniqueProgress,
  TaskItem,
  ThemeMode,
  TimetableItem,
  UserProfile,
} from '../types.ts';

interface ToastBanner {
  id: string;
  title: string;
  message: string;
  tone?: 'info' | 'success' | 'warning';
}

interface StudyMateContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  dataLoading: boolean;
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  language: LanguageCode;
  theme: ThemeMode;
  toggleTheme: () => Promise<void>;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  toasts: ToastBanner[];
  pushToast: (title: string, message: string, tone?: 'info' | 'success' | 'warning') => void;
  dismissToast: (id: string) => void;

  // Collections
  timetables: TimetableItem[];
  tasks: TaskItem[];
  reminders: ReminderItem[];
  events: CalendarEvent[];
  examinations: ExaminationItem[];
  studySessions: StudySession[];
  studyTechniques: StudyTechniqueProgress[];
  flashcards: FlashcardItem[];
  quizzes: QuizRecord[];
  notes: NoteItem[];
  habits: HabitItem[];
  attendance: AttendanceRecord[];
  notifications: NotificationItem[];

  // Sound Alerts
  soundEnabled: boolean;
  toggleSound: () => void;
  soundTone: AlertTone;
  changeSoundTone: (tone: AlertTone) => void;
  testSound: (kind?: AlertKind) => Promise<boolean>;

  // Profile & Preferences
  updateProfileFields: (fields: Partial<Pick<UserProfile, 'displayName' | 'photoUrl' | 'institution' | 'major' | 'semester' | 'bio'>>) => Promise<void>;
  updatePreferences: (prefs: Partial<Pick<UserProfile, 'language' | 'theme' | 'weekStart' | 'defaultReminderMinutes' | 'dailyStudyGoalMinutes' | 'monthlyBudget' | 'notificationsEnabled'>>) => Promise<void>;

  // Generic CRUD helpers
  createItem: <T extends Record<string, unknown>>(col: string, payload: T, customId?: string) => Promise<string>;
  updateItem: (col: string, id: string, payload: Record<string, unknown>, includeUpdatedAt?: boolean) => Promise<void>;
  deleteItem: (col: string, id: string) => Promise<void>;
  addNotification: (title: string, message: string, category: NotificationCategory) => Promise<void>;
  loadSampleWorkspace: () => Promise<void>;
  exportAllData: () => void;
}

const StudyMateContext = createContext<StudyMateContextValue | null>(null);

export const useStudyMate = (): StudyMateContextValue => {
  const ctx = useContext(StudyMateContext);
  if (!ctx) {
    throw new Error('useStudyMate must be used within StudyMateProvider');
  }
  return ctx;
};

function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const StudyMateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [localTheme, setLocalTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('studymate_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [localLanguage, setLocalLanguage] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('studymate_lang');
    return saved === 'ms' ? 'ms' : 'en';
  });
  const [toasts, setToasts] = useState<ToastBanner[]>([]);

  const [timetables, setTimetables] = useState<TimetableItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [examinations, setExaminations] = useState<ExaminationItem[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [studyTechniques, setStudyTechniques] = useState<StudyTechniqueProgress[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [habits, setHabits] = useState<HabitItem[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => isSoundEnabled());
  const [soundTone, setSoundToneState] = useState<AlertTone>(() => getSoundTone());

  const theme: ThemeMode = profile?.theme ?? localTheme;
  const language: LanguageCode = profile?.language ?? localLanguage;

  useEffect(() => {
    setupAudioUnlock();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('studymate_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('studymate_lang', language);
  }, [language]);

  const pushToast = useCallback(
    (title: string, message: string, tone: 'info' | 'success' | 'warning' = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setProfile(null);
        setTimetables([]);
        setTasks([]);
        setReminders([]);
        setEvents([]);
        setExaminations([]);
        setStudySessions([]);
        setStudyTechniques([]);
        setFlashcards([]);
        setQuizzes([]);
        setNotes([]);
        setHabits([]);
        setAttendance([]);
        setNotifications([]);
      }
    });
    return unsub;
  }, []);

  // Bootstrap UserProfile & attach real-time user-scoped listeners
  const uid = user?.uid ?? null;
  const emailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified || !user) return;

    let cancelled = false;
    const unsubs: Array<() => void> = [];

    const initUserAndListeners = async () => {
      setDataLoading(true);
      const userDocRef = doc(db, 'users', uid);
      try {
        const snap = await getDoc(userDocRef);
        if (!snap.exists()) {
          const initialProfile = {
            uid,
            email: (user.email || 'student@studymate.app').slice(0, 254),
            displayName: (user.displayName || user.email?.split('@')[0] || 'Student').slice(0, 120),
            institution: '',
            major: '',
            semester: 'Semester 1',
            bio: '',
            language: localLanguage,
            theme: localTheme,
            weekStart: 'monday' as const,
            defaultReminderMinutes: 15,
            dailyStudyGoalMinutes: 120,
            monthlyBudget: 0,
            notificationsEnabled: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (user.photoURL && user.photoURL.length <= 250000) {
            Object.assign(initialProfile, { photoUrl: user.photoURL });
          }
          await setDoc(userDocRef, initialProfile);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }

      if (cancelled) return;

      unsubs.push(
        onSnapshot(
          userDocRef,
          (snap) => {
            if (snap.exists()) {
              setProfile(snap.data() as UserProfile);
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`),
        ),
      );

      const subscribeSub = <T,>(
        colName: string,
        setter: React.Dispatch<React.SetStateAction<T[]>>,
      ) => {
        const path = `users/${uid}/${colName}`;
        const q = query(
          collection(db, 'users', uid, colName),
          where('ownerId', '==', uid),
          limit(200),
        );
        const u = onSnapshot(
          q,
          (snapshot) => {
            const list = snapshot.docs.map((d) => ({
              id: d.id,
              ...d.data(),
            })) as T[];
            setter(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, path),
        );
        unsubs.push(u);
      };

      subscribeSub<TimetableItem>('timetables', setTimetables);
      subscribeSub<TaskItem>('tasks', setTasks);
      subscribeSub<ReminderItem>('reminders', setReminders);
      subscribeSub<CalendarEvent>('events', setEvents);
      subscribeSub<ExaminationItem>('examinations', setExaminations);
      subscribeSub<StudySession>('studySessions', setStudySessions);
      subscribeSub<StudyTechniqueProgress>('studyTechniques', setStudyTechniques);
      subscribeSub<FlashcardItem>('flashcards', setFlashcards);
      subscribeSub<QuizRecord>('quizzes', setQuizzes);
      subscribeSub<NoteItem>('notes', setNotes);
      subscribeSub<HabitItem>('habits', setHabits);
      subscribeSub<AttendanceRecord>('attendance', setAttendance);
      subscribeSub<NotificationItem>('notifications', setNotifications);

      setDataLoading(false);
    };

    void initUserAndListeners();

    return () => {
      cancelled = true;
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, uid, emailVerified]);

  const updateProfileFields = useCallback(
    async (
      fields: Partial<
        Pick<UserProfile, 'displayName' | 'photoUrl' | 'institution' | 'major' | 'semester' | 'bio'>
      >,
    ) => {
      if (!uid) return;
      const path = `users/${uid}`;
      try {
        const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (fields.displayName !== undefined) clean.displayName = fields.displayName.trim().slice(0, 120) || 'Student';
        if (fields.photoUrl !== undefined && fields.photoUrl.length <= 250000) clean.photoUrl = fields.photoUrl;
        if (fields.institution !== undefined) clean.institution = fields.institution.slice(0, 140);
        if (fields.major !== undefined) clean.major = fields.major.slice(0, 140);
        if (fields.semester !== undefined) clean.semester = fields.semester.slice(0, 60);
        if (fields.bio !== undefined) clean.bio = fields.bio.slice(0, 500);
        await updateDoc(doc(db, 'users', uid), clean);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid],
  );

  const updatePreferences = useCallback(
    async (
      prefs: Partial<
        Pick<
          UserProfile,
          | 'language'
          | 'theme'
          | 'weekStart'
          | 'defaultReminderMinutes'
          | 'dailyStudyGoalMinutes'
          | 'monthlyBudget'
          | 'notificationsEnabled'
        >
      >,
    ) => {
      if (prefs.theme) setLocalTheme(prefs.theme);
      if (prefs.language) setLocalLanguage(prefs.language);
      if (!uid) return;
      const path = `users/${uid}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          ...prefs,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid],
  );

  const toggleTheme = useCallback(async () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    await updatePreferences({ theme: next });
  }, [theme, updatePreferences]);

  const setLanguage = useCallback(
    async (lang: LanguageCode) => {
      await updatePreferences({ language: lang });
    },
    [updatePreferences],
  );

  const createItem = useCallback(
    async <T extends Record<string, unknown>>(
      colName: string,
      payload: T,
      customId?: string,
    ): Promise<string> => {
      if (!uid) throw new Error('Must be signed in.');
      const path = `users/${uid}/${colName}`;
      try {
        const cleanPayload: Record<string, unknown> = {
          ...payload,
          ownerId: uid,
          createdAt: serverTimestamp(),
        };
        if (colName !== 'quizzes' && colName !== 'attachments' && colName !== 'notifications') {
          cleanPayload.updatedAt = serverTimestamp();
        }
        // Strip undefined keys so Firestore rules strict key checks pass cleanly
        for (const k of Object.keys(cleanPayload)) {
          if (cleanPayload[k] === undefined) {
            delete cleanPayload[k];
          }
        }
        if (customId) {
          const safeId = customId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
          await setDoc(doc(db, 'users', uid, colName, safeId), cleanPayload);
          return safeId;
        }
        const ref = await addDoc(collection(db, 'users', uid, colName), cleanPayload);
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid],
  );

  const updateItem = useCallback(
    async (
      colName: string,
      id: string,
      payload: Record<string, unknown>,
      includeUpdatedAt = true,
    ) => {
      if (!uid) throw new Error('Must be signed in.');
      const path = `users/${uid}/${colName}/${id}`;
      try {
        const cleanPayload: Record<string, unknown> = { ...payload };
        if (includeUpdatedAt) {
          cleanPayload.updatedAt = serverTimestamp();
        }
        for (const k of Object.keys(cleanPayload)) {
          if (cleanPayload[k] === undefined) {
            delete cleanPayload[k];
          }
        }
        await updateDoc(doc(db, 'users', uid, colName, id), cleanPayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid],
  );

  const deleteItem = useCallback(
    async (colName: string, id: string) => {
      if (!uid) throw new Error('Must be signed in.');
      const path = `users/${uid}/${colName}/${id}`;
      try {
        await deleteDoc(doc(db, 'users', uid, colName, id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid],
  );

  const toggleSound = useCallback(() => {
    setSoundEnabledState((prev) => {
      const next = !prev;
      persistSoundEnabled(next);
      return next;
    });
  }, []);

  const changeSoundTone = useCallback((tone: AlertTone) => {
    setSoundToneState(tone);
    persistSoundTone(tone);
  }, []);

  const testSound = useCallback(
    async (kind: AlertKind = 'test') => {
      return await playAlertSound(kind, soundTone, true);
    },
    [soundTone],
  );

  const addNotification = useCallback(
    async (title: string, message: string, category: NotificationCategory) => {
      if (!uid) return;
      await createItem('notifications', {
        title: title.slice(0, 180),
        message: message.slice(0, 500),
        category,
        read: false,
      });
    },
    [uid, createItem],
  );

  // Unified Smart Alert & Sound Checker (Reminders, Tasks, Calendar Events & Exams) every 10s
  useEffect(() => {
    if (!uid || !emailVerified || !(profile?.notificationsEnabled ?? true)) return;

    const fireBrowserNotification = (title: string, body: string) => {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification(title, { body });
        } catch {
          // Ignore browser restriction errors
        }
      }
    };

    const checkAllAlerts = async () => {
      const nowMs = Date.now();
      const todayYmd = toLocalDateInput(new Date(nowMs));
      const storageKey = `sm_notified_${uid}`;
      let notifiedIds: Record<string, number> = {};
      try {
        notifiedIds = JSON.parse(localStorage.getItem(storageKey) || '{}');
      } catch {
        notifiedIds = {};
      }

      const markSent = (key: string) => {
        notifiedIds[key] = nowMs;
        // Keep map tidy
        const entries = Object.entries(notifiedIds);
        if (entries.length > 400) {
          entries.sort((a, b) => b[1] - a[1]);
          notifiedIds = Object.fromEntries(entries.slice(0, 250));
        }
        localStorage.setItem(storageKey, JSON.stringify(notifiedIds));
      };

      const defaultLeadMins = profile?.defaultReminderMinutes ?? 15;
      let playedThisCycle = false;
      const playOnce = (kind: AlertKind) => {
        if (playedThisCycle) return;
        playedThisCycle = true;
        void playAlertSound(kind);
      };

      // 1. Custom & Synced Reminders
      for (const rem of reminders) {
        if (rem.completed) continue;
        const targetStr = rem.snoozedUntil || rem.dateTime;
        const targetMs = new Date(targetStr).getTime();
        if (Number.isNaN(targetMs)) continue;

        const leadMs = (rem.snoozedUntil ? 0 : rem.remindBeforeMinutes) * 60 * 1000;
        const triggerMs = targetMs - leadMs;
        const dedupKey = `rem_${rem.id}_${targetStr}_${rem.remindBeforeMinutes}`;

        if (nowMs >= triggerMs && nowMs <= targetMs + 3600000 && !notifiedIds[dedupKey]) {
          markSent(dedupKey);
          const body = rem.description || `Scheduled for ${rem.dateTime.replace('T', ' ')}`;
          const soundKind: AlertKind =
            rem.sourceType === 'task'
              ? 'task'
              : rem.sourceType === 'calendar'
                ? 'calendar'
                : 'reminder';
          playOnce(soundKind);
          pushToast('Reminder Alert', `${rem.title}${rem.description ? ` — ${rem.description}` : ''}`, 'warning');
          fireBrowserNotification(`StudyMate Reminder: ${rem.title}`, body);
          await addNotification(`Reminder: ${rem.title}`, body, 'reminder');
        }
      }

      // 2. Task & Assignment Deadlines
      for (const task of tasks) {
        if (task.completed || !task.deadline) continue;
        const normalizedDue = task.deadline.includes('T')
          ? task.deadline
          : `${task.deadline}T09:00`;
        const dueMs = new Date(normalizedDue).getTime();
        if (Number.isNaN(dueMs)) continue;

        const hasMatchingSyncedReminder = reminders.some(
          (r) =>
            !r.completed &&
            r.sourceType === 'task' &&
            r.dateTime === normalizedDue &&
            r.remindBeforeMinutes === defaultLeadMins &&
            r.title === `Task Due: ${task.title.slice(0, 160)}`,
        );
        if (hasMatchingSyncedReminder) continue;

        const triggerMs = dueMs - defaultLeadMins * 60 * 1000;
        const dedupKey = `task_${task.id}_${task.deadline}_${defaultLeadMins}`;

        if (nowMs >= triggerMs && nowMs <= dueMs + 3600000 && !notifiedIds[dedupKey]) {
          markSent(dedupKey);
          const timeLabel = task.deadline.replace('T', ' ');
          const body = `${task.subject || task.category} · Due ${timeLabel}`;
          playOnce('task');
          pushToast('Task Due Alert', `${task.title} (${body})`, 'warning');
          fireBrowserNotification(`StudyMate Task: ${task.title}`, body);
          await addNotification(`Task Reminder: ${task.title}`, body, 'assignment');
        }
      }

      // 3. Calendar Events (today or within lead window)
      for (const ev of events) {
        if (ev.date < todayYmd) continue;
        const startStr = `${ev.date}T${ev.startTime || '09:00'}`;
        const startMs = new Date(startStr).getTime();
        if (Number.isNaN(startMs)) continue;

        const hasMatchingSyncedReminder = reminders.some(
          (r) =>
            !r.completed &&
            r.sourceType === 'calendar' &&
            r.dateTime === startStr &&
            r.remindBeforeMinutes === defaultLeadMins &&
            r.title === `Event: ${ev.title.slice(0, 160)}`,
        );
        if (hasMatchingSyncedReminder) continue;

        const triggerMs = startMs - defaultLeadMins * 60 * 1000;
        const dedupKey = `cal_${ev.id}_${startStr}_${defaultLeadMins}`;

        if (nowMs >= triggerMs && nowMs <= startMs + 1800000 && !notifiedIds[dedupKey]) {
          markSent(dedupKey);
          const body = `${ev.category} · ${ev.startTime || 'Today'}${ev.description ? ` — ${ev.description}` : ''}`;
          playOnce('calendar');
          pushToast('Calendar Event Alert', `${ev.title} (${ev.startTime || 'Today'})`, 'info');
          fireBrowserNotification(`StudyMate Calendar: ${ev.title}`, body);
          await addNotification(`Calendar Event: ${ev.title}`, body, 'class');
        }
      }

      // 4. Examinations (within lead window)
      for (const ex of examinations) {
        if (!ex.reminderEnabled || ex.examDate < todayYmd) continue;
        const examStr = `${ex.examDate}T${ex.examTime || '09:00'}`;
        const examMs = new Date(examStr).getTime();
        if (Number.isNaN(examMs)) continue;

        const triggerMs = examMs - defaultLeadMins * 60 * 1000;
        const dedupKey = `exam_${ex.id}_${examStr}_${defaultLeadMins}`;

        if (nowMs >= triggerMs && nowMs <= examMs + 1800000 && !notifiedIds[dedupKey]) {
          markSent(dedupKey);
          const body = `${ex.subject} at ${ex.examTime || '09:00'}${ex.location ? ` (${ex.location})` : ''}`;
          playOnce('calendar');
          pushToast('Exam Starting Soon', `${ex.name} — ${body}`, 'warning');
          fireBrowserNotification(`StudyMate Exam: ${ex.name}`, body);
          await addNotification(`Exam Alert: ${ex.name}`, body, 'exam');
        }
      }
    };

    const timer = window.setInterval(() => {
      void checkAllAlerts();
    }, 10000);
    void checkAllAlerts();

    return () => window.clearInterval(timer);
  }, [
    uid,
    emailVerified,
    profile?.notificationsEnabled,
    profile?.defaultReminderMinutes,
    reminders,
    tasks,
    events,
    examinations,
    pushToast,
    addNotification,
  ]);

  const loadSampleWorkspace = useCallback(async () => {
    if (!uid) return;
    const today = todayISO();
    const d = new Date();
    const tomorrow = new Date(d.getTime() + 86400000).toISOString().slice(0, 10);
    const nextWeek = new Date(d.getTime() + 7 * 86400000).toISOString().slice(0, 10);
    const in10Days = new Date(d.getTime() + 10 * 86400000).toISOString().slice(0, 10);

    await Promise.all([
      createItem('timetables', {
        subject: 'Engineering Mathematics II',
        lecturer: 'Dr. Aiman Hakim',
        location: 'Lecture Hall A-204',
        dayOfWeek: d.getDay(),
        startTime: '09:00',
        endTime: '11:00',
        color: '#1E3A8A',
        semester: 'Semester 1',
      }),
      createItem('timetables', {
        subject: 'Electrical Fundamentals',
        lecturer: 'Prof. Sarah Lim',
        location: 'Lab Block C-102',
        dayOfWeek: (d.getDay() + 1) % 7,
        startTime: '14:00',
        endTime: '16:00',
        color: '#6D28D9',
        semester: 'Semester 1',
      }),
      createItem('tasks', {
        title: 'Circuit Analysis Problem Set 3',
        description: 'Solve nodal and mesh equations for circuits 1–8 and attach simulation screenshot.',
        category: 'Assignments',
        subject: 'Electrical Fundamentals',
        deadline: tomorrow,
        priority: 'High',
        completed: false,
      }),
      createItem('tasks', {
        title: 'Thermodynamics Lab Report',
        description: 'Draft methodology and error analysis section for Heat Exchanger experiment.',
        category: 'Reports',
        subject: 'Engineering Fundamentals',
        deadline: nextWeek,
        priority: 'Medium',
        completed: false,
      }),
      createItem('examinations', {
        name: 'Midterm Assessment',
        subject: 'Engineering Mathematics II',
        examDate: in10Days,
        examTime: '09:00',
        location: 'Main Examination Hall',
        notes: 'Focus on Laplace Transforms and Second-Order ODEs.',
        targetHours: 14,
        completedChecklistCount: 1,
        checklistItems: [
          { id: 'c1', label: 'Review Laplace Transform table', done: true },
          { id: 'c2', label: 'Practice 10 past-year ODE problems', done: false },
          { id: 'c3', label: 'Complete timed mock paper', done: false },
        ],
        reminderEnabled: true,
      }),
      createItem('habits', {
        title: 'Study every day (at least 45 min)',
        targetPerWeek: 7,
        completedDates: [today],
      }),
      createItem('habits', {
        title: 'Review class notes after lectures',
        targetPerWeek: 5,
        completedDates: [today],
      }),
      createItem('flashcards', {
        subject: 'Electrical Fundamentals',
        front: "State Ohm's Law and its SI units.",
        back: 'V = I × R, where V is voltage (Volts, V), I is current (Amperes, A), and R is resistance (Ohms, Ω).',
        difficulty: 'Easy',
        reviewCount: 1,
        nextReviewDate: tomorrow,
      }),
      createItem('notes', {
        title: 'Laplace Transform Quick Summary',
        description: 'Key transform pairs and initial value theorem notes.',
        content: 'L{1} = 1/s\nL{e^(at)} = 1/(s-a)\nL{sin(wt)} = w/(s^2 + w^2)\nL{cos(wt)} = s/(s^2 + w^2)',
        subject: 'Engineering Mathematics II',
        pinned: true,
        favorite: true,
      }),
    ]);

    pushToast('Sample Workspace Ready', 'Added sample classes, tasks, exam, habits, flashcards, and notes.', 'success');
  }, [uid, createItem, pushToast]);

  const exportAllData = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      timetables,
      tasks,
      reminders,
      events,
      examinations,
      studySessions,
      studyTechniques,
      flashcards,
      quizzes,
      notes,
      habits,
      attendance,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studymate-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Export Complete', 'Your StudyMate data backup has been downloaded.', 'success');
  }, [
    profile,
    timetables,
    tasks,
    reminders,
    events,
    examinations,
    studySessions,
    studyTechniques,
    flashcards,
    quizzes,
    notes,
    habits,
    attendance,
    pushToast,
  ]);

  return (
    <StudyMateContext.Provider
      value={{
        authReady,
        user,
        profile,
        dataLoading,
        activeSection,
        setActiveSection,
        language,
        theme,
        toggleTheme,
        setLanguage,
        toasts,
        pushToast,
        dismissToast,
        timetables,
        tasks,
        reminders,
        events,
        examinations,
        studySessions,
        studyTechniques,
        flashcards,
        quizzes,
        notes,
        habits,
        attendance,
        notifications,
        soundEnabled,
        toggleSound,
        soundTone,
        changeSoundTone,
        testSound,
        updateProfileFields,
        updatePreferences,
        createItem,
        updateItem,
        deleteItem,
        addNotification,
        loadSampleWorkspace,
        exportAllData,
      }}
    >
      {children}
    </StudyMateContext.Provider>
  );
};

import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Edit2,
  Volume2,
  VolumeX,
  Play,
  X,
  ArrowRight,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import type { CalendarEvent, EventCategory, NavSection, ReminderItem } from '../../types.ts';

const CATEGORY_COLORS: Record<EventCategory, string> = {
  Classes: '#1E3A8A',
  Assignments: '#D97706',
  Examinations: '#DC2626',
  'Personal Activities': '#0D9488',
  'Study Sessions': '#6D28D9',
  Reminders: '#0284C7',
};

const CATEGORIES: EventCategory[] = [
  'Classes',
  'Assignments',
  'Examinations',
  'Personal Activities',
  'Study Sessions',
  'Reminders',
];

function formatYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

type EventSourceType = 'event' | 'reminder' | 'task' | 'class' | 'exam' | 'study';

interface UnifiedEvent {
  id: string;
  source: EventSourceType;
  sourceId: string;
  customEventId?: string;
  title: string;
  category: EventCategory;
  date: string;
  time: string;
  color: string;
  description?: string;
}

const SOURCE_SECTION_META: Record<Exclude<EventSourceType, 'event'>, { section: NavSection; label: string }> = {
  class: { section: 'timetable', label: 'Open in Timetable' },
  task: { section: 'tasks', label: 'Open in Tasks' },
  exam: { section: 'exams', label: 'Open in Exam Planner' },
  study: { section: 'study-planner', label: 'Open in Study Planner' },
  reminder: { section: 'reminders', label: 'Open in Reminders' },
};

export const CalendarView: React.FC = () => {
  const {
    profile,
    timetables,
    tasks,
    examinations,
    studySessions,
    reminders,
    events,
    createItem,
    updateItem,
    deleteItem,
    setActiveSection,
    pushToast,
    soundEnabled,
    toggleSound,
    testSound,
  } = useStudyMate();

  const [viewMode, setViewMode] = useState<'monthly' | 'weekly' | 'daily'>('monthly');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [activeCategories, setActiveCategories] = useState<Set<EventCategory>>(
    () => new Set(CATEGORIES),
  );

  // Create / Edit Event modal
  const [showCreate, setShowCreate] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [eventDate, setEventDate] = useState(formatYMD(new Date()));
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EventCategory>('Personal Activities');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [description, setDescription] = useState('');
  const [eventSoundMins, setEventSoundMins] = useState<number>(15);

  // Quick-view modal for non-custom items (reminders, tasks, classes, exams, study sessions)
  const [selectedItem, setSelectedItem] = useState<UnifiedEvent | null>(null);

  const toggleCategory = (cat: EventCategory) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  // Compute visible date range to expand recurring classes
  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1);
    const startMon = (profile?.weekStart ?? 'monday') === 'monday';
    const firstDow = first.getDay();
    const offset = startMon ? (firstDow === 0 ? 6 : firstDow - 1) : firstDow;
    const gridStart = new Date(year, month, 1 - offset);
    const arr: Date[] = [];
    for (let i = 0; i < 42; i++) {
      arr.push(new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));
    }
    return arr;
  }, [cursorDate, profile?.weekStart]);

  const weekDays = useMemo(() => {
    const startMon = (profile?.weekStart ?? 'monday') === 'monday';
    const dow = cursorDate.getDay();
    const offset = startMon ? (dow === 0 ? 6 : dow - 1) : dow;
    const start = new Date(
      cursorDate.getFullYear(),
      cursorDate.getMonth(),
      cursorDate.getDate() - offset,
    );
    return Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [cursorDate, profile?.weekStart]);

  const visibleDates = useMemo(() => {
    if (viewMode === 'monthly') return monthDays;
    if (viewMode === 'weekly') return weekDays;
    return [cursorDate];
  }, [viewMode, monthDays, weekDays, cursorDate]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, UnifiedEvent[]>();
    const pushEv = (date: string, ev: UnifiedEvent) => {
      if (!activeCategories.has(ev.category)) return;
      const list = map.get(date) || [];
      list.push(ev);
      map.set(date, list);
    };

    // Expand timetable classes for visible dates
    visibleDates.forEach((d) => {
      const ymd = formatYMD(d);
      const dow = d.getDay();
      timetables
        .filter((cls) => cls.dayOfWeek === dow)
        .forEach((cls) =>
          pushEv(ymd, {
            id: `cls-${cls.id}-${ymd}`,
            source: 'class',
            sourceId: cls.id,
            title: cls.subject,
            category: 'Classes',
            date: ymd,
            time: `${cls.startTime}–${cls.endTime}`,
            color: cls.color || CATEGORY_COLORS.Classes,
            description: cls.location,
          }),
        );
    });

    tasks.forEach((tk) => {
      if (!tk.deadline) return;
      const ymd = tk.deadline.slice(0, 10);
      pushEv(ymd, {
        id: `task-${tk.id}`,
        source: 'task',
        sourceId: tk.id,
        title: tk.title,
        category: 'Assignments',
        date: ymd,
        time: tk.deadline.includes('T') ? tk.deadline.slice(11, 16) : 'Due',
        color: CATEGORY_COLORS.Assignments,
        description: tk.subject,
      });
    });

    examinations.forEach((ex) => {
      pushEv(ex.examDate, {
        id: `exam-${ex.id}`,
        source: 'exam',
        sourceId: ex.id,
        title: `${ex.name} (${ex.subject})`,
        category: 'Examinations',
        date: ex.examDate,
        time: ex.examTime || 'Exam',
        color: CATEGORY_COLORS.Examinations,
        description: ex.location,
      });
    });

    studySessions.forEach((ss) => {
      pushEv(ss.date, {
        id: `ss-${ss.id}`,
        source: 'study',
        sourceId: ss.id,
        title: `${ss.subject}: ${ss.topic || ss.mode}`,
        category: 'Study Sessions',
        date: ss.date,
        time: ss.scheduledTime || `${ss.durationMinutes}m`,
        color: CATEGORY_COLORS['Study Sessions'],
      });
    });

    reminders.forEach((rem) => {
      const ymd = rem.dateTime.slice(0, 10);
      pushEv(ymd, {
        id: `rem-${rem.id}`,
        source: 'reminder',
        sourceId: rem.id,
        title: rem.title,
        category: 'Reminders',
        date: ymd,
        time: rem.dateTime.slice(11, 16) || 'Reminder',
        color: CATEGORY_COLORS.Reminders,
        description: rem.description,
      });
    });

    events.forEach((ev) => {
      pushEv(ev.date, {
        id: `ev-${ev.id}`,
        source: 'event',
        sourceId: ev.id,
        customEventId: ev.id,
        title: ev.title,
        category: ev.category,
        date: ev.date,
        time: `${ev.startTime}–${ev.endTime}`,
        color: ev.color || CATEGORY_COLORS[ev.category],
        description: ev.description,
      });
    });

    return map;
  }, [visibleDates, timetables, tasks, examinations, studySessions, reminders, events, activeCategories]);

  const navigate = (dir: -1 | 1) => {
    setCursorDate((prev) => {
      if (viewMode === 'monthly') return new Date(prev.getFullYear(), prev.getMonth() + dir, 1);
      if (viewMode === 'weekly') return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + dir * 7);
      return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + dir);
    });
  };

  const findSyncedReminders = (ev: CalendarEvent): ReminderItem[] => {
    const expectedTitle = `Event: ${ev.title.trim().slice(0, 160)}`;
    const expectedDt = `${ev.date}T${ev.startTime || '09:00'}`;
    return reminders.filter(
      (r) =>
        r.sourceType === 'calendar' &&
        r.title === expectedTitle &&
        r.dateTime === expectedDt,
    );
  };

  const openCreateOnDate = (ymd: string) => {
    setEditingEvent(null);
    setEventDate(ymd);
    setTitle('');
    setCategory('Personal Activities');
    setStartTime('10:00');
    setEndTime('11:00');
    setDescription('');
    setEventSoundMins(profile?.defaultReminderMinutes ?? 15);
    setShowCreate(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    const synced = findSyncedReminders(ev)[0];
    setEditingEvent(ev);
    setEventDate(ev.date);
    setTitle(ev.title);
    setCategory(ev.category);
    setStartTime(ev.startTime || '10:00');
    setEndTime(ev.endTime || '11:00');
    setDescription(ev.description || '');
    setEventSoundMins(synced ? synced.remindBeforeMinutes : -1);
    setShowCreate(true);
  };

  const handleItemClick = (item: UnifiedEvent) => {
    if (item.customEventId) {
      const ev = events.find((e) => e.id === item.customEventId);
      if (ev) {
        openEditEvent(ev);
        return;
      }
    }
    setSelectedItem(item);
  };

  const handleDeleteCustomEvent = async (ev: CalendarEvent) => {
    await deleteItem('events', ev.id);
    const synced = findSyncedReminders(ev);
    await Promise.all(synced.map((r) => deleteItem('reminders', r.id)));
    if (editingEvent?.id === ev.id) {
      setShowCreate(false);
      setEditingEvent(null);
    }
    pushToast('Event Deleted', `${ev.title} removed from your calendar.`, 'info');
  };

  const handleDeleteReminderById = async (remId: string, remTitle: string) => {
    await deleteItem('reminders', remId);
    if (selectedItem?.source === 'reminder' && selectedItem.sourceId === remId) {
      setSelectedItem(null);
    }
    pushToast('Reminder Deleted', `${remTitle} removed.`, 'info');
  };

  const handleCompleteReminderById = async (remId: string, remTitle: string) => {
    await updateItem('reminders', remId, { completed: true });
    setSelectedItem(null);
    pushToast('Reminder Completed', remTitle, 'success');
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (soundEnabled) {
      void testSound('test');
    }

    const cleanTitle = title.trim().slice(0, 180);
    const cleanDesc = description.trim().slice(0, 1000);
    const reminderTitle = `Event: ${cleanTitle.slice(0, 160)}`;
    const reminderDesc = `${category}${cleanDesc ? ` · ${cleanDesc}` : ''}`;
    const reminderDateTime = `${eventDate}T${startTime || '09:00'}`;

    if (editingEvent) {
      await updateItem('events', editingEvent.id, {
        title: cleanTitle,
        description: cleanDesc,
        category,
        date: eventDate,
        startTime,
        endTime,
        color: CATEGORY_COLORS[category],
      });

      const oldSynced = findSyncedReminders(editingEvent);
      if (eventSoundMins >= 0) {
        if (oldSynced.length > 0) {
          await updateItem('reminders', oldSynced[0].id, {
            title: reminderTitle,
            description: reminderDesc,
            dateTime: reminderDateTime,
            remindBeforeMinutes: eventSoundMins,
            snoozedUntil: '',
          });
          if (oldSynced.length > 1) {
            await Promise.all(oldSynced.slice(1).map((r) => deleteItem('reminders', r.id)));
          }
        } else {
          await createItem('reminders', {
            title: reminderTitle,
            description: reminderDesc,
            dateTime: reminderDateTime,
            repeat: 'none',
            customIntervalDays: 1,
            remindBeforeMinutes: eventSoundMins,
            completed: false,
            sourceType: 'calendar',
          });
        }
      } else if (oldSynced.length > 0) {
        await Promise.all(oldSynced.map((r) => deleteItem('reminders', r.id)));
      }

      pushToast('Event Updated', `${cleanTitle} saved for ${eventDate}.`, 'success');
      setEditingEvent(null);
      setShowCreate(false);
      return;
    }

    await createItem('events', {
      title: cleanTitle,
      description: cleanDesc,
      category,
      date: eventDate,
      startTime,
      endTime,
      color: CATEGORY_COLORS[category],
    });
    if (eventSoundMins >= 0) {
      await createItem('reminders', {
        title: reminderTitle,
        description: reminderDesc,
        dateTime: reminderDateTime,
        repeat: 'none',
        customIntervalDays: 1,
        remindBeforeMinutes: eventSoundMins,
        completed: false,
        sourceType: 'calendar',
      });
    }
    pushToast('Event Created', `${cleanTitle} scheduled for ${eventDate} with sound alert.`, 'success');
    setShowCreate(false);
  };

  const handleTestCalendarSound = async () => {
    const ok = await testSound('calendar');
    if (ok) {
      pushToast('Calendar Sound Tested', 'Calendar event chime played.', 'success');
    } else {
      pushToast('Audio Blocked', 'Click anywhere on the page first to allow sound playback.', 'warning');
    }
  };

  const todayYMD = formatYMD(new Date());
  const weekdayHeaders =
    (profile?.weekStart ?? 'monday') === 'monday'
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
            {(['monthly', 'weekly', 'daily'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap shrink-0 ${
                  viewMode === m
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Previous period"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursorDate(new Date())}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigate(1)}
              aria-label="Next period"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {cursorDate.toLocaleDateString(undefined, {
              month: 'long',
              year: 'numeric',
              ...(viewMode === 'daily' ? { day: 'numeric', weekday: 'short' } : {}),
            })}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleSound}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              soundEnabled
                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundEnabled ? 'Sound On' : 'Muted'}
          </button>
          <button
            type="button"
            onClick={() => void handleTestCalendarSound()}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#1E3A8A] dark:text-sky-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Test Sound
          </button>
          <button
            type="button"
            onClick={() => openCreateOnDate(formatYMD(cursorDate))}
            className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Event
          </button>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((cat) => {
          const active = activeCategories.has(cat);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => toggleCategory(cat)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                  : 'border-transparent bg-slate-100 dark:bg-slate-800/50 text-slate-400'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: CATEGORY_COLORS[cat], opacity: active ? 1 : 0.35 }}
              />
              {cat}
            </button>
          );
        })}
      </div>

      {/* Calendar Views */}
      {viewMode === 'monthly' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
            {weekdayHeaders.map((h) => (
              <div key={h} className="py-2.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                {h}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
            {monthDays.map((d) => {
              const ymd = formatYMD(d);
              const inMonth = d.getMonth() === cursorDate.getMonth();
              const isToday = ymd === todayYMD;
              const dayEvs = eventsByDate.get(ymd) || [];
              return (
                <div
                  key={ymd}
                  onClick={() => openCreateOnDate(ymd)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') openCreateOnDate(ymd);
                  }}
                  className={`min-h-[105px] p-2 cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                    !inMonth ? 'opacity-45' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-semibold tabular-nums w-6 h-6 rounded-full flex items-center justify-center ${
                        isToday
                          ? 'bg-[#1E3A8A] text-white'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {d.getDate()}
                    </span>
                    {dayEvs.length > 0 && (
                      <span className="text-[10px] text-slate-400 tabular-nums">{dayEvs.length}</span>
                    )}
                  </div>
                  <div className="space-y-1">
                    {dayEvs.slice(0, 3).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleItemClick(ev);
                        }}
                        className="w-full text-left text-[11px] px-1.5 py-0.5 rounded text-white truncate hover:opacity-90 transition-opacity cursor-pointer"
                        style={{ backgroundColor: ev.color }}
                        title={`${ev.time} · ${ev.title} (click to ${ev.customEventId ? 'edit or delete' : 'view'})`}
                      >
                        {ev.title}
                      </button>
                    ))}
                    {dayEvs.length > 3 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCursorDate(d);
                          setViewMode('daily');
                        }}
                        className="text-[10px] font-medium text-[#1E3A8A] dark:text-sky-400 hover:underline pl-1"
                      >
                        +{dayEvs.length - 3} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((d) => {
            const ymd = formatYMD(d);
            const isToday = ymd === todayYMD;
            const dayEvs = eventsByDate.get(ymd) || [];
            return (
              <div
                key={ymd}
                className={`rounded-2xl border p-3.5 min-h-[260px] flex flex-col ${
                  isToday
                    ? 'border-[#1E3A8A]/40 bg-sky-50/40 dark:bg-sky-950/15'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                    {d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}
                  </span>
                  <button
                    type="button"
                    onClick={() => openCreateOnDate(ymd)}
                    className="p-1 rounded text-slate-400 hover:text-[#1E3A8A]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-2 flex-1">
                  {dayEvs.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">No events</p>
                  ) : (
                    dayEvs.map((ev) => {
                      const rawEvent = ev.customEventId ? events.find((e) => e.id === ev.customEventId) : undefined;
                      return (
                        <div
                          key={ev.id}
                          onClick={() => handleItemClick(ev)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleItemClick(ev);
                          }}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 bg-white dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: ev.color }}
                            />
                            <span className="text-[10px] font-mono text-slate-500 tabular-nums mr-auto">
                              {ev.time}
                            </span>
                            {rawEvent && (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Edit ${ev.title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditEvent(rawEvent);
                                  }}
                                  className="p-0.5 text-slate-400 hover:text-[#1E3A8A] dark:hover:text-sky-400"
                                >
                                  <Edit2 className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${ev.title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleDeleteCustomEvent(rawEvent);
                                  }}
                                  className="p-0.5 text-slate-400 hover:text-red-600"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </>
                            )}
                            {ev.source === 'reminder' && (
                              <button
                                type="button"
                                aria-label={`Delete reminder ${ev.title}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDeleteReminderById(ev.sourceId, ev.title);
                                }}
                                className="p-0.5 text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {ev.title}
                          </p>
                          <p className="text-[10px] text-slate-500">{ev.category}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'daily' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Schedule for {formatYMD(cursorDate)}
            </h3>
            <button
              type="button"
              onClick={() => openCreateOnDate(formatYMD(cursorDate))}
              className="text-xs font-semibold text-[#1E3A8A] dark:text-sky-400 hover:underline"
            >
              + Add Event on This Day
            </button>
          </div>
          {(eventsByDate.get(formatYMD(cursorDate)) || []).length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No activities scheduled for this date. Click &ldquo;New Event&rdquo; to add one.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(eventsByDate.get(formatYMD(cursorDate)) || []).map((ev) => {
                const rawEvent = ev.customEventId ? events.find((e) => e.id === ev.customEventId) : undefined;
                return (
                  <div
                    key={ev.id}
                    onClick={() => handleItemClick(ev)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleItemClick(ev);
                    }}
                    className="py-3 px-2 -mx-2 rounded-xl flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: ev.color }} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {ev.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {ev.category} {ev.description ? `· ${ev.description}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        {ev.time}
                      </span>
                      {rawEvent && (
                        <>
                          <button
                            type="button"
                            aria-label={`Edit ${ev.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditEvent(rawEvent);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#1E3A8A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${ev.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeleteCustomEvent(rawEvent);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {ev.source === 'reminder' && (
                        <button
                          type="button"
                          aria-label={`Delete reminder ${ev.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteReminderById(ev.sourceId, ev.title);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Event Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => {
            setShowCreate(false);
            setEditingEvent(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {editingEvent ? 'Edit Calendar Event' : 'Create Calendar Event'}
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => {
                  setShowCreate(false);
                  setEditingEvent(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveEvent(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Group Study Meeting"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as EventCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Sound Reminder
                </label>
                <select
                  value={eventSoundMins}
                  onChange={(e) => setEventSoundMins(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value={0}>At event start time</option>
                  <option value={5}>5 minutes before</option>
                  <option value={15}>15 minutes before</option>
                  <option value={30}>30 minutes before</option>
                  <option value={60}>1 hour before</option>
                  <option value={1440}>1 day before</option>
                  <option value={-1}>Use default calendar alert ({profile?.defaultReminderMinutes ?? 15}m before)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div className="flex items-center justify-between gap-2 pt-2">
                {editingEvent ? (
                  <button
                    type="button"
                    onClick={() => void handleDeleteCustomEvent(editingEvent)}
                    className="px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Event
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreate(false);
                      setEditingEvent(null);
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    {editingEvent ? 'Save Changes' : 'Save Event'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick View Modal for Linked Items (Reminders, Tasks, Classes, Exams, Study Sessions) */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full mt-1.5 shrink-0"
                  style={{ backgroundColor: selectedItem.color }}
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {selectedItem.category}
                  </p>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white break-words">
                    {selectedItem.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close details"
                onClick={() => setSelectedItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
              <span>
                {selectedItem.date} · {selectedItem.time}
              </span>
            </div>

            {selectedItem.description && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {selectedItem.description}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                {selectedItem.source === 'reminder' && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleCompleteReminderById(selectedItem.sourceId, selectedItem.title)}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Done
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteReminderById(selectedItem.sourceId, selectedItem.title)}
                      className="px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </>
                )}
              </div>

              {selectedItem.source !== 'event' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = SOURCE_SECTION_META[selectedItem.source as Exclude<EventSourceType, 'event'>].section;
                    setSelectedItem(null);
                    setActiveSection(target);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {SOURCE_SECTION_META[selectedItem.source as Exclude<EventSourceType, 'event'>].label}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

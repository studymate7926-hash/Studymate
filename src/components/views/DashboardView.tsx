import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Clock,
  CheckSquare,
  Bell,
  GraduationCap,
  Play,
  FileText,
  ArrowRight,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import { UI_TEXT } from '../../lib/i18n.ts';

function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DashboardView: React.FC = () => {
  const {
    profile,
    language,
    timetables,
    tasks,
    reminders,
    examinations,
    studySessions,
    habits,
    setActiveSection,
    updateItem,
    loadSampleWorkspace,
  } = useStudyMate();

  const t = UI_TEXT[language];
  const [now, setNow] = useState(() => new Date());
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayStr = toLocalDateStr(now);
  const todayDay = now.getDay();

  const todaysClasses = useMemo(
    () =>
      timetables
        .filter((c) => c.dayOfWeek === todayDay)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [timetables, todayDay],
  );

  const upcomingClasses = useMemo(() => {
    const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const remainingToday = todaysClasses.filter((c) => c.endTime >= currentHHMM);
    if (remainingToday.length > 0) return remainingToday;
    const tomorrowDay = (todayDay + 1) % 7;
    return timetables
      .filter((c) => c.dayOfWeek === tomorrowDay)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [timetables, todaysClasses, todayDay, now]);

  const pendingTasks = useMemo(
    () =>
      tasks
        .filter((tk) => !tk.completed)
        .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999')),
    [tasks],
  );

  const upcomingAssignments = useMemo(
    () =>
      pendingTasks.filter(
        (tk) => tk.category === 'Assignments' || tk.category === 'Homework' || tk.category === 'Group Projects',
      ),
    [pendingTasks],
  );

  const upcomingExams = useMemo(
    () =>
      examinations
        .filter((ex) => ex.examDate >= todayStr)
        .sort((a, b) => a.examDate.localeCompare(b.examDate)),
    [examinations, todayStr],
  );

  const todaysReminders = useMemo(
    () =>
      reminders
        .filter((r) => !r.completed && r.dateTime.slice(0, 10) <= todayStr)
        .sort((a, b) => a.dateTime.localeCompare(b.dateTime)),
    [reminders, todayStr],
  );

  const todayStudyMinutes = useMemo(
    () =>
      studySessions
        .filter((s) => s.status === 'completed' && s.date === todayStr)
        .reduce((acc, s) => acc + s.durationMinutes, 0),
    [studySessions, todayStr],
  );

  const dailyGoal = profile?.dailyStudyGoalMinutes || 120;
  const goalPct = Math.min(100, Math.round((todayStudyMinutes / dailyGoal) * 100));

  // Weekly 7-day study minutes for summary chart
  const weeklyData = useMemo(() => {
    const days: Array<{ label: string; date: string; minutes: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000);
      const iso = toLocalDateStr(d);
      const mins = studySessions
        .filter((s) => s.status === 'completed' && s.date === iso)
        .reduce((sum, s) => sum + s.durationMinutes, 0);
      days.push({
        label: d.toLocaleDateString(language === 'ms' ? 'ms-MY' : 'en-US', { weekday: 'short' }),
        date: iso,
        minutes: mins,
      });
    }
    return days;
  }, [studySessions, now, language]);

  const maxWeeklyMins = Math.max(60, ...weeklyData.map((d) => d.minutes));
  const totalWeeklyHours = (weeklyData.reduce((a, b) => a + b.minutes, 0) / 60).toFixed(1);

  const isEmptyWorkspace =
    timetables.length === 0 && tasks.length === 0 && examinations.length === 0 && habits.length === 0;

  const formattedDate = now.toLocaleDateString(language === 'ms' ? 'ms-MY' : 'en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const formattedClock = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const priorityTasks = pendingTasks.filter((tk) => tk.priority === 'High').slice(0, 3);
  const focusTasks = priorityTasks.length > 0 ? priorityTasks : pendingTasks.slice(0, 3);

  const daysUntil = (dateStr: string) => {
    const diff = Math.ceil(
      (new Date(`${dateStr}T00:00:00`).getTime() - new Date(`${todayStr}T00:00:00`).getTime()) /
        86400000,
    );
    return diff;
  };

  return (
    <div className="space-y-6">
      {/* Welcome & Live Clock Banner */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6D28D9] dark:text-purple-400">
            {formattedDate}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
            {t.welcomeBack}, {profile?.displayName || 'Student'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t.tagline}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {isEmptyWorkspace && (
            <button
              type="button"
              disabled={seeding}
              onClick={async () => {
                setSeeding(true);
                try {
                  await loadSampleWorkspace();
                } finally {
                  setSeeding(false);
                }
              }}
              className="px-4 py-2 rounded-xl border border-[#6D28D9]/30 bg-purple-50 dark:bg-purple-950/30 text-[#6D28D9] dark:text-purple-300 text-xs font-semibold hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-colors whitespace-nowrap shrink-0"
            >
              {seeding ? 'Loading...' : 'Load Sample Academic Week'}
            </button>
          )}
          <div className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-right">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Live Clock</p>
            <p className="font-mono text-lg font-semibold text-[#1E3A8A] dark:text-sky-300 tabular-nums">
              {formattedClock}
            </p>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {(
          [
            { label: t.addSchedule, icon: Clock, section: 'timetable', tone: 'bg-[#1E3A8A] text-white' },
            { label: t.addTask, icon: CheckSquare, section: 'tasks', tone: 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800' },
            { label: t.addReminder, icon: Bell, section: 'reminders', tone: 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800' },
            { label: t.addExam, icon: GraduationCap, section: 'exams', tone: 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800' },
            { label: t.startStudy, icon: Play, section: 'study-planner', tone: 'bg-[#6D28D9] text-white' },
            { label: t.createNote, icon: FileText, section: 'notes', tone: 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800' },
          ] as const
        ).map((qa) => {
          const Icon = qa.icon;
          return (
            <button
              key={qa.label}
              type="button"
              onClick={() => setActiveSection(qa.section)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 ${qa.tone}`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{qa.label}</span>
            </button>
          );
        })}
      </section>

      {/* Top KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.dailyStudyGoal}
            </span>
            <span className="text-xs font-semibold text-[#6D28D9] dark:text-purple-400 tabular-nums">
              {goalPct}%
            </span>
          </div>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {todayStudyMinutes} / {dailyGoal} min
          </p>
          <div className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#1E3A8A] to-[#6D28D9]"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.pendingTasks}
          </span>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {pendingTasks.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {tasks.filter((tk) => tk.completed).length} completed ·{' '}
            {pendingTasks.filter((tk) => tk.deadline && tk.deadline < todayStr).length} overdue
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.upcomingExams}
          </span>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {upcomingExams.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
            {upcomingExams[0]
              ? `Next: ${upcomingExams[0].subject} in ${daysUntil(upcomingExams[0].examDate)}d`
              : 'No upcoming exams scheduled'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Weekly Study Total
          </span>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {totalWeeklyHours} hrs
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {studySessions.filter((s) => s.status === 'completed').length} completed sessions
          </p>
        </div>
      </section>

      {/* Today's Focus + Weekly Productivity Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#6D28D9] dark:text-purple-400" />
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t.todaysFocus}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('study-planner')}
              className="text-xs font-semibold text-[#1E3A8A] dark:text-sky-400 hover:underline flex items-center gap-1"
            >
              Smart Daily Planner <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {focusTasks.length === 0 && todaysClasses.length === 0 && upcomingExams.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Your focus queue is clear. Add classes, tasks, or study goals to plan your day.
              </p>
              <button
                type="button"
                onClick={() => setActiveSection('tasks')}
                className="mt-3 px-3.5 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Priority Task
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {focusTasks.map((tk) => (
                <div key={tk.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => void updateItem('tasks', tk.id, { completed: true })}
                      aria-label={`Complete ${tk.title}`}
                      className="mt-0.5 text-slate-400 hover:text-emerald-600 transition-colors shrink-0"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {tk.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {tk.subject || tk.category} · Priority: {tk.priority} · Due{' '}
                        <span className="tabular-nums">{tk.deadline || 'No date'}</span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection('tasks')}
                    className="text-xs font-medium text-[#1E3A8A] dark:text-sky-400 shrink-0 hover:underline"
                  >
                    Open
                  </button>
                </div>
              ))}
              {upcomingExams[0] && (
                <div className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      Exam Prep: {upcomingExams[0].name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {upcomingExams[0].subject} · {daysUntil(upcomingExams[0].examDate)} days remaining
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection('exams')}
                    className="text-xs font-semibold text-[#6D28D9] dark:text-purple-400 shrink-0 hover:underline"
                  >
                    Prep Mode
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {t.weeklyProductivity}
            </h3>
            <button
              type="button"
              onClick={() => setActiveSection('productivity')}
              className="text-xs font-medium text-[#1E3A8A] dark:text-sky-400 hover:underline"
            >
              Details
            </button>
          </div>
          <div className="h-40 flex items-end justify-between gap-2 pt-4">
            {weeklyData.map((d) => {
              const pct = Math.max(6, Math.round((d.minutes / maxWeeklyMins) * 100));
              const isToday = d.date === todayStr;
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {d.minutes > 0 ? `${d.minutes}m` : '0'}
                  </span>
                  <div className="w-full max-w-[34px] h-24 flex items-end bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden">
                    <div
                      className={`w-full rounded-t-lg transition-all ${
                        isToday
                          ? 'bg-gradient-to-t from-[#1E3A8A] to-[#6D28D9]'
                          : 'bg-sky-400/80 dark:bg-sky-600/80'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom 4-Panel Grid: Today's Schedule, Upcoming Assignments, Upcoming Exams, Today's Reminders */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Today's Schedule & Upcoming Classes */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t.todaysSchedule} & {t.upcomingClasses}
            </h3>
            <button
              type="button"
              onClick={() => setActiveSection('timetable')}
              className="text-xs font-medium text-[#1E3A8A] dark:text-sky-400 hover:underline"
            >
              View Timetable
            </button>
          </div>
          {upcomingClasses.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No classes scheduled for today or tomorrow.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingClasses.slice(0, 4).map((cls) => (
                <div key={cls.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cls.color || '#1E3A8A' }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {cls.subject}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {cls.location || 'TBA'} · {cls.lecturer || 'Lecturer'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                    {cls.startTime}–{cls.endTime}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Assignments */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t.upcomingAssignments}
            </h3>
            <button
              type="button"
              onClick={() => setActiveSection('tasks')}
              className="text-xs font-medium text-[#1E3A8A] dark:text-sky-400 hover:underline"
            >
              All Tasks
            </button>
          </div>
          {upcomingAssignments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No pending assignments. Great job staying ahead!
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingAssignments.slice(0, 4).map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.subject || item.category} · {item.priority}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                    {item.deadline || 'No deadline'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Examinations */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t.upcomingExams}
            </h3>
            <button
              type="button"
              onClick={() => setActiveSection('exams')}
              className="text-xs font-medium text-[#1E3A8A] dark:text-sky-400 hover:underline"
            >
              Exam Planner
            </button>
          </div>
          {upcomingExams.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No upcoming examinations added yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingExams.slice(0, 4).map((ex) => {
                const dLeft = daysUntil(ex.examDate);
                return (
                  <div key={ex.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {ex.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {ex.subject} · {ex.location || 'TBA'}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#6D28D9] dark:text-purple-400 tabular-nums shrink-0">
                      {dLeft === 0 ? 'Today' : `${dLeft}d left`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Today's Reminders */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t.todaysReminders}
            </h3>
            <button
              type="button"
              onClick={() => setActiveSection('reminders')}
              className="text-xs font-medium text-[#1E3A8A] dark:text-sky-400 hover:underline"
            >
              Manage Reminders
            </button>
          </div>
          {todaysReminders.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No reminders due today.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {todaysReminders.slice(0, 4).map((rem) => (
                <div key={rem.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {rem.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {rem.dateTime.replace('T', ' ')} · Repeat: {rem.repeat}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void updateItem('reminders', rem.id, { completed: true })}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                  >
                    Done
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

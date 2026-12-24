import React, { useMemo } from 'react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';

export const ProductivityView: React.FC = () => {
  const { studySessions, tasks, quizzes, habits, attendance } = useStudyMate();

  const totalStudyHours = useMemo(
    () =>
      (
        studySessions
          .filter((s) => s.status === 'completed')
          .reduce((sum, s) => sum + s.durationMinutes, 0) / 60
      ).toFixed(1),
    [studySessions],
  );

  const completedTasks = tasks.filter((t) => t.completed).length;
  const pendingTasks = tasks.filter((t) => !t.completed).length;
  const completedAssignments = tasks.filter(
    (t) => t.completed && (t.category === 'Assignments' || t.category === 'Homework'),
  ).length;

  const avgQuizPct = useMemo(() => {
    if (quizzes.length === 0) return 0;
    return Math.round(
      (quizzes.reduce((s, q) => s + q.score / Math.max(1, q.totalQuestions), 0) / quizzes.length) *
        100,
    );
  }, [quizzes]);

  const attendancePct = useMemo(() => {
    if (attendance.length === 0) return 100;
    const score = attendance.reduce(
      (s, a) => s + (a.status === 'Present' ? 1 : a.status === 'Late' ? 0.5 : 0),
      0,
    );
    return Math.round((score / attendance.length) * 100);
  }, [attendance]);

  const studyConsistency = useMemo(() => {
    const activeDates = new Set(
      studySessions.filter((s) => s.status === 'completed').map((s) => s.date),
    );
    habits.forEach((h) => h.completedDates.forEach((d) => activeDates.add(d)));
    // Percentage of last 14 days with study activity
    let hits = 0;
    for (let i = 0; i < 14; i++) {
      const iso = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      if (activeDates.has(iso)) hits++;
    }
    return Math.round((hits / 14) * 100);
  }, [studySessions, habits]);

  const weeklyBars = useMemo(() => {
    const out: Array<{ label: string; minutes: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const mins = studySessions
        .filter((s) => s.status === 'completed' && s.date === iso)
        .reduce((a, b) => a + b.durationMinutes, 0);
      out.push({
        label: d.toLocaleDateString(undefined, { weekday: 'short' }),
        minutes: mins,
      });
    }
    return out;
  }, [studySessions]);

  const monthlyTrend = useMemo(() => {
    const months: Array<{ label: string; hours: number }> = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const mins = studySessions
        .filter((s) => s.status === 'completed' && s.date.startsWith(ym))
        .reduce((a, b) => a + b.durationMinutes, 0);
      months.push({
        label: d.toLocaleDateString(undefined, { month: 'short' }),
        hours: Number((mins / 60).toFixed(1)),
      });
    }
    return months;
  }, [studySessions]);

  const maxWeekly = Math.max(60, ...weeklyBars.map((b) => b.minutes));
  const maxMonthly = Math.max(5, ...monthlyTrend.map((m) => m.hours));

  return (
    <div className="space-y-6">
      {/* Top Analytics KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Total Study Hours</p>
          <p className="font-display text-2xl font-bold text-[#1E3A8A] dark:text-sky-400 mt-1 tabular-nums">
            {totalStudyHours}h
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Completed Tasks</p>
          <p className="font-display text-2xl font-bold text-emerald-600 mt-1 tabular-nums">
            {completedTasks}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Pending Tasks</p>
          <p className="font-display text-2xl font-bold text-amber-600 mt-1 tabular-nums">
            {pendingTasks}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Assignments Done</p>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {completedAssignments}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Avg Quiz Score</p>
          <p className="font-display text-2xl font-bold text-[#6D28D9] dark:text-purple-400 mt-1 tabular-nums">
            {avgQuizPct}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Attendance</p>
          <p className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {attendancePct}%
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Weekly Study Productivity
            </h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              Consistency: {studyConsistency}%
            </span>
          </div>
          <div className="h-48 flex items-end justify-between gap-2 pt-4">
            {weeklyBars.map((b) => {
              const pct = Math.max(6, Math.round((b.minutes / maxWeekly) * 100));
              return (
                <div key={b.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">{b.minutes}m</span>
                  <div className="w-full max-w-[36px] h-32 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-end overflow-hidden">
                    <div
                      className="w-full bg-gradient-to-t from-[#1E3A8A] to-[#6D28D9] rounded-t-lg"
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs text-slate-600 dark:text-slate-300">{b.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
            6-Month Study Hours Trend
          </h2>
          <div className="h-48 flex items-end justify-between gap-3 pt-4">
            {monthlyTrend.map((m) => {
              const pct = Math.max(6, Math.round((m.hours / maxMonthly) * 100));
              return (
                <div key={m.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">{m.hours}h</span>
                  <div className="w-full max-w-[40px] h-32 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-end overflow-hidden">
                    <div
                      className="w-full bg-sky-500 dark:bg-sky-400 rounded-t-lg"
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs text-slate-600 dark:text-slate-300">{m.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quiz History Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
          Practice Quiz Performance
        </h3>
        {quizzes.length === 0 ? (
          <p className="text-xs text-slate-500">
            Complete practice quizzes in Learning Resources to track score progression here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {quizzes.map((q) => {
              const pct = Math.round((q.score / Math.max(1, q.totalQuestions)) * 100);
              return (
                <div key={q.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{q.title}</p>
                    <p className="text-slate-500">{q.subject}</p>
                  </div>
                  <span className="font-mono font-semibold text-[#6D28D9] dark:text-purple-400 tabular-nums">
                    {q.score}/{q.totalQuestions} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

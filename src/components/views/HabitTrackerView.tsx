import React, { useMemo, useState } from 'react';
import { Plus, Flame, Check, Trash2 } from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import type { HabitItem } from '../../types.ts';

const SUGGESTED_HABITS = [
  'Study every day',
  'Complete homework',
  'Read educational materials',
  'Review class notes',
  "Prepare for tomorrow's classes",
  'Maintain a consistent study routine',
];

function computeStreak(dates: string[]): number {
  if (dates.length === 0) return 0;
  const set = new Set(dates);
  let streak = 0;
  const cursor = new Date();
  // Check today or yesterday start
  const todayStr = cursor.toISOString().slice(0, 10);
  if (!set.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (set.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export const HabitTrackerView: React.FC = () => {
  const { habits, createItem, updateItem, deleteItem, pushToast } = useStudyMate();
  const [title, setTitle] = useState('');
  const [targetPerWeek, setTargetPerWeek] = useState(5);

  const last7Days = useMemo(() => {
    const arr: Array<{ date: string; label: string }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      arr.push({
        date: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      });
    }
    return arr;
  }, []);

  const todayStr = last7Days[6].date;

  const toggleDate = async (habit: HabitItem, date: string) => {
    const exists = habit.completedDates.includes(date);
    const next = exists
      ? habit.completedDates.filter((d) => d !== date)
      : [...habit.completedDates, date].slice(-366);
    await updateItem('habits', habit.id, { completedDates: next });
  };

  const addHabit = async (habitTitle: string) => {
    if (!habitTitle.trim()) return;
    await createItem('habits', {
      title: habitTitle.trim().slice(0, 160),
      targetPerWeek: Math.max(1, Math.min(7, targetPerWeek)),
      completedDates: [],
    });
    setTitle('');
    pushToast('Habit Added', habitTitle.trim(), 'success');
  };

  const todayCompleted = habits.filter((h) => h.completedDates.includes(todayStr)).length;
  const overallPct =
    habits.length > 0 ? Math.round((todayCompleted / habits.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Overview + Add */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Today&apos;s Habit Completion
            </p>
            <p className="font-display text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {overallPct}%
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {todayCompleted} of {habits.length} habits checked off today
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-[#6D28D9] dark:text-purple-300 flex items-center justify-center">
            <Flame className="w-6 h-6" />
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void addHabit(title);
          }}
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-3"
        >
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Add Custom Daily Habit
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Solve 5 practice problems daily"
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <select
              value={targetPerWeek}
              onChange={(e) => setTargetPerWeek(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n} days / wk
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> Add Habit
            </button>
          </div>
        </form>
      </div>

      {/* Quick Starter Suggestions */}
      {habits.length < 3 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
            Quick Add Recommended Student Habits
          </p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_HABITS.filter((s) => !habits.some((h) => h.title === s)).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void addHabit(s)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                + {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Weekly Habit Matrix */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        {habits.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No habits tracked yet. Add your first study habit above!
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-5 font-semibold">Habit</th>
                {last7Days.map((d) => (
                  <th key={d.date} className="py-3.5 px-2 text-center font-semibold">
                    {d.label}
                  </th>
                ))}
                <th className="py-3.5 px-4 text-right font-semibold">Streak</th>
                <th className="py-3.5 px-4 text-right font-semibold">Week %</th>
                <th className="py-3.5 px-4" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {habits.map((h) => {
                const streak = computeStreak(h.completedDates);
                const weekDone = last7Days.filter((d) => h.completedDates.includes(d.date)).length;
                const weekPct = Math.min(100, Math.round((weekDone / Math.max(1, h.targetPerWeek)) * 100));
                return (
                  <tr key={h.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3.5 px-5">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{h.title}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">Target: {h.targetPerWeek}d/week</p>
                    </td>
                    {last7Days.map((d) => {
                      const checked = h.completedDates.includes(d.date);
                      return (
                        <td key={d.date} className="py-3.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => void toggleDate(h, d.date)}
                            aria-label={`${h.title} on ${d.date}`}
                            className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-colors ${
                              checked
                                ? 'bg-[#6D28D9] text-white'
                                : 'border border-slate-200 dark:border-slate-700 text-transparent hover:border-slate-400'
                            }`}
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                      {streak}d
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-[#1E3A8A] dark:text-sky-400 tabular-nums">
                      {weekPct}%
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void deleteItem('habits', h.id)}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  CheckCircle2,
  Trash2,
  Sparkles,
  Clock,
} from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import type { StudyMode, StudySession } from '../../types.ts';

function toMins(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function minsToHHMM(m: number): string {
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export const StudyPlannerView: React.FC = () => {
  const { studySessions, timetables, tasks, createItem, updateItem, deleteItem, pushToast } =
    useStudyMate();

  const todayStr = new Date().toISOString().slice(0, 10);
  const [plannerMode, setPlannerMode] = useState<'daily' | 'weekly' | 'smart'>('smart');
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Customizable Pomodoro Timer
  const [studyMinutes, setStudyMinutes] = useState(25);
  const [shortBreakMinutes, setShortBreakMinutes] = useState(5);
  const [longBreakMinutes, setLongBreakMinutes] = useState(15);
  const [phase, setPhase] = useState<'study' | 'short_break' | 'long_break'>('study');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [cycleCount, setCycleCount] = useState(0);
  const [activeSubject, setActiveSubject] = useState('General Study');

  // Session form
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [goal, setGoal] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [mode, setMode] = useState<StudyMode>('focus');
  const [scheduledTime, setScheduledTime] = useState('19:00');
  const [draggedSessionId, setDraggedSessionId] = useState<string | null>(null);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (phase === 'study') {
            const nextCycles = cycleCount + 1;
            setCycleCount(nextCycles);
            void createItem('studySessions', {
              subject: (activeSubject || 'Pomodoro Study').slice(0, 120),
              topic: `Pomodoro Cycle #${nextCycles}`,
              goal: 'Completed focused Pomodoro block',
              durationMinutes: studyMinutes,
              mode: 'pomodoro',
              status: 'completed',
              date: todayStr,
              scheduledTime: new Date().toTimeString().slice(0, 5),
            });
            pushToast('Pomodoro Complete!', `${studyMinutes} min recorded. Time for a break.`, 'success');
            if (nextCycles % 4 === 0) {
              setPhase('long_break');
              return longBreakMinutes * 60;
            }
            setPhase('short_break');
            return shortBreakMinutes * 60;
          } else {
            pushToast('Break Complete', 'Ready for your next study block!', 'info');
            setPhase('study');
            return studyMinutes * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [
    running,
    phase,
    cycleCount,
    activeSubject,
    studyMinutes,
    shortBreakMinutes,
    longBreakMinutes,
    todayStr,
    createItem,
    pushToast,
  ]);

  const switchPhase = (nextPhase: 'study' | 'short_break' | 'long_break') => {
    setRunning(false);
    setPhase(nextPhase);
    setSecondsLeft(
      nextPhase === 'study'
        ? studyMinutes * 60
        : nextPhase === 'short_break'
          ? shortBreakMinutes * 60
          : longBreakMinutes * 60,
    );
  };

  const resetTimer = () => {
    setRunning(false);
    setSecondsLeft(
      phase === 'study'
        ? studyMinutes * 60
        : phase === 'short_break'
          ? shortBreakMinutes * 60
          : longBreakMinutes * 60,
    );
  };

  const totalHours = (
    studySessions
      .filter((s) => s.status === 'completed')
      .reduce((sum, s) => sum + s.durationMinutes, 0) / 60
  ).toFixed(1);

  const completedCount = studySessions.filter((s) => s.status === 'completed').length;

  const daySessions = useMemo(
    () =>
      studySessions
        .filter((s) => s.date === selectedDate)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)),
    [studySessions, selectedDate],
  );

  // Smart Daily Planner: merge classes on selectedDate + sessions, find free gaps
  const selectedDow = new Date(`${selectedDate}T00:00:00`).getDay();
  const dayClasses = useMemo(
    () =>
      timetables
        .filter((t) => t.dayOfWeek === selectedDow)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [timetables, selectedDow],
  );

  const freeSlots = useMemo(() => {
    const busy: Array<{ start: number; end: number }> = [
      ...dayClasses.map((c) => ({ start: toMins(c.startTime), end: toMins(c.endTime) })),
      ...daySessions.map((s) => ({
        start: toMins(s.scheduledTime || '19:00'),
        end: toMins(s.scheduledTime || '19:00') + s.durationMinutes,
      })),
    ].sort((a, b) => a.start - b.start);

    const gaps: Array<{ start: string; end: string; minutes: number }> = [];
    let cursor = 8 * 60; // 08:00
    const dayEnd = 22 * 60; // 22:00

    for (const block of busy) {
      if (block.start > cursor && block.start - cursor >= 30) {
        gaps.push({
          start: minsToHHMM(cursor),
          end: minsToHHMM(block.start),
          minutes: block.start - cursor,
        });
      }
      cursor = Math.max(cursor, block.end);
    }
    if (dayEnd - cursor >= 30) {
      gaps.push({
        start: minsToHHMM(cursor),
        end: minsToHHMM(dayEnd),
        minutes: dayEnd - cursor,
      });
    }
    return gaps;
  }, [dayClasses, daySessions]);

  const urgentTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.completed)
        .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'))
        .slice(0, 3),
    [tasks],
  );

  const handleAddSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    const startM = toMins(scheduledTime);
    const endM = startM + durationMinutes;

    const overlap = dayClasses.find(
      (c) => startM < toMins(c.endTime) && toMins(c.startTime) < endM,
    );
    if (overlap) {
      pushToast(
        'Schedule Overlap',
        `Overlaps with class "${overlap.subject}" (${overlap.startTime}–${overlap.endTime}). Choose a free slot.`,
        'warning',
      );
      return;
    }

    await createItem('studySessions', {
      subject: subject.trim().slice(0, 120),
      topic: topic.trim().slice(0, 180),
      goal: goal.trim().slice(0, 300),
      durationMinutes: Math.max(10, Math.min(480, durationMinutes)),
      mode,
      status: 'planned',
      date: selectedDate,
      scheduledTime,
    });
    setSubject('');
    setTopic('');
    setGoal('');
    pushToast('Study Session Planned', `Added at ${scheduledTime}.`, 'success');
  };

  const handleDropIntoSlot = async (slotStart: string) => {
    if (!draggedSessionId) return;
    const sess = studySessions.find((s) => s.id === draggedSessionId);
    setDraggedSessionId(null);
    if (!sess || sess.status === 'completed') return;
    await updateItem('studySessions', sess.id, { scheduledTime: slotStart });
    pushToast('Session Rescheduled', `${sess.subject} moved to ${slotStart}.`, 'success');
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      {/* Top Row: Pomodoro Timer + Study Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Pomodoro Study Timer
            </h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {(
                [
                  { id: 'study', label: 'Study' },
                  { id: 'short_break', label: 'Short Break' },
                  { id: 'long_break', label: 'Long Break' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => switchPhase(p.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    phase === p.id
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
            <div>
              <p className="font-mono text-5xl sm:text-6xl font-bold text-[#0F2557] dark:text-white tabular-nums tracking-tight">
                {mm}:{ss}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
                Completed Pomodoro cycles today: {cycleCount}
              </p>
            </div>

            <div className="flex flex-col gap-3 w-full sm:w-auto">
              <input
                type="text"
                value={activeSubject}
                onChange={(e) => setActiveSubject(e.target.value)}
                placeholder="Current study subject..."
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {running ? 'Pause' : secondsLeft < studyMinutes * 60 && phase === 'study' ? 'Resume' : 'Start'}
                </button>
                <button
                  type="button"
                  onClick={resetTimer}
                  aria-label="Reset timer"
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Customizable durations */}
          <div className="grid grid-cols-3 gap-3 mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Study (min)
              </label>
              <input
                type="number"
                min={5}
                max={90}
                value={studyMinutes}
                onChange={(e) => {
                  const val = Math.max(5, Math.min(90, Number(e.target.value)));
                  setStudyMinutes(val);
                  if (phase === 'study' && !running) setSecondsLeft(val * 60);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Short Break (min)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={shortBreakMinutes}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(30, Number(e.target.value)));
                  setShortBreakMinutes(val);
                  if (phase === 'short_break' && !running) setSecondsLeft(val * 60);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Long Break (min)
              </label>
              <input
                type="number"
                min={5}
                max={45}
                value={longBreakMinutes}
                onChange={(e) => {
                  const val = Math.max(5, Math.min(45, Number(e.target.value)));
                  setLongBreakMinutes(val);
                  if (phase === 'long_break' && !running) setSecondsLeft(val * 60);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Add Study Session Form + Stats */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Plan Study Session
              </h3>
              <span className="text-xs font-mono text-[#1E3A8A] dark:text-sky-400 tabular-nums">
                {totalHours}h total · {completedCount} done
              </span>
            </div>
            <form onSubmit={(e) => void handleAddSession(e)} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Topic"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Study goal (e.g. Finish Chapter 4 exercises)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
                />
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
                />
                <input
                  type="number"
                  min={15}
                  max={240}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
                  title="Duration (minutes)"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as StudyMode)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  <option value="focus">Focus Block</option>
                  <option value="pomodoro">Pomodoro</option>
                  <option value="revision">Revision</option>
                  <option value="interleaving">Interleaving</option>
                </select>
                <button
                  type="submit"
                  className="flex-1 py-2 px-4 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Session
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Smart Daily Planner / Daily / Weekly Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
          {(
            [
              { id: 'smart', label: 'Smart Daily Planner' },
              { id: 'daily', label: 'Daily Sessions' },
              { id: 'weekly', label: 'Weekly Overview' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPlannerMode(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                plannerMode === m.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums"
        />
      </div>

      {plannerMode === 'smart' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#1E3A8A] dark:text-sky-400" />
              Day Timeline & Drag-and-Drop Slots ({selectedDate})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Drag any planned study session onto a free time block below to reschedule without overlapping classes.
            </p>

            {/* Classes */}
            {dayClasses.map((cls) => (
              <div
                key={cls.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Class: {cls.subject}
                  </p>
                  <p className="text-[11px] text-slate-500">{cls.location || 'TBA'}</p>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200">
                  {cls.startTime}–{cls.endTime}
                </span>
              </div>
            ))}

            {/* Planned & Completed Study Sessions */}
            {daySessions.map((sess: StudySession) => (
              <div
                key={sess.id}
                draggable={sess.status !== 'completed'}
                onDragStart={() => setDraggedSessionId(sess.id)}
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                  sess.status === 'completed'
                    ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20'
                    : 'border-[#6D28D9]/30 bg-purple-50/40 dark:bg-purple-950/20 cursor-grab'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {sess.subject} {sess.topic ? `— ${sess.topic}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {sess.scheduledTime} · {sess.durationMinutes} min · {sess.status}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {sess.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => void updateItem('studySessions', sess.id, { status: 'completed' })}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" /> Complete
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteItem('studySessions', sess.id)}
                    className="p-1 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {/* Available Free Gaps */}
            <div className="pt-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Available Free Time Windows
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {freeSlots.map((slot) => (
                  <div
                    key={slot.start}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => void handleDropIntoSlot(slot.start)}
                    className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs flex items-center justify-between hover:border-[#6D28D9] transition-colors"
                  >
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {slot.start} – {slot.end}
                    </span>
                    <span className="text-slate-500 tabular-nums">{slot.minutes}m free</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#6D28D9]" />
              Suggested Study Sessions
            </h3>
            {urgentTasks.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No urgent pending tasks. Use free slots for spaced repetition or ahead-of-time reading!
              </p>
            ) : (
              <div className="space-y-3">
                {urgentTasks.map((tk, idx) => {
                  const targetSlot = freeSlots[idx % Math.max(1, freeSlots.length)];
                  return (
                    <div
                      key={tk.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {tk.title}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {tk.subject || tk.category} · Priority: {tk.priority} · Due {tk.deadline || 'Soon'}
                      </p>
                      {targetSlot && (
                        <button
                          type="button"
                          onClick={() =>
                            void createItem('studySessions', {
                              subject: (tk.subject || tk.category).slice(0, 120),
                              topic: tk.title.slice(0, 180),
                              goal: `Complete ${tk.title}`.slice(0, 300),
                              durationMinutes: Math.min(60, targetSlot.minutes),
                              mode: 'focus',
                              status: 'planned',
                              date: selectedDate,
                              scheduledTime: targetSlot.start,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#1E3A8A] text-white text-[11px] font-semibold"
                        >
                          Schedule at {targetSlot.start} (Free Window)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {plannerMode === 'daily' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {daySessions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No study sessions scheduled for {selectedDate}.
            </div>
          ) : (
            daySessions.map((s) => (
              <div key={s.id} className="p-4 sm:px-6 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {s.subject} {s.topic ? `— ${s.topic}` : ''}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {s.scheduledTime} · {s.durationMinutes} min · {s.mode} · {s.status}
                  </p>
                  {s.goal && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{s.goal}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {s.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => void updateItem('studySessions', s.id, { status: 'completed' })}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Mark Complete
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteItem('studySessions', s.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {plannerMode === 'weekly' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
            All Planned & Completed Sessions ({studySessions.length})
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {[...studySessions]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 20)
              .map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {s.subject} {s.topic ? `· ${s.topic}` : ''}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {s.date} at {s.scheduledTime} · {s.durationMinutes} min · {s.mode}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      s.status === 'completed'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {s.status === 'completed' ? 'Completed' : 'Planned'}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};

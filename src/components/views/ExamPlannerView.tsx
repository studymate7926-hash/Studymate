import React, { useMemo, useState } from 'react';
import {
  Plus,
  GraduationCap,
  Trash2,
  Edit2,
  CheckCircle2,
  Circle,
  AlertTriangle,
  CalendarClock,
} from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import type { ExamChecklistEntry, ExaminationItem } from '../../types.ts';

export const ExamPlannerView: React.FC = () => {
  const {
    examinations,
    createItem,
    updateItem,
    deleteItem,
    addNotification,
    pushToast,
  } = useStudyMate();

  const [prepMode, setPrepMode] = useState(false);
  const [dailyAvailableHours, setDailyAvailableHours] = useState(3);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<ExaminationItem | null>(null);

  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [examDate, setExamDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [examTime, setExamTime] = useState('09:00');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [targetHours, setTargetHours] = useState(12);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [newChecklistInput, setNewChecklistInput] = useState<Record<string, string>>({});

  const todayStr = new Date().toISOString().slice(0, 10);

  const sortedExams = useMemo(
    () => [...examinations].sort((a, b) => a.examDate.localeCompare(b.examDate)),
    [examinations],
  );

  const upcomingExams = useMemo(
    () => sortedExams.filter((e) => e.examDate >= todayStr),
    [sortedExams, todayStr],
  );

  const daysUntil = (dateStr: string) =>
    Math.ceil(
      (new Date(`${dateStr}T00:00:00`).getTime() - new Date(`${todayStr}T00:00:00`).getTime()) /
        86400000,
    );

  // Exam Preparation Mode: auto-suggested realistic revision schedule
  const suggestedRevisionPlan = useMemo(() => {
    if (upcomingExams.length === 0) return [];
    const plan: Array<{ date: string; subject: string; examName: string; hours: number; focus: string }> = [];
    const maxHorizon = 14;
    for (let offset = 0; offset < maxHorizon; offset++) {
      const d = new Date(Date.now() + offset * 86400000);
      const ymd = d.toISOString().slice(0, 10);
      const active = upcomingExams.filter((ex) => ex.examDate > ymd);
      if (active.length === 0) break;

      // Weight by urgency (1 / days remaining) and incomplete checklist ratio
      const weights = active.map((ex) => {
        const dLeft = Math.max(1, daysUntil(ex.examDate) - offset);
        const totalItems = ex.checklistItems.length || 1;
        const doneItems = ex.checklistItems.filter((c) => c.done).length;
        const unfinishedFactor = 1 + (1 - doneItems / totalItems);
        return { ex, weight: (1 / dLeft) * unfinishedFactor };
      });
      const totalWeight = weights.reduce((s, w) => s + w.weight, 0);

      // Pick top 2 subjects for that day
      weights
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 2)
        .forEach((item, idx) => {
          const share = Math.max(0.5, Number(((item.weight / totalWeight) * dailyAvailableHours).toFixed(1)));
          const nextUnchecked = item.ex.checklistItems.find((c) => !c.done)?.label || 'Past-year paper practice & Active Recall';
          plan.push({
            date: ymd,
            subject: item.ex.subject,
            examName: item.ex.name,
            hours: idx === 0 ? Math.min(dailyAvailableHours, share) : Math.max(0.5, Number((dailyAvailableHours - Math.min(dailyAvailableHours, share)).toFixed(1))),
            focus: nextUnchecked,
          });
        });
    }
    return plan.filter((p) => p.hours > 0);
  }, [upcomingExams, dailyAvailableHours, todayStr]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setSubject('');
    setExamDate(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
    setExamTime('09:00');
    setLocation('');
    setNotes('');
    setTargetHours(12);
    setReminderEnabled(true);
    setShowModal(true);
  };

  const openEdit = (ex: ExaminationItem) => {
    setEditing(ex);
    setName(ex.name);
    setSubject(ex.subject);
    setExamDate(ex.examDate);
    setExamTime(ex.examTime);
    setLocation(ex.location);
    setNotes(ex.notes);
    setTargetHours(ex.targetHours);
    setReminderEnabled(ex.reminderEnabled);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !subject.trim()) return;
    const defaultChecklist: ExamChecklistEntry[] = [
      { id: 'c1', label: 'Review lecture notes & core formulas', done: false },
      { id: 'c2', label: 'Complete past-year practice questions', done: false },
      { id: 'c3', label: 'Final active recall mock review', done: false },
    ];

    const payload = {
      name: name.trim().slice(0, 180),
      subject: subject.trim().slice(0, 120),
      examDate,
      examTime: examTime.slice(0, 10),
      location: location.trim().slice(0, 140),
      notes: notes.trim().slice(0, 2000),
      targetHours: Math.max(0, Math.min(500, targetHours)),
      completedChecklistCount: editing
        ? editing.checklistItems.filter((c) => c.done).length
        : 0,
      checklistItems: editing ? editing.checklistItems : defaultChecklist,
      reminderEnabled,
    };

    if (editing) {
      await updateItem('examinations', editing.id, payload);
      pushToast('Exam Updated', `${payload.name} updated.`, 'success');
    } else {
      await createItem('examinations', payload);
      if (reminderEnabled) {
        await createItem('reminders', {
          title: `Exam: ${payload.name} (${payload.subject})`,
          description: `Location: ${payload.location || 'TBA'}. Remember to revise!`,
          dateTime: `${payload.examDate}T${payload.examTime || '09:00'}`,
          repeat: 'none',
          customIntervalDays: 1,
          remindBeforeMinutes: 1440,
          completed: false,
          sourceType: 'exam',
        });
        await addNotification(
          `Examination Scheduled: ${payload.subject}`,
          `${payload.name} on ${payload.examDate} at ${payload.examTime || '09:00'}.`,
          'exam',
        );
      }
      pushToast('Examination Added', `${payload.name} added with countdown & checklist.`, 'success');
    }
    setShowModal(false);
  };

  const toggleChecklistItem = async (exam: ExaminationItem, itemId: string) => {
    const nextItems = exam.checklistItems.map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c,
    );
    await updateItem('examinations', exam.id, {
      checklistItems: nextItems,
      completedChecklistCount: nextItems.filter((c) => c.done).length,
    });
  };

  const addChecklistItem = async (exam: ExaminationItem) => {
    const label = (newChecklistInput[exam.id] || '').trim();
    if (!label) return;
    const nextItems = [
      ...exam.checklistItems.slice(0, 49),
      { id: `chk-${Date.now()}`, label: label.slice(0, 140), done: false },
    ];
    await updateItem('examinations', exam.id, {
      checklistItems: nextItems,
      completedChecklistCount: nextItems.filter((c) => c.done).length,
    });
    setNewChecklistInput((prev) => ({ ...prev, [exam.id]: '' }));
  };

  const applyRevisionPlanToPlanner = async () => {
    const slice = suggestedRevisionPlan.slice(0, 6);
    await Promise.all(
      slice.map((item) =>
        createItem('studySessions', {
          subject: item.subject.slice(0, 120),
          topic: item.focus.slice(0, 180),
          goal: `Exam Prep: ${item.examName}`.slice(0, 300),
          durationMinutes: Math.max(30, Math.round(item.hours * 60)),
          mode: 'revision',
          status: 'planned',
          date: item.date,
          scheduledTime: '19:00',
        }),
      ),
    );
    pushToast('Revision Sessions Scheduled', `Added ${slice.length} revision blocks to Study Planner.`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setPrepMode(false)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              !prepMode
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Examinations ({sortedExams.length})
          </button>
          <button
            type="button"
            onClick={() => setPrepMode(true)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              prepMode
                ? 'bg-[#6D28D9] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Exam Preparation Mode
          </button>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Examination
        </button>
      </div>

      {prepMode ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Exam Preparation Mode
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Automatically prioritizes subjects closest to exam date with unfinished checklists and distributes daily revision targets.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2">
                Daily Revision Target (hrs):
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={dailyAvailableHours}
                  onChange={(e) => setDailyAvailableHours(Math.max(1, Number(e.target.value)))}
                  className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold tabular-nums"
                />
              </label>
              {suggestedRevisionPlan.length > 0 && (
                <button
                  type="button"
                  onClick={() => void applyRevisionPlanToPlanner()}
                  className="px-3.5 py-2 rounded-xl bg-[#6D28D9] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Save Schedule to Study Planner
                </button>
              )}
            </div>
          </div>

          {upcomingExams.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Add at least one upcoming examination to generate your smart revision timetable.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#6D28D9]" />
                Suggested 14-Day Revision Timetable
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {suggestedRevisionPlan.slice(0, 14).map((slot, idx) => (
                  <div key={`${slot.date}-${slot.subject}-${idx}`} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {slot.subject} <span className="text-xs font-normal text-slate-500">({slot.examName})</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Focus: {slot.focus}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0">
                      <span className="text-slate-600 dark:text-slate-300">{slot.date}</span>
                      <span className="font-semibold text-[#6D28D9] dark:text-purple-400">
                        {slot.hours}h
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : sortedExams.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
          <GraduationCap className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No examinations added yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Track exam dates, live countdowns, locations, and revision checklists here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {sortedExams.map((ex) => {
            const dLeft = daysUntil(ex.examDate);
            const totalItems = ex.checklistItems.length;
            const doneItems = ex.checklistItems.filter((c) => c.done).length;
            const pct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;
            const needsAttention = dLeft >= 0 && dLeft <= 7 && pct < 70;

            return (
              <div
                key={ex.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-[#1E3A8A] dark:text-sky-400">
                          {ex.subject}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {ex.examDate} {ex.examTime ? `at ${ex.examTime}` : ''}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">
                        {ex.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {ex.location || 'Location TBA'} · Target: {ex.targetHours}h
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`font-display text-lg font-bold tabular-nums ${
                          dLeft < 0
                            ? 'text-slate-400'
                            : dLeft <= 5
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-[#6D28D9] dark:text-purple-400'
                        }`}
                      >
                        {dLeft < 0 ? 'Completed' : dLeft === 0 ? 'Today' : `${dLeft}d left`}
                      </span>
                      <div className="flex items-center justify-end gap-1 mt-1">
                        <button
                          type="button"
                          onClick={() => openEdit(ex)}
                          className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteItem('examinations', ex.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {needsAttention && (
                    <div className="mt-3 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Needs attention: Exam is in {dLeft} days ({pct}% checklist complete).</span>
                    </div>
                  )}

                  {ex.notes && (
                    <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {ex.notes}
                    </p>
                  )}

                  {/* Checklist */}
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Revision Checklist
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {doneItems}/{totalItems} ({pct}%)
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {ex.checklistItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void toggleChecklistItem(ex, item.id)}
                          className="w-full flex items-center gap-2.5 text-left py-1 text-xs hover:text-[#1E3A8A] dark:hover:text-sky-300"
                        >
                          {item.done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className={item.done ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}>
                            {item.label}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="text"
                        value={newChecklistInput[ex.id] || ''}
                        onChange={(e) =>
                          setNewChecklistInput((prev) => ({ ...prev, [ex.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void addChecklistItem(ex);
                          }
                        }}
                        placeholder="Add topic to revise..."
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void addChecklistItem(ex)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-xs font-medium"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
              {editing ? 'Edit Examination' : 'Add Examination'}
            </h3>
            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Examination Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Final Examination"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Thermodynamics"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Exam Date
                  </label>
                  <input
                    type="date"
                    required
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Time
                  </label>
                  <input
                    type="time"
                    value={examTime}
                    onChange={(e) => setExamTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target Hours
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={targetHours}
                    onChange={(e) => setTargetHours(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Exam Location / Venue
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Main Examination Hall"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Syllabus / Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                />
                Automatically create examination reminder (1 day before)
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold"
                >
                  {editing ? 'Save Changes' : 'Add Examination'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

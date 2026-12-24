import React, { useMemo, useState } from 'react';
import { Plus, Edit2, Trash2, AlertTriangle, Clock } from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import type { TimetableItem } from '../../types.ts';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const COLORS = ['#1E3A8A', '#6D28D9', '#0284C7', '#0D9488', '#D97706', '#DC2626', '#4338CA'];

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export const TimetableView: React.FC = () => {
  const { timetables, profile, createItem, updateItem, deleteItem, pushToast } = useStudyMate();
  const [viewMode, setViewMode] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDay());

  const semesters = useMemo(() => {
    const set = new Set<string>([profile?.semester || 'Semester 1']);
    timetables.forEach((t) => set.add(t.semester));
    return Array.from(set);
  }, [timetables, profile?.semester]);

  const [semesterFilter, setSemesterFilter] = useState<string>(profile?.semester || 'Semester 1');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<TimetableItem | null>(null);

  const [subject, setSubject] = useState('');
  const [lecturer, setLecturer] = useState('');
  const [location, setLocation] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState<number>(new Date().getDay());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [color, setColor] = useState(COLORS[0]);
  const [semester, setSemester] = useState(profile?.semester || 'Semester 1');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      timetables
        .filter((t) => t.semester === semesterFilter)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [timetables, semesterFilter],
  );

  // Detect overlaps across filtered timetable
  const overlapIds = useMemo(() => {
    const bad = new Set<string>();
    for (let i = 0; i < filtered.length; i++) {
      for (let j = i + 1; j < filtered.length; j++) {
        const a = filtered[i];
        const b = filtered[j];
        if (a.dayOfWeek !== b.dayOfWeek) continue;
        const aStart = timeToMinutes(a.startTime);
        const aEnd = timeToMinutes(a.endTime);
        const bStart = timeToMinutes(b.startTime);
        const bEnd = timeToMinutes(b.endTime);
        if (aStart < bEnd && bStart < aEnd) {
          bad.add(a.id);
          bad.add(b.id);
        }
      }
    }
    return bad;
  }, [filtered]);

  const orderedDays = useMemo(() => {
    const startMon = (profile?.weekStart ?? 'monday') === 'monday';
    return startMon ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 0];
  }, [profile?.weekStart]);

  const uniqueOrderedDays = useMemo(() => Array.from(new Set(orderedDays)), [orderedDays]);

  const todayDay = new Date().getDay();
  const todaysClasses = filtered.filter((c) => c.dayOfWeek === todayDay);

  const openNew = (prefillDay?: number) => {
    setEditing(null);
    setSubject('');
    setLecturer('');
    setLocation('');
    setDayOfWeek(prefillDay ?? todayDay);
    setStartTime('09:00');
    setEndTime('10:30');
    setColor(COLORS[0]);
    setSemester(semesterFilter);
    setFormError(null);
    setShowForm(true);
  };

  const openEdit = (item: TimetableItem) => {
    setEditing(item);
    setSubject(item.subject);
    setLecturer(item.lecturer);
    setLocation(item.location);
    setDayOfWeek(item.dayOfWeek);
    setStartTime(item.startTime);
    setEndTime(item.endTime);
    setColor(item.color);
    setSemester(item.semester);
    setFormError(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!subject.trim()) {
      setFormError('Subject name is required.');
      return;
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setFormError('End time must be after start time.');
      return;
    }

    // Warn on overlap (still check & block or allow? Let's detect and warn clearly; user can adjust or save if intentional—actually blocking/informing clearly prevents accidental overlaps)
    const conflict = timetables.find(
      (t) =>
        t.id !== editing?.id &&
        t.semester === (semester.trim() || 'Semester 1') &&
        t.dayOfWeek === dayOfWeek &&
        timeToMinutes(startTime) < timeToMinutes(t.endTime) &&
        timeToMinutes(t.startTime) < timeToMinutes(endTime),
    );
    if (conflict) {
      setFormError(
        `Time conflict detected with "${conflict.subject}" (${conflict.startTime}–${conflict.endTime}). Adjust times to avoid overlapping classes.`,
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        subject: subject.trim().slice(0, 120),
        lecturer: lecturer.trim().slice(0, 120),
        location: location.trim().slice(0, 120),
        dayOfWeek,
        startTime,
        endTime,
        color,
        semester: (semester.trim() || 'Semester 1').slice(0, 60),
      };
      if (editing) {
        await updateItem('timetables', editing.id, payload);
        pushToast('Class Updated', `${payload.subject} saved.`, 'success');
      } else {
        await createItem('timetables', payload);
        pushToast('Class Added', `${payload.subject} added to timetable.`, 'success');
      }
      setSemesterFilter(payload.semester);
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'weekly'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Weekly View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'daily'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Daily View
            </button>
          </div>

          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            aria-label="Select semester schedule"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            {semesters.map((sem) => (
              <option key={sem} value={sem}>
                {sem}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => openNew()}
          className="px-4 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172E6E] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Class Schedule
        </button>
      </div>

      {/* Overlap Warning */}
      {overlapIds.size > 0 && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-center gap-3 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Overlapping class schedules detected in {semesterFilter}. Highlighted entries share overlapping time slots.
          </span>
        </div>
      )}

      {/* Today's Classes Strip */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#1E3A8A] dark:text-sky-400" />
            Today&apos;s Classes ({DAYS[todayDay]})
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {todaysClasses.length} classes
          </span>
        </div>
        {todaysClasses.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No classes scheduled today in {semesterFilter}.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {todaysClasses.map((cls) => (
              <div
                key={cls.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full mt-1 shrink-0"
                    style={{ backgroundColor: cls.color }}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {cls.subject}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {cls.lecturer || 'Lecturer'} · {cls.location || 'Room TBA'}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                  {cls.startTime}–{cls.endTime}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Weekly or Daily View */}
      {viewMode === 'weekly' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
          {uniqueOrderedDays.map((dayIdx) => {
            const dayItems = filtered.filter((c) => c.dayOfWeek === dayIdx);
            const isToday = dayIdx === todayDay;
            return (
              <div
                key={dayIdx}
                className={`rounded-2xl border p-4 flex flex-col min-h-[220px] ${
                  isToday
                    ? 'border-[#1E3A8A]/40 dark:border-sky-500/40 bg-sky-50/40 dark:bg-sky-950/15'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {DAYS[dayIdx]}
                  </span>
                  <button
                    type="button"
                    onClick={() => openNew(dayIdx)}
                    aria-label={`Add class on ${DAYS[dayIdx]}`}
                    className="p-1 rounded-md text-slate-400 hover:text-[#1E3A8A] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2.5 flex-1">
                  {dayItems.length === 0 ? (
                    <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">
                      Free day
                    </p>
                  ) : (
                    dayItems.map((cls) => {
                      const hasOverlap = overlapIds.has(cls.id);
                      return (
                        <div
                          key={cls.id}
                          className={`rounded-xl border p-3 bg-white dark:bg-slate-950/60 ${
                            hasOverlap
                              ? 'border-amber-400 dark:border-amber-700'
                              : 'border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: cls.color }}
                            />
                            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums mr-auto">
                              {cls.startTime}–{cls.endTime}
                            </span>
                            <button
                              type="button"
                              onClick={() => openEdit(cls)}
                              aria-label="Edit class"
                              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteItem('timetables', cls.id)}
                              aria-label="Delete class"
                              className="p-1 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                            {cls.subject}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                            {cls.location || 'TBA'} · {cls.lecturer || 'Instructor'}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-4 border-b border-slate-100 dark:border-slate-800">
            {uniqueOrderedDays.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDay(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedDay === d
                    ? 'bg-[#1E3A8A] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {DAYS[d]}
              </button>
            ))}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
            {filtered.filter((c) => c.dayOfWeek === selectedDay).length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No classes scheduled on {DAYS[selectedDay]}.
                </p>
                <button
                  type="button"
                  onClick={() => openNew(selectedDay)}
                  className="mt-3 px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold"
                >
                  Add Class on {DAYS[selectedDay]}
                </button>
              </div>
            ) : (
              filtered
                .filter((c) => c.dayOfWeek === selectedDay)
                .map((cls) => (
                  <div key={cls.id} className="py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className="w-3 h-10 rounded-full shrink-0"
                        style={{ backgroundColor: cls.color }}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {cls.subject}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {cls.lecturer || 'Lecturer TBA'} · {cls.location || 'Location TBA'} · {cls.semester}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                        {cls.startTime} – {cls.endTime}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEdit(cls)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteItem('timetables', cls.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
              {editing ? 'Edit Class Schedule' : 'Add Class Schedule'}
            </h3>
            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {formError}
              </div>
            )}
            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Subject Name
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Engineering Mathematics II"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Lecturer / Teacher
                  </label>
                  <input
                    type="text"
                    value={lecturer}
                    onChange={(e) => setLecturer(e.target.value)}
                    placeholder="Dr. Aiman"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Classroom Location
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Hall A-204"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Day
                  </label>
                  <select
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    {DAYS.map((d, idx) => (
                      <option key={d} value={idx}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    required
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
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Semester
                  </label>
                  <input
                    type="text"
                    required
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    placeholder="Semester 1"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Subject Color
                  </label>
                  <div className="flex items-center gap-2 pt-1.5">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        aria-label={`Select color ${c}`}
                        className={`w-6 h-6 rounded-full transition-transform ${
                          color === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-110' : ''
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

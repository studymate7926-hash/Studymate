import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import type { AttendanceStatus } from '../../types.ts';

export const AttendanceView: React.FC = () => {
  const { attendance, timetables, createItem, deleteItem, pushToast } = useStudyMate();
  const [subject, setSubject] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<AttendanceStatus>('Present');
  const [notes, setNotes] = useState('');
  const [monthFilter, setMonthFilter] = useState(() => new Date().toISOString().slice(0, 7));

  const knownSubjects = useMemo(
    () => Array.from(new Set([...timetables.map((t) => t.subject), ...attendance.map((a) => a.subject)])),
    [timetables, attendance],
  );

  const monthlyRecords = useMemo(
    () =>
      attendance
        .filter((a) => !monthFilter || a.date.startsWith(monthFilter))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [attendance, monthFilter],
  );

  const stats = useMemo(() => {
    const total = attendance.length;
    const present = attendance.filter((a) => a.status === 'Present').length;
    const late = attendance.filter((a) => a.status === 'Late').length;
    const absent = attendance.filter((a) => a.status === 'Absent').length;
    const pct = total > 0 ? Math.round(((present + late * 0.5) / total) * 100) : 100;

    const bySubject: Record<string, { present: number; late: number; absent: number; total: number }> = {};
    attendance.forEach((a) => {
      if (!bySubject[a.subject]) {
        bySubject[a.subject] = { present: 0, late: 0, absent: 0, total: 0 };
      }
      bySubject[a.subject].total++;
      if (a.status === 'Present') bySubject[a.subject].present++;
      else if (a.status === 'Late') bySubject[a.subject].late++;
      else bySubject[a.subject].absent++;
    });

    return { total, present, late, absent, pct, bySubject };
  }, [attendance]);

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    await createItem('attendance', {
      subject: subject.trim().slice(0, 120),
      date,
      status,
      notes: notes.trim().slice(0, 300),
    });
    setNotes('');
    pushToast('Attendance Recorded', `${subject.trim()} marked ${status}.`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500">Overall Attendance</p>
          <p className="font-display text-2xl font-bold text-[#1E3A8A] dark:text-sky-400 mt-1 tabular-nums">
            {stats.pct}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500">Present</p>
          <p className="font-display text-2xl font-bold text-emerald-600 mt-1 tabular-nums">
            {stats.present}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500">Late</p>
          <p className="font-display text-2xl font-bold text-amber-600 mt-1 tabular-nums">
            {stats.late}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500">Absent</p>
          <p className="font-display text-2xl font-bold text-red-600 mt-1 tabular-nums">
            {stats.absent}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Record Form */}
        <form
          onSubmit={(e) => void handleLog(e)}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3 h-fit"
        >
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Record Class Attendance
          </h2>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Subject
            </label>
            <input
              type="text"
              required
              list="attendance-subjects"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Engineering Mathematics II"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <datalist id="attendance-subjects">
              {knownSubjects.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Absent">Absent</option>
              </select>
            </div>
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes (e.g. Medical leave)"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Save Attendance
          </button>
        </form>

        {/* Subject Breakdown & Monthly History */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
              Subject Attendance Rates
            </h3>
            {Object.keys(stats.bySubject).length === 0 ? (
              <p className="text-xs text-slate-500">No attendance logged yet.</p>
            ) : (
              <div className="space-y-3">
                {Object.entries(stats.bySubject).map(([subj, info]) => {
                  const pct = Math.round(((info.present + info.late * 0.5) / info.total) * 100);
                  return (
                    <div key={subj} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200">{subj}</span>
                        <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                          {pct}% ({info.present}P / {info.late}L / {info.absent}A)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${pct >= 80 ? 'bg-emerald-600' : 'bg-amber-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Monthly Attendance History
              </h3>
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs tabular-nums"
              />
            </div>
            {monthlyRecords.length === 0 ? (
              <p className="text-xs text-slate-500">No records for {monthFilter}.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {monthlyRecords.map((rec) => (
                  <div key={rec.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{rec.subject}</p>
                      <p className="text-slate-500 tabular-nums">
                        {rec.date} {rec.notes ? `· ${rec.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-semibold ${
                          rec.status === 'Present'
                            ? 'text-emerald-600'
                            : rec.status === 'Late'
                              ? 'text-amber-600'
                              : 'text-red-600'
                        }`}
                      >
                        {rec.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => void deleteItem('attendance', rec.id)}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  Bell,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlarmClock,
  Info,
  Volume2,
  VolumeX,
  Play,
} from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import { toLocalDateTimeInput, type AlertTone } from '../../lib/sound.ts';
import type { ReminderItem, RepeatType } from '../../types.ts';

const LEAD_OPTIONS = [
  { label: 'At scheduled time', value: 0 },
  { label: '5 minutes before', value: 5 },
  { label: '15 minutes before', value: 15 },
  { label: '30 minutes before', value: 30 },
  { label: '1 hour before', value: 60 },
  { label: '1 day before', value: 1440 },
];

export const RemindersView: React.FC = () => {
  const {
    reminders,
    profile,
    createItem,
    updateItem,
    deleteItem,
    pushToast,
    soundEnabled,
    toggleSound,
    soundTone,
    changeSoundTone,
    testSound,
  } = useStudyMate();
  const [filter, setFilter] = useState<'active' | 'completed'>('active');
  const [permState, setPermState] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<ReminderItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateTime, setDateTime] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 3600000)),
  );
  const [repeat, setRepeat] = useState<RepeatType>('none');
  const [customIntervalDays, setCustomIntervalDays] = useState<number>(3);
  const [remindBeforeMinutes, setRemindBeforeMinutes] = useState<number>(
    profile?.defaultReminderMinutes ?? 15,
  );

  const list = useMemo(
    () =>
      reminders
        .filter((r) => (filter === 'active' ? !r.completed : r.completed))
        .sort((a, b) => a.dateTime.localeCompare(b.dateTime)),
    [reminders, filter],
  );

  const requestNotifPermission = async () => {
    if (typeof Notification === 'undefined') {
      setPermState('unsupported');
      return;
    }
    const res = await Notification.requestPermission();
    setPermState(res);
    if (res === 'granted') {
      void testSound('reminder');
      new Notification('StudyMate Notifications Enabled', {
        body: 'You will receive browser and sound alerts for due reminders while StudyMate is open.',
      });
    }
  };

  const handleTestSound = async () => {
    const ok = await testSound('reminder');
    if (ok) {
      pushToast('Sound Alert Active', 'Reminder chime played successfully.', 'success');
    } else {
      pushToast('Audio Blocked', 'Click anywhere on the page to allow browser audio playback.', 'warning');
    }
  };

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setDateTime(toLocalDateTimeInput(new Date(Date.now() + 3600000)));
    setRepeat('none');
    setCustomIntervalDays(3);
    setRemindBeforeMinutes(profile?.defaultReminderMinutes ?? 15);
    setShowModal(true);
  };

  const openEdit = (rem: ReminderItem) => {
    setEditing(rem);
    setTitle(rem.title);
    setDescription(rem.description);
    setDateTime(rem.dateTime);
    setRepeat(rem.repeat);
    setCustomIntervalDays(rem.customIntervalDays || 3);
    setRemindBeforeMinutes(rem.remindBeforeMinutes);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    // Unlock audio on user submit gesture
    if (soundEnabled) {
      void testSound('test');
    }
    const payload: Record<string, unknown> = {
      title: title.trim().slice(0, 180),
      description: description.trim().slice(0, 1000),
      dateTime,
      repeat,
      customIntervalDays: Math.max(1, Math.min(365, customIntervalDays)),
      remindBeforeMinutes,
      completed: editing ? editing.completed : false,
    };
    if (editing) {
      payload.snoozedUntil = '';
      await updateItem('reminders', editing.id, payload);
      pushToast('Reminder Updated', `${payload.title} saved.`, 'success');
    } else {
      await createItem('reminders', payload);
      pushToast('Reminder Scheduled', `${payload.title} scheduled with sound alert.`, 'success');
    }
    setShowModal(false);
  };

  const handleSnooze = async (rem: ReminderItem, mins: number) => {
    const localIso = toLocalDateTimeInput(new Date(Date.now() + mins * 60000));
    await updateItem('reminders', rem.id, { snoozedUntil: localIso });
    pushToast('Reminder Snoozed', `Snoozed for ${mins} minutes (${localIso.replace('T', ' ')}).`, 'info');
  };

  const handleComplete = async (rem: ReminderItem) => {
    await updateItem('reminders', rem.id, { completed: true });
    if (rem.repeat !== 'none') {
      const base = new Date(rem.dateTime);
      if (!Number.isNaN(base.getTime())) {
        if (rem.repeat === 'daily') base.setDate(base.getDate() + 1);
        else if (rem.repeat === 'weekly') base.setDate(base.getDate() + 7);
        else if (rem.repeat === 'monthly') base.setMonth(base.getMonth() + 1);
        else if (rem.repeat === 'custom') base.setDate(base.getDate() + (rem.customIntervalDays || 1));
        const nextDt = toLocalDateTimeInput(base);
        await createItem('reminders', {
          title: rem.title,
          description: rem.description,
          dateTime: nextDt,
          repeat: rem.repeat,
          customIntervalDays: rem.customIntervalDays || 1,
          remindBeforeMinutes: rem.remindBeforeMinutes,
          completed: false,
          sourceType: rem.sourceType || 'recurring',
        });
        pushToast('Recurring Reminder Scheduled', `Next occurrence set for ${nextDt.replace('T', ' ')}.`, 'success');
        return;
      }
    }
    pushToast('Reminder Completed', rem.title, 'success');
  };

  const nowLocal = toLocalDateTimeInput(new Date());

  return (
    <div className="space-y-6">
      {/* Sound & Browser Permission Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-[#1E3A8A] dark:text-sky-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Sound & Browser Alert Status:{' '}
                <span className="capitalize text-[#6D28D9] dark:text-purple-400">
                  {soundEnabled ? 'Sound On' : 'Muted'} · Browser {permState}
                </span>
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                Reminders, Tasks, and Calendar events play an audible chime and show alerts while StudyMate is open. Local device time is used automatically.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {permState !== 'granted' && permState !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void requestNotifPermission()}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Enable Browser Alerts
              </button>
            )}
            <button
              type="button"
              onClick={openNew}
              className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New Reminder
            </button>
          </div>
        </div>

        {/* Sound Controls Row */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={toggleSound}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                soundEnabled
                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {soundEnabled ? 'Sound Alerts On' : 'Sound Alerts Muted'}
            </button>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>Tone:</span>
              <select
                value={soundTone}
                onChange={(e) => changeSoundTone(e.target.value as AlertTone)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-white"
              >
                <option value="chime">Bright Chime</option>
                <option value="bell">Classic Bell</option>
                <option value="gentle">Gentle Tone</option>
              </select>
            </label>
          </div>

          <button
            type="button"
            onClick={() => void handleTestSound()}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#1E3A8A] dark:text-sky-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Test Sound
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setFilter('active')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
            filter === 'active'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Active ({reminders.filter((r) => !r.completed).length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('completed')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
            filter === 'completed'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Completed ({reminders.filter((r) => r.completed).length})
        </button>
      </div>

      {/* Reminders List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {list.length === 0 ? (
          <div className="p-10 text-center">
            <Bell className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No {filter} reminders
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Create custom reminders with recurring schedules and sound alerts.
            </p>
          </div>
        ) : (
          list.map((rem) => {
            const effectiveTime = rem.snoozedUntil || rem.dateTime;
            const isPastDue = !rem.completed && effectiveTime <= nowLocal;
            return (
              <div key={rem.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${rem.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                    {rem.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {rem.dateTime.replace('T', ' ')} ·{' '}
                    {rem.remindBeforeMinutes === 0
                      ? 'Alert at exact time'
                      : `Alert ${rem.remindBeforeMinutes}m before`}{' '}
                    · Repeat: {rem.repeat === 'custom' ? `Every ${rem.customIntervalDays}d` : rem.repeat}
                    {rem.snoozedUntil ? ` · Snoozed until ${rem.snoozedUntil.replace('T', ' ')}` : ''}
                    {isPastDue ? ' · Due now' : ''}
                  </p>
                  {rem.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{rem.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {!rem.completed && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSnooze(rem, 5)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                      >
                        <AlarmClock className="w-3.5 h-3.5" /> 5m
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSnooze(rem, 15)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                      >
                        <AlarmClock className="w-3.5 h-3.5" /> 15m
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleComplete(rem)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Done
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(rem)}
                    aria-label="Edit reminder"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteItem('reminders', rem.id)}
                    aria-label="Delete reminder"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
              {editing ? 'Edit Reminder' : 'Create Reminder'}
            </h3>
            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Submit Physics Lab Worksheet"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Date & Time (Local)
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={dateTime}
                    onChange={(e) => setDateTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Sound Alert Timing
                  </label>
                  <select
                    value={remindBeforeMinutes}
                    onChange={(e) => setRemindBeforeMinutes(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    {LEAD_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Repetition
                  </label>
                  <select
                    value={repeat}
                    onChange={(e) => setRepeat(e.target.value as RepeatType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="none">One-time</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="custom">Custom interval</option>
                  </select>
                </div>
                {repeat === 'custom' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Repeat Every (Days)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={customIntervalDays}
                      onChange={(e) => setCustomIntervalDays(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                    />
                  </div>
                )}
              </div>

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
                  {editing ? 'Save Changes' : 'Create Reminder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

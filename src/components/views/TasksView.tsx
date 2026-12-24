import React, { useMemo, useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Circle,
  Edit2,
  Trash2,
  Link2,
  Search,
  ExternalLink,
  Volume2,
  VolumeX,
  Play,
} from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import { toLocalDateInput, toLocalDateTimeInput } from '../../lib/sound.ts';
import type { TaskCategory, TaskItem, TaskPriority } from '../../types.ts';

const TASK_CATEGORIES: TaskCategory[] = [
  'Homework',
  'Assignments',
  'Group Projects',
  'Reports',
  'Practical Work',
  'Personal Tasks',
];

const PRIORITY_WEIGHT: Record<TaskPriority, number> = { High: 3, Medium: 2, Low: 1 };

export const TasksView: React.FC = () => {
  const {
    tasks,
    profile,
    createItem,
    updateItem,
    deleteItem,
    pushToast,
    soundEnabled,
    toggleSound,
    testSound,
  } = useStudyMate();

  const [tab, setTab] = useState<'pending' | 'completed' | 'overdue' | 'upcoming'>('pending');
  const [categoryFilter, setCategoryFilter] = useState<'All' | TaskCategory>('All');
  const [sortBy, setSortBy] = useState<'deadline' | 'priority'>('deadline');
  const [search, setSearch] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Assignments');
  const [subject, setSubject] = useState('');
  const [deadline, setDeadline] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 24 * 3600000)),
  );
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [resourceLink, setResourceLink] = useState('');
  const [remindBeforeMins, setRemindBeforeMins] = useState<number>(
    profile?.defaultReminderMinutes ?? 15,
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayStr = toLocalDateInput(new Date());
  const nowLocalStr = toLocalDateTimeInput(new Date());
  const in7DaysStr = toLocalDateInput(new Date(Date.now() + 7 * 86400000));

  const isTaskOverdue = (t: TaskItem) => {
    if (t.completed || !t.deadline) return false;
    if (t.deadline.includes('T')) return t.deadline < nowLocalStr;
    return t.deadline < todayStr;
  };

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        const dDate = t.deadline ? t.deadline.slice(0, 10) : '';
        if (tab === 'pending' && t.completed) return false;
        if (tab === 'completed' && !t.completed) return false;
        if (tab === 'overdue' && !isTaskOverdue(t)) return false;
        if (tab === 'upcoming' && (t.completed || !dDate || dDate < todayStr || dDate > in7DaysStr))
          return false;
        if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          if (
            !t.title.toLowerCase().includes(q) &&
            !t.subject.toLowerCase().includes(q) &&
            !t.description.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') {
          return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        }
        return (a.deadline || '9999-12-31').localeCompare(b.deadline || '9999-12-31');
      });
  }, [tasks, tab, categoryFilter, search, sortBy, todayStr, nowLocalStr, in7DaysStr]);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory('Assignments');
    setSubject('');
    setDeadline(toLocalDateTimeInput(new Date(Date.now() + 2 * 3600000)));
    setPriority('Medium');
    setResourceLink('');
    setRemindBeforeMins(profile?.defaultReminderMinutes ?? 15);
    setErrorMsg(null);
    setShowModal(true);
  };

  const openEdit = (task: TaskItem) => {
    setEditing(task);
    setTitle(task.title);
    setDescription(task.description);
    setCategory(task.category);
    setSubject(task.subject);
    setDeadline(
      task.deadline
        ? task.deadline.includes('T')
          ? task.deadline
          : `${task.deadline}T09:00`
        : toLocalDateTimeInput(new Date(Date.now() + 2 * 3600000)),
    );
    setPriority(task.priority);
    setResourceLink(
      task.attachmentName && task.attachmentName.startsWith('http') ? task.attachmentName : '',
    );
    setRemindBeforeMins(-1);
    setErrorMsg(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Task title is required.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      if (soundEnabled) {
        void testSound('test');
      }
      const cleanLink = resourceLink.trim();
      let finalDesc = description.trim();
      const payload: Record<string, unknown> = {
        title: title.trim().slice(0, 180),
        description: finalDesc.slice(0, 2000),
        category,
        subject: subject.trim().slice(0, 120),
        deadline: deadline.slice(0, 30),
        priority,
        completed: editing ? editing.completed : false,
      };
      if (cleanLink) {
        if (cleanLink.length <= 180) {
          payload.attachmentName = cleanLink;
        } else {
          finalDesc = `${finalDesc}\nResource: ${cleanLink}`.trim();
          payload.description = finalDesc.slice(0, 2000);
          payload.attachmentName = `${cleanLink.slice(0, 175)}...`;
        }
      }

      if (editing) {
        await updateItem('tasks', editing.id, payload);
        pushToast('Task Updated', `${payload.title} saved.`, 'success');
      } else {
        await createItem('tasks', payload);
        if (remindBeforeMins >= 0 && deadline) {
          const dt = deadline.includes('T') ? deadline : `${deadline}T09:00`;
          await createItem('reminders', {
            title: `Task Due: ${String(payload.title).slice(0, 160)}`,
            description: `${category}${subject.trim() ? ` · ${subject.trim()}` : ''}`,
            dateTime: dt,
            repeat: 'none',
            customIntervalDays: 1,
            remindBeforeMinutes: remindBeforeMins,
            completed: false,
            sourceType: 'task',
          });
        }
        pushToast('Task Added', `${payload.title} added with sound reminder.`, 'success');
      }
      setShowModal(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestTaskSound = async () => {
    const ok = await testSound('task');
    if (ok) {
      pushToast('Task Sound Tested', 'Task reminder chime played.', 'success');
    } else {
      pushToast('Audio Blocked', 'Interact with the page first to allow sound alerts.', 'warning');
    }
  };

  const counts = {
    pending: tasks.filter((t) => !t.completed).length,
    completed: tasks.filter((t) => t.completed).length,
    overdue: tasks.filter((t) => isTaskOverdue(t)).length,
    upcoming: tasks.filter((t) => {
      const dDate = t.deadline ? t.deadline.slice(0, 10) : '';
      return !t.completed && Boolean(dDate) && dDate >= todayStr && dDate <= in7DaysStr;
    }).length,
  };

  return (
    <div className="space-y-6">
      {/* Sound Reminder Status Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-white">
            Task Sound Reminders:
          </span>{' '}
          Incomplete tasks with deadlines automatically play a sound alert{' '}
          <span className="font-semibold text-[#1E3A8A] dark:text-sky-400">
            {profile?.defaultReminderMinutes ?? 15}m before
          </span>{' '}
          due time (or at your custom task reminder lead time).
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleSound}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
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
            onClick={() => void handleTestTaskSound()}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#1E3A8A] dark:text-sky-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Test Task Sound
          </button>
        </div>
      </div>

      {/* Top Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'pending', label: `Pending (${counts.pending})` },
              { id: 'upcoming', label: `Upcoming (${counts.upcoming})` },
              { id: 'overdue', label: `Overdue (${counts.overdue})` },
              { id: 'completed', label: `Completed (${counts.completed})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Task
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by title or subject..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </div>
        <div className="sm:col-span-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | TaskCategory)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          >
            <option value="All">All Categories</option>
            {TASK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'deadline' | 'priority')}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          >
            <option value="deadline">Sort by Deadline</option>
            <option value="priority">Sort by Priority</option>
          </select>
        </div>
      </div>

      {/* Task List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {filteredTasks.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No tasks match this view
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Add homework, assignments, group projects, or personal tasks to track deadlines with sound reminders.
            </p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const overdue = isTaskOverdue(task);
            return (
              <div key={task.id} className="p-4 sm:px-6 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => void updateItem('tasks', task.id, { completed: !task.completed })}
                    aria-label={`Toggle completion for ${task.title}`}
                    className="mt-0.5 text-slate-400 hover:text-emerald-600 transition-colors shrink-0"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold ${
                        task.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      <span>{task.category}</span>
                      {task.subject && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{task.subject}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          task.priority === 'High'
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : task.priority === 'Medium'
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : 'text-slate-500'
                        }
                      >
                        {task.priority} Priority
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`tabular-nums ${overdue ? 'text-red-600 font-semibold' : ''}`}>
                        {overdue
                          ? `Overdue (${task.deadline.replace('T', ' ')})`
                          : `Due ${task.deadline ? task.deadline.replace('T', ' ') : 'None'}`}
                      </span>
                    </div>
                    {task.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2">
                        {task.description}
                      </p>
                    )}
                    {task.attachmentName && task.attachmentName.startsWith('http') && (
                      <a
                        href={task.attachmentName}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A8A] dark:text-sky-400 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Resource Link
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(task)}
                    aria-label="Edit task"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteItem('tasks', task.id)}
                    aria-label="Delete task"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800"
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
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
              {editing ? 'Edit Task' : 'New Task / Assignment'}
            </h3>
            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}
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
                  placeholder="e.g. Circuit Analysis Lab Report"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TaskCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    {TASK_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Electrical Fundamentals"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Deadline (Date & Time)
                  </label>
                  <input
                    type="datetime-local"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>

              {!editing && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Extra Sound Reminder Lead Time
                  </label>
                  <select
                    value={remindBeforeMins}
                    onChange={(e) => setRemindBeforeMins(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value={-1}>Use default task alert only ({profile?.defaultReminderMinutes ?? 15}m before)</option>
                    <option value={0}>At exact due time</option>
                    <option value={5}>5 minutes before</option>
                    <option value={15}>15 minutes before</option>
                    <option value={30}>30 minutes before</option>
                    <option value={60}>1 hour before</option>
                    <option value={1440}>1 day before</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Supporting Resource Link (Google Drive / URL, optional)
                </label>
                <div className="relative">
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="url"
                    value={resourceLink}
                    onChange={(e) => setResourceLink(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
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
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

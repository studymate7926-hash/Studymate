import React, { useState } from 'react';
import { Bell, CheckCheck, Trash2, X, Check } from 'lucide-react';
import { useStudyMate } from '../context/StudyMateContext.tsx';
import type { NotificationCategory } from '../types.ts';

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: 'all' | NotificationCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'class', label: 'Classes' },
  { id: 'assignment', label: 'Tasks' },
  { id: 'exam', label: 'Exams' },
  { id: 'study', label: 'Study' },
  { id: 'reminder', label: 'Reminders' },
  { id: 'habit', label: 'Habits' },
  { id: 'revision', label: 'Revision' },
];

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({ open, onClose }) => {
  const { notifications, updateItem, deleteItem, setActiveSection } = useStudyMate();
  const [filter, setFilter] = useState<'all' | NotificationCategory>('all');

  if (!open) return null;

  const filtered =
    filter === 'all'
      ? notifications
      : notifications.filter((n) => n.category === filter);

  const markAllRead = async () => {
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(unread.map((n) => updateItem('notifications', n.id, { read: true }, false)));
  };

  const clearRead = async () => {
    const readItems = notifications.filter((n) => n.read);
    await Promise.all(readItems.map((n) => deleteItem('notifications', n.id)));
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full border-l border-slate-200 dark:border-slate-800 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-[#1E3A8A] dark:text-sky-400" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Notification Center
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilter(c.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                filter === c.id
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="flex items-center gap-1.5 text-[#1E3A8A] dark:text-sky-400 font-medium hover:underline"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </button>
          <button
            type="button"
            onClick={() => void clearRead()}
            className="flex items-center gap-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 font-medium"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear read
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No notifications yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Class alerts, task deadlines, exam reminders, and study prompts appear here.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setActiveSection('settings');
                }}
                className="mt-4 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Notification Preferences
              </button>
            </div>
          ) : (
            filtered.map((n) => (
              <div
                key={n.id}
                className={`px-5 py-3.5 transition-colors ${
                  n.read ? 'bg-transparent' : 'bg-sky-50/70 dark:bg-sky-950/25'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-0.5">
                      <span className="capitalize font-medium text-[#6D28D9] dark:text-purple-400">
                        {n.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{n.read ? 'Read' : 'Unread'}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {n.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {n.message}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => void updateItem('notifications', n.id, { read: true }, false)}
                        title="Mark as read"
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteItem('notifications', n.id)}
                      title="Delete notification"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

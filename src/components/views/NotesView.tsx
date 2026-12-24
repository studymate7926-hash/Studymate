import React, { useMemo, useState } from 'react';
import { Plus, Search, Pin, Star, Trash2, Edit2, Link2, ExternalLink } from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import type { NoteItem } from '../../types.ts';

export const NotesView: React.FC = () => {
  const { notes, createItem, updateItem, deleteItem, pushToast } = useStudyMate();

  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [showEditor, setShowEditor] = useState(false);
  const [editing, setEditing] = useState<NoteItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [resourceLink, setResourceLink] = useState('');
  const [saving, setSaving] = useState(false);

  const subjects = useMemo(
    () => ['All', ...Array.from(new Set(notes.map((n) => n.subject).filter(Boolean)))],
    [notes],
  );

  const filtered = useMemo(() => {
    return notes
      .filter((n) => {
        if (subjectFilter !== 'All' && n.subject !== subjectFilter) return false;
        if (onlyFavorites && !n.favorite) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          if (
            !n.title.toLowerCase().includes(q) &&
            !n.description.toLowerCase().includes(q) &&
            !n.content.toLowerCase().includes(q) &&
            !n.subject.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [notes, subjectFilter, onlyFavorites, search]);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setSubject('');
    setContent('');
    setResourceLink('');
    setShowEditor(true);
  };

  const openEdit = (note: NoteItem) => {
    setEditing(note);
    setTitle(note.title);
    setDescription(note.description);
    setSubject(note.subject);
    setContent(note.content);
    setResourceLink(
      note.attachmentName && note.attachmentName.startsWith('http') ? note.attachmentName : '',
    );
    setShowEditor(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const cleanLink = resourceLink.trim();
      let finalContent = content;
      const payload: Record<string, unknown> = {
        title: title.trim().slice(0, 180),
        description: description.trim().slice(0, 400),
        content: finalContent.slice(0, 20000),
        subject: (subject.trim() || 'General').slice(0, 120),
        pinned: editing ? editing.pinned : false,
        favorite: editing ? editing.favorite : false,
      };

      if (cleanLink) {
        if (cleanLink.length <= 180) {
          payload.attachmentName = cleanLink;
        } else if (!finalContent.includes(cleanLink)) {
          finalContent = `${finalContent}\n\nResource: ${cleanLink}`.trim();
          payload.content = finalContent.slice(0, 20000);
          payload.attachmentName = `${cleanLink.slice(0, 175)}...`;
        }
      }

      if (editing) {
        await updateItem('notes', editing.id, payload);
        pushToast('Note Updated', `${payload.title} saved.`, 'success');
      } else {
        await createItem('notes', payload);
        pushToast('Note Created', `${payload.title} saved to notebook.`, 'success');
      }
      setShowEditor(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setOnlyFavorites((f) => !f)}
            className={`px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 ${
              onlyFavorites
                ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Star className="w-3.5 h-3.5" /> Favorites
          </button>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Note
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No notes found
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Create lecture notes, link external PDFs or Google Drive docs, and pin key study guides.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((n) => (
            <div
              key={n.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-[#6D28D9] dark:text-purple-400 truncate">
                    {n.subject || 'General'} {n.pinned ? '· Pinned' : ''}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void updateItem('notes', n.id, { pinned: !n.pinned })}
                      title="Pin note"
                      className={`p-1 rounded ${n.pinned ? 'text-[#1E3A8A] dark:text-sky-400' : 'text-slate-400'}`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateItem('notes', n.id, { favorite: !n.favorite })}
                      title="Favorite note"
                      className={`p-1 rounded ${n.favorite ? 'text-amber-500' : 'text-slate-400'}`}
                    >
                      <Star className={`w-3.5 h-3.5 ${n.favorite ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>
                </div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-1">
                  {n.title}
                </h3>
                {n.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{n.description}</p>
                )}
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-2.5 whitespace-pre-wrap line-clamp-4 leading-relaxed">
                  {n.content}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                {n.attachmentName && n.attachmentName.startsWith('http') ? (
                  <a
                    href={n.attachmentName}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-[#1E3A8A] dark:text-sky-400 inline-flex items-center gap-1 truncate hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Open Resource Link</span>
                  </a>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(n)}
                    aria-label="Edit note"
                    className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteItem('notes', n.id)}
                    aria-label="Delete note"
                    className="p-1.5 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Editor Modal */}
      {showEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
              {editing ? 'Edit Note' : 'Create Note'}
            </h3>
            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Physics"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Short Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Note Content
                </label>
                <textarea
                  rows={7}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  External PDF / Google Drive Link (optional)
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
                  onClick={() => setShowEditor(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold"
                >
                  {saving ? 'Saving...' : 'Save Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

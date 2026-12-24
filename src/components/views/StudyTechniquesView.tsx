import React, { useEffect, useMemo, useState } from 'react';
import {
  Star,
  Play,
  Pause,
  RotateCcw,
  Plus,
  Eye,
  EyeOff,
  CheckCircle2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import type { TechniqueKey } from '../../types.ts';

interface TechniqueMeta {
  key: TechniqueKey;
  title: string;
  summary: string;
  howTo: string[];
}

const TECHNIQUES: TechniqueMeta[] = [
  {
    key: 'pomodoro',
    title: 'A. Pomodoro Technique',
    summary: 'Study 25 minutes, rest 5 minutes, take a longer 15-min break after 4 cycles.',
    howTo: ['Pick one clear task', 'Focus 25 minutes without distractions', 'Rest 5 minutes; after 4 cycles rest 15–30 minutes'],
  },
  {
    key: 'active_recall',
    title: 'B. Active Recall',
    summary: 'Retrieve answers from memory without peeking, then grade accuracy.',
    howTo: ['Turn notes into direct questions', 'Hide answers and attempt from memory', 'Track missed items for re-testing'],
  },
  {
    key: 'spaced_repetition',
    title: 'C. Spaced Repetition',
    summary: 'Review topics at expanding intervals (1d → 3d → 7d → 14d → 30d).',
    howTo: ['Add a topic after first lecture', 'Review on scheduled interval', 'Schedule automatic reminders as intervals grow'],
  },
  {
    key: 'feynman',
    title: 'D. Feynman Technique',
    summary: 'Explain a concept in plain, simple words and pinpoint gaps.',
    howTo: ['Select a topic', 'Explain it as if teaching a beginner', 'Identify difficult gaps and refine'],
  },
  {
    key: 'mind_mapping',
    title: 'E. Mind Mapping',
    summary: 'Connect main topics and subtopics visually to see big-picture links.',
    howTo: ['Place central topic in middle', 'Branch subtopics outward', 'Link related ideas visually'],
  },
  {
    key: 'cornell',
    title: 'F. Cornell Note-Taking',
    summary: 'Structured 3-zone notes: Keywords & Questions, Main Notes, Summary.',
    howTo: ['Record main notes on the right', 'Write cue keywords/questions on the left', 'Summarize key takeaway at bottom'],
  },
  {
    key: 'sq3r',
    title: 'G. SQ3R Method',
    summary: 'Survey, Question, Read, Recite, and Review textbook chapters deeply.',
    howTo: ['Survey headings first', 'Turn headings into Questions', 'Read actively, Recite in own words, Review'],
  },
  {
    key: 'blurting',
    title: 'H. Blurting Method',
    summary: 'Write down everything remembered, then compare against original notes.',
    howTo: ['Pick a topic & close notes', 'Write everything you recall', 'Compare with source notes & fill missing gaps'],
  },
  {
    key: 'interleaving',
    title: 'I. Interleaving Technique',
    summary: 'Mix different subjects or problem types in one session to sharpen discrimination.',
    howTo: ['Select 2–3 subjects or problem types', 'Rotate questions rather than blocking one type', 'Track mixed-practice accuracy'],
  },
];

export const StudyTechniquesView: React.FC = () => {
  const { studyTechniques, examinations, quizzes, createItem, updateItem, pushToast } =
    useStudyMate();

  const [activeTech, setActiveTech] = useState<TechniqueKey>('pomodoro');

  // Smart Study Recommendation inputs
  const [recSubject, setRecSubject] = useState('Mathematics');
  const [recGoal, setRecGoal] = useState('Master problem solving & exam prep');
  const [recMinutes, setRecMinutes] = useState(45);
  const [recDifficult, setRecDifficult] = useState('');

  const getProgress = (key: TechniqueKey) =>
    studyTechniques.find((t) => t.techniqueKey === key);

  const saveTechniqueUpdate = async (
    key: TechniqueKey,
    patch: {
      isFavorite?: boolean;
      incrementSession?: boolean;
      newEntry?: Record<string, unknown>;
      removeEntryId?: string;
    },
  ) => {
    const existing = getProgress(key);
    if (!existing) {
      await createItem(
        'studyTechniques',
        {
          techniqueKey: key,
          isFavorite: patch.isFavorite ?? false,
          sessionsCompleted: patch.incrementSession ? 1 : 0,
          savedEntries: patch.newEntry ? [patch.newEntry] : [],
        },
        key,
      );
      return;
    }

    const nextEntries = patch.removeEntryId
      ? existing.savedEntries.filter((e) => e.id !== patch.removeEntryId)
      : patch.newEntry
        ? [patch.newEntry, ...existing.savedEntries].slice(0, 95)
        : existing.savedEntries;

    if (patch.isFavorite !== undefined) {
      await updateItem('studyTechniques', existing.id, { isFavorite: patch.isFavorite });
    } else if (patch.newEntry || patch.removeEntryId) {
      await updateItem('studyTechniques', existing.id, {
        savedEntries: nextEntries,
        sessionsCompleted: existing.sessionsCompleted + (patch.incrementSession ? 1 : 0),
      });
    } else if (patch.incrementSession) {
      await updateItem('studyTechniques', existing.id, {
        sessionsCompleted: existing.sessionsCompleted + 1,
      });
    }
  };

  // Smart recommendation logic
  const recommendations = useMemo(() => {
    const subj = recSubject.toLowerCase();
    const upcomingCount = examinations.filter((e) => e.examDate >= new Date().toISOString().slice(0, 10)).length;
    const avgQuiz =
      quizzes.length > 0
        ? Math.round(
            (quizzes.reduce((s, q) => s + q.score / Math.max(1, q.totalQuestions), 0) /
              quizzes.length) *
              100,
          )
        : null;

    const picks: Array<{ key: TechniqueKey; reason: string }> = [];
    if (subj.includes('math')) {
      picks.push({ key: 'active_recall', reason: 'Mathematics requires solving unseen problems from memory.' });
      picks.push({ key: 'interleaving', reason: 'Mixing problem types builds theorem selection skill.' });
    } else if (subj.includes('engineer') || subj.includes('mechanic') || subj.includes('electr')) {
      picks.push({ key: 'mind_mapping', reason: 'Visualizes system relationships across engineering fundamentals.' });
      picks.push({ key: 'interleaving', reason: 'Mixes numerical derivations and circuit/mechanics problems.' });
    } else if (subj.includes('science') || subj.includes('phys') || subj.includes('chem') || subj.includes('bio')) {
      picks.push({ key: 'spaced_repetition', reason: 'Locks scientific laws & terminology into long-term memory.' });
      picks.push({ key: 'feynman', reason: 'Verifies deep conceptual understanding beyond memorization.' });
    } else {
      picks.push({ key: 'cornell', reason: 'Structures theory lectures into cues and crisp summaries.' });
      picks.push({ key: 'active_recall', reason: 'Tests retention immediately after reading.' });
    }

    if (upcomingCount > 0 || recGoal.toLowerCase().includes('exam')) {
      picks.push({ key: 'pomodoro', reason: `Sustains focus across ${recMinutes}m blocks with ${upcomingCount} upcoming exam(s).` });
    }
    if (avgQuiz !== null && avgQuiz < 70) {
      picks.push({ key: 'blurting', reason: `Your recent quiz average is ${avgQuiz}% — Blurting rapidly exposes missing facts.` });
    } else if (recDifficult.trim()) {
      picks.push({ key: 'feynman', reason: `Breaks down difficult topic "${recDifficult.trim()}" into plain language.` });
    }
    return picks.slice(0, 3);
  }, [recSubject, recGoal, recMinutes, recDifficult, examinations, quizzes]);

  // --- Tool A: Pomodoro ---
  const [pomSec, setPomSec] = useState(25 * 60);
  const [pomRunning, setPomRunning] = useState(false);
  const [pomMode, setPomMode] = useState<'work' | 'short' | 'long'>('work');
  const [pomCycle, setPomCycle] = useState(0);

  useEffect(() => {
    if (!pomRunning) return;
    const t = window.setInterval(() => {
      setPomSec((s) => {
        if (s <= 1) {
          setPomRunning(false);
          if (pomMode === 'work') {
            const next = pomCycle + 1;
            setPomCycle(next);
            void saveTechniqueUpdate('pomodoro', { incrementSession: true });
            pushToast('Pomodoro Cycle Done', `Completed cycle ${next}.`, 'success');
            if (next % 4 === 0) {
              setPomMode('long');
              return 15 * 60;
            }
            setPomMode('short');
            return 5 * 60;
          }
          setPomMode('work');
          return 25 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [pomRunning, pomMode, pomCycle]);

  // --- Tool B: Active Recall ---
  const [arQ, setArQ] = useState('');
  const [arA, setArA] = useState('');
  const [arRevealed, setArRevealed] = useState<Record<string, boolean>>({});
  const [arScore, setArScore] = useState({ correct: 0, total: 0 });

  // --- Tool C: Spaced Repetition ---
  const [srTopic, setSrTopic] = useState('');
  const [srSubject, setSrSubject] = useState('');

  // --- Tool D: Feynman ---
  const [feyTopic, setFeyTopic] = useState('');
  const [feyExplain, setFeyExplain] = useState('');
  const [feyGaps, setFeyGaps] = useState('');

  // --- Tool E: Mind Mapping ---
  const [mmNodes, setMmNodes] = useState<Array<{ id: string; label: string; x: number; y: number; parentId?: string }>>([
    { id: 'root', label: 'Main Topic', x: 260, y: 150 },
    { id: 'n1', label: 'Key Concept A', x: 100, y: 70, parentId: 'root' },
    { id: 'n2', label: 'Key Concept B', x: 420, y: 70, parentId: 'root' },
  ]);
  const [mmNewLabel, setMmNewLabel] = useState('');
  const [mmParentId, setMmParentId] = useState('root');
  const [mmTitle, setMmTitle] = useState('Chapter Mind Map');

  // --- Tool F: Cornell ---
  const [cTitle, setCTitle] = useState('');
  const [cCues, setCCues] = useState('');
  const [cNotes, setCNotes] = useState('');
  const [cSummary, setCSummary] = useState('');

  // --- Tool G: SQ3R ---
  const [sqTopic, setSqTopic] = useState('');
  const [sqSurvey, setSqSurvey] = useState('');
  const [sqQuestion, setSqQuestion] = useState('');
  const [sqRead, setSqRead] = useState('');
  const [sqRecite, setSqRecite] = useState('');
  const [sqReview, setSqReview] = useState('');

  // --- Tool H: Blurting ---
  const [blTopic, setBlTopic] = useState('');
  const [blOriginal, setBlOriginal] = useState('');
  const [blRecalled, setBlRecalled] = useState('');
  const [blMissing, setBlMissing] = useState('');

  // --- Tool I: Interleaving ---
  const [intSubjA, setIntSubjA] = useState('Mathematics');
  const [intSubjB, setIntSubjB] = useState('Physics');
  const [intScore, setIntScore] = useState(80);

  const currentMeta = TECHNIQUES.find((t) => t.key === activeTech)!;
  const currentProg = getProgress(activeTech);

  return (
    <div className="space-y-6">
      {/* Smart Study Recommendation Engine */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-4 h-4 text-[#6D28D9]" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Smart Study Recommendation
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-5">
          <input
            type="text"
            value={recSubject}
            onChange={(e) => setRecSubject(e.target.value)}
            placeholder="Subject (e.g. Mathematics)"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <input
            type="text"
            value={recGoal}
            onChange={(e) => setRecGoal(e.target.value)}
            placeholder="Study Goal"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <input
            type="number"
            min={15}
            max={240}
            value={recMinutes}
            onChange={(e) => setRecMinutes(Number(e.target.value))}
            placeholder="Available minutes"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs tabular-nums"
          />
          <input
            type="text"
            value={recDifficult}
            onChange={(e) => setRecDifficult(e.target.value)}
            placeholder="Difficult topic (optional)"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {recommendations.map((rec) => {
            const meta = TECHNIQUES.find((t) => t.key === rec.key)!;
            return (
              <div
                key={rec.key}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-semibold text-[#1E3A8A] dark:text-sky-300">
                    {meta.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{rec.reason}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTech(rec.key)}
                  className="text-xs font-semibold text-[#6D28D9] dark:text-purple-400 hover:underline text-left"
                >
                  Open {meta.title.split('. ')[1]} Tool →
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Technique Selector Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {TECHNIQUES.map((t) => {
          const prog = getProgress(t.key);
          const isSelected = activeTech === t.key;
          return (
            <div
              key={t.key}
              onClick={() => setActiveTech(t.key)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setActiveTech(t.key);
              }}
              className={`rounded-2xl border p-4 cursor-pointer transition-colors flex flex-col justify-between ${
                isSelected
                  ? 'border-[#6D28D9] bg-purple-50/40 dark:bg-purple-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t.title}
                </h3>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void saveTechniqueUpdate(t.key, { isFavorite: !prog?.isFavorite });
                  }}
                  aria-label={`Favorite ${t.title}`}
                  className="p-1 text-slate-400 hover:text-amber-500"
                >
                  <Star
                    className={`w-4 h-4 ${prog?.isFavorite ? 'fill-amber-400 text-amber-400' : ''}`}
                  />
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">{t.summary}</p>
              <p className="text-[11px] font-mono text-slate-500 mt-3 tabular-nums">
                {prog?.sessionsCompleted || 0} sessions · {prog?.savedEntries.length || 0} saved
              </p>
            </div>
          );
        })}
      </div>

      {/* Active Interactive Technique Workspace */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {currentMeta.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Steps: {currentMeta.howTo.join(' · ')}
            </p>
          </div>
          <span className="text-xs font-mono text-[#6D28D9] dark:text-purple-400 tabular-nums shrink-0">
            Completed: {currentProg?.sessionsCompleted || 0}
          </span>
        </div>

        {/* A. Pomodoro */}
        {activeTech === 'pomodoro' && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                {pomMode === 'work' ? 'Focus Block (25m)' : pomMode === 'short' ? 'Short Break (5m)' : 'Long Break (15m)'}
              </p>
              <p className="font-mono text-5xl font-bold text-[#1E3A8A] dark:text-white tabular-nums mt-1">
                {String(Math.floor(pomSec / 60)).padStart(2, '0')}:{String(pomSec % 60).padStart(2, '0')}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">Cycle {pomCycle % 4} of 4</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPomRunning((r) => !r)}
                className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                {pomRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {pomRunning ? 'Pause' : 'Start Cycle'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPomRunning(false);
                  setPomMode('work');
                  setPomSec(25 * 60);
                }}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* B. Active Recall */}
        {activeTech === 'active_recall' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={arQ}
                onChange={(e) => setArQ(e.target.value)}
                placeholder="Question from your study notes..."
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={arA}
                  onChange={(e) => setArA(e.target.value)}
                  placeholder="Expected answer..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!arQ.trim() || !arA.trim()) return;
                    void saveTechniqueUpdate('active_recall', {
                      newEntry: { id: `ar-${Date.now()}`, question: arQ.trim(), answer: arA.trim() },
                    });
                    setArQ('');
                    setArA('');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold shrink-0"
                >
                  Add
                </button>
              </div>
            </div>
            <p className="text-xs font-mono text-slate-500 tabular-nums">
              Session Score: {arScore.correct}/{arScore.total} correct
            </p>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(currentProg?.savedEntries || []).map((entry) => {
                const id = String(entry.id);
                const shown = Boolean(arRevealed[id]);
                return (
                  <div key={id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {String(entry.question)}
                      </p>
                      {shown && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">
                          Answer: {String(entry.answer)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setArRevealed((p) => ({ ...p, [id]: !p[id] }))}
                        className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1"
                      >
                        {shown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        {shown ? 'Hide' : 'Reveal'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setArScore((s) => ({ correct: s.correct + 1, total: s.total + 1 }));
                          void saveTechniqueUpdate('active_recall', { incrementSession: true });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Got It
                      </button>
                      <button
                        type="button"
                        onClick={() => setArScore((s) => ({ ...s, total: s.total + 1 }))}
                        className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                      >
                        Review Again
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveTechniqueUpdate('active_recall', { removeEntryId: id })}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* C. Spaced Repetition */}
        {activeTech === 'spaced_repetition' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={srSubject}
                onChange={(e) => setSrSubject(e.target.value)}
                placeholder="Subject"
                className="sm:w-48 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <input
                type="text"
                value={srTopic}
                onChange={(e) => setSrTopic(e.target.value)}
                placeholder="Topic to schedule for spaced intervals..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!srTopic.trim()) return;
                  const nextDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
                  await saveTechniqueUpdate('spaced_repetition', {
                    newEntry: {
                      id: `sr-${Date.now()}`,
                      subject: srSubject.trim() || 'General',
                      topic: srTopic.trim(),
                      intervalDays: 1,
                      nextReview: nextDate,
                    },
                  });
                  await createItem('reminders', {
                    title: `Spaced Review: ${srTopic.trim()}`,
                    description: `Interval 1d review (${srSubject.trim() || 'General'})`,
                    dateTime: `${nextDate}T18:00`,
                    repeat: 'none',
                    customIntervalDays: 1,
                    remindBeforeMinutes: 30,
                    completed: false,
                    sourceType: 'spaced_repetition',
                  });
                  setSrTopic('');
                  pushToast('Spaced Review Scheduled', `Next review reminder set for ${nextDate}.`, 'success');
                }}
                className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold shrink-0"
              >
                Schedule Topic
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(currentProg?.savedEntries || []).map((e) => {
                const id = String(e.id);
                const curInt = Number(e.intervalDays || 1);
                const nextInt = curInt === 1 ? 3 : curInt === 3 ? 7 : curInt === 7 ? 14 : 30;
                return (
                  <div key={id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {String(e.topic)}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {String(e.subject)} · Current interval: {curInt}d · Next review: {String(e.nextReview)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const nextDate = new Date(Date.now() + nextInt * 86400000).toISOString().slice(0, 10);
                          await saveTechniqueUpdate('spaced_repetition', { removeEntryId: id });
                          await saveTechniqueUpdate('spaced_repetition', {
                            incrementSession: true,
                            newEntry: {
                              id,
                              subject: e.subject,
                              topic: e.topic,
                              intervalDays: nextInt,
                              nextReview: nextDate,
                            },
                          });
                          pushToast('Interval Expanded', `Next review moved to ${nextDate} (${nextInt}d).`, 'success');
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Reviewed → {nextInt}d
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveTechniqueUpdate('spaced_repetition', { removeEntryId: id })}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* D. Feynman */}
        {activeTech === 'feynman' && (
          <div className="space-y-3">
            <input
              type="text"
              value={feyTopic}
              onChange={(e) => setFeyTopic(e.target.value)}
              placeholder="Concept / Topic name"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <textarea
              rows={3}
              value={feyExplain}
              onChange={(e) => setFeyExplain(e.target.value)}
              placeholder="Explain it in simple, jargon-free language as if teaching a friend..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <input
              type="text"
              value={feyGaps}
              onChange={(e) => setFeyGaps(e.target.value)}
              placeholder="Difficult concepts / gaps discovered while explaining..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!feyTopic.trim() || !feyExplain.trim()) return;
                void saveTechniqueUpdate('feynman', {
                  incrementSession: true,
                  newEntry: {
                    id: `fey-${Date.now()}`,
                    topic: feyTopic.trim(),
                    explanation: feyExplain.trim(),
                    gaps: feyGaps.trim(),
                  },
                });
                setFeyTopic('');
                setFeyExplain('');
                setFeyGaps('');
                pushToast('Feynman Note Saved', 'Explanation logged.', 'success');
              }}
              className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold"
            >
              Save Feynman Explanation
            </button>
            <div className="space-y-2 pt-2">
              {(currentProg?.savedEntries || []).map((e) => (
                <div key={String(e.id)} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="flex justify-between">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{String(e.topic)}</p>
                    <button
                      type="button"
                      onClick={() => void saveTechniqueUpdate('feynman', { removeEntryId: String(e.id) })}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{String(e.explanation)}</p>
                  {e.gaps ? <p className="text-[11px] text-amber-600 mt-1">Gaps: {String(e.gaps)}</p> : null}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* E. Mind Mapping */}
        {activeTech === 'mind_mapping' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={mmTitle}
                onChange={(e) => setMmTitle(e.target.value)}
                placeholder="Mind Map Title"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
              />
              <select
                value={mmParentId}
                onChange={(e) => setMmParentId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                {mmNodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    Connect to: {n.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={mmNewLabel}
                onChange={(e) => setMmNewLabel(e.target.value)}
                placeholder="New subtopic..."
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!mmNewLabel.trim()) return;
                  const parent = mmNodes.find((n) => n.id === mmParentId) || mmNodes[0];
                  const angle = (mmNodes.length * 1.1) % (Math.PI * 2);
                  setMmNodes((prev) => [
                    ...prev,
                    {
                      id: `node-${Date.now()}`,
                      label: mmNewLabel.trim().slice(0, 40),
                      x: Math.max(60, Math.min(480, Math.round(parent.x + Math.cos(angle) * 130))),
                      y: Math.max(35, Math.min(265, Math.round(parent.y + Math.sin(angle) * 90))),
                      parentId: parent.id,
                    },
                  ]);
                  setMmNewLabel('');
                }}
                className="px-3.5 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Node
              </button>
              <button
                type="button"
                onClick={() => {
                  void saveTechniqueUpdate('mind_mapping', {
                    incrementSession: true,
                    newEntry: { id: `mm-${Date.now()}`, title: mmTitle, nodes: mmNodes },
                  });
                  pushToast('Mind Map Saved', `${mmTitle} saved to your workspace.`, 'success');
                }}
                className="px-3.5 py-2 rounded-xl bg-[#6D28D9] text-white text-xs font-semibold"
              >
                Save Map
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-x-auto">
              <svg viewBox="0 0 560 300" className="w-full min-w-[460px] h-72">
                {mmNodes.map((n) => {
                  if (!n.parentId) return null;
                  const p = mmNodes.find((x) => x.id === n.parentId);
                  if (!p) return null;
                  return (
                    <line
                      key={`edge-${n.id}`}
                      x1={p.x}
                      y1={p.y}
                      x2={n.x}
                      y2={n.y}
                      stroke="#94A3B8"
                      strokeWidth="2"
                    />
                  );
                })}
                {mmNodes.map((n) => (
                  <g key={n.id}>
                    <rect
                      x={n.x - 56}
                      y={n.y - 16}
                      width="112"
                      height="32"
                      rx="10"
                      fill={n.id === 'root' ? '#1E3A8A' : '#6D28D9'}
                    />
                    <text
                      x={n.x}
                      y={n.y + 4}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="11"
                      fontWeight="600"
                    >
                      {n.label.slice(0, 16)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {(currentProg?.savedEntries || []).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {(currentProg?.savedEntries || []).map((m) => (
                  <button
                    key={String(m.id)}
                    type="button"
                    onClick={() => {
                      setMmTitle(String(m.title));
                      setMmNodes(m.nodes as typeof mmNodes);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Load: {String(m.title)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* F. Cornell Notes */}
        {activeTech === 'cornell' && (
          <div className="space-y-3">
            <input
              type="text"
              value={cTitle}
              onChange={(e) => setCTitle(e.target.value)}
              placeholder="Lecture / Chapter Title"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            />
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <textarea
                rows={6}
                value={cCues}
                onChange={(e) => setCCues(e.target.value)}
                placeholder="Keywords & Questions (Cue Column)"
                className="md:col-span-4 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <textarea
                rows={6}
                value={cNotes}
                onChange={(e) => setCNotes(e.target.value)}
                placeholder="Main Notes..."
                className="md:col-span-8 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={cSummary}
              onChange={(e) => setCSummary(e.target.value)}
              placeholder="Summary (2–3 concise sentences capturing the essence)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!cTitle.trim()) return;
                void saveTechniqueUpdate('cornell', {
                  incrementSession: true,
                  newEntry: {
                    id: `cor-${Date.now()}`,
                    title: cTitle.trim(),
                    cues: cCues,
                    notes: cNotes,
                    summary: cSummary,
                  },
                });
                setCTitle('');
                setCCues('');
                setCNotes('');
                setCSummary('');
                pushToast('Cornell Note Saved', 'Added to Cornell archive.', 'success');
              }}
              className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold"
            >
              Save Cornell Sheet
            </button>
          </div>
        )}

        {/* G. SQ3R */}
        {activeTech === 'sq3r' && (
          <div className="space-y-3">
            <input
              type="text"
              value={sqTopic}
              onChange={(e) => setSqTopic(e.target.value)}
              placeholder="Chapter / Reading Topic"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea rows={2} value={sqSurvey} onChange={(e) => setSqSurvey(e.target.value)} placeholder="1. Survey (Headings, diagrams, bold terms)" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs" />
              <textarea rows={2} value={sqQuestion} onChange={(e) => setSqQuestion(e.target.value)} placeholder="2. Question (What do I need to answer?)" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs" />
              <textarea rows={2} value={sqRead} onChange={(e) => setSqRead(e.target.value)} placeholder="3. Read (Key findings while reading)" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs" />
              <textarea rows={2} value={sqRecite} onChange={(e) => setSqRecite(e.target.value)} placeholder="4. Recite (Restate answers in own words)" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs" />
            </div>
            <textarea rows={2} value={sqReview} onChange={(e) => setSqReview(e.target.value)} placeholder="5. Review (Final verification & retention check)" className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs" />
            <button
              type="button"
              onClick={() => {
                if (!sqTopic.trim()) return;
                void saveTechniqueUpdate('sq3r', {
                  incrementSession: true,
                  newEntry: {
                    id: `sq-${Date.now()}`,
                    topic: sqTopic.trim(),
                    survey: sqSurvey,
                    question: sqQuestion,
                    read: sqRead,
                    recite: sqRecite,
                    review: sqReview,
                  },
                });
                setSqTopic('');
                setSqSurvey('');
                setSqQuestion('');
                setSqRead('');
                setSqRecite('');
                setSqReview('');
                pushToast('SQ3R Complete', 'Reading guide saved.', 'success');
              }}
              className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold"
            >
              Save SQ3R Session
            </button>
          </div>
        )}

        {/* H. Blurting */}
        {activeTech === 'blurting' && (
          <div className="space-y-3">
            <input
              type="text"
              value={blTopic}
              onChange={(e) => setBlTopic(e.target.value)}
              placeholder="Topic for Blurting recall test"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <textarea
                rows={5}
                value={blRecalled}
                onChange={(e) => setBlRecalled(e.target.value)}
                placeholder="Write EVERYTHING you remember without looking at notes..."
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <textarea
                rows={5}
                value={blOriginal}
                onChange={(e) => setBlOriginal(e.target.value)}
                placeholder="Paste original notes here to compare side-by-side..."
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
            </div>
            <input
              type="text"
              value={blMissing}
              onChange={(e) => setBlMissing(e.target.value)}
              placeholder="Missing points / information identified after comparing..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!blTopic.trim()) return;
                void saveTechniqueUpdate('blurting', {
                  incrementSession: true,
                  newEntry: {
                    id: `bl-${Date.now()}`,
                    topic: blTopic.trim(),
                    recalled: blRecalled,
                    missing: blMissing,
                  },
                });
                setBlTopic('');
                setBlRecalled('');
                setBlOriginal('');
                setBlMissing('');
                pushToast('Blurting Session Logged', 'Missing gaps saved for review.', 'success');
              }}
              className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold"
            >
              Save Blurting Comparison
            </button>
          </div>
        )}

        {/* I. Interleaving */}
        {activeTech === 'interleaving' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={intSubjA}
                onChange={(e) => setIntSubjA(e.target.value)}
                placeholder="Subject / Question Type A"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <input
                type="text"
                value={intSubjB}
                onChange={(e) => setIntSubjB(e.target.value)}
                placeholder="Subject / Question Type B"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={intScore}
                onChange={(e) => setIntScore(Number(e.target.value))}
                placeholder="Accuracy %"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                void saveTechniqueUpdate('interleaving', {
                  incrementSession: true,
                  newEntry: {
                    id: `int-${Date.now()}`,
                    mix: `${intSubjA} + ${intSubjB}`,
                    accuracy: intScore,
                    date: new Date().toISOString().slice(0, 10),
                  },
                });
                pushToast('Interleaving Session Logged', `Mixed practice (${intScore}%) recorded.`, 'success');
              }}
              className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Record Mixed Practice Session
            </button>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(currentProg?.savedEntries || []).map((e) => (
                <div key={String(e.id)} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {String(e.mix)}
                  </span>
                  <span className="font-mono text-[#6D28D9] dark:text-purple-400 tabular-nums">
                    {String(e.accuracy)}% · {String(e.date)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

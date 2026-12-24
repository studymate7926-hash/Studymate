import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Shuffle,
  Plus,
  Trash2,
  ExternalLink,
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  Link2,
  Search,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import { FORMULA_LIBRARY, STARTER_QUIZ_BANK, type StarterQuizQuestion } from '../../lib/formulas.ts';
import type { FlashcardDifficulty } from '../../types.ts';

type ResourceTab = 'flashcards' | 'practice' | 'formulas' | 'materials' | 'platforms' | 'focus';

const EXTERNAL_PLATFORMS = [
  { name: 'Khan Academy', desc: 'Free world-class lessons in math, science, and computing.', url: 'https://www.khanacademy.org' },
  { name: 'Coursera', desc: 'University courses and specializations from top institutions.', url: 'https://www.coursera.org' },
  { name: 'edX', desc: 'Open university courses in engineering, science, and humanities.', url: 'https://www.edx.org' },
  { name: 'Quizlet', desc: 'Flashcard sets and collaborative study games.', url: 'https://quizlet.com' },
  { name: 'Google Scholar', desc: 'Search scholarly papers, theses, and academic citations.', url: 'https://scholar.google.com' },
  { name: 'Wolfram Alpha', desc: 'Computational engine for calculus, algebra, physics, and chemistry.', url: 'https://www.wolframalpha.com' },
  { name: 'MIT OpenCourseWare (YouTube)', desc: 'Full university lecture series from MIT.', url: 'https://www.youtube.com/@mitocw' },
  { name: '3Blue1Brown (YouTube)', desc: 'Visual mathematics explanations for linear algebra and calculus.', url: 'https://www.youtube.com/@3blue1brown' },
  { name: 'CrashCourse (YouTube)', desc: 'Concise visual courses on physics, chemistry, biology, and history.', url: 'https://www.youtube.com/@crashcourse' },
];

export const LearningResourcesView: React.FC = () => {
  const {
    flashcards,
    quizzes,
    notes,
    createItem,
    updateItem,
    deleteItem,
    pushToast,
  } = useStudyMate();

  const [tab, setTab] = useState<ResourceTab>('flashcards');

  // --- A. Flashcards ---
  const [fcSubjectFilter, setFcSubjectFilter] = useState('All');
  const [fcFront, setFcFront] = useState('');
  const [fcBack, setFcBack] = useState('');
  const [fcSubject, setFcSubject] = useState('');
  const [deckIdx, setDeckIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);

  const fcSubjects = useMemo(
    () => ['All', ...Array.from(new Set(flashcards.map((f) => f.subject)))],
    [flashcards],
  );

  const activeDeck = useMemo(() => {
    const base =
      fcSubjectFilter === 'All'
        ? flashcards
        : flashcards.filter((f) => f.subject === fcSubjectFilter);
    if (!shuffledOrder) return base;
    const map = new Map(base.map((c) => [c.id, c]));
    const ordered = shuffledOrder.map((id) => map.get(id)).filter(Boolean) as typeof base;
    const remaining = base.filter((c) => !shuffledOrder.includes(c.id));
    return [...ordered, ...remaining];
  }, [flashcards, fcSubjectFilter, shuffledOrder]);

  const currentCard = activeDeck[deckIdx % Math.max(1, activeDeck.length)];

  const handleRateCard = async (difficulty: FlashcardDifficulty) => {
    if (!currentCard) return;
    const days = difficulty === 'Easy' ? 7 : difficulty === 'Medium' ? 3 : 1;
    const nextDate = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
    await updateItem('flashcards', currentCard.id, {
      difficulty,
      reviewCount: currentCard.reviewCount + 1,
      nextReviewDate: nextDate,
    });
    setFlipped(false);
    setDeckIdx((i) => (i + 1) % Math.max(1, activeDeck.length));
  };

  // --- B. Practice Questions ---
  const [customQuestions, setCustomQuestions] = useState<StarterQuizQuestion[]>([]);
  const [quizSubject, setQuizSubject] = useState('All');
  const [quizIdx, setQuizIdx] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [submittedQ, setSubmittedQ] = useState(false);
  const [quizScore, setQuizScore] = useState({ correct: 0, attempted: 0 });
  const [newQPrompt, setNewQPrompt] = useState('');
  const [newQType, setNewQType] = useState<'mcq' | 'tf' | 'short'>('tf');
  const [newQCorrect, setNewQCorrect] = useState('True');
  const [newQExplain, setNewQExplain] = useState('');

  const allQuestions = useMemo(() => {
    const combined = [...STARTER_QUIZ_BANK, ...customQuestions];
    return quizSubject === 'All'
      ? combined
      : combined.filter((q) => q.subject === quizSubject);
  }, [customQuestions, quizSubject]);

  const activeQ = allQuestions[quizIdx % Math.max(1, allQuestions.length)];

  const handleAnswerSubmit = async () => {
    if (!activeQ || submittedQ || !userAnswer.trim()) return;
    setSubmittedQ(true);
    const isRight = userAnswer.trim().toLowerCase() === activeQ.correctAnswer.trim().toLowerCase();
    const nextScore = {
      correct: quizScore.correct + (isRight ? 1 : 0),
      attempted: quizScore.attempted + 1,
    };
    setQuizScore(nextScore);

    if (quizIdx + 1 >= allQuestions.length) {
      await createItem('quizzes', {
        title: `${quizSubject === 'All' ? 'Mixed' : quizSubject} Practice Set`,
        subject: activeQ.subject,
        score: nextScore.correct,
        totalQuestions: nextScore.attempted,
      });
      pushToast('Quiz Score Saved', `Recorded ${nextScore.correct}/${nextScore.attempted}.`, 'success');
    }
  };

  // --- C. Formula Library ---
  const [formulaCat, setFormulaCat] = useState<string>('All');
  const [formulaSearch, setFormulaSearch] = useState('');
  const formulaCategories = [
    'All',
    'Mathematics',
    'Physics',
    'Engineering Fundamentals',
    'Electrical Fundamentals',
    'Mechanics',
    'Materials Science',
  ];
  const filteredFormulas = FORMULA_LIBRARY.filter((f) => {
    if (formulaCat !== 'All' && f.category !== formulaCat) return false;
    if (
      formulaSearch.trim() &&
      !f.name.toLowerCase().includes(formulaSearch.toLowerCase()) &&
      !f.formula.toLowerCase().includes(formulaSearch.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  // --- D. Digital Study Materials (External Links & Bookmarks) ---
  const [matSearch, setMatSearch] = useState('');
  const [matTitle, setMatTitle] = useState('');
  const [matSubject, setMatSubject] = useState('');
  const [matUrl, setMatUrl] = useState('');
  const [savingMat, setSavingMat] = useState(false);

  const materials = useMemo(
    () =>
      notes.filter((n) => {
        if (!n.attachmentName || !n.attachmentName.startsWith('http')) return false;
        if (
          matSearch.trim() &&
          !n.title.toLowerCase().includes(matSearch.toLowerCase()) &&
          !n.subject.toLowerCase().includes(matSearch.toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [notes, matSearch],
  );

  const handleSaveMaterialLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = matUrl.trim();
    if (!cleanUrl) return;
    setSavingMat(true);
    try {
      await createItem('notes', {
        title: (matTitle.trim() || cleanUrl).slice(0, 180),
        description: 'Linked external study material',
        content: `Study material link: ${cleanUrl}`,
        subject: (matSubject.trim() || 'General').slice(0, 120),
        pinned: false,
        favorite: false,
        attachmentName: cleanUrl.slice(0, 180),
      });
      setMatTitle('');
      setMatUrl('');
      pushToast('Material Saved', 'Study material link added to your library.', 'success');
    } catch (err) {
      pushToast('Save Error', err instanceof Error ? err.message : 'Failed to save link.', 'warning');
    } finally {
      setSavingMat(false);
    }
  };

  // --- F. Focus Resources (Timer + Real Web Audio Ambient Sound) ---
  const [focusSeconds, setFocusSeconds] = useState(45 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);
  const [ambientType, setAmbientType] = useState<'rain' | 'brown' | 'drone'>('brown');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioStopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!focusRunning) return;
    const t = window.setInterval(() => {
      setFocusSeconds((s) => {
        if (s <= 1) {
          setFocusRunning(false);
          void createItem('studySessions', {
            subject: 'Deep Focus Resource',
            topic: 'Distraction-free focus block',
            goal: 'Sustained concentration',
            durationMinutes: 45,
            mode: 'focus',
            status: 'completed',
            date: new Date().toISOString().slice(0, 10),
            scheduledTime: new Date().toTimeString().slice(0, 5),
          });
          pushToast('Focus Session Complete', '45 minutes logged.', 'success');
          return 45 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [focusRunning, createItem, pushToast]);

  const stopAmbient = () => {
    audioStopRef.current?.();
    audioStopRef.current = null;
    setAmbientOn(false);
  };

  const startAmbient = (kind: 'rain' | 'brown' | 'drone') => {
    stopAmbient();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = audioCtxRef.current || new AudioCtx();
    audioCtxRef.current = ctx;
    if (ctx.state === 'suspended') void ctx.resume();

    const gain = ctx.createGain();
    gain.gain.value = 0.08;
    gain.connect(ctx.destination);

    if (kind === 'drone') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.value = 220;
      osc2.frequency.value = 224;
      osc1.connect(gain);
      osc2.connect(gain);
      osc1.start();
      osc2.start();
      audioStopRef.current = () => {
        osc1.stop();
        osc2.stop();
        gain.disconnect();
      };
    } else {
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (kind === 'brown') {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 2.5;
        } else {
          data[i] = white * 0.4;
        }
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = kind === 'rain' ? 1400 : 420;
      noise.connect(filter);
      filter.connect(gain);
      noise.start();
      audioStopRef.current = () => {
        noise.stop();
        filter.disconnect();
        gain.disconnect();
      };
    }
    setAmbientOn(true);
  };

  useEffect(() => () => stopAmbient(), []);

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl overflow-x-auto">
        {(
          [
            { id: 'flashcards', label: 'Flashcards' },
            { id: 'practice', label: 'Practice Questions' },
            { id: 'formulas', label: 'Formula Library' },
            { id: 'materials', label: 'Digital Materials' },
            { id: 'platforms', label: 'Learning Platforms' },
            { id: 'focus', label: 'Focus Resources' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === t.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* A. Flashcards */}
      {tab === 'flashcards' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  value={fcSubjectFilter}
                  onChange={(e) => {
                    setFcSubjectFilter(e.target.value);
                    setDeckIdx(0);
                    setFlipped(false);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium"
                >
                  {fcSubjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const ids = activeDeck.map((c) => c.id).sort(() => Math.random() - 0.5);
                    setShuffledOrder(ids);
                    setDeckIdx(0);
                    setFlipped(false);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Shuffle
                </button>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {activeDeck.length > 0 ? `${(deckIdx % activeDeck.length) + 1} / ${activeDeck.length}` : '0 / 0'}
              </span>
            </div>

            {currentCard ? (
              <>
                <div
                  onClick={() => setFlipped((f) => !f)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setFlipped((f) => !f);
                  }}
                  className="min-h-[220px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-6 flex flex-col items-center justify-center text-center cursor-pointer select-none"
                >
                  <p className="text-[11px] font-semibold text-[#6D28D9] dark:text-purple-400 mb-2">
                    {currentCard.subject} · {currentCard.difficulty} · {flipped ? 'Answer' : 'Question'}
                  </p>
                  <p className="font-display text-lg font-semibold text-slate-900 dark:text-white max-w-lg">
                    {flipped ? currentCard.back : currentCard.front}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-4">Click card to flip</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {(['Easy', 'Medium', 'Difficult'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => void handleRateCard(lvl)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                          lvl === 'Easy'
                            ? 'border-emerald-200 text-emerald-700 dark:border-emerald-900 dark:text-emerald-300'
                            : lvl === 'Medium'
                              ? 'border-amber-200 text-amber-700 dark:border-amber-900 dark:text-amber-300'
                              : 'border-red-200 text-red-700 dark:border-red-900 dark:text-red-300'
                        }`}
                      >
                        Mark {lvl}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteItem('flashcards', currentCard.id)}
                    className="p-2 text-slate-400 hover:text-red-600"
                    title="Delete card"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="py-16 text-center text-sm text-slate-500">
                No flashcards yet. Create your first card on the right!
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
              Create Flashcard
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!fcFront.trim() || !fcBack.trim()) return;
                await createItem('flashcards', {
                  subject: (fcSubject.trim() || 'General').slice(0, 120),
                  front: fcFront.trim().slice(0, 1000),
                  back: fcBack.trim().slice(0, 2000),
                  difficulty: 'Medium',
                  reviewCount: 0,
                  nextReviewDate: new Date().toISOString().slice(0, 10),
                });
                setFcFront('');
                setFcBack('');
                pushToast('Flashcard Added', 'Saved to your deck.', 'success');
              }}
              className="space-y-3"
            >
              <input
                type="text"
                value={fcSubject}
                onChange={(e) => setFcSubject(e.target.value)}
                placeholder="Subject (e.g. Physics)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <textarea
                rows={3}
                required
                value={fcFront}
                onChange={(e) => setFcFront(e.target.value)}
                placeholder="Front (Question / Prompt)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <textarea
                rows={3}
                required
                value={fcBack}
                onChange={(e) => setFcBack(e.target.value)}
                placeholder="Back (Answer / Definition)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add Flashcard
              </button>
            </form>
          </div>
        </div>
      )}

      {/* B. Practice Questions */}
      {tab === 'practice' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={quizSubject}
                onChange={(e) => {
                  setQuizSubject(e.target.value);
                  setQuizIdx(0);
                  setSubmittedQ(false);
                  setUserAnswer('');
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium"
              >
                <option value="All">All Subjects</option>
                {Array.from(new Set([...STARTER_QUIZ_BANK, ...customQuestions].map((q) => q.subject))).map(
                  (s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ),
                )}
              </select>
              <span className="text-xs font-mono text-[#6D28D9] dark:text-purple-400 tabular-nums">
                Score: {quizScore.correct}/{quizScore.attempted}
              </span>
            </div>

            {activeQ && (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {activeQ.subject} · {activeQ.type.toUpperCase()} · Question {(quizIdx % allQuestions.length) + 1}/{allQuestions.length}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mt-1">
                    {activeQ.question}
                  </h3>
                </div>

                {activeQ.options && activeQ.options.length > 0 ? (
                  <div className="space-y-2">
                    {activeQ.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={submittedQ}
                        onClick={() => setUserAnswer(opt)}
                        className={`w-full text-left px-4 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                          userAnswer === opt
                            ? 'border-[#1E3A8A] bg-sky-50 dark:bg-sky-950/30 text-[#1E3A8A] dark:text-sky-300'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                ) : (
                  <input
                    type="text"
                    disabled={submittedQ}
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    placeholder="Type your short answer..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  />
                )}

                {submittedQ && (
                  <div
                    className={`p-4 rounded-xl border text-xs ${
                      userAnswer.trim().toLowerCase() === activeQ.correctAnswer.trim().toLowerCase()
                        ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                        : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 text-red-800 dark:text-red-200'
                    }`}
                  >
                    <p className="font-semibold flex items-center gap-1.5 mb-1">
                      {userAnswer.trim().toLowerCase() === activeQ.correctAnswer.trim().toLowerCase() ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <XCircle className="w-4 h-4" />
                      )}
                      Correct Answer: {activeQ.correctAnswer}
                    </p>
                    <p>{activeQ.explanation}</p>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {!submittedQ ? (
                    <button
                      type="button"
                      onClick={() => void handleAnswerSubmit()}
                      className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold"
                    >
                      Check Answer
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setQuizIdx((i) => i + 1);
                        setSubmittedQ(false);
                        setUserAnswer('');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#6D28D9] text-white text-xs font-semibold"
                    >
                      Next Question →
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
                Add Custom Practice Question
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newQPrompt.trim() || !newQCorrect.trim()) return;
                  setCustomQuestions((prev) => [
                    ...prev,
                    {
                      id: `cq-${Date.now()}`,
                      subject: quizSubject === 'All' ? 'General' : quizSubject,
                      type: newQType,
                      question: newQPrompt.trim(),
                      options: newQType === 'tf' ? ['True', 'False'] : undefined,
                      correctAnswer: newQCorrect.trim(),
                      explanation: newQExplain.trim() || 'User-created practice item.',
                    },
                  ]);
                  setNewQPrompt('');
                  setNewQExplain('');
                  pushToast('Question Added', 'Added to active practice deck.', 'success');
                }}
                className="space-y-3"
              >
                <select
                  value={newQType}
                  onChange={(e) => {
                    const t = e.target.value as 'mcq' | 'tf' | 'short';
                    setNewQType(t);
                    setNewQCorrect(t === 'tf' ? 'True' : '');
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                >
                  <option value="tf">True / False</option>
                  <option value="short">Short Answer</option>
                </select>
                <input
                  type="text"
                  required
                  value={newQPrompt}
                  onChange={(e) => setNewQPrompt(e.target.value)}
                  placeholder="Question..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
                <input
                  type="text"
                  required
                  value={newQCorrect}
                  onChange={(e) => setNewQCorrect(e.target.value)}
                  placeholder="Correct answer"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
                <input
                  type="text"
                  value={newQExplain}
                  onChange={(e) => setNewQExplain(e.target.value)}
                  placeholder="Explanation"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold"
                >
                  Add to Practice Bank
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2">
                Recent Quiz Scores ({quizzes.length})
              </h3>
              {quizzes.length === 0 ? (
                <p className="text-xs text-slate-500">Complete a practice round to record your score.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {quizzes.slice(0, 5).map((q) => (
                    <div key={q.id} className="py-2 flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200">{q.title}</span>
                      <span className="font-mono font-semibold text-[#6D28D9] tabular-nums">
                        {q.score}/{q.totalQuestions}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* C. Formula Library */}
      {tab === 'formulas' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
              <input
                type="text"
                value={formulaSearch}
                onChange={(e) => setFormulaSearch(e.target.value)}
                placeholder="Search formulas (e.g. Ohm's Law, Stress, Kinetic)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
            <select
              value={formulaCat}
              onChange={(e) => setFormulaCat(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
            >
              {formulaCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFormulas.map((f) => (
              <div
                key={f.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
              >
                <p className="text-[11px] font-semibold text-[#6D28D9] dark:text-purple-400">
                  {f.category}
                </p>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {f.name}
                </h3>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 font-mono text-sm font-semibold text-[#1E3A8A] dark:text-sky-300">
                  {f.formula}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Symbols:</span> {f.symbols}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">SI Units:</span> {f.units}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Example:</span> {f.example}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* D. Digital Study Materials */}
      {tab === 'materials' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <form onSubmit={(e) => void handleSaveMaterialLink(e)} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 flex-1">
              <input
                type="text"
                value={matTitle}
                onChange={(e) => setMatTitle(e.target.value)}
                placeholder="Material title"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <input
                type="text"
                value={matSubject}
                onChange={(e) => setMatSubject(e.target.value)}
                placeholder="Subject (e.g. Mechanics)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <input
                type="url"
                required
                value={matUrl}
                onChange={(e) => setMatUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <button
                type="submit"
                disabled={savingMat}
                className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Link2 className="w-4 h-4" />
                {savingMat ? 'Saving...' : 'Save Link'}
              </button>
            </form>
          </div>

          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={matSearch}
              onChange={(e) => setMatSearch(e.target.value)}
              placeholder="Search saved study material links..."
              className="w-full max-w-sm px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {materials.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No linked study materials yet. Save Google Drive PDFs, slides, or reference URLs organized by subject without using cloud file storage.
              </div>
            ) : (
              materials.map((m) => (
                <div key={m.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {m.title}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {m.subject} · {m.attachmentName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={m.attachmentName}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open
                    </a>
                    <button
                      type="button"
                      onClick={() => void deleteItem('notes', m.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600"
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

      {/* E. External Learning Platforms */}
      {tab === 'platforms' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {EXTERNAL_PLATFORMS.map((p) => (
            <a
              key={p.name}
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-3 hover:border-[#1E3A8A] dark:hover:border-sky-500 transition-colors"
            >
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center justify-between">
                  {p.name}
                  <ExternalLink className="w-4 h-4 text-slate-400" />
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {p.desc}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#1E3A8A] dark:text-sky-400">
                Open Official Site →
              </span>
            </a>
          ))}
        </div>
      )}

      {/* F. Focus Resources */}
      {tab === 'focus' && (
        <div
          className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-6 ${
            zenMode ? 'fixed inset-0 z-50 rounded-none flex flex-col items-center justify-center' : ''
          }`}
        >
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#6D28D9] dark:text-purple-400">
              Distraction-Free Study Mode
            </p>
            <p className="font-mono text-6xl font-bold text-slate-900 dark:text-white tabular-nums">
              {String(Math.floor(focusSeconds / 60)).padStart(2, '0')}:
              {String(focusSeconds % 60).padStart(2, '0')}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setFocusRunning((r) => !r)}
              className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              {focusRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {focusRunning ? 'Pause' : 'Start Focus'}
            </button>
            <button
              type="button"
              onClick={() => {
                setFocusRunning(false);
                setFocusSeconds(45 * 60);
              }}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZenMode((z) => !z)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              {zenMode ? 'Exit Fullscreen Focus' : 'Enter Fullscreen Focus'}
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 max-w-md mx-auto w-full">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
              Ambient Focus Soundscape
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(
                [
                  { id: 'brown', label: 'Warm Brown Noise' },
                  { id: 'rain', label: 'Soft Rain' },
                  { id: 'drone', label: 'Calm Tone' },
                ] as const
              ).map((snd) => (
                <button
                  key={snd.id}
                  type="button"
                  onClick={() => {
                    setAmbientType(snd.id);
                    startAmbient(snd.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                    ambientOn && ambientType === snd.id
                      ? 'border-[#6D28D9] bg-purple-50 dark:bg-purple-950/30 text-[#6D28D9] dark:text-purple-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5 inline mr-1" />
                  {snd.label}
                </button>
              ))}
              {ambientOn && (
                <button
                  type="button"
                  onClick={stopAmbient}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-medium inline-flex items-center gap-1"
                >
                  <VolumeX className="w-3.5 h-3.5" /> Mute
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import {
  BookOpen,
  Mail,
  Lock,
  User as UserIcon,
  ArrowRight,
  Sun,
  Moon,
  RefreshCw,
  LogOut,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  signInWithGoogle,
  loginWithEmail,
  signUpWithEmail,
  resetPasswordEmail,
  resendVerification,
  logoutUser,
  auth,
} from '../lib/firebase.ts';
import { useStudyMate } from '../context/StudyMateContext.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import heroDeskImg from '../assets/images/studymate_hero_desk_1797239029496.jpg';

type AuthMode = 'login' | 'signup' | 'forgot';

export const AuthScreen: React.FC = () => {
  const { user, theme, toggleTheme, language, setLanguage } = useStudyMate();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showProviderGuide, setShowProviderGuide] = useState(false);

  // If user is signed in via Email/Password but not yet verified
  if (user && !user.emailVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-sky-100 dark:bg-sky-900/40 text-[#1E3A8A] dark:text-sky-300 flex items-center justify-center mb-5">
            <Mail className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
            Verify your email address
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
            We sent a verification link to <span className="font-semibold text-slate-900 dark:text-white">{user.email}</span>.
            Please verify your email to unlock your private StudyMate cloud workspace.
          </p>
          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
              {infoMsg}
            </div>
          )}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg(null);
                try {
                  await auth.currentUser?.reload();
                  if (auth.currentUser?.emailVerified) {
                    window.location.reload();
                  } else {
                    setInfoMsg('Email is not marked verified yet. Check your inbox (and spam folder), click the link, then try again.');
                  }
                } catch (e) {
                  setErrorMsg(e instanceof Error ? e.message : 'Unable to refresh verification status.');
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#172E6E] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              I verified my email — Continue
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg(null);
                try {
                  await resendVerification();
                  setInfoMsg('Verification email resent.');
                } catch (e) {
                  setErrorMsg(e instanceof Error ? e.message : 'Could not resend email.');
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
            >
              Resend verification email
            </button>
            <button
              type="button"
              onClick={() => void logoutUser()}
              className="w-full py-2 px-4 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Use a different account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    setShowProviderGuide(false);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    setShowProviderGuide(false);
    try {
      if (mode === 'login') {
        await loginWithEmail(email.trim(), password);
      } else if (mode === 'signup') {
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        await signUpWithEmail(email.trim(), password, displayName.trim());
        setInfoMsg('Account created! Please check your email for the verification link.');
      } else {
        await resetPasswordEmail(email.trim());
        setInfoMsg('Password reset link sent! Check your inbox.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed') || msg.includes('OPERATION_NOT_ALLOWED')) {
        setShowProviderGuide(true);
        setErrorMsg('Email/Password sign-in is not yet enabled in Firebase Authentication.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-[#0B1120]">
      {/* Left Brand & Editorial Visual */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#0F2557] text-white flex-col justify-between p-12">
        <img
          src={heroDeskImg}
          alt="Minimalist student study workspace"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0F2557]/95 via-[#1E3A8A]/85 to-[#4C1D95]/80" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/20">
            <BookOpen className="w-5 h-5 text-sky-200" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight">StudyMate</span>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <p className="text-sm font-medium text-sky-200">
            All-in-One Student Productivity & Learning Platform
          </p>
          <h1 className="font-display text-4xl font-bold leading-tight text-white">
            Plan Smart, Study Better, Achieve More.
          </h1>
          <p className="text-base text-slate-200 leading-relaxed">
            Keep your weekly class timetable, assignment deadlines, exam preparation schedules, flashcards, study techniques, notes, habits, and sound-enabled reminders synchronized in one private workspace.
          </p>
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/15 text-sm">
            <div>
              <p className="font-display font-semibold text-white">9 Techniques</p>
              <p className="text-xs text-sky-200/90 mt-0.5">Pomodoro to Feynman</p>
            </div>
            <div>
              <p className="font-display font-semibold text-white">Exam Mode</p>
              <p className="text-xs text-sky-200/90 mt-0.5">Smart revision schedules</p>
            </div>
            <div>
              <p className="font-display font-semibold text-white">Sound Alerts</p>
              <p className="text-xs text-sky-200/90 mt-0.5">Tasks, Calendar & Exams</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-300">
          Private per-student cloud storage · Synced across devices
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="w-9 h-9 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <span className="font-display text-lg font-bold text-slate-900 dark:text-white">StudyMate</span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => void setLanguage(language === 'en' ? 'ms' : 'en')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {language === 'en' ? 'EN / MS' : 'MS / EN'}
            </button>
            <button
              type="button"
              onClick={() => void toggleTheme()}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="max-w-md w-full mx-auto my-auto py-8">
          <div className="mb-7">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {mode === 'login'
                ? language === 'ms'
                  ? 'Log masuk ke StudyMate'
                  : 'Sign in to StudyMate'
                : mode === 'signup'
                  ? language === 'ms'
                    ? 'Cipta akaun pelajar'
                    : 'Create your student account'
                  : language === 'ms'
                    ? 'Tetapkan semula kata laluan'
                    : 'Reset your password'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
              {mode === 'forgot'
                ? 'Enter your email address and we will send a password reset link.'
                : 'Plan Smart, Study Better, Achieve More.'}
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogle()}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-3 transition-colors shadow-xs"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            Continue with Google
          </button>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-slate-50 dark:bg-[#0B1120] text-slate-500">
                or use email & password
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {showProviderGuide && (
            <div className="mb-4 p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 text-xs text-slate-700 dark:text-slate-200 space-y-1">
              <p className="font-semibold text-[#1E3A8A] dark:text-sky-300">
                Enable Email/Password in Firebase Console:
              </p>
              <p>1. Open Firebase Console → Authentication → Sign-in method.</p>
              <p>2. Click Add new provider → Email/Password → Enable & Save.</p>
              <p>Or sign in immediately using Continue with Google above.</p>
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Rina Azman"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className="text-xs font-medium text-[#6D28D9] dark:text-purple-400 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#172E6E] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <span>
                {busy
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-slate-600 dark:text-slate-400">
            {mode === 'login' ? (
              <>
                New to StudyMate?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="font-semibold text-[#1E3A8A] dark:text-sky-400 hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="font-semibold text-[#1E3A8A] dark:text-sky-400 hover:underline"
                >
                  Back to sign in
                </button>
              </>
            )}
          </div>
        </div>

        <div className="text-center text-xs text-slate-400">
          StudyMate · Academic Planner & Learning Workspace
        </div>
      </div>
    </div>
  );
};

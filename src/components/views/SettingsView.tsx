import React, { useEffect, useState } from 'react';
import {
  User,
  Camera,
  Lock,
  Sliders,
  Bell,
  Download,
  Sparkles,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Mail,
  Sun,
  Moon,
  Globe,
  ShieldCheck,
  Volume2,
  VolumeX,
  Play,
} from 'lucide-react';
import { useStudyMate } from '../../context/StudyMateContext.tsx';
import { changeUserPassword, logoutUser, resetPasswordEmail } from '../../lib/firebase.ts';
import type { AlertTone } from '../../lib/sound.ts';
import type { LanguageCode, ThemeMode, WeekStartDay } from '../../types.ts';
import defaultAvatarImg from '../../assets/images/studymate_default_avatar_1797239029956.jpg';

function resizeImageToDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to process image in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        if (dataUrl.length > 240000) {
          resolve(canvas.toDataURL('image/jpeg', 0.6));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const SettingsView: React.FC = () => {
  const {
    user,
    profile,
    language,
    theme,
    updateProfileFields,
    updatePreferences,
    loadSampleWorkspace,
    exportAllData,
    pushToast,
    soundEnabled,
    toggleSound,
    soundTone,
    changeSoundTone,
    testSound,
  } = useStudyMate();

  // Profile fields
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [institution, setInstitution] = useState(profile?.institution || '');
  const [major, setMajor] = useState(profile?.major || '');
  const [semester, setSemester] = useState(profile?.semester || 'Semester 1');
  const [bio, setBio] = useState(profile?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Preferences fields
  const [prefLang, setPrefLang] = useState<LanguageCode>(language);
  const [prefTheme, setPrefTheme] = useState<ThemeMode>(theme);
  const [weekStart, setWeekStart] = useState<WeekStartDay>(profile?.weekStart || 'monday');
  const [defaultReminderMinutes, setDefaultReminderMinutes] = useState<number>(
    profile?.defaultReminderMinutes ?? 15,
  );
  const [dailyStudyGoalMinutes, setDailyStudyGoalMinutes] = useState<number>(
    profile?.dailyStudyGoalMinutes ?? 120,
  );
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(
    profile?.notificationsEnabled ?? true,
  );
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );

  // Security & password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [securityError, setSecurityError] = useState<string | null>(null);
  const [securityInfo, setSecurityInfo] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setInstitution(profile.institution || '');
    setMajor(profile.major || '');
    setSemester(profile.semester || 'Semester 1');
    setBio(profile.bio || '');
    setPrefLang(profile.language);
    setPrefTheme(profile.theme);
    setWeekStart(profile.weekStart);
    setDefaultReminderMinutes(profile.defaultReminderMinutes);
    setDailyStudyGoalMinutes(profile.dailyStudyGoalMinutes);
    setNotificationsEnabled(profile.notificationsEnabled);
  }, [profile]);

  const hasPasswordProvider = Boolean(
    user?.providerData?.some((p) => p.providerId === 'password'),
  );

  const avatarSrc = profile?.photoUrl || defaultAvatarImg;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushToast('Invalid File', 'Please select an image file (JPG, PNG, or WebP).', 'warning');
      return;
    }
    setUploadingPhoto(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      await updateProfileFields({ photoUrl: dataUrl });
      pushToast('Profile Photo Updated', 'Your new profile picture has been saved.', 'success');
    } catch (err) {
      pushToast(
        'Upload Failed',
        err instanceof Error ? err.message : 'Unable to upload profile picture.',
        'warning',
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfileFields({
        displayName: displayName.trim() || 'Student',
        institution: institution.trim(),
        major: major.trim(),
        semester: semester.trim() || 'Semester 1',
        bio: bio.trim(),
      });
      pushToast('Profile Saved', 'Your personal information has been updated.', 'success');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const clampedGoal = Math.max(15, Math.min(960, Math.round(Number(dailyStudyGoalMinutes) || 120)));
      await updatePreferences({
        language: prefLang,
        theme: prefTheme,
        weekStart,
        defaultReminderMinutes,
        dailyStudyGoalMinutes: clampedGoal,
        monthlyBudget: profile?.monthlyBudget ?? 0,
        notificationsEnabled,
      });
      pushToast('Preferences Saved', 'Your workspace settings are synced across sessions.', 'success');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityError(null);
    setSecurityInfo(null);
    if (newPassword.length < 6) {
      setSecurityError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityError('New password and confirmation do not match.');
      return;
    }
    setChangingPass(true);
    try {
      await changeUserPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSecurityInfo('Password updated successfully.');
      pushToast('Password Changed', 'Your account password has been updated.', 'success');
    } catch (err) {
      setSecurityError(
        err instanceof Error
          ? err.message
          : 'Could not change password. Verify your current password and try again.',
      );
    } finally {
      setChangingPass(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!user?.email) return;
    setSecurityError(null);
    setSecurityInfo(null);
    setSendingReset(true);
    try {
      await resetPasswordEmail(user.email);
      setSecurityInfo(`Password reset link sent to ${user.email}.`);
    } catch (err) {
      setSecurityError(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setSendingReset(false);
    }
  };

  const requestBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setNotifPermission('unsupported');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifPermission(res);
      if (res === 'granted') {
        pushToast('Notifications Enabled', 'Desktop alerts are now active while StudyMate is open.', 'success');
      }
    } catch {
      setNotifPermission('denied');
    }
  };

  const handleLoadSample = async () => {
    setLoadingSample(true);
    try {
      await loadSampleWorkspace();
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {language === 'ms' ? 'Tetapan & Profil Akaun' : 'Profile & Workspace Settings'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {language === 'ms'
              ? 'Urus maklumat peribadi, keutamaan aplikasi, keselamatan kata laluan, dan sandaran data.'
              : 'Manage your student profile, study preferences, password security, and private data export.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void logoutUser()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          {language === 'ms' ? 'Log Keluar' : 'Sign Out'}
        </button>
      </div>

      {/* Profile & Avatar */}
      <form
        onSubmit={(e) => void handleSaveProfile(e)}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4">
          <User className="w-5 h-5 text-[#1E3A8A] dark:text-sky-400" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {language === 'ms' ? 'Maklumat Pelajar' : 'Student Profile'}
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="relative w-20 h-20 shrink-0">
            <img
              src={avatarSrc}
              alt={displayName || 'Profile picture'}
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
            />
            <label
              htmlFor="profile-photo-upload"
              className="absolute -bottom-2 -right-2 w-8 h-8 rounded-xl bg-[#1E3A8A] hover:bg-[#172E6E] text-white flex items-center justify-center cursor-pointer shadow-sm"
              title="Upload profile picture"
            >
              <Camera className="w-4 h-4" />
              <input
                id="profile-photo-upload"
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhotoUpload(e)}
                className="sr-only"
              />
            </label>
          </div>

          <div className="space-y-1.5 min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {profile?.displayName || 'Student'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>{user?.email || profile?.email}</span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">Verified</span>
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label
                htmlFor="profile-photo-upload"
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                {uploadingPhoto ? 'Uploading...' : 'Change Photo'}
              </label>
              {profile?.photoUrl && (
                <button
                  type="button"
                  onClick={() => void updateProfileFields({ photoUrl: '' })}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-red-600 dark:text-slate-400"
                >
                  Reset Photo
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              University / School
            </label>
            <input
              type="text"
              maxLength={140}
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g. Universiti Malaya / Engineering Faculty"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Program / Major
            </label>
            <input
              type="text"
              maxLength={140}
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              placeholder="e.g. Bachelor of Electrical Engineering"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Active Semester
            </label>
            <input
              type="text"
              maxLength={60}
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="e.g. Semester 1 2026"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Academic Goals / Bio
          </label>
          <textarea
            rows={3}
            maxLength={500}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share your target GPA, focus courses, or study motto..."
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-[#172E6E] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap transition-colors"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      {/* Preferences & Goals */}
      <form
        onSubmit={(e) => void handleSavePreferences(e)}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4">
          <Sliders className="w-5 h-5 text-[#6D28D9] dark:text-purple-400" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {language === 'ms' ? 'Keutamaan & Matlamat Harian' : 'Study Preferences & Defaults'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" /> Language
              </span>
            </label>
            <select
              value={prefLang}
              onChange={(e) => setPrefLang(e.target.value as LanguageCode)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white"
            >
              <option value="en">English (EN)</option>
              <option value="ms">Bahasa Melayu (MS)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                {prefTheme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />} Appearance
              </span>
            </label>
            <select
              value={prefTheme}
              onChange={(e) => setPrefTheme(e.target.value as ThemeMode)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white"
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Calendar Week Starts On
            </label>
            <select
              value={weekStart}
              onChange={(e) => setWeekStart(e.target.value as WeekStartDay)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white"
            >
              <option value="monday">Monday</option>
              <option value="sunday">Sunday</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Default Reminder Lead Time
            </label>
            <select
              value={defaultReminderMinutes}
              onChange={(e) => setDefaultReminderMinutes(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white"
            >
              <option value={5}>5 minutes before</option>
              <option value={15}>15 minutes before</option>
              <option value={30}>30 minutes before</option>
              <option value={60}>1 hour before</option>
              <option value={1440}>1 day before</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Daily Study Goal (minutes)
            </label>
            <input
              type="number"
              min={15}
              max={960}
              step={15}
              value={dailyStudyGoalMinutes}
              onChange={(e) => setDailyStudyGoalMinutes(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white tabular-nums"
            />
          </div>
        </div>

        {/* Notifications & Sound Box */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#1E3A8A] dark:text-sky-400" />
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Smart Sound Reminders & Browser Alerts
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Reminders, Tasks, Calendar events, and Exams trigger audible chimes and desktop notifications while StudyMate is open. Browser permission:{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">{notifPermission}</span>
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={(e) => setNotificationsEnabled(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#6D28D9]"
                />
                Enable alerts
              </label>
              {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                <button
                  type="button"
                  onClick={() => void requestBrowserNotifications()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#1E3A8A] dark:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Allow Desktop Alerts
                </button>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={toggleSound}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  soundEnabled
                    ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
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
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-white"
                >
                  <option value="chime">Bright Chime</option>
                  <option value="bell">Classic Bell</option>
                  <option value="gentle">Gentle Tone</option>
                </select>
              </label>
            </div>
            <button
              type="button"
              onClick={() => void testSound('reminder')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#1E3A8A] dark:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Test Sound
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPrefs}
            className="px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap transition-colors"
          >
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Password & Security */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4">
          <Lock className="w-5 h-5 text-[#1E3A8A] dark:text-sky-400" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Security & Password
          </h3>
        </div>

        {securityError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{securityError}</span>
          </div>
        )}
        {securityInfo && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{securityInfo}</span>
          </div>
        )}

        {hasPasswordProvider ? (
          <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={sendingReset}
                onClick={() => void handleSendResetEmail()}
                className="text-xs font-semibold text-[#6D28D9] dark:text-purple-400 hover:underline"
              >
                {sendingReset ? 'Sending reset link...' : 'Forgot current password? Send reset link'}
              </button>
              <button
                type="submit"
                disabled={changingPass}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
              >
                {changingPass ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 text-xs text-slate-700 dark:text-slate-300">
            <ShieldCheck className="w-4 h-4 text-[#1E3A8A] dark:text-sky-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">
                Signed in with Google Account
              </p>
              <p className="mt-0.5">
                Password management for your Google login is handled directly through your Google Account security settings.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Data Backup & Starter Workspace */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4">
          <Download className="w-5 h-5 text-[#1E3A8A] dark:text-sky-400" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Data Backup & Starter Data
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Export Personal Study Data
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Download a private JSON backup containing your timetable, tasks, exams, notes, flashcards, habits, and attendance records.
              </p>
            </div>
            <button
              type="button"
              onClick={exportAllData}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap self-start"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON Backup
            </button>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Populate Sample Academic Week
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Add sample classes, tasks, a midterm exam, habits, flashcards, and notes to test workflows quickly.
              </p>
            </div>
            <button
              type="button"
              disabled={loadingSample}
              onClick={() => void handleLoadSample()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-xs font-semibold text-[#1E3A8A] dark:text-sky-300 whitespace-nowrap self-start disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {loadingSample ? 'Adding Sample Data...' : 'Load Sample Week'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export type AlertTone = 'chime' | 'bell' | 'gentle';
export type AlertKind = 'reminder' | 'task' | 'calendar' | 'test';

const SOUND_ENABLED_KEY = 'sm_sound_enabled';
const SOUND_TONE_KEY = 'sm_sound_tone';

let sharedAudioCtx: AudioContext | null = null;
let unlockRegistered = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export function setupAudioUnlock(): void {
  if (typeof window === 'undefined' || unlockRegistered) return;
  unlockRegistered = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Browser may still restrict until a direct gesture
      });
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = localStorage.getItem(SOUND_ENABLED_KEY);
  return saved === null ? true : saved === 'true';
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_ENABLED_KEY, enabled ? 'true' : 'false');
}

export function getSoundTone(): AlertTone {
  if (typeof window === 'undefined') return 'chime';
  const saved = localStorage.getItem(SOUND_TONE_KEY);
  if (saved === 'bell' || saved === 'gentle' || saved === 'chime') {
    return saved;
  }
  return 'chime';
}

export function setSoundTone(tone: AlertTone): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_TONE_KEY, tone);
}

function scheduleNote(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType,
  peakGain: number,
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export async function playAlertSound(
  kind: AlertKind = 'reminder',
  overrideTone?: AlertTone,
  force = false,
): Promise<boolean> {
  if (!force && !isSoundEnabled()) {
    return false;
  }
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  } catch {
    return false;
  }

  const tone = overrideTone ?? getSoundTone();

  if (tone === 'bell') {
    if (kind === 'task') {
      scheduleNote(ctx, 880, 0, 0.28, 'triangle', 0.22);
      scheduleNote(ctx, 1174.66, 0.16, 0.36, 'triangle', 0.22);
    } else if (kind === 'calendar') {
      scheduleNote(ctx, 783.99, 0, 0.28, 'triangle', 0.2);
      scheduleNote(ctx, 987.77, 0.16, 0.36, 'triangle', 0.22);
    } else {
      scheduleNote(ctx, 987.77, 0, 0.26, 'triangle', 0.24);
      scheduleNote(ctx, 1318.51, 0.16, 0.32, 'triangle', 0.24);
      scheduleNote(ctx, 987.77, 0.42, 0.26, 'triangle', 0.2);
      scheduleNote(ctx, 1318.51, 0.58, 0.38, 'triangle', 0.24);
    }
    return true;
  }

  if (tone === 'gentle') {
    if (kind === 'task') {
      scheduleNote(ctx, 523.25, 0, 0.28, 'sine', 0.18);
      scheduleNote(ctx, 659.25, 0.15, 0.35, 'sine', 0.18);
    } else if (kind === 'calendar') {
      scheduleNote(ctx, 440, 0, 0.28, 'sine', 0.16);
      scheduleNote(ctx, 554.37, 0.14, 0.32, 'sine', 0.18);
      scheduleNote(ctx, 659.25, 0.28, 0.4, 'sine', 0.18);
    } else {
      scheduleNote(ctx, 523.25, 0, 0.26, 'sine', 0.18);
      scheduleNote(ctx, 659.25, 0.14, 0.28, 'sine', 0.18);
      scheduleNote(ctx, 783.99, 0.28, 0.42, 'sine', 0.2);
    }
    return true;
  }

  // Default 'chime' — distinct recognizable melodies per category
  if (kind === 'task') {
    scheduleNote(ctx, 587.33, 0, 0.22, 'sine', 0.22); // D5
    scheduleNote(ctx, 880.0, 0.12, 0.26, 'sine', 0.22); // A5
    scheduleNote(ctx, 1174.66, 0.26, 0.4, 'sine', 0.24); // D6
  } else if (kind === 'calendar') {
    scheduleNote(ctx, 659.25, 0, 0.22, 'sine', 0.2); // E5
    scheduleNote(ctx, 830.61, 0.13, 0.24, 'sine', 0.2); // G#5
    scheduleNote(ctx, 987.77, 0.26, 0.38, 'sine', 0.22); // B5
  } else {
    scheduleNote(ctx, 523.25, 0, 0.2, 'sine', 0.22); // C5
    scheduleNote(ctx, 659.25, 0.12, 0.2, 'sine', 0.22); // E5
    scheduleNote(ctx, 783.99, 0.24, 0.22, 'sine', 0.24); // G5
    scheduleNote(ctx, 1046.5, 0.36, 0.42, 'sine', 0.25); // C6
  }

  return true;
}

export function toLocalDateTimeInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${h}:${min}`;
}

export function toLocalDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

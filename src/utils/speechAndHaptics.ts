export type HapticPattern = 'none' | 'tap' | 'proximity' | 'detect' | 'success' | 'error';
export type ToneKind =
  | 'tap'
  | 'loading'
  | 'cueLeft'
  | 'cueRight'
  | 'cueUp'
  | 'cueDown'
  | 'proximity'
  | 'detect'
  | 'success'
  | 'error';

export interface VoiceConfig {
  enabled: boolean;
  soundEffectsEnabled: boolean;
  hapticsEnabled: boolean;
  rate: number;
  pitch: number;
}

let audioCtx: AudioContext | null = null;
let lastSpeakTimestamp = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function triggerHaptic(pattern: HapticPattern, enabled: boolean): boolean {
  if (
    pattern === 'none' ||
    !enabled ||
    typeof navigator === 'undefined' ||
    typeof navigator.vibrate !== 'function'
  ) {
    return false;
  }
  try {
    switch (pattern) {
      case 'tap':
        return navigator.vibrate(25);
      case 'proximity':
        return navigator.vibrate([35, 45, 35]);
      case 'detect':
        return navigator.vibrate([50, 40, 80]);
      case 'success':
        return navigator.vibrate([70, 50, 140]);
      case 'error':
        return navigator.vibrate([140, 60, 140]);
      default:
        return false;
    }
  } catch {
    return false;
  }
}

export function playTone(kind: ToneKind, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const scheduleBeep = (
    freq: number,
    startOffset: number,
    duration: number,
    gainPeak = 0.14,
    type: OscillatorType = 'sine'
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  const scheduleBellNote = (freq: number, startOffset: number, duration: number, peak: number) => {
    // Nada utama bel
    scheduleBeep(freq, startOffset, duration, peak, 'sine');
    // Harmonik atas lembut agar terdengar seperti bel "ting-tung"
    scheduleBeep(freq * 2, startOffset, duration * 0.6, peak * 0.25, 'sine');
    scheduleBeep(freq * 3, startOffset, duration * 0.35, peak * 0.08, 'triangle');
  };

  switch (kind) {
    case 'tap':
      scheduleBeep(540, 0, 0.06, 0.08);
      break;
    case 'loading':
      // Bunyi loading aplikasi lembut berirama (dua ketukan halus)
      scheduleBeep(460, 0, 0.075, 0.045, 'sine');
      scheduleBeep(580, 0.095, 0.085, 0.055, 'sine');
      break;
    case 'cueLeft':
      scheduleBeep(523.25, 0, 0.08, 0.1);
      scheduleBeep(659.25, 0.09, 0.09, 0.11);
      break;
    case 'cueRight':
      scheduleBeep(659.25, 0, 0.08, 0.1);
      scheduleBeep(830.61, 0.09, 0.09, 0.11);
      break;
    case 'cueUp':
      scheduleBeep(660, 0, 0.075, 0.1);
      scheduleBeep(920, 0.085, 0.09, 0.11);
      break;
    case 'cueDown':
      scheduleBeep(740, 0, 0.075, 0.1);
      scheduleBeep(490, 0.085, 0.09, 0.11);
      break;
    case 'proximity':
      scheduleBeep(660, 0, 0.09, 0.11);
      scheduleBeep(880, 0.11, 0.11, 0.12);
      break;
    case 'detect':
      scheduleBeep(740, 0, 0.1, 0.14);
      break;
    case 'success':
      // Suara bel "Ting-Tung" yang jernih dan hangat
      scheduleBellNote(1174.66, 0, 0.32, 0.18); // Ting (D6)
      scheduleBellNote(880.0, 0.19, 0.48, 0.2); // Tung (A5)
      break;
    case 'error':
      scheduleBeep(260, 0, 0.15, 0.14, 'triangle');
      scheduleBeep(200, 0.17, 0.2, 0.14, 'triangle');
      break;
  }
}

export function isSpeechActive(): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  return window.speechSynthesis.speaking;
}

export function speakIndonesian(
  text: string,
  config: Pick<VoiceConfig, 'enabled' | 'rate' | 'pitch'>,
  force = true
): void {
  if (!config.enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }

  const now = Date.now();
  if (!force && now - lastSpeakTimestamp < 1600) {
    return;
  }
  lastSpeakTimestamp = now;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'id-ID';
    utterance.rate = Math.min(1.8, Math.max(0.5, config.rate));
    utterance.pitch = Math.min(1.6, Math.max(0.5, config.pitch));

    const voices = window.speechSynthesis.getVoices();
    const idVoice =
      voices.find((v) => v.lang.toLowerCase() === 'id-id') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('id'));
    if (idVoice) {
      utterance.voice = idVoice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Abaikan jika browser membatasi SpeechSynthesis
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Abaikan
    }
  }
}

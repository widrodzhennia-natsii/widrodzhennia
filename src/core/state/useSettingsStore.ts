import { create } from 'zustand';
import { soundEngine } from '../../services/soundEngineService';
import { speechAudio } from '../audio/formant-synth';
import { musicalSynth } from '../audio/musical-synth';

const SETTINGS_STORAGE_KEY = 'nush_ui_settings_v1';

export type BaseFontScale = 0.95 | 1 | 1.1 | 1.2;
const ALLOWED_BASE_FONT_SCALES: BaseFontScale[] = [0.95, 1, 1.1, 1.2];

export interface UiSettingsData {
  typingSpeedMs: number;
  volume: number;
  captchaDurationSec: number;
  captchaErrorThreshold: number;
  captchaMaxCycles: number;
  baseFontScale: BaseFontScale;
  typingAudioEnabled: boolean;
}

const DEFAULT_SETTINGS: UiSettingsData = {
  typingSpeedMs: 45,
  volume: 0.75,
  captchaDurationSec: 15,
  captchaErrorThreshold: 2,
  captchaMaxCycles: 2,
  baseFontScale: 1,
  typingAudioEnabled: false,
};

const clamp = (val: number, min: number, max: number, fallback: number): number => {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

const normalizeBaseFontScale = (val: unknown): BaseFontScale => {
  const n = Number(val) as BaseFontScale;
  return ALLOWED_BASE_FONT_SCALES.includes(n) ? n : DEFAULT_SETTINGS.baseFontScale;
};

const applyBaseFontScaleToDom = (scale: BaseFontScale) => {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--base-font-scale', String(scale));
};

const loadSettings = (): UiSettingsData => {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      typingSpeedMs: clamp(parsed.typingSpeedMs, 20, 80, DEFAULT_SETTINGS.typingSpeedMs),
      volume: clamp(parsed.volume, 0, 1, DEFAULT_SETTINGS.volume),
      captchaDurationSec: clamp(parsed.captchaDurationSec, 5, 45, DEFAULT_SETTINGS.captchaDurationSec),
      captchaErrorThreshold: clamp(parsed.captchaErrorThreshold, 1, 5, DEFAULT_SETTINGS.captchaErrorThreshold),
      captchaMaxCycles: clamp(parsed.captchaMaxCycles, 1, 5, DEFAULT_SETTINGS.captchaMaxCycles),
      baseFontScale: normalizeBaseFontScale(parsed.baseFontScale),
      typingAudioEnabled: Boolean(parsed.typingAudioEnabled),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

const persistSettings = (next: UiSettingsData) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
};

const initial = loadSettings();
soundEngine.setVolume(initial.volume);
speechAudio.setVolume(initial.volume);
musicalSynth.setVolume(initial.volume);
applyBaseFontScaleToDom(initial.baseFontScale);

interface SettingsStoreState extends UiSettingsData {
  setTypingSpeedMs: (ms: number) => void;
  setVolume: (vol: number) => void;
  setCaptchaDurationSec: (sec: number) => void;
  setCaptchaErrorThreshold: (count: number) => void;
  setCaptchaMaxCycles: (cycles: number) => void;
  setBaseFontScale: (scale: BaseFontScale) => void;
  setTypingAudioEnabled: (enabled: boolean) => void;
  resetSettings: () => void;
}

const pickSettings = (s: UiSettingsData): UiSettingsData => ({
  typingSpeedMs: s.typingSpeedMs,
  volume: s.volume,
  captchaDurationSec: s.captchaDurationSec,
  captchaErrorThreshold: s.captchaErrorThreshold,
  captchaMaxCycles: s.captchaMaxCycles,
  baseFontScale: s.baseFontScale,
  typingAudioEnabled: s.typingAudioEnabled,
});

export const useSettingsStore = create<SettingsStoreState>((set) => ({
  ...initial,

  setTypingSpeedMs: (ms: number) =>
    set((state) => {
      const next: UiSettingsData = {
        ...pickSettings(state),
        typingSpeedMs: clamp(ms, 20, 80, DEFAULT_SETTINGS.typingSpeedMs),
      };
      persistSettings(next);
      return next;
    }),

  setVolume: (vol: number) =>
    set((state) => {
      const safeVol = clamp(vol, 0, 1, DEFAULT_SETTINGS.volume);
      soundEngine.setVolume(safeVol);
      speechAudio.setVolume(safeVol);
      musicalSynth.setVolume(safeVol);
      const next: UiSettingsData = {
        ...pickSettings(state),
        volume: safeVol,
      };
      persistSettings(next);
      return next;
    }),

  setCaptchaDurationSec: (sec: number) =>
    set((state) => {
      const next: UiSettingsData = {
        ...pickSettings(state),
        captchaDurationSec: clamp(sec, 5, 45, DEFAULT_SETTINGS.captchaDurationSec),
      };
      persistSettings(next);
      return next;
    }),

  setCaptchaErrorThreshold: (count: number) =>
    set((state) => {
      const next: UiSettingsData = {
        ...pickSettings(state),
        captchaErrorThreshold: clamp(count, 1, 5, DEFAULT_SETTINGS.captchaErrorThreshold),
      };
      persistSettings(next);
      return next;
    }),

  setCaptchaMaxCycles: (cycles: number) =>
    set((state) => {
      const next: UiSettingsData = {
        ...pickSettings(state),
        captchaMaxCycles: clamp(cycles, 1, 5, DEFAULT_SETTINGS.captchaMaxCycles),
      };
      persistSettings(next);
      return next;
    }),

  setBaseFontScale: (scale: BaseFontScale) =>
    set((state) => {
      const safeScale = normalizeBaseFontScale(scale);
      applyBaseFontScaleToDom(safeScale);
      const next: UiSettingsData = {
        ...pickSettings(state),
        baseFontScale: safeScale,
      };
      persistSettings(next);
      return next;
    }),

  setTypingAudioEnabled: (enabled: boolean) =>
    set((state) => {
      const next: UiSettingsData = {
        ...pickSettings(state),
        typingAudioEnabled: Boolean(enabled),
      };
      persistSettings(next);
      return next;
    }),

  resetSettings: () => {
    soundEngine.setVolume(DEFAULT_SETTINGS.volume);
    speechAudio.setVolume(DEFAULT_SETTINGS.volume);
    musicalSynth.setVolume(DEFAULT_SETTINGS.volume);
    applyBaseFontScaleToDom(DEFAULT_SETTINGS.baseFontScale);
    persistSettings(DEFAULT_SETTINGS);
    set(DEFAULT_SETTINGS);
  },
}));

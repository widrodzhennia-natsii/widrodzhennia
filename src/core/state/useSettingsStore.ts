import { create } from 'zustand';
import { soundEngine } from '../../services/soundEngineService';
import { speechAudio } from '../audio/formant-synth';
import { musicalSynth } from '../audio/musical-synth';
import { readJson, writeJson } from '../storage/safeLocalStorage';
import { STORAGE_KEYS } from '../storage/storageRegistry';

const SETTINGS_STORAGE_KEY = STORAGE_KEYS.UI_SETTINGS;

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
  const parsed = readJson<Partial<UiSettingsData> | null>(SETTINGS_STORAGE_KEY, null);
  if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS;
  return {
    typingSpeedMs: clamp(parsed.typingSpeedMs ?? DEFAULT_SETTINGS.typingSpeedMs, 20, 80, DEFAULT_SETTINGS.typingSpeedMs),
    volume: clamp(parsed.volume ?? DEFAULT_SETTINGS.volume, 0, 1, DEFAULT_SETTINGS.volume),
    captchaDurationSec: clamp(parsed.captchaDurationSec ?? DEFAULT_SETTINGS.captchaDurationSec, 5, 45, DEFAULT_SETTINGS.captchaDurationSec),
    captchaErrorThreshold: clamp(parsed.captchaErrorThreshold ?? DEFAULT_SETTINGS.captchaErrorThreshold, 1, 5, DEFAULT_SETTINGS.captchaErrorThreshold),
    captchaMaxCycles: clamp(parsed.captchaMaxCycles ?? DEFAULT_SETTINGS.captchaMaxCycles, 1, 5, DEFAULT_SETTINGS.captchaMaxCycles),
    baseFontScale: normalizeBaseFontScale(parsed.baseFontScale),
    typingAudioEnabled: Boolean(parsed.typingAudioEnabled),
  };
};

const persistSettings = (next: UiSettingsData) => {
  writeJson(SETTINGS_STORAGE_KEY, next);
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

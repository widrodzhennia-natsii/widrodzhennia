import { soundEngine } from '../../../services/soundEngineService';
import { speechAudio } from '../../audio/formant-synth';
import { musicalSynth } from '../../audio/musical-synth';
import type { ThemeMode } from '../useThemeStore';
import type { ComfortPersistedState, CvdMode, DualCodingMode } from './comfortTypes';
import { loadEasyReadingFont } from '../../../styles/loadEasyReadingFont';

export const getSystemPrefersReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

export const getSystemPrefersMoreContrast = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-contrast: more)').matches;
};

export const resolveEffectiveDualCoding = (input: {
  theme: ThemeMode;
  cvdMode: CvdMode;
  highContrast: boolean;
  dualCodingMode: DualCodingMode;
}): boolean => {
  if (input.dualCodingMode === 'on') return true;
  if (input.dualCodingMode === 'off') return false;
  const isMono = input.theme === 'mono-light' || input.theme === 'mono-dark';
  return isMono || input.cvdMode !== 'none' || input.highContrast;
};

export const applyComfortToDom = (state: ComfortPersistedState): void => {
  if (typeof document === 'undefined') return;
  const dualActive = resolveEffectiveDualCoding(state);

  document.documentElement.setAttribute('data-font-scale', String(state.fontScale));
  document.documentElement.style.setProperty('--font-scale-factor', String(state.fontScale));
  document.documentElement.setAttribute('data-cvd', state.cvdMode);
  document.documentElement.setAttribute('data-high-contrast', String(state.highContrast));
  document.documentElement.setAttribute('data-tint', state.tintPreset);
  document.documentElement.style.setProperty('--irlen-tint-opacity', String(state.tintOpacity));

  if (document.body) {
    document.body.setAttribute('data-easy-font', String(state.easyReadingFont));
    document.body.setAttribute('data-airiness', state.textAiriness);
    document.body.setAttribute('data-calm-mode', String(state.calmMode));
    document.body.setAttribute('data-reading-ruler', String(state.readingRuler));
    document.body.setAttribute('data-comfort-preset', String(state.comfortPresetActive));
    document.body.setAttribute('data-dual-coding', String(dualActive));
  }

  if (state.easyReadingFont) {
    void loadEasyReadingFont().catch(() => {
      // Safe fallback to Noto Sans if lazy font chunk fails temporarily.
    });
  }
};

export const applyGlobalAudioMute = (muted: boolean): void => {
  soundEngine.setMuted(muted);
  speechAudio.setMuted(muted);
  musicalSynth.setMuted(muted);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('nush_audio_mute_sync', { detail: { muted } }));
  }
};

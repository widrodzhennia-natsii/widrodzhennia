import { create } from 'zustand';
import { ThemeMode, useThemeStore } from './useThemeStore';
import { DensityPreference, useLayoutPrefsStore } from './useLayoutPrefsStore';
import { soundEngine } from '../../services/soundEngineService';
import { advancedFormantSynth, speechAudio } from '../audio/formant-synth';
import { musicalSynth } from '../audio/musical-synth';
import {
  ComfortQuickPreset,
  ComfortToggleStyle,
  CvdMode,
  DEFAULT_COMFORT_PRESETS,
  DualCodingMode,
  FontScale,
  LinkedComfortTheme,
  LinkedContrastTheme,
  MAX_COMFORT_PRESETS,
  PresetDisplayMode,
  TextAiriness,
  TintPreset,
  getPresetThemeGlyph,
  sanitizeComfortPresets,
} from './comfortPresets';

export type {
  ComfortQuickPreset,
  ComfortToggleStyle,
  CvdMode,
  DualCodingMode,
  FontScale,
  LinkedComfortTheme,
  LinkedContrastTheme,
  PresetDisplayMode,
  TextAiriness,
  TintPreset,
} from './comfortPresets';

export interface ComfortPersistedState {
  theme: ThemeMode;
  comfortPresetActive: boolean;
  autoSwitchComfortTheme: boolean;
  linkedComfortTheme: LinkedComfortTheme;
  comfortToggleStyle: ComfortToggleStyle;
  comfortHintDismissed: boolean;
  presets: ComfortQuickPreset[];
  activePresetId: string | null;
  presetDisplayMode: PresetDisplayMode;
  easyReadingFont: boolean;
  textAiriness: TextAiriness;
  fontScale: FontScale;
  calmMode: boolean;
  readingRuler: boolean;
  flowDensity: DensityPreference;
  dialogueRevealWithSound: boolean;
  cvdMode: CvdMode;
  highContrast: boolean;
  followSystemContrast: boolean;
  autoSwitchContrastTheme: boolean;
  linkedContrastTheme: LinkedContrastTheme;
  contrastHintDismissed: boolean;
  dualCodingMode: DualCodingMode;
  tintPreset: TintPreset;
  tintOpacity: number;
}

const COMFORT_STORAGE_KEY = 'nush_comfort_v1';
const ALLOWED_SCALES: FontScale[] = [1, 1.15, 1.3, 1.5];
const ALLOWED_CVD_MODES: CvdMode[] = ['none', 'deuteranopia-protanopia', 'tritanopia'];
const ALLOWED_DUAL_MODES: DualCodingMode[] = ['auto', 'on', 'off'];
const ALLOWED_TINTS: TintPreset[] = ['none', 'warm-amber', 'cool-blue', 'soft-mint', 'rose-peach'];

const getSystemPrefersReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

const getSystemPrefersMoreContrast = (): boolean => {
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

const clampOpacity = (val: unknown): number => {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0.1;
  return Math.min(0.25, Math.max(0.05, Math.round(num * 100) / 100));
};

const loadComfortState = (): ComfortPersistedState => {
  const baseTheme = useThemeStore.getState().themeMode;
  const baseDensity = useLayoutPrefsStore.getState().densityMode;
  const sysReduced = getSystemPrefersReducedMotion();
  const sysContrast = getSystemPrefersMoreContrast();

  const defaults: ComfortPersistedState = {
    theme: baseTheme,
    comfortPresetActive: false,
    autoSwitchComfortTheme: false,
    linkedComfortTheme: 'comfort-light',
    comfortToggleStyle: 'switch',
    comfortHintDismissed: false,
    presets: DEFAULT_COMFORT_PRESETS.map((p) => ({ ...p })),
    activePresetId: null,
    presetDisplayMode: 'named_3',
    easyReadingFont: false,
    textAiriness: 'normal',
    fontScale: 1,
    calmMode: sysReduced,
    readingRuler: false,
    flowDensity: baseDensity,
    dialogueRevealWithSound: true,
    cvdMode: 'none',
    highContrast: sysContrast,
    followSystemContrast: true,
    autoSwitchContrastTheme: false,
    linkedContrastTheme: 'contrast-dark',
    contrastHintDismissed: false,
    dualCodingMode: 'auto',
    tintPreset: 'none',
    tintOpacity: 0.1,
  };

  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(COMFORT_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const scaleNum = Number(parsed.fontScale) as FontScale;
    const followSystemContrast =
      parsed.followSystemContrast !== undefined ? Boolean(parsed.followSystemContrast) : true;
    const storedHighContrast =
      parsed.highContrast !== undefined ? Boolean(parsed.highContrast) : sysContrast;
    const highContrast = followSystemContrast ? sysContrast || storedHighContrast : storedHighContrast;

    return {
      theme: baseTheme,
      comfortPresetActive: Boolean(parsed.comfortPresetActive),
      autoSwitchComfortTheme: Boolean(parsed.autoSwitchComfortTheme),
      linkedComfortTheme:
        parsed.linkedComfortTheme === 'comfort-dark' ? 'comfort-dark' : 'comfort-light',
      comfortToggleStyle: parsed.comfortToggleStyle === 'button' ? 'button' : 'switch',
      comfortHintDismissed: Boolean(parsed.comfortHintDismissed),
      presets: sanitizeComfortPresets(parsed.presets),
      activePresetId: typeof parsed.activePresetId === 'string' ? parsed.activePresetId : null,
      presetDisplayMode: parsed.presetDisplayMode === 'numbered_5' ? 'numbered_5' : 'named_3',
      easyReadingFont: Boolean(parsed.easyReadingFont),
      textAiriness: parsed.textAiriness === 'relaxed' ? 'relaxed' : 'normal',
      fontScale: ALLOWED_SCALES.includes(scaleNum) ? scaleNum : 1,
      calmMode: parsed.calmMode !== undefined ? Boolean(parsed.calmMode) : sysReduced,
      readingRuler: Boolean(parsed.readingRuler),
      flowDensity: baseDensity,
      dialogueRevealWithSound:
        parsed.dialogueRevealWithSound !== undefined ? Boolean(parsed.dialogueRevealWithSound) : true,
      cvdMode: ALLOWED_CVD_MODES.includes(parsed.cvdMode) ? parsed.cvdMode : 'none',
      highContrast,
      followSystemContrast,
      autoSwitchContrastTheme: Boolean(parsed.autoSwitchContrastTheme),
      linkedContrastTheme:
        parsed.linkedContrastTheme === 'contrast-light' ? 'contrast-light' : 'contrast-dark',
      contrastHintDismissed: Boolean(parsed.contrastHintDismissed),
      dualCodingMode: ALLOWED_DUAL_MODES.includes(parsed.dualCodingMode)
        ? parsed.dualCodingMode
        : 'auto',
      tintPreset: ALLOWED_TINTS.includes(parsed.tintPreset) ? parsed.tintPreset : 'none',
      tintOpacity: clampOpacity(parsed.tintOpacity),
    };
  } catch {
    return defaults;
  }
};

const persistComfortState = (state: ComfortPersistedState) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COMFORT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
};

export const applyComfortToDom = (state: ComfortPersistedState) => {
  if (typeof document === 'undefined') return;
  const dualActive = resolveEffectiveDualCoding(state);

  document.documentElement.setAttribute('data-font-scale', String(state.fontScale));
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
};

export const applyGlobalAudioMute = (muted: boolean) => {
  soundEngine.setMuted(muted);
  speechAudio.setMuted(muted);
  musicalSynth.setMuted(muted);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('nush_audio_mute_sync', { detail: { muted } }));
  }
};

const initialComfort = loadComfortState();
applyComfortToDom(initialComfort);

if (initialComfort.comfortPresetActive) {
  applyGlobalAudioMute(true);
}

interface ComfortStoreState extends ComfortPersistedState {
  isPanelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  togglePanel: () => void;

  setTheme: (theme: ThemeMode) => void;
  activateComfortMode: () => void;
  deactivateComfortMode: () => void;
  toggleComfortMode: () => void;
  setAutoSwitchComfortTheme: (enabled: boolean) => void;
  setLinkedComfortTheme: (theme: LinkedComfortTheme) => void;
  setComfortToggleStyle: (style: ComfortToggleStyle) => void;
  dismissComfortHint: () => void;

  setCvdMode: (mode: CvdMode) => void;
  setHighContrast: (enabled: boolean) => void;
  toggleHighContrast: () => void;
  setFollowSystemContrast: (enabled: boolean) => void;
  setAutoSwitchContrastTheme: (enabled: boolean) => void;
  setLinkedContrastTheme: (theme: LinkedContrastTheme) => void;
  dismissContrastHint: () => void;
  setDualCodingMode: (mode: DualCodingMode) => void;
  setTintPreset: (preset: TintPreset) => void;
  setTintOpacity: (opacity: number) => void;

  applyQuickPreset: (presetId: string) => void;
  saveNewPreset: (name?: string) => string | null;
  updatePresetFromCurrent: (presetId: string, customName?: string) => void;
  deleteCustomPreset: (presetId: string) => void;
  resetBuiltInPresets: () => void;
  setPresetDisplayMode: (mode: PresetDisplayMode) => void;

  setEasyReadingFont: (enabled: boolean) => void;
  setTextAiriness: (airiness: TextAiriness) => void;
  setFontScale: (scale: FontScale) => void;
  setCalmMode: (enabled: boolean) => void;
  setReadingRuler: (enabled: boolean) => void;
  setFlowDensity: (density: DensityPreference) => void;
  setDialogueRevealWithSound: (enabled: boolean) => void;
  playStaticAudioPreview: () => void;
  resetComfortDefaults: () => void;
}

const pickPersisted = (s: ComfortStoreState): ComfortPersistedState => ({
  theme: s.theme,
  comfortPresetActive: s.comfortPresetActive,
  autoSwitchComfortTheme: s.autoSwitchComfortTheme,
  linkedComfortTheme: s.linkedComfortTheme,
  comfortToggleStyle: s.comfortToggleStyle,
  comfortHintDismissed: s.comfortHintDismissed,
  presets: s.presets,
  activePresetId: s.activePresetId,
  presetDisplayMode: s.presetDisplayMode,
  easyReadingFont: s.easyReadingFont,
  textAiriness: s.textAiriness,
  fontScale: s.fontScale,
  calmMode: s.calmMode,
  readingRuler: s.readingRuler,
  flowDensity: s.flowDensity,
  dialogueRevealWithSound: s.dialogueRevealWithSound,
  cvdMode: s.cvdMode,
  highContrast: s.highContrast,
  followSystemContrast: s.followSystemContrast,
  autoSwitchContrastTheme: s.autoSwitchContrastTheme,
  linkedContrastTheme: s.linkedContrastTheme,
  contrastHintDismissed: s.contrastHintDismissed,
  dualCodingMode: s.dualCodingMode,
  tintPreset: s.tintPreset,
  tintOpacity: s.tintOpacity,
});

export const useComfortStore = create<ComfortStoreState>((set, get) => ({
  ...initialComfort,
  isPanelOpen: false,

  setPanelOpen: (isPanelOpen) => set({ isPanelOpen }),
  togglePanel: () => set((s) => ({ isPanelOpen: !s.isPanelOpen })),

  // Зміна кольорової палітри завжди ортогональна і НЕ вимикає активні режими комфорту/контрасту
  setTheme: (theme) => {
    useThemeStore.getState().setThemeMode(theme);
    const syncedTheme = useThemeStore.getState().themeMode;
    set((s) => {
      const next = { ...pickPersisted(s), theme: syncedTheme };
      applyComfortToDom(next);
      persistComfortState(next);
      return { theme: syncedTheme };
    });
  },

  activateComfortMode: () => {
    applyGlobalAudioMute(true);
    useLayoutPrefsStore.getState().setProlongedAnimations(false);

    const cur = get();
    let targetTheme = cur.theme;
    if (cur.autoSwitchComfortTheme) {
      useThemeStore.getState().setThemeMode(cur.linkedComfortTheme);
      targetTheme = useThemeStore.getState().themeMode;
    }

    set((s) => {
      const next: ComfortPersistedState = {
        ...pickPersisted(s),
        theme: targetTheme,
        comfortPresetActive: true,
        easyReadingFont: true,
        textAiriness: 'relaxed',
        calmMode: true,
        fontScale: s.fontScale === 1 ? 1.15 : s.fontScale,
      };
      applyComfortToDom(next);
      persistComfortState(next);
      return next;
    });
  },

  deactivateComfortMode: () => {
    const sysReduced = getSystemPrefersReducedMotion();
    set((s) => {
      const next: ComfortPersistedState = {
        ...pickPersisted(s),
        comfortPresetActive: false,
        activePresetId: null,
        easyReadingFont: false,
        textAiriness: 'normal',
        fontScale: 1,
        calmMode: sysReduced,
        readingRuler: false,
      };
      applyComfortToDom(next);
      persistComfortState(next);
      return next;
    });
  },

  toggleComfortMode: () => {
    if (get().comfortPresetActive) {
      get().deactivateComfortMode();
    } else {
      get().activateComfortMode();
    }
  },

  setAutoSwitchComfortTheme: (autoSwitchComfortTheme) =>
    set((s) => {
      const next = { ...pickPersisted(s), autoSwitchComfortTheme };
      persistComfortState(next);
      return { autoSwitchComfortTheme };
    }),

  setLinkedComfortTheme: (linkedComfortTheme) =>
    set((s) => {
      const next = { ...pickPersisted(s), linkedComfortTheme };
      persistComfortState(next);
      return { linkedComfortTheme };
    }),

  setComfortToggleStyle: (comfortToggleStyle) =>
    set((s) => {
      const next = { ...pickPersisted(s), comfortToggleStyle };
      persistComfortState(next);
      return { comfortToggleStyle };
    }),

  dismissComfortHint: () =>
    set((s) => {
      const next = { ...pickPersisted(s), comfortHintDismissed: true };
      persistComfortState(next);
      return { comfortHintDismissed: true };
    }),

  setCvdMode: (cvdMode) =>
    set((s) => {
      const next = { ...pickPersisted(s), cvdMode };
      applyComfortToDom(next);
      persistComfortState(next);
      return { cvdMode };
    }),

  setHighContrast: (highContrast) => {
    const cur = get();
    let targetTheme = cur.theme;
    if (highContrast && cur.autoSwitchContrastTheme) {
      useThemeStore.getState().setThemeMode(cur.linkedContrastTheme);
      targetTheme = useThemeStore.getState().themeMode;
    }
    set((s) => {
      const next = { ...pickPersisted(s), highContrast, theme: targetTheme };
      applyComfortToDom(next);
      persistComfortState(next);
      return { highContrast, theme: targetTheme };
    });
  },

  toggleHighContrast: () => {
    const nextVal = !get().highContrast;
    get().setHighContrast(nextVal);
  },

  setFollowSystemContrast: (followSystemContrast) =>
    set((s) => {
      const sysContrast = getSystemPrefersMoreContrast();
      const nextHighContrast = followSystemContrast ? sysContrast || s.highContrast : s.highContrast;
      const next = { ...pickPersisted(s), followSystemContrast, highContrast: nextHighContrast };
      applyComfortToDom(next);
      persistComfortState(next);
      return { followSystemContrast, highContrast: nextHighContrast };
    }),

  setAutoSwitchContrastTheme: (autoSwitchContrastTheme) =>
    set((s) => {
      const next = { ...pickPersisted(s), autoSwitchContrastTheme };
      persistComfortState(next);
      return { autoSwitchContrastTheme };
    }),

  setLinkedContrastTheme: (linkedContrastTheme) =>
    set((s) => {
      const next = { ...pickPersisted(s), linkedContrastTheme };
      persistComfortState(next);
      return { linkedContrastTheme };
    }),

  dismissContrastHint: () =>
    set((s) => {
      const next = { ...pickPersisted(s), contrastHintDismissed: true };
      persistComfortState(next);
      return { contrastHintDismissed: true };
    }),

  setDualCodingMode: (dualCodingMode) =>
    set((s) => {
      const next = { ...pickPersisted(s), dualCodingMode };
      applyComfortToDom(next);
      persistComfortState(next);
      return { dualCodingMode };
    }),

  setTintPreset: (tintPreset) =>
    set((s) => {
      const next = { ...pickPersisted(s), tintPreset };
      applyComfortToDom(next);
      persistComfortState(next);
      return { tintPreset };
    }),

  setTintOpacity: (opacity) =>
    set((s) => {
      const tintOpacity = clampOpacity(opacity);
      const next = { ...pickPersisted(s), tintOpacity };
      applyComfortToDom(next);
      persistComfortState(next);
      return { tintOpacity };
    }),

  applyQuickPreset: (presetId) => {
    const cur = get();
    const preset = cur.presets.find((p) => p.id === presetId);
    if (!preset) return;

    useThemeStore.getState().setThemeMode(preset.theme);
    const syncedTheme = useThemeStore.getState().themeMode;
    useLayoutPrefsStore.getState().setDensityMode(preset.flowDensity);
    if (preset.calmMode) {
      useLayoutPrefsStore.getState().setProlongedAnimations(false);
    }
    applyGlobalAudioMute(preset.audioMuted);

    set((s) => {
      const next: ComfortPersistedState = {
        ...pickPersisted(s),
        theme: syncedTheme,
        comfortPresetActive: true,
        activePresetId: preset.id,
        easyReadingFont: preset.easyReadingFont,
        textAiriness: preset.textAiriness,
        fontScale: preset.fontScale,
        calmMode: preset.calmMode,
        readingRuler: preset.readingRuler,
        flowDensity: preset.flowDensity,
        dialogueRevealWithSound: preset.dialogueRevealWithSound,
        cvdMode: preset.cvdMode ?? s.cvdMode,
        highContrast: preset.highContrast !== undefined ? preset.highContrast : s.highContrast,
        dualCodingMode: preset.dualCodingMode ?? s.dualCodingMode,
      };
      applyComfortToDom(next);
      persistComfortState(next);
      return next;
    });
  },

  saveNewPreset: (name) => {
    const cur = get();
    if (cur.presets.length >= MAX_COMFORT_PRESETS) return null;
    const cleanName = (name || '').trim().slice(0, 22) || `Мій ${cur.presets.length + 1}`;
    const newId = `preset_custom_${Date.now().toString(36)}`;
    const newPreset: ComfortQuickPreset = {
      id: newId,
      name: cleanName,
      icon: getPresetThemeGlyph(cur.theme),
      isBuiltIn: false,
      theme: cur.theme,
      easyReadingFont: cur.easyReadingFont,
      textAiriness: cur.textAiriness,
      fontScale: cur.fontScale,
      calmMode: cur.calmMode,
      readingRuler: cur.readingRuler,
      flowDensity: cur.flowDensity,
      dialogueRevealWithSound: cur.dialogueRevealWithSound,
      audioMuted: soundEngine.getIsMuted(),
      cvdMode: cur.cvdMode,
      highContrast: cur.highContrast,
      dualCodingMode: cur.dualCodingMode,
    };

    set((s) => {
      const updated = [...s.presets, newPreset].slice(0, MAX_COMFORT_PRESETS);
      const next = { ...pickPersisted(s), presets: updated, activePresetId: newId };
      persistComfortState(next);
      return { presets: updated, activePresetId: newId };
    });
    return newId;
  },

  updatePresetFromCurrent: (presetId, customName) => {
    const cur = get();
    const updated = cur.presets.map((p) => {
      if (p.id !== presetId) return p;
      const trimmed = typeof customName === 'string' && customName.trim() ? customName.trim().slice(0, 22) : p.name;
      return {
        ...p,
        name: trimmed,
        icon: getPresetThemeGlyph(cur.theme),
        theme: cur.theme,
        easyReadingFont: cur.easyReadingFont,
        textAiriness: cur.textAiriness,
        fontScale: cur.fontScale,
        calmMode: cur.calmMode,
        readingRuler: cur.readingRuler,
        flowDensity: cur.flowDensity,
        dialogueRevealWithSound: cur.dialogueRevealWithSound,
        audioMuted: soundEngine.getIsMuted(),
        cvdMode: cur.cvdMode,
        highContrast: cur.highContrast,
        dualCodingMode: cur.dualCodingMode,
      };
    });

    set((s) => {
      const next = { ...pickPersisted(s), presets: updated, activePresetId: presetId };
      persistComfortState(next);
      return { presets: updated, activePresetId: presetId };
    });
  },

  deleteCustomPreset: (presetId) => {
    set((s) => {
      if (s.presets.length <= 1) return s;
      const filtered = s.presets.filter((p) => p.id !== presetId);
      const nextActive = s.activePresetId === presetId ? null : s.activePresetId;
      const next = { ...pickPersisted(s), presets: filtered, activePresetId: nextActive };
      persistComfortState(next);
      return { presets: filtered, activePresetId: nextActive };
    });
  },

  resetBuiltInPresets: () => {
    set((s) => {
      const fresh = DEFAULT_COMFORT_PRESETS.map((p) => ({ ...p }));
      const next = { ...pickPersisted(s), presets: fresh, activePresetId: null };
      persistComfortState(next);
      return { presets: fresh, activePresetId: null };
    });
  },

  setPresetDisplayMode: (presetDisplayMode) =>
    set((s) => {
      const next = { ...pickPersisted(s), presetDisplayMode };
      persistComfortState(next);
      return { presetDisplayMode };
    }),

  setEasyReadingFont: (easyReadingFont) =>
    set((s) => {
      const next = { ...pickPersisted(s), easyReadingFont };
      applyComfortToDom(next);
      persistComfortState(next);
      return { easyReadingFont };
    }),

  setTextAiriness: (textAiriness) =>
    set((s) => {
      const next = { ...pickPersisted(s), textAiriness };
      applyComfortToDom(next);
      persistComfortState(next);
      return { textAiriness };
    }),

  setFontScale: (fontScale) =>
    set((s) => {
      const safeScale = ALLOWED_SCALES.includes(fontScale) ? fontScale : 1;
      const next = { ...pickPersisted(s), fontScale: safeScale };
      applyComfortToDom(next);
      persistComfortState(next);
      return { fontScale: safeScale };
    }),

  setCalmMode: (calmMode) =>
    set((s) => {
      if (calmMode) {
        useLayoutPrefsStore.getState().setProlongedAnimations(false);
      }
      const next = { ...pickPersisted(s), calmMode };
      applyComfortToDom(next);
      persistComfortState(next);
      return { calmMode };
    }),

  setReadingRuler: (readingRuler) =>
    set((s) => {
      const next = { ...pickPersisted(s), readingRuler };
      applyComfortToDom(next);
      persistComfortState(next);
      return { readingRuler };
    }),

  setFlowDensity: (flowDensity) => {
    useLayoutPrefsStore.getState().setDensityMode(flowDensity);
    set((s) => {
      const next = { ...pickPersisted(s), flowDensity };
      applyComfortToDom(next);
      persistComfortState(next);
      return { flowDensity };
    });
  },

  setDialogueRevealWithSound: (dialogueRevealWithSound) =>
    set((s) => {
      const next = { ...pickPersisted(s), dialogueRevealWithSound };
      persistComfortState(next);
      return { dialogueRevealWithSound };
    }),

  playStaticAudioPreview: () => {
    soundEngine.playQuietPreview();
    advancedFormantSynth.playQuietPreviewSequence();
  },

  resetComfortDefaults: () => {
    const sysReduced = getSystemPrefersReducedMotion();
    const sysContrast = getSystemPrefersMoreContrast();
    const curTheme = useThemeStore.getState().themeMode;
    const curDensity = useLayoutPrefsStore.getState().densityMode;
    const next: ComfortPersistedState = {
      theme: curTheme,
      comfortPresetActive: false,
      autoSwitchComfortTheme: false,
      linkedComfortTheme: 'comfort-light',
      comfortToggleStyle: 'switch',
      comfortHintDismissed: false,
      presets: DEFAULT_COMFORT_PRESETS.map((p) => ({ ...p })),
      activePresetId: null,
      presetDisplayMode: 'named_3',
      easyReadingFont: false,
      textAiriness: 'normal',
      fontScale: 1,
      calmMode: sysReduced,
      readingRuler: false,
      flowDensity: curDensity,
      dialogueRevealWithSound: true,
      cvdMode: 'none',
      highContrast: sysContrast,
      followSystemContrast: true,
      autoSwitchContrastTheme: false,
      linkedContrastTheme: 'contrast-dark',
      contrastHintDismissed: false,
      dualCodingMode: 'auto',
      tintPreset: 'none',
      tintOpacity: 0.1,
    };
    applyComfortToDom(next);
    persistComfortState(next);
    set(next);
  },
}));

// Синхронізація при зовнішній зміні теми, щільності чи системних медіа-переваг
useThemeStore.subscribe((state) => {
  const cur = useComfortStore.getState();
  if (cur.theme !== state.themeMode) {
    const next = { ...pickPersisted(cur), theme: state.themeMode };
    applyComfortToDom(next);
    persistComfortState(next);
    useComfortStore.setState({ theme: state.themeMode });
  }
});

useLayoutPrefsStore.subscribe((state) => {
  const cur = useComfortStore.getState();
  if (cur.flowDensity !== state.densityMode) {
    const next = { ...pickPersisted(cur), flowDensity: state.densityMode };
    persistComfortState(next);
    useComfortStore.setState({ flowDensity: state.densityMode });
  }
});

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotionQuery.addEventListener?.('change', (ev) => {
    useComfortStore.getState().setCalmMode(ev.matches);
  });

  const contrastQuery = window.matchMedia('(prefers-contrast: more)');
  contrastQuery.addEventListener?.('change', (ev) => {
    const st = useComfortStore.getState();
    if (st.followSystemContrast) {
      st.setHighContrast(ev.matches);
    }
  });
}

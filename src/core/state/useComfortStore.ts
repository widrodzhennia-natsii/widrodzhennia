import { create } from 'zustand';
import { ThemeMode, useThemeStore } from './useThemeStore';
import { DensityPreference, useLayoutPrefsStore } from './useLayoutPrefsStore';
import { soundEngine } from '../../services/soundEngineService';
import { advancedFormantSynth } from '../audio/formant-synth';
import {
  DEFAULT_COMFORT_PRESETS,
  MAX_COMFORT_PRESETS,
} from './comfortPresets';
import {
  ALLOWED_DEPTH_MODES,
  ALLOWED_KEYPAD_MODES,
  ALLOWED_SANDBOX_FOCUS_TINT_POLICIES,
  ALLOWED_SCALES,
  ComfortPersistedState,
  ComfortToggleStyle,
  CvdMode,
  DepthMode,
  DualCodingMode,
  FontScale,
  KeypadMode,
  LinkedComfortTheme,
  LinkedContrastTheme,
  PresetDisplayMode,
  SandboxFocusTintPolicy,
  TextAiriness,
  TintPreset,
  buildDefaultComfortState,
} from './comfort/comfortTypes';
import type { EnginePaletteMode } from '../contracts/engine.contract';
import {
  applyComfortToDom,
  applyGlobalAudioMute,
  getSystemPrefersMoreContrast,
  getSystemPrefersReducedMotion,
} from './comfort/comfortDomBridge';
import {
  buildCustomComfortPreset,
  clampOpacity,
  loadComfortState,
  persistComfortState,
  pickComfortPersisted,
  updatePresetWithCurrent,
} from './comfort/comfortStorage';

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
export type {
  ComfortPersistedState,
  DepthMode,
  KeypadMode,
  SandboxFocusTintPolicy,
} from './comfort/comfortTypes';
export {
  applyComfortToDom,
  applyGlobalAudioMute,
  resolveEffectiveDualCoding,
} from './comfort/comfortDomBridge';

const initialComfort = loadComfortState();
applyComfortToDom(initialComfort);

if (initialComfort.comfortPresetActive) {
  applyGlobalAudioMute(true);
}

interface ComfortStoreState extends ComfortPersistedState {
  isPanelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  togglePanel: () => void;
  sessionFocusPaletteMode: EnginePaletteMode | null;
  sessionExternalPaletteMode: EnginePaletteMode | null;
  setSessionFocusPaletteMode: (mode: EnginePaletteMode | null) => void;
  setSessionExternalPaletteMode: (mode: EnginePaletteMode | null) => void;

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
  setKeypadMode: (mode: KeypadMode) => void;
  setDepthMode: (mode: DepthMode) => void;
  setSandboxFocusTintPolicy: (policy: SandboxFocusTintPolicy) => void;
  playStaticAudioPreview: () => void;
  resetComfortDefaults: () => void;
}

const commitPatch = (
  set: (fn: (s: ComfortStoreState) => Partial<ComfortStoreState> | ComfortStoreState) => void,
  buildPatch: (s: ComfortStoreState) => Partial<ComfortPersistedState>,
  syncDom = false
) =>
  set((s) => {
    const patch = buildPatch(s);
    const next = { ...pickComfortPersisted(s), ...patch };
    if (syncDom) applyComfortToDom(next);
    persistComfortState(next);
    return patch;
  });

export const useComfortStore = create<ComfortStoreState>((set, get) => ({
  ...initialComfort,
  isPanelOpen: false,
  sessionFocusPaletteMode: null,
  sessionExternalPaletteMode: null,

  setPanelOpen: (isPanelOpen) => set({ isPanelOpen }),
  togglePanel: () => set((s) => ({ isPanelOpen: !s.isPanelOpen })),
  setSessionFocusPaletteMode: (sessionFocusPaletteMode) => set({ sessionFocusPaletteMode }),
  setSessionExternalPaletteMode: (sessionExternalPaletteMode) => set({ sessionExternalPaletteMode }),

  setTheme: (theme) => {
    useThemeStore.getState().setThemeMode(theme);
    const syncedTheme = useThemeStore.getState().themeMode;
    commitPatch(set, () => ({ theme: syncedTheme }), true);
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

    commitPatch(
      set,
      (s) => ({
        theme: targetTheme,
        comfortPresetActive: true,
        easyReadingFont: true,
        textAiriness: 'relaxed',
        calmMode: true,
        fontScale: s.fontScale === 1 ? 1.15 : s.fontScale,
      }),
      true
    );
  },

  deactivateComfortMode: () => {
    const sysReduced = getSystemPrefersReducedMotion();
    commitPatch(
      set,
      () => ({
        comfortPresetActive: false,
        activePresetId: null,
        easyReadingFont: false,
        textAiriness: 'normal',
        fontScale: 1,
        calmMode: sysReduced,
        readingRuler: false,
      }),
      true
    );
  },

  toggleComfortMode: () => {
    if (get().comfortPresetActive) {
      get().deactivateComfortMode();
    } else {
      get().activateComfortMode();
    }
  },

  setAutoSwitchComfortTheme: (autoSwitchComfortTheme) =>
    commitPatch(set, () => ({ autoSwitchComfortTheme })),
  setLinkedComfortTheme: (linkedComfortTheme) =>
    commitPatch(set, () => ({ linkedComfortTheme })),
  setComfortToggleStyle: (comfortToggleStyle) =>
    commitPatch(set, () => ({ comfortToggleStyle })),
  dismissComfortHint: () => commitPatch(set, () => ({ comfortHintDismissed: true })),

  setCvdMode: (cvdMode) => commitPatch(set, () => ({ cvdMode }), true),

  setHighContrast: (highContrast) => {
    const cur = get();
    let targetTheme = cur.theme;
    if (highContrast && cur.autoSwitchContrastTheme) {
      useThemeStore.getState().setThemeMode(cur.linkedContrastTheme);
      targetTheme = useThemeStore.getState().themeMode;
    }
    commitPatch(set, () => ({ highContrast, theme: targetTheme }), true);
  },

  toggleHighContrast: () => {
    get().setHighContrast(!get().highContrast);
  },

  setFollowSystemContrast: (followSystemContrast) => {
    const sysContrast = getSystemPrefersMoreContrast();
    commitPatch(
      set,
      (s) => ({
        followSystemContrast,
        highContrast: followSystemContrast ? sysContrast || s.highContrast : s.highContrast,
      }),
      true
    );
  },

  setAutoSwitchContrastTheme: (autoSwitchContrastTheme) =>
    commitPatch(set, () => ({ autoSwitchContrastTheme })),
  setLinkedContrastTheme: (linkedContrastTheme) =>
    commitPatch(set, () => ({ linkedContrastTheme })),
  dismissContrastHint: () => commitPatch(set, () => ({ contrastHintDismissed: true })),

  setDualCodingMode: (dualCodingMode) => commitPatch(set, () => ({ dualCodingMode }), true),
  setTintPreset: (tintPreset) => commitPatch(set, () => ({ tintPreset }), true),
  setTintOpacity: (opacity) =>
    commitPatch(set, () => ({ tintOpacity: clampOpacity(opacity) }), true),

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

    commitPatch(
      set,
      (s) => ({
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
      }),
      true
    );
  },

  saveNewPreset: (name) => {
    const cur = get();
    if (cur.presets.length >= MAX_COMFORT_PRESETS) return null;
    const newPreset = buildCustomComfortPreset(cur, name);
    commitPatch(set, (s) => ({
      presets: [...s.presets, newPreset].slice(0, MAX_COMFORT_PRESETS),
      activePresetId: newPreset.id,
    }));
    return newPreset.id;
  },

  updatePresetFromCurrent: (presetId, customName) => {
    const cur = get();
    const updated = cur.presets.map((p) =>
      p.id === presetId ? updatePresetWithCurrent(p, cur, customName) : p
    );
    commitPatch(set, () => ({ presets: updated, activePresetId: presetId }));
  },

  deleteCustomPreset: (presetId) =>
    set((s) => {
      if (s.presets.length <= 1) return s;
      const filtered = s.presets.filter((p) => p.id !== presetId);
      const nextActive = s.activePresetId === presetId ? null : s.activePresetId;
      const next = { ...pickComfortPersisted(s), presets: filtered, activePresetId: nextActive };
      persistComfortState(next);
      return { presets: filtered, activePresetId: nextActive };
    }),

  resetBuiltInPresets: () => {
    const fresh = DEFAULT_COMFORT_PRESETS.map((p) => ({ ...p }));
    commitPatch(set, () => ({ presets: fresh, activePresetId: null }));
  },

  setPresetDisplayMode: (presetDisplayMode) => commitPatch(set, () => ({ presetDisplayMode })),
  setEasyReadingFont: (easyReadingFont) =>
    commitPatch(set, () => ({ easyReadingFont }), true),
  setTextAiriness: (textAiriness) => commitPatch(set, () => ({ textAiriness }), true),
  setFontScale: (fontScale) =>
    commitPatch(set, () => ({ fontScale: ALLOWED_SCALES.includes(fontScale) ? fontScale : 1 }), true),
  setCalmMode: (calmMode) => {
    if (calmMode) {
      useLayoutPrefsStore.getState().setProlongedAnimations(false);
    }
    commitPatch(set, () => ({ calmMode }), true);
  },
  setReadingRuler: (readingRuler) => commitPatch(set, () => ({ readingRuler }), true),
  setFlowDensity: (flowDensity) => {
    useLayoutPrefsStore.getState().setDensityMode(flowDensity);
    commitPatch(set, () => ({ flowDensity }), true);
  },
  setDialogueRevealWithSound: (dialogueRevealWithSound) =>
    commitPatch(set, () => ({ dialogueRevealWithSound })),
  setKeypadMode: (keypadMode) =>
    commitPatch(set, () => ({
      keypadMode: ALLOWED_KEYPAD_MODES.includes(keypadMode) ? keypadMode : 'auto',
    })),
  setDepthMode: (depthMode) =>
    commitPatch(set, () => ({
      depthMode: ALLOWED_DEPTH_MODES.includes(depthMode) ? depthMode : 'standard',
    })),
  setSandboxFocusTintPolicy: (policy) => {
    const validPolicy = ALLOWED_SANDBOX_FOCUS_TINT_POLICIES.includes(policy)
      ? policy
      : 'user_toggle';
    commitPatch(set, () => ({ sandboxFocusTintPolicy: validPolicy }));
    set({ sessionFocusPaletteMode: null, sessionExternalPaletteMode: null });
  },

  playStaticAudioPreview: () => {
    soundEngine.playQuietPreview();
    advancedFormantSynth.playQuietPreviewSequence();
  },

  resetComfortDefaults: () => {
    const next = buildDefaultComfortState({
      theme: useThemeStore.getState().themeMode,
      flowDensity: useLayoutPrefsStore.getState().densityMode,
      calmMode: getSystemPrefersReducedMotion(),
      highContrast: getSystemPrefersMoreContrast(),
    });
    applyComfortToDom(next);
    persistComfortState(next);
    set({
      ...next,
      sessionFocusPaletteMode: null,
      sessionExternalPaletteMode: null,
    });
  },
}));

useThemeStore.subscribe((state) => {
  const cur = useComfortStore.getState();
  if (cur.theme !== state.themeMode) {
    const next = { ...pickComfortPersisted(cur), theme: state.themeMode };
    applyComfortToDom(next);
    persistComfortState(next);
    useComfortStore.setState({ theme: state.themeMode });
  }
});

useLayoutPrefsStore.subscribe((state) => {
  const cur = useComfortStore.getState();
  if (cur.flowDensity !== state.densityMode) {
    const next = { ...pickComfortPersisted(cur), flowDensity: state.densityMode };
    persistComfortState(next);
    useComfortStore.setState({ flowDensity: state.densityMode });
  }
});

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', (ev) => {
    useComfortStore.getState().setCalmMode(ev.matches);
  });

  window.matchMedia('(prefers-contrast: more)').addEventListener?.('change', (ev) => {
    const st = useComfortStore.getState();
    if (st.followSystemContrast) {
      st.setHighContrast(ev.matches);
    }
  });
}

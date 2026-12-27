import { soundEngine } from '../../../services/soundEngineService';
import { getPresetThemeGlyph, sanitizeComfortPresets } from '../comfortPresets';
import { useThemeStore } from '../useThemeStore';
import { useLayoutPrefsStore } from '../useLayoutPrefsStore';
import {
  ALLOWED_CVD_MODES,
  ALLOWED_DEPTH_MODES,
  ALLOWED_DUAL_MODES,
  ALLOWED_KEYPAD_MODES,
  ALLOWED_SANDBOX_FOCUS_TINT_POLICIES,
  ALLOWED_SCALES,
  ALLOWED_TINTS,
  COMFORT_STORAGE_KEY,
  ComfortPersistedState,
  ComfortQuickPreset,
  FontScale,
  buildDefaultComfortState,
} from './comfortTypes';
import {
  getSystemPrefersMoreContrast,
  getSystemPrefersReducedMotion,
} from './comfortDomBridge';
import { readRaw, writeJson } from '../../storage/safeLocalStorage';

export const clampOpacity = (val: unknown): number => {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0.1;
  return Math.min(0.25, Math.max(0.05, Math.round(num * 100) / 100));
};

export const loadComfortState = (): ComfortPersistedState => {
  const baseTheme = useThemeStore.getState().themeMode;
  const baseDensity = useLayoutPrefsStore.getState().densityMode;
  const sysReduced = getSystemPrefersReducedMotion();
  const sysContrast = getSystemPrefersMoreContrast();

  const defaults = buildDefaultComfortState({
    theme: baseTheme,
    flowDensity: baseDensity,
    calmMode: sysReduced,
    highContrast: sysContrast,
  });

  try {
    const raw = readRaw(COMFORT_STORAGE_KEY);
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
      keypadMode: ALLOWED_KEYPAD_MODES.includes(parsed.keypadMode) ? parsed.keypadMode : 'auto',
      depthMode: ALLOWED_DEPTH_MODES.includes(parsed.depthMode) ? parsed.depthMode : 'standard',
      sandboxFocusTintPolicy: ALLOWED_SANDBOX_FOCUS_TINT_POLICIES.includes(
        parsed.sandboxFocusTintPolicy
      )
        ? parsed.sandboxFocusTintPolicy
        : 'user_toggle',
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

export const persistComfortState = (state: ComfortPersistedState): void => {
  writeJson(COMFORT_STORAGE_KEY, state);
};

export const pickComfortPersisted = (s: ComfortPersistedState): ComfortPersistedState => ({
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
  keypadMode: s.keypadMode,
  depthMode: s.depthMode,
  sandboxFocusTintPolicy: s.sandboxFocusTintPolicy,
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

export const buildCustomComfortPreset = (
  cur: ComfortPersistedState,
  name?: string
): ComfortQuickPreset => {
  const cleanName = (name || '').trim().slice(0, 22) || `Мій ${cur.presets.length + 1}`;
  return {
    id: `preset_custom_${Date.now().toString(36)}`,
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
};

export const updatePresetWithCurrent = (
  p: ComfortQuickPreset,
  cur: ComfortPersistedState,
  customName?: string
): ComfortQuickPreset => {
  const trimmed =
    typeof customName === 'string' && customName.trim() ? customName.trim().slice(0, 22) : p.name;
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
};

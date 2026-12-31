import type { ThemeMode } from '../useThemeStore';
import type { DensityPreference } from '../useLayoutPrefsStore';
import {
  ComfortQuickPreset,
  ComfortToggleStyle,
  CvdMode,
  DEFAULT_COMFORT_PRESETS,
  DualCodingMode,
  FontScale,
  LinkedComfortTheme,
  LinkedContrastTheme,
  PresetDisplayMode,
  TextAiriness,
  TintPreset,
} from '../comfortPresets';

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
} from '../comfortPresets';

export type KeypadMode = 'auto' | 'always_internal' | 'system_only';
export type DepthMode = 'support' | 'standard' | 'challenge';
export type SandboxFocusTintPolicy = 'system_only' | 'user_toggle' | 'focus_tint_default';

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
  keypadMode: KeypadMode;
  depthMode: DepthMode;
  sandboxFocusTintPolicy: SandboxFocusTintPolicy;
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

export const COMFORT_STORAGE_KEY = 'nush_comfort_v1';
export const ALLOWED_SCALES: FontScale[] = [0.95, 1, 1.15, 1.3, 1.5];
export const ALLOWED_KEYPAD_MODES: KeypadMode[] = ['auto', 'always_internal', 'system_only'];
export const ALLOWED_DEPTH_MODES: DepthMode[] = ['support', 'standard', 'challenge'];
export const ALLOWED_SANDBOX_FOCUS_TINT_POLICIES: SandboxFocusTintPolicy[] = [
  'system_only',
  'user_toggle',
  'focus_tint_default',
];
export const ALLOWED_CVD_MODES: CvdMode[] = ['none', 'deuteranopia-protanopia', 'tritanopia'];
export const ALLOWED_DUAL_MODES: DualCodingMode[] = ['auto', 'on', 'off'];
export const ALLOWED_TINTS: TintPreset[] = [
  'none',
  'warm-amber',
  'cool-blue',
  'soft-mint',
  'rose-peach',
];

export const buildDefaultComfortState = (opts: {
  theme: ThemeMode;
  flowDensity: DensityPreference;
  calmMode: boolean;
  highContrast: boolean;
}): ComfortPersistedState => ({
  theme: opts.theme,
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
  calmMode: opts.calmMode,
  readingRuler: false,
  flowDensity: opts.flowDensity,
  dialogueRevealWithSound: true,
  keypadMode: 'auto',
  depthMode: 'standard',
  sandboxFocusTintPolicy: 'user_toggle',
  cvdMode: 'none',
  highContrast: opts.highContrast,
  followSystemContrast: true,
  autoSwitchContrastTheme: false,
  linkedContrastTheme: 'contrast-dark',
  contrastHintDismissed: false,
  dualCodingMode: 'auto',
  tintPreset: 'none',
  tintOpacity: 0.1,
});

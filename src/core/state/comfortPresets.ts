import { ThemeMode, THEME_OPTIONS } from './useThemeStore';
import { DensityPreference } from './useLayoutPrefsStore';

export const MAX_COMFORT_PRESETS = 10;

export type TextAiriness = 'normal' | 'relaxed';
export type FontScale = 0.95 | 1 | 1.15 | 1.3 | 1.5;
export type PresetDisplayMode = 'numbered_5' | 'named_3';
export type ComfortToggleStyle = 'switch' | 'button';
export type LinkedComfortTheme = 'comfort-light' | 'comfort-dark';
export type LinkedContrastTheme = 'contrast-light' | 'contrast-dark';
export type CvdMode = 'none' | 'deuteranopia-protanopia' | 'tritanopia';
export type DualCodingMode = 'auto' | 'on' | 'off';
export type TintPreset = 'none' | 'warm-amber' | 'cool-blue' | 'soft-mint' | 'rose-peach';

export interface ComfortQuickPreset {
  id: string;
  name: string;
  icon: string;
  isBuiltIn: boolean;
  theme: ThemeMode;
  easyReadingFont: boolean;
  textAiriness: TextAiriness;
  fontScale: FontScale;
  calmMode: boolean;
  readingRuler: boolean;
  flowDensity: DensityPreference;
  dialogueRevealWithSound: boolean;
  audioMuted: boolean;
  cvdMode?: CvdMode;
  highContrast?: boolean;
  dualCodingMode?: DualCodingMode;
}

const ALLOWED_THEME_IDS = new Set<ThemeMode>(THEME_OPTIONS.map((t) => t.id));
const ALLOWED_SCALES: FontScale[] = [0.95, 1, 1.15, 1.3, 1.5];
const ALLOWED_DENSITIES = new Set<DensityPreference>(['auto', 'slides', 'cascade', 'document']);
const ALLOWED_CVD = new Set<CvdMode>(['none', 'deuteranopia-protanopia', 'tritanopia']);
const ALLOWED_DUAL = new Set<DualCodingMode>(['auto', 'on', 'off']);

export const DEFAULT_COMFORT_PRESETS: ComfortQuickPreset[] = [
  {
    id: 'preset_day_calm',
    name: 'Денний',
    icon: '🪶',
    isBuiltIn: true,
    theme: 'comfort-light',
    easyReadingFont: true,
    textAiriness: 'relaxed',
    fontScale: 1.15,
    calmMode: true,
    readingRuler: false,
    flowDensity: 'auto',
    dialogueRevealWithSound: false,
    audioMuted: true,
    cvdMode: 'none',
    highContrast: false,
    dualCodingMode: 'auto',
  },
  {
    id: 'preset_evening_soft',
    name: 'Вечірній',
    icon: '🦉',
    isBuiltIn: true,
    theme: 'comfort-dark',
    easyReadingFont: true,
    textAiriness: 'relaxed',
    fontScale: 1.15,
    calmMode: true,
    readingRuler: true,
    flowDensity: 'auto',
    dialogueRevealWithSound: false,
    audioMuted: true,
    cvdMode: 'none',
    highContrast: false,
    dualCodingMode: 'auto',
  },
  {
    id: 'preset_okabe_ito',
    name: 'Okabe–Ito',
    icon: '🔷',
    isBuiltIn: true,
    theme: 'comfort-light',
    easyReadingFont: true,
    textAiriness: 'relaxed',
    fontScale: 1.15,
    calmMode: true,
    readingRuler: false,
    flowDensity: 'auto',
    dialogueRevealWithSound: false,
    audioMuted: true,
    cvdMode: 'deuteranopia-protanopia',
    highContrast: false,
    dualCodingMode: 'on',
  },
  {
    id: 'preset_focus_mono',
    name: 'Фокус 0%',
    icon: '📏',
    isBuiltIn: true,
    theme: 'mono-light',
    easyReadingFont: true,
    textAiriness: 'relaxed',
    fontScale: 1.3,
    calmMode: true,
    readingRuler: true,
    flowDensity: 'slides',
    dialogueRevealWithSound: false,
    audioMuted: true,
    cvdMode: 'none',
    highContrast: false,
    dualCodingMode: 'on',
  },
  {
    id: 'preset_large_text',
    name: 'Крупний',
    icon: '🔍',
    isBuiltIn: true,
    theme: 'comfort-light',
    easyReadingFont: true,
    textAiriness: 'relaxed',
    fontScale: 1.5,
    calmMode: true,
    readingRuler: false,
    flowDensity: 'cascade',
    dialogueRevealWithSound: false,
    audioMuted: true,
    cvdMode: 'none',
    highContrast: false,
    dualCodingMode: 'auto',
  },
];

export const sanitizeComfortPresets = (raw: unknown): ComfortQuickPreset[] => {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_COMFORT_PRESETS.map((p) => ({ ...p }));
  }

  const normalized: ComfortQuickPreset[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<ComfortQuickPreset>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `preset_${normalized.length + 1}`;
    const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 22) : `Набір ${normalized.length + 1}`;
    const rawIcon = typeof obj.icon === 'string' && obj.icon.trim() ? obj.icon.trim().slice(0, 4) : '✨';
    const icon = rawIcon === '🕯️' || rawIcon === '🕯' ? '🦉' : rawIcon;
    const theme = obj.theme && ALLOWED_THEME_IDS.has(obj.theme) ? obj.theme : 'comfort-light';
    const scaleNum = Number(obj.fontScale) as FontScale;
    const flowDensity =
      obj.flowDensity && ALLOWED_DENSITIES.has(obj.flowDensity) ? obj.flowDensity : 'auto';
    const cvdMode = obj.cvdMode && ALLOWED_CVD.has(obj.cvdMode) ? obj.cvdMode : 'none';
    const dualCodingMode =
      obj.dualCodingMode && ALLOWED_DUAL.has(obj.dualCodingMode) ? obj.dualCodingMode : 'auto';

    normalized.push({
      id,
      name,
      icon,
      isBuiltIn: Boolean(obj.isBuiltIn),
      theme,
      easyReadingFont: obj.easyReadingFont !== undefined ? Boolean(obj.easyReadingFont) : true,
      textAiriness: obj.textAiriness === 'normal' ? 'normal' : 'relaxed',
      fontScale: ALLOWED_SCALES.includes(scaleNum) ? scaleNum : 1.15,
      calmMode: obj.calmMode !== undefined ? Boolean(obj.calmMode) : true,
      readingRuler: Boolean(obj.readingRuler),
      flowDensity,
      dialogueRevealWithSound: Boolean(obj.dialogueRevealWithSound),
      audioMuted: obj.audioMuted !== undefined ? Boolean(obj.audioMuted) : true,
      cvdMode,
      highContrast: Boolean(obj.highContrast),
      dualCodingMode,
    });

    if (normalized.length >= MAX_COMFORT_PRESETS) break;
  }

  return normalized.length > 0 ? normalized : DEFAULT_COMFORT_PRESETS.map((p) => ({ ...p }));
};

export const getPresetPageSize = (displayMode: PresetDisplayMode): number =>
  displayMode === 'numbered_5' ? 5 : 3;

export const getPresetThemeGlyph = (theme: ThemeMode): string => {
  switch (theme) {
    case 'cream':
      return '☀';
    case 'sage':
      return '🌿';
    case 'nordic':
      return '❄';
    case 'lavender':
      return '🪻';
    case 'comfort-light':
      return '🪶';
    case 'contrast-light':
      return '🔆';
    case 'focus':
      return '🌙';
    case 'cozy':
      return '🏡';
    case 'comfort-dark':
      return '🦉';
    case 'contrast-dark':
      return '⚡';
    case 'mono-light':
      return '◐';
    case 'mono-dark':
      return '◑';
    default:
      return '🎨';
  }
};

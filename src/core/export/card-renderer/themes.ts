import { MicroExportResolutionScale } from '../../contracts/microFeed.contract';
import type {
  CanvasThemePalette,
  ExportAspectRatio,
  ExportCanvasDimensions,
} from './types';

export const EXPORT_ASPECT_DIMENSIONS: Record<ExportAspectRatio, ExportCanvasDimensions> = {
  '9:16': { width: 540, height: 960, aspectRatio: '9:16', label: '9:16 (Сторіз / Reels)' },
  '1:1': { width: 640, height: 640, aspectRatio: '1:1', label: '1:1 (Квадрат)' },
  '16:9': { width: 960, height: 540, aspectRatio: '16:9', label: '16:9 (Відео / Екран)' },
};

const EXPORT_DIMENSIONS_BY_SCALE: Record<
  MicroExportResolutionScale,
  Record<ExportAspectRatio, ExportCanvasDimensions>
> = {
  compact: {
    '9:16': { width: 540, height: 960, aspectRatio: '9:16', label: '9:16 (540p · Сторіз / Reels)' },
    '1:1': { width: 540, height: 540, aspectRatio: '1:1', label: '1:1 (540p · Квадрат)' },
    '16:9': { width: 960, height: 540, aspectRatio: '16:9', label: '16:9 (540p · Відео / Екран)' },
  },
  standard: {
    '9:16': { width: 720, height: 1280, aspectRatio: '9:16', label: '9:16 (720p · Сторіз / Reels)' },
    '1:1': { width: 720, height: 720, aspectRatio: '1:1', label: '1:1 (720p · Квадрат)' },
    '16:9': { width: 1280, height: 720, aspectRatio: '16:9', label: '16:9 (720p · Відео / Екран)' },
  },
  hd: {
    '9:16': { width: 1080, height: 1920, aspectRatio: '9:16', label: '9:16 (1080p Full HD)' },
    '1:1': { width: 1080, height: 1080, aspectRatio: '1:1', label: '1:1 (1080p Full HD)' },
    '16:9': { width: 1920, height: 1080, aspectRatio: '16:9', label: '16:9 (1080p Full HD)' },
  },
};

export function resolveExportDimensions(
  aspectRatio: ExportAspectRatio,
  resolutionScale: MicroExportResolutionScale = 'standard'
): ExportCanvasDimensions {
  const scaleMap = EXPORT_DIMENSIONS_BY_SCALE[resolutionScale] || EXPORT_DIMENSIONS_BY_SCALE.standard;
  return scaleMap[aspectRatio] || EXPORT_ASPECT_DIMENSIONS[aspectRatio];
}

const DEFAULT_THEME: CanvasThemePalette = {
  bg: '#f5f2eb',
  surface: '#ffffff',
  surfaceAlt: '#f9f6f0',
  border: '#d6cfc2',
  text: '#1f2937',
  textMuted: '#5b6472',
  primaryDark: '#1d4d3e',
  accent: '#d97706',
  accentText: '#ffffff',
  okBorder: '#15803d',
  hlBg: '#fef3c7',
  fontFamily: 'system-ui, -apple-system, "Noto Sans", sans-serif',
};

export function resolveActiveCanvasTheme(): CanvasThemePalette {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return DEFAULT_THEME;
  }
  const styles = window.getComputedStyle(document.documentElement);
  const readVar = (name: string, fallback: string) => {
    const val = styles.getPropertyValue(name).trim();
    return val || fallback;
  };
  return {
    bg: readVar('--bg', DEFAULT_THEME.bg),
    surface: readVar('--surface', DEFAULT_THEME.surface),
    surfaceAlt: readVar('--surface-alt', DEFAULT_THEME.surfaceAlt),
    border: readVar('--border', DEFAULT_THEME.border),
    text: readVar('--text', DEFAULT_THEME.text),
    textMuted: readVar('--text-muted', DEFAULT_THEME.textMuted),
    primaryDark: readVar('--primary-dark', DEFAULT_THEME.primaryDark),
    accent: readVar('--accent', DEFAULT_THEME.accent),
    accentText: readVar('--accent-text', DEFAULT_THEME.accentText),
    okBorder: readVar('--ok-border', DEFAULT_THEME.okBorder),
    hlBg: readVar('--hl-bg', DEFAULT_THEME.hlBg),
    fontFamily: DEFAULT_THEME.fontFamily,
  };
}

export function cssColorToRgbTuple(color: string): [number, number, number] | null {
  const c = color.trim();
  const hexMatch = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    const hex = hexMatch[1];
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
      ];
    }
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  const rgbMatch = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return null;
}

export function extractThemeSeedColors(theme: CanvasThemePalette): Array<[number, number, number]> {
  const candidates = [
    theme.bg,
    theme.surface,
    theme.surfaceAlt,
    theme.border,
    theme.text,
    theme.textMuted,
    theme.primaryDark,
    theme.accent,
    theme.accentText,
    theme.okBorder,
    theme.hlBg,
  ];
  const out: Array<[number, number, number]> = [];
  for (const col of candidates) {
    const rgb = cssColorToRgbTuple(col);
    if (rgb) out.push(rgb);
  }
  return out;
}

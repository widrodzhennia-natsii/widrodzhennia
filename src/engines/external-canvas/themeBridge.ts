import type {
  CanvasGameThemePolicy,
  CanvasGameThemeTokens,
} from '../../core/contracts/canvasGame.contract';
import type { EnginePaletteMode } from '../../core/contracts/engine.contract';
import type { SandboxPaletteMode } from '../../core/contracts/campaign.contract';

const DEFAULT_TOKENS: CanvasGameThemeTokens = {
  bg: '#faf8f5',
  surface: '#ffffff',
  surfaceAlt: '#f2eee7',
  border: '#d8d2c7',
  text: '#1f2328',
  textMuted: '#5b616a',
  accent: '#2f6f62',
  ok: '#2e7d32',
  warn: '#b45309',
  err: '#b91c1c',
  isMono: false,
};

function readCssVar(styles: CSSStyleDeclaration, names: string[], fallback: string): string {
  for (const name of names) {
    const val = styles.getPropertyValue(name)?.trim();
    if (val) return val;
  }
  return fallback;
}

export function detectMonoTheme(el?: HTMLElement | null): boolean {
  if (!el) return false;
  const themeAttr = String(el.dataset?.theme || '').toLowerCase();
  const className = String(el.className || '').toLowerCase();
  const combined = `${themeAttr} ${className}`;
  return /(?:^|[\s_-])(mono|monochrome|bw|ink|eink|e-ink|grayscale)(?:$|[\s_-])/.test(combined);
}

/**
 * Reads active Combine CSS custom properties into a flat serializable token bag
 * that can be safely posted to a sandboxed Canvas game iframe.
 */
export function readSystemThemeTokens(root?: HTMLElement | null): CanvasGameThemeTokens {
  const target =
    root || (typeof document !== 'undefined' ? document.documentElement : null);
  if (!target || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return { ...DEFAULT_TOKENS };
  }

  const styles = window.getComputedStyle(target);
  return {
    bg: readCssVar(styles, ['--bg', '--color-bg'], DEFAULT_TOKENS.bg),
    surface: readCssVar(styles, ['--surface', '--color-surface'], DEFAULT_TOKENS.surface),
    surfaceAlt: readCssVar(styles, ['--surface-alt', '--color-bg'], DEFAULT_TOKENS.surfaceAlt),
    border: readCssVar(styles, ['--border', '--color-border'], DEFAULT_TOKENS.border),
    text: readCssVar(styles, ['--text', '--color-text'], DEFAULT_TOKENS.text),
    textMuted: readCssVar(styles, ['--text-muted', '--color-muted'], DEFAULT_TOKENS.textMuted),
    accent: readCssVar(styles, ['--accent', '--color-primary'], DEFAULT_TOKENS.accent),
    ok: readCssVar(styles, ['--ok-border', '--ok-text'], DEFAULT_TOKENS.ok),
    warn: readCssVar(styles, ['--warn-border', '--color-warning-text'], DEFAULT_TOKENS.warn),
    err: readCssVar(styles, ['--err-text', '--color-danger-text'], DEFAULT_TOKENS.err),
    isMono: detectMonoTheme(target),
  };
}

export function mapEnginePaletteToSandboxPalette(mode: EnginePaletteMode): SandboxPaletteMode {
  return mode === 'native_game' ? 'game_native' : 'combine_theme';
}

export function mapSandboxPaletteToEnginePalette(mode?: SandboxPaletteMode): EnginePaletteMode {
  return mode === 'game_native' ? 'native_game' : 'combine_theme';
}

export function resolveEffectivePaletteMode(
  themePolicy: CanvasGameThemePolicy | undefined,
  requested: EnginePaletteMode
): EnginePaletteMode {
  if (themePolicy === 'combine_theme') return 'combine_theme';
  if (themePolicy === 'game_native') return 'native_game';
  return requested;
}

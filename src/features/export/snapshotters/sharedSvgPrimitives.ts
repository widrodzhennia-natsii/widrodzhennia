import { BW_PRINT_PALETTE, type ExportThemePalette } from '../exportThemeStyles';
import type { StepVisualSnapshot } from './types';

export function escapeXml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function finiteNum(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function buildCssVarMapFromPalette(palette: ExportThemePalette): Record<string, string> {
  return {
    '--bg': palette.bg,
    '--surface': palette.surface,
    '--surface-alt': palette.surfaceAlt,
    '--surface-hover': palette.surfaceHover,
    '--text': palette.text,
    '--text-muted': palette.textMuted,
    '--primary': palette.primary,
    '--primary-dark': palette.primaryDark,
    '--accent': palette.accent,
    '--accent-text': palette.accentText,
    '--border': palette.border,
    '--border-hover': palette.borderHover,
    '--hl-bg': palette.hlBg,
    '--hl-border': palette.hlBorder,
    '--hl-text': palette.hlText,
    '--ok-bg': palette.okBg,
    '--ok-border': palette.okBorder,
    '--ok-text': palette.okText,
    '--color-bg': palette.bg,
    '--color-surface': palette.surface,
    '--color-surface-subtle': palette.surfaceAlt,
    '--color-text': palette.text,
    '--color-muted': palette.textMuted,
    '--color-primary': palette.accent,
    '--color-primary-dark': palette.primaryDark,
    '--color-accent': palette.accent,
    '--color-border': palette.border,
    '--color-border-hover': palette.borderHover,
  };
}

export function resolveCssVarsInSvgMarkup(
  rawSvg: string,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): string {
  const varMap = buildCssVarMapFromPalette(palette);
  return rawSvg.replace(/var\((--[a-zA-Z0-9_-]+)(?:,\s*([^)]+))?\)/g, (_m, varName, fallback) => {
    return varMap[varName] || (fallback ? String(fallback).trim() : palette.textMuted);
  });
}

function serializeCleanSvgElement(
  svgEl: SVGSVGElement,
  palette: ExportThemePalette
): string | null {
  try {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    if (!clone.getAttribute('xmlns')) {
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    }
    clone.removeAttribute('class');
    clone.setAttribute(
      'style',
      `max-width:100%;height:auto;display:block;margin:6px auto;color:${palette.text};`
    );
    const raw = new XMLSerializer().serializeToString(clone);
    return resolveCssVarsInSvgMarkup(raw, palette);
  } catch {
    return null;
  }
}

/**
 * Captures live rendered <canvas> bitmaps and <svg> diagrams from mounted lesson steps
 * right before export so interactive sandboxes and visualizations appear accurately in PDF/HTML/EPUB.
 */
export function captureLiveLessonSnapshots(
  totalSteps: number,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): Record<number, StepVisualSnapshot[]> {
  const result: Record<number, StepVisualSnapshot[]> = {};
  if (typeof document === 'undefined') return result;

  for (let idx = 0; idx < totalSteps; idx++) {
    const section = document.getElementById(`lesson-step-${idx}`);
    if (!section) continue;

    const snapshots: StepVisualSnapshot[] = [];

    const canvases = section.querySelectorAll('canvas');
    canvases.forEach((canvas) => {
      try {
        if (canvas.width > 10 && canvas.height > 10) {
          const dataUrl = canvas.toDataURL('image/png');
          if (dataUrl && dataUrl.startsWith('data:image/png')) {
            snapshots.push({
              kind: 'canvas',
              dataUrl,
              caption: canvas.getAttribute('aria-label') || undefined,
            });
          }
        }
      } catch {
        // Ignore tainted canvas gracefully
      }
    });

    if (snapshots.length === 0) {
      const svgs = section.querySelectorAll('svg');
      svgs.forEach((svgEl) => {
        const rect = svgEl.getBoundingClientRect();
        if (rect.width >= 80 && rect.height >= 40) {
          const clean = serializeCleanSvgElement(svgEl, palette);
          if (clean) {
            snapshots.push({
              kind: 'svg',
              svgMarkup: clean,
              caption: svgEl.getAttribute('aria-label') || undefined,
            });
          }
        }
      });
    }

    if (snapshots.length > 0) {
      result[idx] = snapshots;
    }
  }

  return result;
}

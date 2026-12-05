import { parseWidgetArgString, numArg, strArg } from '../../components/widgets/widget.types';
import { escapeHtml } from './exportRichTextUnroller';

export interface StepVisualSnapshot {
  kind: 'canvas' | 'svg';
  dataUrl?: string;
  svgMarkup?: string;
  caption?: string;
}

const EXPORT_CSS_VAR_DEFAULTS: Record<string, string> = {
  '--surface': '#ffffff',
  '--surface-alt': '#f8fafc',
  '--surface-hover': '#f1f5f9',
  '--text': '#0f172a',
  '--text-muted': '#475569',
  '--primary-dark': '#0f172a',
  '--accent': '#1e293b',
  '--accent-text': '#ffffff',
  '--border': '#cbd5e1',
  '--border-hover': '#64748b',
  '--hl-bg': '#f1f5f9',
  '--hl-border': '#475569',
  '--hl-text': '#0f172a',
  '--ok-bg': '#f8fafc',
  '--ok-border': '#334155',
  '--ok-text': '#0f172a',
};

function resolveCssVarsInSvgMarkup(rawSvg: string): string {
  return rawSvg.replace(/var\((--[a-zA-Z0-9_-]+)(?:,\s*([^)]+))?\)/g, (_m, varName, fallback) => {
    return EXPORT_CSS_VAR_DEFAULTS[varName] || (fallback ? String(fallback).trim() : '#334155');
  });
}

function serializeCleanSvgElement(svgEl: SVGSVGElement): string | null {
  try {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    if (!clone.getAttribute('xmlns')) {
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    }
    clone.removeAttribute('class');
    clone.setAttribute('style', 'max-width:100%;height:auto;display:block;margin:6px auto;');
    const raw = new XMLSerializer().serializeToString(clone);
    return resolveCssVarsInSvgMarkup(raw);
  } catch {
    return null;
  }
}

/**
 * Captures live rendered <canvas> bitmaps and <svg> diagrams from mounted lesson steps
 * right before export so interactive sandboxes and visualizations appear in PDF/HTML exports.
 */
export function captureLiveLessonSnapshots(totalSteps: number): Record<number, StepVisualSnapshot[]> {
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
          const clean = serializeCleanSvgElement(svgEl);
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

/**
 * Generates deterministic standalone print-ready SVG schematics for inline widgets
 * so whole-book and offscreen exports still render rich visual diagrams.
 */
export function buildStandaloneWidgetSvg(widgetType: string, rawArgs: string): string {
  const args = parseWidgetArgString(rawArgs);

  if (widgetType === 'fraction') {
    const slash = args.positional[0]?.includes('/') ? args.positional[0].split('/') : null;
    const den = Math.max(1, Math.min(12, Math.round(numArg(args, {}, ['den', 'd'], slash ? Number(slash[1]) || 4 : 4, 1))));
    const num = Math.max(0, Math.min(den, Math.round(numArg(args, {}, ['num', 'n'], slash ? Number(slash[0]) || 1 : 3, 0))));
    const mode = strArg(args, ['mode'], 'pie') === 'bar' ? 'bar' : 'pie';
    if (mode === 'bar') {
      const segW = 220 / den;
      const rects = Array.from({ length: den })
        .map(
          (_, i) =>
            `<rect x="${16 + i * segW}" y="14" width="${segW}" height="30" fill="${
              i < num ? '#cbd5e1' : '#ffffff'
            }" stroke="#334155" stroke-width="1.4" />`
        )
        .join('');
      return `<svg viewBox="0 0 300 58" width="290" xmlns="http://www.w3.org/2000/svg">${rects}<text x="250" y="34" font-size="14" font-weight="800" fill="#0f172a">${num}/${den}</text></svg>`;
    }
    const cx = 56;
    const cy = 50;
    const r = 38;
    const slices =
      den === 1
        ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${num >= 1 ? '#cbd5e1' : '#ffffff'}" stroke="#334155" stroke-width="1.6" />`
        : Array.from({ length: den })
            .map((_, i) => {
              const a1 = (i / den) * Math.PI * 2 - Math.PI / 2;
              const a2 = ((i + 1) / den) * Math.PI * 2 - Math.PI / 2;
              const x1 = (cx + r * Math.cos(a1)).toFixed(1);
              const y1 = (cy + r * Math.sin(a1)).toFixed(1);
              const x2 = (cx + r * Math.cos(a2)).toFixed(1);
              const y2 = (cy + r * Math.sin(a2)).toFixed(1);
              const largeArc = a2 - a1 > Math.PI ? 1 : 0;
              return `<path d="M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z" fill="${
                i < num ? '#cbd5e1' : '#ffffff'
              }" stroke="#334155" stroke-width="1.4" />`;
            })
            .join('');
    return `<svg viewBox="0 0 240 100" width="240" xmlns="http://www.w3.org/2000/svg">${slices}<text x="118" y="46" font-size="16" font-weight="800" fill="#0f172a">${num}/${den}</text><text x="118" y="64" font-size="10.5" fill="#475569">${Math.round(
      (num / den) * 100
    )}% від цілого</text></svg>`;
  }

  if (widgetType === 'rect_geo') {
    const w = Math.max(1, Math.min(16, Math.round(numArg(args, {}, ['w', 'a', 'width'], 6, 0))));
    const h = Math.max(1, Math.min(12, Math.round(numArg(args, {}, ['h', 'b', 'height'], 4, 1))));
    const unit = escapeHtml(strArg(args, ['unit'], 'см'));
    const cell = Math.min(160 / w, 92 / h);
    const dw = w * cell;
    const dh = h * cell;
    return `<svg viewBox="0 0 300 134" width="290" xmlns="http://www.w3.org/2000/svg">
      <rect x="44" y="22" width="${dw}" height="${dh}" fill="#f1f5f9" stroke="#0f172a" stroke-width="2" />
      <text x="${44 + dw / 2}" y="15" text-anchor="middle" font-size="10.5" font-weight="800" fill="#0f172a">a = ${w} ${unit}</text>
      <text x="38" y="${22 + dh / 2 + 4}" text-anchor="end" font-size="10.5" font-weight="800" fill="#0f172a">b = ${h}</text>
      <text x="224" y="50" font-size="11" font-weight="800" fill="#0f172a">S = ${w * h} ${unit}²</text>
      <text x="224" y="68" font-size="11" font-weight="700" fill="#475569">P = ${2 * (w + h)} ${unit}</text>
    </svg>`;
  }

  if (widgetType === 'angle') {
    const deg = Math.max(5, Math.min(180, Math.round(numArg(args, {}, ['deg', 'angle', 'a'], 60, 0))));
    const rad = (deg * Math.PI) / 180;
    const cx = 96;
    const cy = 88;
    const x2 = (cx + 68 * Math.cos(-rad)).toFixed(1);
    const y2 = (cy + 68 * Math.sin(-rad)).toFixed(1);
    const ax = (cx + 34 * Math.cos(-rad)).toFixed(1);
    const ay = (cy + 34 * Math.sin(-rad)).toFixed(1);
    return `<svg viewBox="0 0 250 104" width="240" xmlns="http://www.w3.org/2000/svg">
      <path d="M ${cx} ${cy} L ${cx + 34} ${cy} A 34 34 0 0 0 ${ax} ${ay} Z" fill="#e2e8f0" stroke="#334155" stroke-width="1.2" />
      <line x1="${cx}" y1="${cy}" x2="${cx + 68}" y2="${cy}" stroke="#0f172a" stroke-width="2.2" />
      <line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="#1e293b" stroke-width="2.2" />
      <text x="184" y="54" font-size="15" font-weight="800" fill="#0f172a">${deg}°</text>
    </svg>`;
  }

  if (widgetType === 'pythagoras_squares') {
    const a = numArg(args, {}, ['a'], 3, 0);
    const b = numArg(args, {}, ['b'], 4, 1);
    const c2 = a * a + b * b;
    const c = Math.sqrt(c2);
    const unitPx = 56 / Math.max(a, b, 6);
    const w = b * unitPx;
    const h = a * unitPx;
    const ox = 104;
    const oy = 104;
    return `<svg viewBox="0 0 260 184" width="245" xmlns="http://www.w3.org/2000/svg">
      <rect x="${ox - h}" y="${oy - h}" width="${h}" height="${h}" fill="#f1f5f9" stroke="#475569" stroke-width="1.4" />
      <text x="${ox - h / 2}" y="${oy - h / 2 + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="#0f172a">${a * a}</text>
      <rect x="${ox}" y="${oy}" width="${w}" height="${w}" fill="#e2e8f0" stroke="#475569" stroke-width="1.4" />
      <text x="${ox + w / 2}" y="${oy + w / 2 + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="#0f172a">${b * b}</text>
      <polygon points="${ox},${oy} ${ox},${oy - h} ${ox + w},${oy}" fill="#cbd5e1" fill-opacity="0.65" stroke="#0f172a" stroke-width="2" />
      <text x="130" y="174" text-anchor="middle" font-size="10.5" font-weight="800" fill="#0f172a">a=${a}, b=${b}, c²=${c2} (c≈${Number.isInteger(c) ? c : c.toFixed(2)})</text>
    </svg>`;
  }

  if (widgetType === 'venn') {
    const a = escapeHtml(strArg(args, ['a'], 'Множина A', 0).slice(0, 18));
    const b = escapeHtml(strArg(args, ['b'], 'Множина B', 1).slice(0, 18));
    const both = escapeHtml(strArg(args, ['both', 'intersection'], 'A ∩ B', 2).slice(0, 22));
    return `<svg viewBox="0 0 320 118" width="300" xmlns="http://www.w3.org/2000/svg">
      <circle cx="132" cy="54" r="38" fill="#e2e8f0" fill-opacity="0.55" stroke="#0f172a" stroke-width="1.8" />
      <circle cx="188" cy="54" r="38" fill="#cbd5e1" fill-opacity="0.45" stroke="#334155" stroke-width="1.8" stroke-dasharray="4 2" />
      <text x="48" y="58" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0f172a">${a}</text>
      <text x="272" y="58" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0f172a">${b}</text>
      <text x="160" y="108" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0f172a">∩ ${both}</text>
    </svg>`;
  }

  if (widgetType === 'atom_shell') {
    const element = escapeHtml(strArg(args, ['element', 'el'], 'C', 0));
    const protons = numArg(args, {}, ['protons', 'p'], 6, 1);
    const shells = strArg(args, ['electrons', 'shells'], '2|4')
      .split('|')
      .map((n) => Math.max(1, Number(n) || 1))
      .slice(0, 3);
    const rings = shells
      .map((cnt, i) => {
        const r = 24 + i * 14;
        const dots = Array.from({ length: Math.min(8, cnt) })
          .map((__, ei) => {
            const ang = (ei / Math.min(8, cnt)) * Math.PI * 2;
            return `<circle cx="${(68 + r * Math.cos(ang)).toFixed(1)}" cy="${(58 + r * Math.sin(ang)).toFixed(1)}" r="2.8" fill="#0f172a" />`;
          })
          .join('');
        return `<circle cx="68" cy="58" r="${r}" fill="none" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 2" />${dots}`;
      })
      .join('');
    return `<svg viewBox="0 0 220 116" width="215" xmlns="http://www.w3.org/2000/svg">
      <circle cx="68" cy="58" r="12" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.6" />
      <text x="68" y="62" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0f172a">+${protons}</text>
      ${rings}
      <text x="132" y="54" font-size="12" font-weight="800" fill="#0f172a">${element}</text>
      <text x="132" y="72" font-size="9.5" fill="#475569">e⁻: ${escapeHtml(shells.join(' | '))}</text>
    </svg>`;
  }

  if (widgetType === 'circuit') {
    const u = numArg(args, {}, ['voltage', 'u', 'v'], 6, 0);
    const r = Math.max(1, numArg(args, {}, ['resistance', 'r'], 3, 1));
    const closed = numArg(args, {}, ['closed'], 1, 2) !== 0;
    const iVal = closed ? Number((u / r).toFixed(2)) : 0;
    return `<svg viewBox="0 0 300 106" width="280" xmlns="http://www.w3.org/2000/svg">
      <rect x="44" y="26" width="212" height="54" fill="none" stroke="#0f172a" stroke-width="2" />
      <rect x="118" y="68" width="64" height="24" rx="4" fill="#ffffff" stroke="#0f172a" stroke-width="1.6" />
      <text x="150" y="84" text-anchor="middle" font-size="10" font-weight="800" fill="#0f172a">${r} Ом</text>
      <text x="34" y="57" text-anchor="end" font-size="10" font-weight="800" fill="#0f172a">${u}В</text>
      <text x="150" y="18" text-anchor="middle" font-size="9.5" font-weight="800" fill="#334155">${
        closed ? 'Ключ замкнуто' : 'Ключ розімкнуто'
      } · I = ${iVal} А</text>
    </svg>`;
  }

  return '';
}

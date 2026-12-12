import { parseWidgetArgString, numArg, strArg } from '../../components/widgets/widget.types';
import { parseIndentedDiagram } from '../../core/diagrams/indentedDiagramParser';
import { evaluateSafeExpression } from '../../core/vars/var-engine';
import { escapeHtml } from './exportRichTextUnroller';
import { BW_PRINT_PALETTE, ExportThemePalette } from './exportThemeStyles';

export interface StepVisualSnapshot {
  kind: 'canvas' | 'svg';
  dataUrl?: string;
  svgMarkup?: string;
  caption?: string;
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

/**
 * Generates deterministic standalone theme-aware SVG schematics for inline widgets
 * so whole-book, EPUB, and offscreen exports preserve exact contrast in both light and dark themes.
 */
export function buildStandaloneWidgetSvg(
  widgetType: string,
  rawArgs: string,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): string {
  const p = palette;
  const args = parseWidgetArgString(rawArgs);

  if (widgetType === 'fraction' || widgetType === 'fraction_bar') {
    const slash = args.positional[0]?.includes('/') ? args.positional[0].split('/') : null;
    const den = Math.max(
      1,
      Math.min(12, Math.round(numArg(args, {}, ['den', 'd'], slash ? Number(slash[1]) || 4 : 4, 1)))
    );
    const num = Math.max(
      0,
      Math.min(den, Math.round(numArg(args, {}, ['num', 'n'], slash ? Number(slash[0]) || 1 : 3, 0)))
    );
    const mode = widgetType === 'fraction_bar' || strArg(args, ['mode'], 'pie') === 'bar' ? 'bar' : 'pie';
    const filledColor = p.mode === 'bw' ? '#cbd5e1' : p.hlBg;
    const emptyColor = p.surfaceAlt;

    if (mode === 'bar') {
      const segW = 220 / den;
      const rects = Array.from({ length: den })
        .map(
          (_, i) =>
            `<rect x="${16 + i * segW}" y="14" width="${segW}" height="30" fill="${
              i < num ? filledColor : emptyColor
            }" stroke="${p.accent}" stroke-width="1.6" />`
        )
        .join('');
      return `<svg viewBox="0 0 300 58" width="290" xmlns="http://www.w3.org/2000/svg">${rects}<text x="250" y="34" font-size="14" font-weight="800" fill="${p.primaryDark}">${num}/${den}</text></svg>`;
    }
    const cx = 56;
    const cy = 50;
    const r = 38;
    const slices =
      den === 1
        ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${num >= 1 ? filledColor : emptyColor}" stroke="${p.accent}" stroke-width="1.8" />`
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
                i < num ? filledColor : emptyColor
              }" stroke="${p.accent}" stroke-width="1.5" />`;
            })
            .join('');
    return `<svg viewBox="0 0 240 100" width="240" xmlns="http://www.w3.org/2000/svg">${slices}<text x="118" y="46" font-size="16" font-weight="800" fill="${p.primaryDark}">${num}/${den}</text><text x="118" y="64" font-size="10.5" fill="${p.textMuted}">${Math.round(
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
    return `<svg viewBox="0 0 306 136" width="295" xmlns="http://www.w3.org/2000/svg">
      <rect x="44" y="22" width="${dw}" height="${dh}" fill="${p.surfaceAlt}" stroke="${p.accent}" stroke-width="2.2" />
      <text x="${44 + dw / 2}" y="15" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.primaryDark}">a = ${w} ${unit}</text>
      <text x="38" y="${22 + dh / 2 + 4}" text-anchor="end" font-size="10.5" font-weight="800" fill="${p.primaryDark}">b = ${h}</text>
      <rect x="218" y="30" width="82" height="52" rx="7" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.2" />
      <text x="226" y="51" font-size="11" font-weight="800" fill="${p.primaryDark}">S = ${w * h} ${unit}²</text>
      <text x="226" y="70" font-size="11" font-weight="700" fill="${p.textMuted}">P = ${2 * (w + h)} ${unit}</text>
    </svg>`;
  }

  if (widgetType === 'angle') {
    const deg = Math.max(5, Math.min(180, Math.round(numArg(args, {}, ['deg', 'angle', 'a'], 60, 0))));
    const rad = (deg * Math.PI) / 180;
    const cx = 104;
    const cy = 90;
    const rLine = 70;
    const rArc = 36;
    const x2 = (cx + rLine * Math.cos(-rad)).toFixed(1);
    const y2 = (cy + rLine * Math.sin(-rad)).toFixed(1);
    const ax = (cx + rArc * Math.cos(-rad)).toFixed(1);
    const ay = (cy + rArc * Math.sin(-rad)).toFixed(1);
    const typeLabel =
      deg < 90 ? 'Гострий кут' : deg === 90 ? 'Прямий кут' : deg < 180 ? 'Тупий кут' : 'Розгорнутий кут';
    return `<svg viewBox="0 0 282 112" width="275" xmlns="http://www.w3.org/2000/svg">
      <path d="M ${cx} ${cy} L ${cx + rArc} ${cy} A ${rArc} ${rArc} 0 0 0 ${ax} ${ay} Z" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.5" />
      <line x1="${cx}" y1="${cy}" x2="${cx + rLine}" y2="${cy}" stroke="${p.text}" stroke-width="2.4" stroke-linecap="round" />
      <line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="${p.accent}" stroke-width="2.4" stroke-linecap="round" />
      <circle cx="${cx}" cy="${cy}" r="4" fill="${p.primaryDark}" />
      <text x="192" y="52" font-size="16" font-weight="800" fill="${p.primaryDark}">${deg}°</text>
      <text x="192" y="72" font-size="11.5" font-weight="700" fill="${p.textMuted}">${escapeHtml(typeLabel)}</text>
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
    return `<svg viewBox="0 0 264 186" width="250" xmlns="http://www.w3.org/2000/svg">
      <rect x="${ox - h}" y="${oy - h}" width="${h}" height="${h}" fill="${p.surfaceAlt}" stroke="${p.borderHover}" stroke-width="1.5" />
      <text x="${ox - h / 2}" y="${oy - h / 2 + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="${p.primaryDark}">${a * a}</text>
      <rect x="${ox}" y="${oy}" width="${w}" height="${w}" fill="${p.surfaceAlt}" stroke="${p.borderHover}" stroke-width="1.5" />
      <text x="${ox + w / 2}" y="${oy + w / 2 + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="${p.primaryDark}">${b * b}</text>
      <polygon points="${ox},${oy} ${ox},${oy - h} ${ox + w},${oy}" fill="${p.hlBg}" fill-opacity="0.82" stroke="${p.accent}" stroke-width="2.2" />
      <text x="132" y="174" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.primaryDark}">a=${a}, b=${b}, c²=${c2} (c≈${Number.isInteger(c) ? c : c.toFixed(2)})</text>
    </svg>`;
  }

  if (widgetType === 'venn') {
    const a = escapeHtml(strArg(args, ['a'], 'Множина A', 0).slice(0, 18));
    const b = escapeHtml(strArg(args, ['b'], 'Множина B', 1).slice(0, 18));
    const both = escapeHtml(strArg(args, ['both', 'intersection'], 'A ∩ B', 2).slice(0, 22));
    return `<svg viewBox="0 0 320 118" width="300" xmlns="http://www.w3.org/2000/svg">
      <circle cx="132" cy="54" r="38" fill="${p.hlBg}" fill-opacity="0.65" stroke="${p.accent}" stroke-width="2" />
      <circle cx="188" cy="54" r="38" fill="${p.okBg}" fill-opacity="0.55" stroke="${p.primaryDark}" stroke-width="2" stroke-dasharray="4 2" />
      <text x="48" y="58" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.primaryDark}">${a}</text>
      <text x="272" y="58" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.primaryDark}">${b}</text>
      <text x="160" y="108" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.textMuted}">Спільне (∩): ${both}</text>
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
            return `<circle cx="${(68 + r * Math.cos(ang)).toFixed(1)}" cy="${(58 + r * Math.sin(ang)).toFixed(1)}" r="3" fill="${p.accent}" />`;
          })
          .join('');
        return `<circle cx="68" cy="58" r="${r}" fill="none" stroke="${p.borderHover}" stroke-width="1.3" stroke-dasharray="3 2" />${dots}`;
      })
      .join('');
    return `<svg viewBox="0 0 240 116" width="230" xmlns="http://www.w3.org/2000/svg">
      <circle cx="68" cy="58" r="12" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.8" />
      <text x="68" y="62" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.primaryDark}">+${protons}</text>
      ${rings}
      <text x="134" y="52" font-size="12" font-weight="800" fill="${p.primaryDark}">${element}</text>
      <text x="134" y="70" font-size="9.5" fill="${p.textMuted}">Рівні e⁻: ${escapeHtml(shells.join(', '))}</text>
    </svg>`;
  }

  if (widgetType === 'circuit') {
    const u = numArg(args, {}, ['voltage', 'u', 'v'], 6, 0);
    const r = Math.max(1, numArg(args, {}, ['resistance', 'r'], 3, 1));
    const closed = numArg(args, {}, ['closed'], 1, 2) !== 0;
    const iVal = closed ? Number((u / r).toFixed(2)) : 0;
    return `<svg viewBox="0 0 300 112" width="286" xmlns="http://www.w3.org/2000/svg">
      <rect x="44" y="30" width="212" height="54" fill="none" stroke="${p.text}" stroke-width="2.2" />
      <line x1="126" y1="30" x2="174" y2="${closed ? 30 : 16}" stroke="${closed ? p.okBorder : p.hlBorder}" stroke-width="3" stroke-linecap="round" />
      <circle cx="126" cy="30" r="3.5" fill="${p.primaryDark}" />
      <circle cx="174" cy="30" r="3.5" fill="${p.primaryDark}" />
      <rect x="118" y="72" width="64" height="24" rx="4" fill="${p.surface}" stroke="${p.accent}" stroke-width="1.8" />
      <text x="150" y="88" text-anchor="middle" font-size="10" font-weight="800" fill="${p.primaryDark}">${r} Ом</text>
      <text x="34" y="61" text-anchor="end" font-size="10" font-weight="800" fill="${p.primaryDark}">${u} В</text>
      <text x="150" y="16" text-anchor="middle" font-size="10" font-weight="800" fill="${p.primaryDark}">${
        closed ? 'Ключ замкнуто' : 'Ключ розімкнуто'
      } (I = ${iVal} А)</text>
    </svg>`;
  }

  if (widgetType === 'vectors') {
    const f1 = numArg(args, {}, ['f1', 'v1'], 12, 0);
    const f2 = numArg(args, {}, ['f2', 'v2'], 7, 1);
    const opposite = strArg(args, ['dir'], 'opposite') !== 'same';
    const res = opposite ? f1 - f2 : f1 + f2;
    const cx = 140;
    const s1 = Math.min(92, Math.max(18, Math.abs(f1) * 4.2));
    const s2 = Math.min(92, Math.max(18, Math.abs(f2) * 4.2));
    const f2Markup = opposite
      ? `<line x1="${cx}" y1="44" x2="${cx - s2}" y2="44" stroke="${p.text}" stroke-width="3" stroke-dasharray="4 2" />
         <polygon points="${cx - s2 - 7},44 ${cx - s2 + 1},39 ${cx - s2 + 1},49" fill="${p.text}" />
         <text x="${cx - s2 / 2}" y="62" text-anchor="middle" font-size="10" font-weight="800" fill="${p.text}">F₂=${f2}</text>`
      : `<line x1="${cx}" y1="48" x2="${cx + s2}" y2="48" stroke="${p.okBorder}" stroke-width="3" stroke-dasharray="4 2" />
         <polygon points="${cx + s2 + 7},48 ${cx + s2 - 1},43 ${cx + s2 - 1},53" fill="${p.okBorder}" />
         <text x="${cx + s2 / 2}" y="64" text-anchor="middle" font-size="10" font-weight="800" fill="${p.okText}">F₂=${f2}</text>`;
    return `<svg viewBox="0 0 300 96" width="288" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${cx}" cy="40" r="6.5" fill="${p.primaryDark}" />
      <line x1="${cx}" y1="36" x2="${cx + s1}" y2="36" stroke="${p.accent}" stroke-width="3" />
      <polygon points="${cx + s1 + 7},36 ${cx + s1 - 1},31 ${cx + s1 - 1},41" fill="${p.accent}" />
      <text x="${cx + s1 / 2}" y="25" text-anchor="middle" font-size="10" font-weight="800" fill="${p.accent}">F₁=${f1}</text>
      ${f2Markup}
      <text x="150" y="86" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.primaryDark}">Рівнодійна R = ${Math.abs(
        res
      )} Н (${res >= 0 ? '→ вправо' : '← вліво'})</text>
    </svg>`;
  }

  if (widgetType === 'balance') {
    const leftVal = numArg(args, {}, ['leftVal', 'left', 'l'], 10, 0);
    const rightVal = numArg(args, {}, ['rightVal', 'right', 'r'], 10, 1);
    const leftExpr = escapeHtml(strArg(args, ['leftExpr', 'le'], String(leftVal)));
    const rightExpr = escapeHtml(strArg(args, ['rightExpr', 're'], String(rightVal)));
    const diff = Math.max(-15, Math.min(15, rightVal - leftVal));
    const balanced = Math.abs(leftVal - rightVal) < 0.01;
    const tilt = Number((diff * 1.1).toFixed(1));
    const stateLabel = balanced
      ? 'Рівновага (ліва = права)'
      : leftVal > rightVal
      ? 'Перевага ліворуч (ліва > права)'
      : 'Перевага праворуч (ліва < права)';
    return `<svg viewBox="0 0 300 124" width="286" xmlns="http://www.w3.org/2000/svg">
      <polygon points="150,48 134,100 166,100" fill="${p.surfaceAlt}" stroke="${p.borderHover}" stroke-width="2" />
      <rect x="115" y="100" width="70" height="7" rx="3.5" fill="${p.borderHover}" />
      <g transform="rotate(${tilt} 150 48)">
        <line x1="58" y1="48" x2="242" y2="48" stroke="${p.text}" stroke-width="3" stroke-linecap="round" />
        <rect x="26" y="54" width="68" height="26" rx="6" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.8" />
        <text x="60" y="71" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.hlText}">${leftExpr}</text>
        <rect x="206" y="54" width="68" height="26" rx="6" fill="${
          balanced ? p.okBg : p.surfaceAlt
        }" stroke="${balanced ? p.okBorder : p.borderHover}" stroke-width="1.8" />
        <text x="240" y="71" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.text}">${rightExpr}</text>
      </g>
      <circle cx="150" cy="48" r="5" fill="${balanced ? p.okBorder : p.accent}" />
      <text x="150" y="119" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.textMuted}">${escapeHtml(stateLabel)}</text>
    </svg>`;
  }

  if (widgetType === 'scale_gauge') {
    const kind = strArg(args, ['type', 'kind'], 'thermometer') === 'beaker' ? 'beaker' : 'thermometer';
    const min = numArg(args, {}, ['min'], kind === 'thermometer' ? -10 : 0);
    const max = numArg(args, {}, ['max'], kind === 'thermometer' ? 40 : 100);
    const safeMax = max <= min ? min + 10 : max;
    const step = Math.max(0.5, numArg(args, {}, ['step'], kind === 'beaker' ? 10 : 2));
    const unit = escapeHtml(strArg(args, ['unit'], kind === 'beaker' ? 'мл' : '°C'));
    const rawVal = numArg(args, {}, ['value', 'val', 'v'], kind === 'beaker' ? 60 : 22, 0);
    const clamped = Math.max(min, Math.min(safeMax, rawVal));
    const ratio = (clamped - min) / (safeMax - min);
    const topY = 16;
    const botY = 100;
    const fillH = Math.max(4, ratio * (botY - topY));
    const yPos = botY - fillH;
    const totalTicks = 5;
    const ticksMarkup = Array.from({ length: totalTicks + 1 })
      .map((_, i) => {
        const r = i / totalTicks;
        const y = (botY - r * (botY - topY)).toFixed(1);
        const v = Math.round((min + r * (safeMax - min)) * 10) / 10;
        const lineX1 = kind === 'beaker' ? 116 : 78;
        const lineX2 = kind === 'beaker' ? 132 : 90;
        const textX = kind === 'beaker' ? 138 : 95;
        return `<line x1="${lineX1}" y1="${y}" x2="${lineX2}" y2="${y}" stroke="${p.text}" stroke-width="1.3" />
          <text x="${textX}" y="${Number(y) + 3}" font-size="9" font-weight="700" fill="${p.textMuted}">${v}</text>`;
      })
      .join('');

    if (kind === 'beaker') {
      return `<svg viewBox="0 0 250 120" width="240" xmlns="http://www.w3.org/2000/svg">
        <path d="M 54 14 L 62 20 L 62 104 Q 62 110 68 110 L 128 110 Q 134 110 134 104 L 134 16 L 142 14" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="2" />
        ${ratio > 0 ? `<rect x="64" y="${yPos.toFixed(1)}" width="68" height="${(108 - yPos).toFixed(1)}" rx="3" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.8" />` : ''}
        ${ticksMarkup}
        <text x="196" y="54" text-anchor="middle" font-size="13.5" font-weight="800" fill="${p.primaryDark}">${clamped} ${unit}</text>
        <text x="196" y="72" text-anchor="middle" font-size="9.5" font-weight="700" fill="${p.textMuted}">Поділка: ${step} ${unit}</text>
      </svg>`;
    }

    return `<svg viewBox="0 0 250 120" width="240" xmlns="http://www.w3.org/2000/svg">
      <rect x="62" y="12" width="12" height="88" rx="6" fill="${p.surface}" stroke="${p.text}" stroke-width="1.8" />
      <rect x="64" y="${yPos.toFixed(1)}" width="8" height="${(100 - yPos).toFixed(1)}" rx="4" fill="${p.accent}" />
      <circle cx="68" cy="104" r="9.5" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="2" />
      <circle cx="68" cy="104" r="4" fill="${p.accent}" />
      ${ticksMarkup}
      <rect x="144" y="40" width="90" height="38" rx="7" fill="${p.surfaceAlt}" stroke="${p.accent}" stroke-width="1.5" />
      <text x="189" y="57" text-anchor="middle" font-size="13" font-weight="800" fill="${p.primaryDark}">${clamped} ${unit}</text>
      <text x="189" y="71" text-anchor="middle" font-size="9" font-weight="700" fill="${p.textMuted}">Крок: ${step} ${unit}</text>
    </svg>`;
  }

  if (widgetType === 'compare') {
    const a = numArg(args, {}, ['a', 'v1'], 12, 0);
    const b = numArg(args, {}, ['b', 'v2'], 8, 1);
    const labelA = escapeHtml(strArg(args, ['labelA', 'la'], 'A').slice(0, 24));
    const labelB = escapeHtml(strArg(args, ['labelB', 'lb'], 'B').slice(0, 24));
    const maxVal = Math.max(1, a, b);
    const wA = Math.max(12, Math.round((a / maxVal) * 200));
    const wB = Math.max(12, Math.round((b / maxVal) * 200));
    return `<svg viewBox="0 0 310 96" width="295" xmlns="http://www.w3.org/2000/svg">
      <text x="8" y="23" font-size="10.5" font-weight="700" fill="${p.text}">${labelA}</text>
      <rect x="8" y="29" width="${wA}" height="17" rx="4" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.6" />
      <text x="${wA + 16}" y="42" font-size="11.5" font-weight="800" fill="${p.primaryDark}">${a}</text>
      <text x="8" y="63" font-size="10.5" font-weight="700" fill="${p.text}">${labelB}</text>
      <rect x="8" y="69" width="${wB}" height="17" rx="4" fill="${p.okBg}" stroke="${p.borderHover}" stroke-width="1.6" />
      <text x="${wB + 16}" y="82" font-size="11.5" font-weight="800" fill="${p.text}">${b}</text>
    </svg>`;
  }

  if (widgetType === 'split') {
    const total = numArg(args, {}, ['total', 'whole', 'sum'], 15, 0);
    const left = Math.max(0, Math.min(total, numArg(args, {}, ['left', 'a', 'part1'], 10, 1)));
    const right = Math.max(0, total - left);
    return `<svg viewBox="0 0 276 116" width="265" xmlns="http://www.w3.org/2000/svg">
      <line x1="138" y1="42" x2="72" y2="72" stroke="${p.borderHover}" stroke-width="2" />
      <line x1="138" y1="42" x2="204" y2="72" stroke="${p.borderHover}" stroke-width="2" />
      <rect x="100" y="10" width="76" height="32" rx="8" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.8" />
      <text x="138" y="31" text-anchor="middle" font-size="14" font-weight="800" fill="${p.hlText}">${total}</text>
      <rect x="34" y="72" width="76" height="32" rx="8" fill="${p.surfaceAlt}" stroke="${p.accent}" stroke-width="1.8" />
      <text x="72" y="93" text-anchor="middle" font-size="13.5" font-weight="800" fill="${p.primaryDark}">${left}</text>
      <rect x="166" y="72" width="76" height="32" rx="8" fill="${p.okBg}" stroke="${p.okBorder}" stroke-width="1.8" />
      <text x="204" y="93" text-anchor="middle" font-size="13.5" font-weight="800" fill="${p.okText}">${right}</text>
    </svg>`;
  }

  if (widgetType === 'axis') {
    const min = numArg(args, {}, ['min'], 0);
    const rawMax = numArg(args, {}, ['max'], 10);
    const safeMax = rawMax <= min ? min + 10 : rawMax;
    const span = safeMax - min;
    const start = numArg(args, {}, ['start', 'a'], min + Math.round(span * 0.2), 0);
    const jump = numArg(args, {}, ['jump', 'step'], Math.round(span * 0.4), 1);
    const toX = (val: number) => 22 + ((Math.max(min, Math.min(safeMax, val)) - min) / span) * 276;
    const end = Math.max(min, Math.min(safeMax, start + jump));
    const sx = toX(start);
    const ex = toX(end);
    const midX = (sx + ex) / 2;
    const ticks = Math.min(10, Math.max(2, Math.round(span)));
    const ticksMarkup = Array.from({ length: ticks + 1 })
      .map((_, idx) => {
        const v = min + (idx * span) / ticks;
        const x = toX(v).toFixed(1);
        return `<line x1="${x}" y1="49" x2="${x}" y2="59" stroke="${p.textMuted}" stroke-width="1.4" /><text x="${x}" y="74" text-anchor="middle" font-size="9.5" font-weight="700" fill="${p.textMuted}">${Number(v.toFixed(1))}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 320 90" width="310" xmlns="http://www.w3.org/2000/svg">
      <line x1="16" y1="54" x2="306" y2="54" stroke="${p.text}" stroke-width="2" />
      <polygon points="306,54 298,49 298,59" fill="${p.text}" />
      ${ticksMarkup}
      ${jump !== 0 ? `<path d="M ${sx.toFixed(1)} 48 Q ${midX.toFixed(1)} 16 ${ex.toFixed(1)} 48" fill="none" stroke="${p.accent}" stroke-width="2.2" stroke-dasharray="4 2" />` : ''}
      <text x="${midX.toFixed(1)}" y="24" text-anchor="middle" font-size="11" font-weight="800" fill="${p.accent}">${jump >= 0 ? `+${jump}` : jump}</text>
      <circle cx="${sx.toFixed(1)}" cy="54" r="4.5" fill="${p.surface}" stroke="${p.text}" stroke-width="2" />
      <circle cx="${ex.toFixed(1)}" cy="54" r="5" fill="${p.accent}" stroke="${p.surface}" stroke-width="1.5" />
    </svg>`;
  }

  if (widgetType === 'grid') {
    const r = Math.max(1, Math.min(8, Math.round(numArg(args, {}, ['rows', 'r'], 3, 0))));
    const c = Math.max(1, Math.min(10, Math.round(numArg(args, {}, ['cols', 'c'], 4, 1))));
    const cell = 18;
    const ox = 24;
    const oy = 18;
    const pts = strArg(args, ['points'], '')
      .split('|')
      .map((pt) => pt.split(':').map(Number))
      .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    const cellsMarkup = Array.from({ length: r })
      .map((_, ri) =>
        Array.from({ length: c })
          .map((__, ci) => {
            const fill = (ri + ci) % 2 === 0 ? p.surfaceAlt : p.surface;
            return `<rect x="${ox + ci * cell}" y="${oy + ri * cell}" width="${cell}" height="${cell}" fill="${fill}" stroke="${p.borderHover}" stroke-width="1" />`;
          })
          .join('')
      )
      .join('');
    const ptsMarkup = pts
      .map(([x, y]) => {
        const px = ox + Math.min(c, Math.max(0, x)) * cell;
        const py = oy + (r - Math.min(r, Math.max(0, y))) * cell;
        return `<circle cx="${px}" cy="${py}" r="4.5" fill="${p.accent}" stroke="${p.surface}" stroke-width="1.5" />`;
      })
      .join('');
    const svgH = Math.max(116, oy + r * cell + 28);
    return `<svg viewBox="0 0 260 ${svgH}" width="250" xmlns="http://www.w3.org/2000/svg">
      ${cellsMarkup}${ptsMarkup}
      <text x="${ox}" y="${oy + r * cell + 16}" font-size="11" font-weight="700" fill="${p.textMuted}">Масив ${r} × ${c} = ${r * c}</text>
    </svg>`;
  }

  if (widgetType === 'clock_face') {
    const h = ((Math.round(numArg(args, {}, ['hour', 'h'], 3, 0)) % 12) + 12) % 12 || 12;
    const m = ((Math.round(numArg(args, {}, ['minute', 'min', 'm'], 15, 1)) % 60) + 60) % 60;
    const cx = 64;
    const cy = 60;
    const r = 46;
    const minAng = ((m / 60) * 360 - 90) * (Math.PI / 180);
    const hrAng = ((((h % 12) + m / 60) / 12) * 360 - 90) * (Math.PI / 180);
    const padded = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    const ticks = Array.from({ length: 12 })
      .map((_, idx) => {
        const ang = ((idx + 1) / 12) * Math.PI * 2 - Math.PI / 2;
        return `<line x1="${(cx + (r - 6) * Math.cos(ang)).toFixed(1)}" y1="${(cy + (r - 6) * Math.sin(ang)).toFixed(1)}" x2="${(cx + (r - 1) * Math.cos(ang)).toFixed(1)}" y2="${(cy + (r - 1) * Math.sin(ang)).toFixed(1)}" stroke="${p.text}" stroke-width="1.5" />
          <text x="${(cx + (r - 14) * Math.cos(ang)).toFixed(1)}" y="${(cy + (r - 14) * Math.sin(ang) + 3).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="800" fill="${p.text}">${idx + 1}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 240 120" width="235" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${p.surface}" stroke="${p.accent}" stroke-width="2.2" />
      ${ticks}
      <line x1="${cx}" y1="${cy}" x2="${(cx + 22 * Math.cos(hrAng)).toFixed(1)}" y2="${(cy + 22 * Math.sin(hrAng)).toFixed(1)}" stroke="${p.primaryDark}" stroke-width="3.4" stroke-linecap="round" />
      <line x1="${cx}" y1="${cy}" x2="${(cx + 34 * Math.cos(minAng)).toFixed(1)}" y2="${(cy + 34 * Math.sin(minAng)).toFixed(1)}" stroke="${p.accent}" stroke-width="2.3" stroke-linecap="round" />
      <circle cx="${cx}" cy="${cy}" r="3.5" fill="${p.accent}" />
      <rect x="132" y="34" width="90" height="50" rx="8" fill="${p.surfaceAlt}" stroke="${p.borderHover}" stroke-width="1.5" />
      <text x="177" y="57" text-anchor="middle" font-size="16" font-weight="800" fill="${p.primaryDark}">${padded}</text>
      <text x="177" y="74" text-anchor="middle" font-size="9.5" font-weight="700" fill="${p.textMuted}">Годинник</text>
    </svg>`;
  }

  if (widgetType === 'tape') {
    const parts = strArg(args, ['parts'], '10|14', 0)
      .split('|')
      .map((v) => Math.max(1, Number(v) || 1));
    const labels = strArg(args, ['labels'], '', 1)
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    const total = Math.max(1, parts.reduce((acc, n) => acc + n, 0));
    const wholeLabel = escapeHtml(strArg(args, ['whole'], `Усього: ${total}`).slice(0, 34));
    const totalW = 280;
    let curX = 20;
    const segs = parts
      .map((val, idx) => {
        const segW = Math.max(24, (val / total) * totalW);
        const x = curX;
        curX += segW;
        const fill = idx % 2 === 0 ? p.hlBg : p.okBg;
        const lbl = escapeHtml((labels[idx] || String(val)).slice(0, 14));
        const badgeW = Math.min(segW - 4, Math.max(22, lbl.length * 6.5 + 10));
        return `<rect x="${x.toFixed(1)}" y="34" width="${segW.toFixed(1)}" height="34" fill="${fill}" stroke="${p.accent}" stroke-width="1.6" />
          <rect x="${(x + segW / 2 - badgeW / 2).toFixed(1)}" y="42" width="${badgeW.toFixed(1)}" height="18" rx="4" fill="${p.surface}" />
          <text x="${(x + segW / 2).toFixed(1)}" y="55" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.text}">${lbl}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 320 88" width="310" xmlns="http://www.w3.org/2000/svg">
      <path d="M 20 26 Q 160 10 300 26" fill="none" stroke="${p.textMuted}" stroke-width="1.5" />
      <text x="160" y="15" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">${wholeLabel}</text>
      ${segs}
    </svg>`;
  }

  if (widgetType === 'machine') {
    const input = numArg(args, {}, ['in', 'x', 'input'], 5, 0);
    const factor = numArg(args, {}, ['factor', 'k'], 3);
    const add = numArg(args, {}, ['add', 'b'], 2);
    const op = args.params.op;
    const out = op && op.includes('x') ? evaluateSafeExpression(op, { x: input, in: input }) : input * factor + add;
    const formulaLabel = escapeHtml((op || `× ${factor} ${add >= 0 ? `+ ${add}` : `- ${Math.abs(add)}`}`).slice(0, 18));
    return `<svg viewBox="0 0 320 82" width="310" xmlns="http://www.w3.org/2000/svg">
      <rect x="10" y="22" width="66" height="38" rx="8" fill="${p.surfaceAlt}" stroke="${p.borderHover}" stroke-width="1.8" />
      <text x="43" y="45" text-anchor="middle" font-size="13" font-weight="800" fill="${p.text}">${input}</text>
      <line x1="76" y1="41" x2="104" y2="41" stroke="${p.textMuted}" stroke-width="2" />
      <polygon points="108,41 100,36 100,46" fill="${p.textMuted}" />
      <rect x="110" y="16" width="102" height="50" rx="10" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="2" />
      <text x="161" y="46" text-anchor="middle" font-size="12" font-weight="800" fill="${p.hlText}">${formulaLabel}</text>
      <line x1="212" y1="41" x2="240" y2="41" stroke="${p.textMuted}" stroke-width="2" />
      <polygon points="244,41 236,36 236,46" fill="${p.textMuted}" />
      <rect x="246" y="22" width="64" height="38" rx="8" fill="${p.okBg}" stroke="${p.okBorder}" stroke-width="1.8" />
      <text x="278" y="45" text-anchor="middle" font-size="13" font-weight="800" fill="${p.okText}">${out}</text>
    </svg>`;
  }

  if (widgetType === 'perspective_guide') {
    const hPct = Math.max(20, Math.min(80, numArg(args, {}, ['horizon', 'h'], 40, 0)));
    const vPct = Math.max(15, Math.min(85, numArg(args, {}, ['vanishing', 'f', 'v'], 50, 1)));
    const hY = ((hPct / 100) * 105).toFixed(1);
    const vX = ((vPct / 100) * 300).toFixed(1);
    const labelY = Math.max(18, Number(hY) - 8).toFixed(1);
    return `<svg viewBox="0 0 300 118" width="300" xmlns="http://www.w3.org/2000/svg">
      <rect x="8" y="8" width="284" height="96" rx="8" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.5" />
      <polygon points="${vX},${hY} 54,104 246,104" fill="${p.surface}" stroke="${p.borderHover}" stroke-width="1.5" />
      <line x1="8" y1="${hY}" x2="292" y2="${hY}" stroke="${p.accent}" stroke-width="1.8" stroke-dasharray="5 3" />
      <line x1="16" y1="14" x2="${vX}" y2="${hY}" stroke="${p.hlBorder}" stroke-width="1.2" stroke-dasharray="3 3" />
      <line x1="284" y1="14" x2="${vX}" y2="${hY}" stroke="${p.hlBorder}" stroke-width="1.2" stroke-dasharray="3 3" />
      <circle cx="${vX}" cy="${hY}" r="5" fill="${p.accent}" stroke="${p.surface}" stroke-width="1.5" />
      <text x="${vX}" y="${labelY}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.primaryDark}">Горизонт ${hPct}% · Точка сходу F (${vPct}%)</text>
    </svg>`;
  }

  if (widgetType === 'circle_theorem') {
    const centralDeg = Math.max(20, Math.min(165, numArg(args, {}, ['deg'], 80, 0)));
    const inscribedDeg = Number((centralDeg / 2).toFixed(1));
    const cx = 130;
    const cy = 92;
    const radius = 64;
    const halfRad = ((centralDeg / 2) * Math.PI) / 180;
    const ax = (cx - Math.sin(halfRad) * radius).toFixed(1);
    const ay = (cy + Math.cos(halfRad) * radius).toFixed(1);
    const bx = (cx + Math.sin(halfRad) * radius).toFixed(1);
    const by = (cy + Math.cos(halfRad) * radius).toFixed(1);
    const px = cx + 18;
    const py = Number((cy - Math.sqrt(Math.max(0, radius * radius - 18 * 18))).toFixed(1));
    return `<svg viewBox="0 0 260 185" width="250" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${cx}" cy="${cy}" r="${radius}" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="2" />
      <line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="${p.textMuted}" stroke-width="2" stroke-dasharray="4 3" />
      <line x1="${cx}" y1="${cy}" x2="${ax}" y2="${ay}" stroke="${p.accent}" stroke-width="2.4" />
      <line x1="${cx}" y1="${cy}" x2="${bx}" y2="${by}" stroke="${p.accent}" stroke-width="2.4" />
      <line x1="${px}" y1="${py}" x2="${ax}" y2="${ay}" stroke="${p.primaryDark}" stroke-width="2" />
      <line x1="${px}" y1="${py}" x2="${bx}" y2="${by}" stroke="${p.primaryDark}" stroke-width="2" />
      <circle cx="${cx}" cy="${cy}" r="3.5" fill="${p.accent}" />
      <circle cx="${px}" cy="${py}" r="3.5" fill="${p.primaryDark}" />
      <text x="${cx}" y="${cy + 22}" text-anchor="middle" font-size="10" font-weight="800" fill="${p.accent}">2α = ${centralDeg}°</text>
      <text x="${px}" y="${py - 8}" text-anchor="middle" font-size="10" font-weight="800" fill="${p.primaryDark}">α = ${inscribedDeg}°</text>
    </svg>`;
  }

  if (widgetType === 'express_graph') {
    const a = numArg(args, {}, ['a'], 0);
    const k = numArg(args, {}, ['k'], 1, 0);
    const b = numArg(args, {}, ['b'], 0, 1);
    const cx = 130;
    const cy = 90;
    const scale = 16;
    const pts: string[] = [];
    for (let x = -7; x <= 7; x += 0.25) {
      const y = a * x * x + k * x + b;
      const sx = cx + x * scale;
      const sy = cy - y * scale;
      if (sy >= 6 && sy <= 174) pts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    const grid = [-4, -2, 2, 4]
      .map(
        (u) =>
          `<line x1="${cx + u * scale}" y1="6" x2="${cx + u * scale}" y2="174" stroke="${p.border}" stroke-width="1" stroke-dasharray="2 3" />
           <line x1="10" y1="${cy - u * scale}" x2="250" y2="${cy - u * scale}" stroke="${p.border}" stroke-width="1" stroke-dasharray="2 3" />`
      )
      .join('');
    const fnLabel = `y = ${a !== 0 ? `${a}x² ` : ''}${k}x ${b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`}`;
    return `<svg viewBox="0 0 260 180" width="260" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="256" height="176" rx="6" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.2" />
      ${grid}
      <line x1="8" y1="${cy}" x2="252" y2="${cy}" stroke="${p.textMuted}" stroke-width="1.5" />
      <line x1="${cx}" y1="6" x2="${cx}" y2="174" stroke="${p.textMuted}" stroke-width="1.5" />
      ${pts.length >= 2 ? `<polyline fill="none" stroke="${p.accent}" stroke-width="2.8" points="${pts.join(' ')}" />` : ''}
      <circle cx="${cx}" cy="${Math.max(10, Math.min(170, cy - b * scale))}" r="4" fill="${p.primaryDark}" />
      <text x="14" y="20" font-size="10" font-weight="800" fill="${p.primaryDark}">${escapeHtml(fnLabel)}</text>
    </svg>`;
  }

  if (widgetType === 'music_rhythm') {
    const pattern = strArg(args, ['pattern'], '2|1|0|1', 0)
      .split('|')
      .map((n) => Math.max(0, Math.min(3, Number(n) || 0)))
      .slice(0, 8);
    const bpm = Math.max(40, Math.min(180, numArg(args, {}, ['bpm', 'tempo'], 96, 1)));
    const barW = 280;
    const cellW = barW / Math.max(1, pattern.length);
    const beats = pattern
      .map((level, idx) => {
        const x = 18 + idx * cellW;
        const cx = x + cellW / 2;
        const h = level === 2 ? 34 : level === 1 ? 22 : level === 3 ? 14 : 5;
        const label = level === 2 ? 'ТУК (♩)' : level === 3 ? '♪ 1/8' : level === 1 ? 'ТА (♩)' : 'пауза';
        const fill = level === 2 ? p.hlBg : level > 0 ? p.okBg : p.border;
        return `${idx > 0 ? `<line x1="${x.toFixed(1)}" y1="14" x2="${x.toFixed(1)}" y2="70" stroke="${p.border}" stroke-dasharray="3 3" />` : ''}
          <rect x="${(cx - 10).toFixed(1)}" y="${62 - h}" width="20" height="${h}" rx="4" fill="${fill}" stroke="${level > 0 ? p.accent : p.border}" stroke-width="1.3" />
          <text x="${cx.toFixed(1)}" y="84" text-anchor="middle" font-size="8.5" font-weight="800" fill="${p.text}">${escapeHtml(label)}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 320 96" width="310" xmlns="http://www.w3.org/2000/svg">
      <text x="160" y="10" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.primaryDark}">Темп: ${bpm} BPM · Долей: ${pattern.length}</text>
      <rect x="18" y="14" width="${barW}" height="56" rx="8" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.5" />
      ${beats}
    </svg>`;
  }

  if (widgetType === 'binary_bits') {
    const bitsStr = args.params.bits;
    const raw = bitsStr ? parseInt(bitsStr, 2) || 0 : numArg(args, {}, ['value', 'val', 'n'], 10, 0);
    const clamped = Math.max(0, Math.min(255, Math.round(raw)));
    const bits = Array.from({ length: 8 }).map((_, idx) => (clamped >> (7 - idx)) & 1);
    const cells = bits
      .map((b, idx) => {
        const x = 14 + idx * 37;
        const weight = 1 << (7 - idx);
        return `<rect x="${x}" y="26" width="33" height="42" rx="5" fill="${b === 1 ? p.hlBg : p.surfaceAlt}" stroke="${b === 1 ? p.accent : p.border}" stroke-width="1.6" />
          <text x="${x + 16.5}" y="47" text-anchor="middle" font-size="13.5" font-weight="800" fill="${b === 1 ? p.hlText : p.textMuted}">${b}</text>
          <text x="${x + 16.5}" y="61" text-anchor="middle" font-size="8.5" font-weight="700" fill="${p.textMuted}">${weight}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 320 78" width="310" xmlns="http://www.w3.org/2000/svg">
      <text x="160" y="16" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.primaryDark}">${clamped}₁₀ = ${bits.join('')}₂</text>
      ${cells}
    </svg>`;
  }

  if (widgetType === 'timeline') {
    const events = strArg(args, ['events', 'items'], '1556:Січ|1648:Гетьманщина|1991:Незалежність', 0)
      .split('|')
      .map((e) => e.trim())
      .filter(Boolean)
      .slice(0, 5)
      .map((entry) => {
        const ci = entry.indexOf(':');
        return ci > 0
          ? { date: entry.slice(0, ci).trim(), label: entry.slice(ci + 1).trim() }
          : { date: '', label: entry };
      });
    const count = Math.max(1, events.length);
    const padX = count === 1 ? 210 : 78;
    const stepX = count > 1 ? (420 - padX * 2) / (count - 1) : 0;
    const nodesMarkup = events
      .map((ev, idx) => {
        const cx = count === 1 ? 210 : padX + idx * stepX;
        const topLabel = idx % 2 === 0;
        const anchor = count > 2 && idx === 0 ? 'start' : count > 2 && idx === count - 1 ? 'end' : 'middle';
        const tx = anchor === 'start' ? Math.max(12, cx - 32) : anchor === 'end' ? Math.min(404, cx + 32) : cx;
        return `<circle cx="${cx.toFixed(1)}" cy="60" r="6" fill="${p.accent}" stroke="${p.surface}" stroke-width="2" />
          ${ev.date ? `<text x="${tx.toFixed(1)}" y="${topLabel ? 30 : 94}" text-anchor="${anchor}" font-size="10.5" font-weight="800" fill="${p.primaryDark}">${escapeHtml(ev.date)}</text>` : ''}
          <text x="${tx.toFixed(1)}" y="${topLabel ? 44 : 80}" text-anchor="${anchor}" font-size="9.5" font-weight="700" fill="${p.text}">${escapeHtml(ev.label.slice(0, 22))}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 420 122" width="400" xmlns="http://www.w3.org/2000/svg">
      <line x1="14" y1="60" x2="402" y2="60" stroke="${p.borderHover}" stroke-width="3" stroke-linecap="round" />
      <polygon points="410,60 400,55 400,65" fill="${p.accent}" />
      ${nodesMarkup}
    </svg>`;
  }

  if (widgetType === 'tree') {
    const root = strArg(args, ['root'], 'Поняття', 0);
    const children = strArg(args, ['children', 'nodes'], 'Гілка 1|Гілка 2|Гілка 3', 1)
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);
    const count = Math.max(1, children.length);
    const spacing = 380 / count;
    const branchesMarkup = children
      .map((ch, idx) => {
        const cx = 10 + spacing * idx + spacing / 2;
        const bw = Math.min(98, spacing - 8);
        return `<line x1="200" y1="40" x2="${cx.toFixed(1)}" y2="76" stroke="${p.borderHover}" stroke-width="1.8" />
          <rect x="${(cx - bw / 2).toFixed(1)}" y="76" width="${bw.toFixed(1)}" height="32" rx="7" fill="${p.surfaceAlt}" stroke="${p.borderHover}" stroke-width="1.5" />
          <text x="${cx.toFixed(1)}" y="96" text-anchor="middle" font-size="9.5" font-weight="700" fill="${p.text}">${escapeHtml(ch.slice(0, 16))}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 400 122" width="380" xmlns="http://www.w3.org/2000/svg">
      <rect x="110" y="10" width="180" height="30" rx="8" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="2" />
      <text x="200" y="29" text-anchor="middle" font-size="11.5" font-weight="800" fill="${p.hlText}">${escapeHtml(root.slice(0, 26))}</text>
      ${branchesMarkup}
    </svg>`;
  }

  if (widgetType === 'cycle_diagram') {
    const title = strArg(args, ['title'], '');
    const nodes = strArg(args, ['nodes', 'items'], 'Етап 1|Етап 2|Етап 3|Етап 4', 0)
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);
    const coords = [
      { x: 160, y: 24 },
      { x: 256, y: 68 },
      { x: 160, y: 112 },
      { x: 64, y: 68 },
    ];
    const nodesMarkup = nodes
      .map((n, idx) => {
        const c = coords[idx % coords.length];
        return `<rect x="${c.x - 48}" y="${c.y - 13}" width="96" height="26" rx="13" fill="${p.surface}" stroke="${p.accent}" stroke-width="1.6" />
          <text x="${c.x}" y="${c.y + 4}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.text}">${escapeHtml(n.slice(0, 16))}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 320 136" width="310" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="160" cy="68" rx="92" ry="42" fill="none" stroke="${p.accent}" stroke-width="2" stroke-dasharray="5 3" />
      ${nodesMarkup}
      ${title ? `<text x="160" y="72" text-anchor="middle" font-size="10" font-weight="800" fill="${p.textMuted}">${escapeHtml(title.slice(0, 20))}</text>` : ''}
    </svg>`;
  }

  if (widgetType === 'flow_diagram' || widgetType === 'indented_diagram') {
    const spec = strArg(args, ['spec', 'src', 'text', 'steps'], 'Умова -> Аналіз -> Формула -> Перевірка', 0);
    const graph = parseIndentedDiagram(spec);
    if (graph.nodes.length > 0) {
      const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
      const edgesMarkup = graph.edges
        .map((edge) => {
          const from = nodeMap.get(edge.from);
          const to = nodeMap.get(edge.to);
          if (!from || !to) return '';
          const x1 = from.x + 62;
          const y1 = from.y;
          const x2 = to.x - 62;
          const y2 = to.y;
          return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${p.accent}" stroke-width="2" />
            <polygon points="${x2},${y2} ${x2 - 7},${y2 - 4} ${x2 - 7},${y2 + 4}" fill="${p.accent}" />`;
        })
        .join('');
      const nodesMarkup = graph.nodes
        .map((node) => {
          const isRoot = node.depth === 0;
          const fill = isRoot ? p.hlBg : p.surfaceAlt;
          const stroke = isRoot ? p.accent : p.borderHover;
          const lbl = escapeHtml(node.label.slice(0, 20));
          const note = node.note ? escapeHtml(node.note.slice(0, 18)) : '';
          return `<rect x="${node.x - 62}" y="${node.y - 22}" width="124" height="44" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />
            <text x="${node.x}" y="${node.note ? node.y - 2 : node.y + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="${p.text}">${lbl}</text>
            ${note ? `<text x="${node.x}" y="${node.y + 13}" text-anchor="middle" font-size="8.5" font-weight="600" fill="${p.textMuted}">${note}</text>` : ''}`;
        })
        .join('');
      return `<svg viewBox="0 0 ${graph.width} ${graph.height}" width="${Math.min(540, graph.width)}" xmlns="http://www.w3.org/2000/svg">
        ${edgesMarkup}${nodesMarkup}
      </svg>`;
    }
  }

  if (widgetType === 'flow' || widgetType === 'protocol_steps') {
    const raw =
      strArg(args, ['steps', 'items', 'spec', 'src', 'text'], '', 1) ||
      strArg(args, ['steps', 'items', 'spec', 'src', 'text'], '', 0);
    const items = raw
      .split(/\||->|\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);
    if (items.length > 0) {
      const boxW = 104;
      const gap = 22;
      const cols = Math.min(4, items.length);
      const rows = Math.ceil(items.length / cols);
      const svgW = Math.max(260, cols * boxW + (cols - 1) * gap + 24);
      const svgH = rows * 56 + (rows - 1) * 18 + 20;
      const boxes = items
        .map((item, idx) => {
          const row = Math.floor(idx / cols);
          const col = idx % cols;
          const x = 12 + col * (boxW + gap);
          const y = 12 + row * 74;
          const arrow =
            idx < items.length - 1 && col < cols - 1
              ? `<line x1="${x + boxW + 2}" y1="${y + 24}" x2="${x + boxW + gap - 5}" y2="${y + 24}" stroke="${p.accent}" stroke-width="2" />
                 <polygon points="${x + boxW + gap - 1},${y + 24} ${x + boxW + gap - 8},${y + 20} ${x + boxW + gap - 8},${y + 28}" fill="${p.accent}" />`
              : '';
          const prefix = widgetType === 'protocol_steps' ? `${idx + 1}. ` : '';
          const text = escapeHtml(`${prefix}${item}`.slice(0, 17));
          return `<rect x="${x}" y="${y}" width="${boxW}" height="48" rx="8" fill="${idx === 0 ? p.hlBg : p.surfaceAlt}" stroke="${idx === 0 ? p.accent : p.borderHover}" stroke-width="1.6" />
            <text x="${x + boxW / 2}" y="${y + 28}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.text}">${text}</text>
            ${arrow}`;
        })
        .join('');
      return `<svg viewBox="0 0 ${svgW} ${svgH}" width="${Math.min(480, svgW)}" xmlns="http://www.w3.org/2000/svg">${boxes}</svg>`;
    }
  }

  if (widgetType === 'arg_map' || widgetType === 'mindmap') {
    const root = strArg(args, ['thesis', 'root', 'claim', 'center'], 'Ключова теза', 0);
    const branchLabels: string[] = [];
    if (args.params.evidence) branchLabels.push(strArg(args, ['evidenceLabel'], 'Аргументи'));
    if (args.params.counter) branchLabels.push(strArg(args, ['counterLabel'], 'Контраргумент'));
    if (args.params.conclusion) branchLabels.push(strArg(args, ['conclusionLabel'], 'Висновок'));
    if (branchLabels.length === 0) {
      strArg(args, ['branches', 'nodes'], 'Гілка 1|Гілка 2', 1)
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((b) => branchLabels.push(b.split(':')[0].trim()));
    }
    const items = branchLabels.slice(0, 4);
    const count = Math.max(1, items.length);
    const spacing = 380 / count;
    const branchesSvg = items
      .map((lbl, idx) => {
        const cx = 10 + spacing * idx + spacing / 2;
        const bw = Math.min(104, spacing - 8);
        return `<path d="M 200 42 Q 200 58 ${cx.toFixed(1)} 76" fill="none" stroke="${p.accent}" stroke-width="1.8" />
          <rect x="${(cx - bw / 2).toFixed(1)}" y="76" width="${bw.toFixed(1)}" height="32" rx="7" fill="${p.surfaceAlt}" stroke="${p.borderHover}" stroke-width="1.5" />
          <text x="${cx.toFixed(1)}" y="96" text-anchor="middle" font-size="9.5" font-weight="700" fill="${p.text}">${escapeHtml(lbl.slice(0, 16))}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 400 120" width="380" xmlns="http://www.w3.org/2000/svg">
      <rect x="85" y="10" width="230" height="32" rx="9" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="2" />
      <text x="200" y="30" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.hlText}">${escapeHtml(root.slice(0, 30))}</text>
      ${branchesSvg}
    </svg>`;
  }

  if (widgetType === 'hotspot_diagram') {
    const themeKind = strArg(args, ['kind', 'theme'], 'cell');
    const rawPoints = strArg(args, ['points'], '105,72,Ядро|176,84,Блок');
    const points = rawPoints
      .split('|')
      .map((chunk) => {
        const c1 = chunk.indexOf(',');
        const c2 = chunk.indexOf(',', c1 + 1);
        if (c1 === -1 || c2 === -1) return null;
        return {
          x: Math.max(16, Math.min(244, Number(chunk.slice(0, c1).trim()) || 130)),
          y: Math.max(16, Math.min(134, Number(chunk.slice(c1 + 1, c2).trim()) || 75)),
        };
      })
      .filter((pt): pt is { x: number; y: number } => pt !== null);
    const baseArt =
      themeKind === 'circuit'
        ? `<rect x="42" y="28" width="176" height="94" rx="10" fill="none" stroke="${p.textMuted}" stroke-width="2.5" />
           <rect x="26" y="55" width="32" height="40" rx="4" fill="${p.surface}" stroke="${p.text}" stroke-width="2" />
           <rect x="108" y="18" width="44" height="20" rx="3" fill="${p.hlBg}" stroke="${p.hlBorder}" stroke-width="2" />
           <circle cx="218" cy="75" r="16" fill="${p.okBg}" stroke="${p.okBorder}" stroke-width="2" />`
        : `<ellipse cx="130" cy="75" rx="102" ry="56" fill="${p.surface}" stroke="${p.textMuted}" stroke-width="2.5" />
           <circle cx="105" cy="72" r="24" fill="${p.hlBg}" stroke="${p.hlBorder}" stroke-width="2" />
           <ellipse cx="176" cy="84" rx="22" ry="12" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="2" />`;
    const pins = points
      .map(
        (pt, idx) =>
          `<circle cx="${pt.x}" cy="${pt.y}" r="10.5" fill="${idx === 0 ? p.accent : p.surface}" stroke="${idx === 0 ? p.accent : p.text}" stroke-width="2" />
           <text x="${pt.x}" y="${pt.y + 3.5}" text-anchor="middle" font-size="10" font-weight="900" fill="${idx === 0 ? p.accentText : p.text}">${idx + 1}</text>`
      )
      .join('');
    return `<svg viewBox="0 0 260 150" width="275" xmlns="http://www.w3.org/2000/svg">${baseArt}${pins}</svg>`;
  }

  return '';
}

function finiteNum(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

/**
 * Generates standalone EPUB/PDF-safe SVG technical blueprints for `block_theory_rule` / `block_anchor_fact` / `block_notebook_task`
 * when exported offline (without live DOM snapshot capture).
 */
export function buildStandaloneBlueprintSvg(
  bp: Record<string, any> | undefined,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): string {
  if (!bp || typeof bp !== 'object') return '';
  const p = palette;
  const geo: Record<string, any> = bp.geometry && typeof bp.geometry === 'object' ? bp.geometry : bp;
  const idStr = String(bp.id || '').toLowerCase();
  const titleStr = String(bp.title || '').toLowerCase();
  const isGate =
    bp.kind === 'gate' ||
    idStr.includes('gate') ||
    titleStr.includes('брам') ||
    geo.doorLeftWidthCm !== undefined ||
    geo.archHeightCm !== undefined;
  const isBridge =
    bp.kind === 'bridge' ||
    idStr.includes('bridge') ||
    titleStr.includes('міст') ||
    geo.spanMeters !== undefined;

  if (isGate) {
    const beamW = finiteNum(geo.beamThicknessCm) ?? 30;
    const leftDoorW = finiteNum(geo.doorLeftWidthCm) ?? 160;
    const rightDoorW = finiteNum(geo.doorRightWidthCm) ?? leftDoorW;
    const fallbackSpanCm = bp.totalSpanMeters !== undefined ? Math.round(Number(bp.totalSpanMeters) * 100) : 480;
    const totalW = finiteNum(geo.totalWidthCm) ?? finiteNum(geo.totalWidth) ?? Math.max(fallbackSpanCm, leftDoorW + rightDoorW + beamW * 2);
    const archH = finiteNum(geo.archHeightCm) ?? finiteNum(geo.heightCm) ?? 540;
    const centerGapW = Math.max(0, totalW - (leftDoorW + rightDoorW + beamW * 2));

    const drawX0 = 56;
    const drawW = 430;
    const groundY = 230;
    const topArchY = 58;
    const scaleX = drawW / Math.max(totalW, 1);
    const pxBeam = Math.max(18, beamW * scaleX);
    const pxRem = drawW - pxBeam * 2;
    const rawRem = leftDoorW + rightDoorW + centerGapW;
    const pxLeft = rawRem > 0 ? (leftDoorW / rawRem) * pxRem : pxRem / 2;
    const pxRight = rawRem > 0 ? (rightDoorW / rawRem) * pxRem : pxRem / 2;
    const pxGap = Math.max(0, pxRem - pxLeft - pxRight);

    const xLB = drawX0;
    const xLD = xLB + pxBeam;
    const xGap = xLD + pxLeft;
    const xRD = xGap + pxGap;
    const xRB = xRD + pxRight;
    const xEnd = drawX0 + drawW;
    const doorTopY = topArchY + 42;
    const doorH = groundY - doorTopY;

    return `<svg viewBox="0 0 600 286" width="490" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="596" height="282" rx="8" fill="${p.surface}" stroke="${p.border}" stroke-width="1.3" />
      <line x1="${drawX0}" y1="30" x2="${xEnd}" y2="30" stroke="${p.text}" stroke-width="1.8" />
      <rect x="${drawX0 + drawW / 2 - 90}" y="18" width="180" height="22" rx="4" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.3" />
      <text x="${drawX0 + drawW / 2}" y="33" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">Ширина: ${totalW} см</text>
      <rect x="${xLB}" y="${topArchY + 22}" width="${pxBeam.toFixed(1)}" height="${groundY - topArchY - 22}" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />
      <rect x="${xRB}" y="${topArchY + 22}" width="${pxBeam.toFixed(1)}" height="${groundY - topArchY - 22}" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />
      <path d="M ${xLB} ${topArchY + 22} Q ${drawX0 + drawW / 2} ${topArchY - 10} ${xEnd} ${topArchY + 22} L ${xEnd} ${doorTopY} L ${xLB} ${doorTopY} Z" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />
      <rect x="${xLD}" y="${doorTopY}" width="${pxLeft.toFixed(1)}" height="${doorH}" fill="${p.hlBg}" stroke="${p.text}" stroke-width="1.8" />
      <text x="${(xLD + pxLeft / 2).toFixed(1)}" y="${doorTopY + doorH / 2 + 4}" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.primaryDark}">${leftDoorW} см</text>
      ${pxGap > 4 ? `<rect x="${xGap.toFixed(1)}" y="${doorTopY}" width="${pxGap.toFixed(1)}" height="${doorH}" fill="${p.bg}" stroke="${p.borderHover}" stroke-width="1.4" stroke-dasharray="4 3" /><text x="${(xGap + pxGap / 2).toFixed(1)}" y="${doorTopY + doorH / 2 + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="${p.textMuted}">${centerGapW} см</text>` : ''}
      <rect x="${xRD.toFixed(1)}" y="${doorTopY}" width="${pxRight.toFixed(1)}" height="${doorH}" fill="${p.hlBg}" stroke="${p.text}" stroke-width="1.8" />
      <text x="${(xRD + pxRight / 2).toFixed(1)}" y="${doorTopY + doorH / 2 + 4}" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.primaryDark}">${rightDoorW} см</text>
      <line x1="36" y1="${groundY}" x2="${xEnd + 22}" y2="${groundY}" stroke="${p.text}" stroke-width="2.2" />
      <line x1="538" y1="${topArchY + 6}" x2="538" y2="${groundY}" stroke="${p.text}" stroke-width="1.8" />
      <rect x="496" y="${(topArchY + groundY) / 2 - 18}" width="88" height="36" rx="4" fill="${p.surfaceAlt}" stroke="${p.accent}" stroke-width="1.3" />
      <text x="540" y="${(topArchY + groundY) / 2 - 3}" text-anchor="middle" font-size="9" font-weight="700" fill="${p.textMuted}">Висота</text>
      <text x="540" y="${(topArchY + groundY) / 2 + 11}" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">${archH} см</text>
      <text x="${drawX0 + drawW / 2}" y="264" text-anchor="middle" font-size="10" font-weight="700" fill="${p.textMuted}">Балки по ${beamW} см · Опорне креслення</text>
    </svg>`;
  }

  if (isBridge) {
    const spanM = finiteNum(geo.spanMeters) ?? finiteNum(bp.totalSpanMeters) ?? 12;
    const heightM = finiteNum(geo.heightMeters) ?? finiteNum(geo.height) ?? 4.5;
    const pillars = finiteNum(geo.pillars) ?? 2;
    return `<svg viewBox="0 0 600 220" width="490" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="596" height="216" rx="8" fill="${p.surface}" stroke="${p.border}" stroke-width="1.3" />
      <line x1="64" y1="34" x2="494" y2="34" stroke="${p.text}" stroke-width="1.8" />
      <rect x="198" y="22" width="162" height="22" rx="4" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.3" />
      <text x="279" y="37" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">Проліт: ${spanM} м</text>
      <rect x="48" y="78" width="462" height="18" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="2" />
      <path d="M 88 184 Q 279 92 470 184" fill="none" stroke="${p.accent}" stroke-width="3" />
      <rect x="70" y="96" width="30" height="88" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />
      <rect x="458" y="96" width="30" height="88" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />
      ${pillars >= 3 ? `<rect x="264" y="96" width="30" height="88" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />` : ''}
      <line x1="30" y1="184" x2="528" y2="184" stroke="${p.text}" stroke-width="2" />
      <line x1="544" y1="78" x2="544" y2="184" stroke="${p.text}" stroke-width="1.8" />
      <rect x="504" y="114" width="84" height="34" rx="4" fill="${p.surfaceAlt}" stroke="${p.accent}" stroke-width="1.3" />
      <text x="546" y="128" text-anchor="middle" font-size="9" font-weight="700" fill="${p.textMuted}">Висота</text>
      <text x="546" y="142" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">${heightM} м</text>
    </svg>`;
  }

  const dims = bp.dimensions || {};
  const w =
    finiteNum(dims.width) ??
    finiteNum(dims.length) ??
    finiteNum(geo.widthMm) ??
    finiteNum(geo.lengthMm) ??
    finiteNum(geo.width) ??
    finiteNum(geo.widthCm) ??
    finiteNum(geo.totalWidthCm) ??
    (bp.totalSpanMeters ? Math.round(Number(bp.totalSpanMeters) * 100) : 100);
  const h =
    finiteNum(dims.height) ??
    finiteNum(geo.heightMm) ??
    finiteNum(geo.height) ??
    finiteNum(geo.heightCm) ??
    60;
  const hasMm = geo.widthMm !== undefined || geo.heightMm !== undefined || geo.lengthMm !== undefined;
  const hasCm = geo.totalWidthCm !== undefined || geo.widthCm !== undefined || geo.heightCm !== undefined;
  const unitLabel = escapeHtml(hasMm ? 'мм' : hasCm ? 'см' : bp.totalSpanMeters ? 'м' : 'од.');
  const titleLabel = escapeHtml(String(bp.title || 'Схема конструкції').slice(0, 32));

  return `<svg viewBox="0 0 580 210" width="480" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="2" width="576" height="206" rx="8" fill="${p.surface}" stroke="${p.border}" stroke-width="1.3" />
    <line x1="80" y1="32" x2="450" y2="32" stroke="${p.text}" stroke-width="1.8" />
    <rect x="190" y="20" width="150" height="22" rx="4" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.3" />
    <text x="265" y="35" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">Ширина: ${w} ${unitLabel}</text>
    <rect x="80" y="58" width="370" height="122" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="2" />
    <rect x="96" y="74" width="338" height="90" fill="${p.surface}" stroke="${p.borderHover}" stroke-width="1.2" stroke-dasharray="5 3" />
    <line x1="265" y1="50" x2="265" y2="188" stroke="${p.textMuted}" stroke-width="1" stroke-dasharray="6 3 2 3" />
    <rect x="145" y="106" width="240" height="26" rx="4" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1" />
    <text x="265" y="123" text-anchor="middle" font-size="11.5" font-weight="800" fill="${p.primaryDark}">${titleLabel}</text>
    <line x1="504" y1="58" x2="504" y2="180" stroke="${p.text}" stroke-width="1.8" />
    <rect x="462" y="102" width="96" height="34" rx="4" fill="${p.surfaceAlt}" stroke="${p.accent}" stroke-width="1.3" />
    <text x="510" y="116" text-anchor="middle" font-size="9" font-weight="700" fill="${p.textMuted}">Висота</text>
    <text x="510" y="130" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">${h} ${unitLabel}</text>
  </svg>`;
}

/**
 * Generates deterministic standalone SVG diagrams for `block_interactive_sandbox` steps
 * when whole-book exports render steps offscreen without mounted canvases.
 */
export function buildStandaloneEngineSchematicSvg(
  engineId: string | undefined,
  rawConfig: Record<string, any> | undefined,
  title: string | undefined,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): string {
  const id = String(engineId || '').trim().toLowerCase();
  const cfg = rawConfig || {};
  const p = palette;

  if (id === 'fraction-slicer') {
    const num = finiteNum(cfg.targetNumerator) ?? 3;
    const den = finiteNum(cfg.targetDenominator) ?? 4;
    return buildStandaloneWidgetSvg('fraction', `num=${num};den=${den};mode="pie"`, p);
  }
  if (id === 'protractor-angle') {
    const deg = finiteNum(cfg.targetAngle) ?? 60;
    return buildStandaloneWidgetSvg('angle', `deg=${deg}`, p);
  }
  if (id === 'number-line') {
    const start = finiteNum(cfg.startNumber) ?? 3;
    const jump = finiteNum(cfg.addend) ?? 5;
    const max = finiteNum(cfg.max) ?? Math.max(12, start + Math.abs(jump) + 2);
    return buildStandaloneWidgetSvg('axis', `min=0;max=${max};start=${start};jump=${jump}`, p);
  }
  if (id === 'number-line-scales' || id === 'measurement-scales') {
    const scaleType = cfg.scaleType === 'beaker' ? 'beaker' : 'thermometer';
    const min = finiteNum(cfg.min) ?? (scaleType === 'thermometer' ? -10 : 0);
    const max = finiteNum(cfg.max) ?? (scaleType === 'thermometer' ? 40 : 100);
    const step = finiteNum(cfg.step) ?? (scaleType === 'beaker' ? 10 : 2);
    const val = finiteNum(cfg.targetValue) ?? finiteNum(cfg.initialValue) ?? 20;
    const unit = String(cfg.unit || (scaleType === 'beaker' ? 'мл' : '°C')).replace(/["';]/g, '');
    return buildStandaloneWidgetSvg(
      'scale_gauge',
      `type="${scaleType}";min=${min};max=${max};step=${step};value=${val};unit="${unit}"`,
      p
    );
  }
  if (id === 'balance-physics') {
    const leftC = finiteNum(cfg.leftConstant) ?? 4;
    const unk = finiteNum(cfg.unknownValue) ?? 6;
    const targetSum = finiteNum(cfg.targetSum) ?? leftC + unk;
    return buildStandaloneWidgetSvg(
      'balance',
      `leftVal=${targetSum};rightVal=${targetSum};leftExpr="x + ${leftC}";rightExpr="${targetSum}"`,
      p
    );
  }
  if (id === 'circuit-flashlight') {
    const u = finiteNum(cfg.sourceVoltage) ?? 9;
    const r = Array.isArray(cfg.availableResistorsOhm) && cfg.availableResistorsOhm.length > 0
      ? Number(cfg.availableResistorsOhm[0]) || 100
      : 100;
    return buildStandaloneWidgetSvg('circuit', `voltage=${u};resistance=${r};closed=1`, p);
  }
  if (id === 'multiplication-array-lab') {
    const rows = finiteNum(cfg.initialRows) ?? 3;
    const cols = finiteNum(cfg.initialCols) ?? 4;
    return buildStandaloneWidgetSvg('grid', `rows=${rows};cols=${cols}`, p);
  }
  if (id === 'clock-calendar-money-ua') {
    const h = finiteNum(cfg.startHour) ?? 9;
    const m = finiteNum(cfg.startMinute) ?? 15;
    return buildStandaloneWidgetSvg('clock_face', `hour=${h};minute=${m}`, p);
  }
  if (id === 'geoboard-area-lab') {
    const area = finiteNum(cfg.targetArea) ?? 12;
    const w = Math.max(2, Math.round(Math.sqrt(area)));
    const h = Math.max(1, Math.round(area / w));
    const unitSafe = String(cfg.unitLabel || 'см').replace(/["';]/g, '');
    return buildStandaloneWidgetSvg('rect_geo', `w=${w};h=${h};unit="${unitSafe}"`, p);
  }
  if (id === 'pythagoras_sandbox') {
    return buildStandaloneWidgetSvg('pythagoras_squares', 'a=3;b=4', p);
  }
  if (id === 'coordinate-plane') {
    const tx = finiteNum(cfg.targetPoint?.x) ?? 3;
    const ty = finiteNum(cfg.targetPoint?.y) ?? 2;
    const cx = 140;
    const cy = 90;
    const scale = 16;
    const px = cx + Math.max(-6, Math.min(6, tx)) * scale;
    const py = cy - Math.max(-4, Math.min(4, ty)) * scale;
    return `<svg viewBox="0 0 280 180" width="275" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="276" height="176" rx="6" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.2" />
      <line x1="12" y1="${cy}" x2="268" y2="${cy}" stroke="${p.textMuted}" stroke-width="1.6" />
      <line x1="${cx}" y1="10" x2="${cx}" y2="170" stroke="${p.textMuted}" stroke-width="1.6" />
      <line x1="${px}" y1="${cy}" x2="${px}" y2="${py}" stroke="${p.accent}" stroke-width="1.3" stroke-dasharray="3 3" />
      <line x1="${cx}" y1="${py}" x2="${px}" y2="${py}" stroke="${p.accent}" stroke-width="1.3" stroke-dasharray="3 3" />
      <circle cx="${px}" cy="${py}" r="5" fill="${p.accent}" stroke="${p.surface}" stroke-width="1.5" />
      <text x="${Math.min(220, px + 8)}" y="${Math.max(20, py - 6)}" font-size="10.5" font-weight="800" fill="${p.primaryDark}">(${tx}; ${ty})</text>
    </svg>`;
  }
  if (id === 'ballistic-trajectory' || id === 'geometry-cannon' || id === 'khortytsia-cannon') {
    const dist = finiteNum(cfg.targetDistanceMeters) ?? 120;
    return `<svg viewBox="0 0 320 120" width="310" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="316" height="116" rx="6" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.2" />
      <line x1="18" y1="96" x2="302" y2="96" stroke="${p.text}" stroke-width="2" />
      <path d="M 38 92 Q 160 12 276 94" fill="none" stroke="${p.accent}" stroke-width="2.4" stroke-dasharray="5 3" />
      <circle cx="38" cy="92" r="6" fill="${p.primaryDark}" />
      <polygon points="276,84 268,96 284,96" fill="${p.okBorder}" />
      <text x="160" y="109" text-anchor="middle" font-size="10" font-weight="800" fill="${p.primaryDark}">Ціль на відстані: ${dist} м</text>
    </svg>`;
  }
  if (id === 'optics-lens-lab') {
    const f = finiteNum(cfg.focalLengthCm) ?? 15;
    const d = finiteNum(cfg.objectDistanceCm) ?? 30;
    return `<svg viewBox="0 0 320 120" width="310" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="316" height="116" rx="6" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.2" />
      <line x1="14" y1="60" x2="306" y2="60" stroke="${p.textMuted}" stroke-width="1.4" stroke-dasharray="4 3" />
      <ellipse cx="160" cy="60" rx="9" ry="44" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="2" />
      <line x1="72" y1="60" x2="72" y2="30" stroke="${p.primaryDark}" stroke-width="3" />
      <line x1="72" y1="30" x2="160" y2="30" stroke="${p.accent}" stroke-width="1.8" />
      <line x1="160" y1="30" x2="252" y2="86" stroke="${p.accent}" stroke-width="1.8" />
      <line x1="72" y1="30" x2="252" y2="86" stroke="${p.okBorder}" stroke-width="1.5" stroke-dasharray="3 2" />
      <text x="160" y="111" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.primaryDark}">Збиральна лінза · F = ${f} см · d = ${d} см</text>
    </svg>`;
  }
  if (id === 'solar-orbit-phases') {
    return `<svg viewBox="0 0 300 124" width="290" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="296" height="120" rx="6" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.2" />
      <ellipse cx="150" cy="62" rx="112" ry="38" fill="none" stroke="${p.borderHover}" stroke-width="1.5" stroke-dasharray="4 3" />
      <circle cx="150" cy="62" r="18" fill="${p.hlBg}" stroke="${p.hlBorder}" stroke-width="2" />
      <text x="150" y="66" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.hlText}">Сонце</text>
      <circle cx="256" cy="52" r="9" fill="${p.okBg}" stroke="${p.accent}" stroke-width="2" />
      <text x="256" y="76" text-anchor="middle" font-size="9" font-weight="800" fill="${p.primaryDark}">Земля</text>
      <circle cx="236" cy="36" r="4" fill="${p.surface}" stroke="${p.text}" stroke-width="1.5" />
    </svg>`;
  }
  if (id === 'timeline-compass-map' && Array.isArray(cfg.events) && cfg.events.length > 0) {
    return buildStandaloneWidgetSvg('timeline', `events="${cfg.events.slice(0, 5).join('|')}"`, p);
  }

  const label = escapeHtml(String(title || engineId || 'Інтерактивна модель').slice(0, 34));
  return `<svg viewBox="0 0 320 76" width="300" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="4" width="312" height="68" rx="8" fill="${p.surfaceAlt}" stroke="${p.accent}" stroke-width="1.6" />
    <circle cx="32" cy="38" r="14" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.8" />
    <polygon points="28,31 40,38 28,45" fill="${p.accent}" />
    <text x="58" y="34" font-size="11.5" font-weight="800" fill="${p.primaryDark}">${label}</text>
    <text x="58" y="51" font-size="9.5" font-weight="600" fill="${p.textMuted}">Інтерактивна схема моделі</text>
  </svg>`;
}

export interface WidgetStoryboardFrame {
  title: string;
  badge?: string;
  svgMarkup: string;
  note?: string;
}

/**
 * Generates multi-frame preset storyboards for key interactive STEM widgets
 * so static PDF/EPUB/HTML readers clearly show boundary states and classifications.
 */
export function buildWidgetStoryboardFrames(
  widgetType: string,
  rawArgs: string,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): WidgetStoryboardFrame[] {
  const args = parseWidgetArgString(rawArgs);

  if (widgetType === 'angle') {
    const authorDeg = Math.max(5, Math.min(180, Math.round(numArg(args, {}, ['deg', 'angle', 'a'], 60, 0))));
    const acuteDeg = authorDeg < 90 ? authorDeg : 45;
    const rightDeg = 90;
    const obtuseDeg = authorDeg > 90 && authorDeg < 180 ? authorDeg : 135;
    const straightDeg = 180;

    return [
      {
        title: `Гострий (${acuteDeg}°)`,
        badge: authorDeg < 90 ? 'Приклад уроку' : '0° < α < 90°',
        svgMarkup: buildStandaloneWidgetSvg('angle', `deg=${acuteDeg}`, palette),
        note: 'Менший за прямий кут',
      },
      {
        title: `Прямий (${rightDeg}°)`,
        badge: authorDeg === 90 ? 'Приклад уроку' : 'α = 90°',
        svgMarkup: buildStandaloneWidgetSvg('angle', `deg=${rightDeg}`, palette),
        note: 'Перпендикулярні промені',
      },
      {
        title: `Тупий (${obtuseDeg}°)`,
        badge: authorDeg > 90 && authorDeg < 180 ? 'Приклад уроку' : '90° < α < 180°',
        svgMarkup: buildStandaloneWidgetSvg('angle', `deg=${obtuseDeg}`, palette),
        note: 'Більший за 90°, менший за 180°',
      },
      {
        title: `Розгорнутий (${straightDeg}°)`,
        badge: authorDeg === 180 ? 'Приклад уроку' : 'α = 180°',
        svgMarkup: buildStandaloneWidgetSvg('angle', `deg=${straightDeg}`, palette),
        note: 'Утворює пряму лінію',
      },
    ].filter((f) => Boolean(f.svgMarkup));
  }

  if (widgetType === 'fraction') {
    const slash = args.positional[0]?.includes('/') ? args.positional[0].split('/') : null;
    const den = Math.max(
      2,
      Math.min(12, Math.round(numArg(args, {}, ['den', 'd'], slash ? Number(slash[1]) || 4 : 4, 1)))
    );
    const num = Math.max(
      0,
      Math.min(den, Math.round(numArg(args, {}, ['num', 'n'], slash ? Number(slash[0]) || 1 : 3, 0)))
    );
    const mode = strArg(args, ['mode'], 'pie') === 'bar' ? 'bar' : 'pie';

    const candidates: Array<{ n: number; title: string; badge: string; note: string }> = [
      {
        n: 1,
        title: `Одинична частка (1/${den})`,
        badge: num === 1 ? 'Приклад уроку' : '1 частина',
        note: `${Math.round((1 / den) * 100)}% від цілого`,
      },
    ];
    if (num !== 1 && num !== den) {
      candidates.push({
        n: num,
        title: `Заданий дріб (${num}/${den})`,
        badge: 'Приклад уроку',
        note: `Залишок до цілого: ${den - num}/${den}`,
      });
    } else if (den >= 3) {
      const mid = Math.max(2, Math.round(den / 2));
      candidates.push({
        n: mid,
        title: `Проміжна частка (${mid}/${den})`,
        badge: 'Порівняння',
        note: `${Math.round((mid / den) * 100)}% від цілого`,
      });
    }
    candidates.push({
      n: den,
      title: `Повне ціле (${den}/${den})`,
      badge: num === den ? 'Приклад уроку' : '100%',
      note: 'Дорівнює одиниці (1)',
    });

    return candidates
      .map((c) => ({
        title: c.title,
        badge: c.badge,
        svgMarkup: buildStandaloneWidgetSvg('fraction', `num=${c.n};den=${den};mode="${mode}"`, palette),
        note: c.note,
      }))
      .filter((f) => Boolean(f.svgMarkup));
  }

  if (widgetType === 'circuit') {
    const u = numArg(args, {}, ['voltage', 'u', 'v'], 6, 0);
    const r = Math.max(1, numArg(args, {}, ['resistance', 'r'], 3, 1));
    const closed = numArg(args, {}, ['closed'], 1, 2) !== 0;
    const iVal = Number((u / r).toFixed(2));
    return [
      {
        title: 'Стан 1: Ключ розімкнуто',
        badge: !closed ? 'Поточний стан' : 'Без струму',
        svgMarkup: buildStandaloneWidgetSvg('circuit', `voltage=${u};resistance=${r};closed=0`, palette),
        note: 'Розрив кола: I = 0 А',
      },
      {
        title: 'Стан 2: Ключ замкнуто',
        badge: closed ? 'Поточний стан' : 'Робоче коло',
        svgMarkup: buildStandaloneWidgetSvg('circuit', `voltage=${u};resistance=${r};closed=1`, palette),
        note: `Закон Ома: I = ${u} / ${r} = ${iVal} А`,
      },
    ];
  }

  if (widgetType === 'vectors') {
    const f1 = numArg(args, {}, ['f1', 'v1'], 12, 0);
    const f2 = numArg(args, {}, ['f2', 'v2'], 7, 1);
    const opposite = strArg(args, ['dir'], 'opposite') !== 'same';
    return [
      {
        title: 'Сили в один бік',
        badge: !opposite ? 'Приклад уроку' : 'Додавання',
        svgMarkup: buildStandaloneWidgetSvg('vectors', `f1=${f1};f2=${f2};dir="same"`, palette),
        note: `R = ${f1} + ${f2} = ${f1 + f2} Н`,
      },
      {
        title: 'Сили в протилежні боки',
        badge: opposite ? 'Приклад уроку' : 'Віднімання',
        svgMarkup: buildStandaloneWidgetSvg('vectors', `f1=${f1};f2=${f2};dir="opposite"`, palette),
        note: `R = |${f1} − ${f2}| = ${Math.abs(f1 - f2)} Н`,
      },
    ];
  }

  if (widgetType === 'balance') {
    const leftVal = numArg(args, {}, ['leftVal', 'left', 'l'], 10, 0);
    const rightVal = numArg(args, {}, ['rightVal', 'right', 'r'], 10, 1);
    const leftExpr = strArg(args, ['leftExpr', 'le'], String(leftVal));
    const rightExpr = strArg(args, ['rightExpr', 're'], String(rightVal));
    const eqVal = Math.max(2, Math.round(leftVal));
    const heavyLeft = eqVal + 6;
    const heavyRight = eqVal + 6;
    const isEq = Math.abs(leftVal - rightVal) < 0.01;
    return [
      {
        title: 'Перевага ліворуч',
        badge: leftVal > rightVal ? 'Приклад уроку' : 'Незбалансовано',
        svgMarkup: buildStandaloneWidgetSvg(
          'balance',
          `leftVal=${leftVal > rightVal ? leftVal : heavyLeft};rightVal=${
            leftVal > rightVal ? rightVal : eqVal
          };leftExpr="${leftVal > rightVal ? leftExpr : heavyLeft}";rightExpr="${
            leftVal > rightVal ? rightExpr : eqVal
          }"`,
          palette
        ),
        note: 'Ліве плече опускається вниз',
      },
      {
        title: 'Рівновага терезів',
        badge: isEq ? 'Приклад уроку' : 'Збалансовано',
        svgMarkup: buildStandaloneWidgetSvg(
          'balance',
          `leftVal=${eqVal};rightVal=${eqVal};leftExpr="${isEq ? leftExpr : eqVal}";rightExpr="${
            isEq ? rightExpr : eqVal
          }"`,
          palette
        ),
        note: 'Ліва й права частини рівні',
      },
      {
        title: 'Перевага праворуч',
        badge: rightVal > leftVal ? 'Приклад уроку' : 'Незбалансовано',
        svgMarkup: buildStandaloneWidgetSvg(
          'balance',
          `leftVal=${rightVal > leftVal ? leftVal : eqVal};rightVal=${
            rightVal > leftVal ? rightVal : heavyRight
          };leftExpr="${rightVal > leftVal ? leftExpr : eqVal}";rightExpr="${
            rightVal > leftVal ? rightExpr : heavyRight
          }"`,
          palette
        ),
        note: 'Праве плече опускається вниз',
      },
    ];
  }

  if (widgetType === 'scale_gauge') {
    const kind = strArg(args, ['type', 'kind'], 'thermometer') === 'beaker' ? 'beaker' : 'thermometer';
    const min = numArg(args, {}, ['min'], kind === 'thermometer' ? -10 : 0);
    const max = numArg(args, {}, ['max'], kind === 'thermometer' ? 40 : 100);
    const safeMax = max <= min ? min + 10 : max;
    const step = Math.max(0.5, numArg(args, {}, ['step'], kind === 'beaker' ? 10 : 2));
    const unit = strArg(args, ['unit'], kind === 'beaker' ? 'мл' : '°C');
    const val = Math.max(min, Math.min(safeMax, numArg(args, {}, ['value', 'val', 'v'], kind === 'beaker' ? 60 : 22, 0)));
    const lowVal = min + Math.round((safeMax - min) * 0.2);
    const highVal = min + Math.round((safeMax - min) * 0.85);

    return [
      {
        title: `Низький рівень (${lowVal} ${unit})`,
        badge: 'Початок шкали',
        svgMarkup: buildStandaloneWidgetSvg(
          'scale_gauge',
          `type="${kind}";min=${min};max=${safeMax};step=${step};value=${lowVal};unit="${unit}"`,
          palette
        ),
      },
      {
        title: `Показник уроку (${val} ${unit})`,
        badge: 'Приклад уроку',
        svgMarkup: buildStandaloneWidgetSvg(
          'scale_gauge',
          `type="${kind}";min=${min};max=${safeMax};step=${step};value=${val};unit="${unit}"`,
          palette
        ),
      },
      {
        title: `Високий рівень (${highVal} ${unit})`,
        badge: 'Ближче до межі',
        svgMarkup: buildStandaloneWidgetSvg(
          'scale_gauge',
          `type="${kind}";min=${min};max=${safeMax};step=${step};value=${highVal};unit="${unit}"`,
          palette
        ),
      },
    ];
  }

  if (widgetType === 'rect_geo') {
    const w = Math.max(1, Math.min(8, Math.round(numArg(args, {}, ['w', 'a', 'width'], 6, 0))));
    const h = Math.max(1, Math.min(6, Math.round(numArg(args, {}, ['h', 'b', 'height'], 3, 1))));
    const unit = strArg(args, ['unit'], 'см');
    return [
      {
        title: `Базовий (${w} × ${h} ${unit})`,
        badge: 'Приклад уроку',
        svgMarkup: buildStandaloneWidgetSvg('rect_geo', `w=${w};h=${h};unit="${unit}"`, palette),
        note: `S = ${w * h} ${unit}², P = ${2 * (w + h)} ${unit}`,
      },
      {
        title: `Масштаб 2× (${w * 2} × ${h * 2} ${unit})`,
        badge: 'Подвоєні сторони',
        svgMarkup: buildStandaloneWidgetSvg('rect_geo', `w=${w * 2};h=${h * 2};unit="${unit}"`, palette),
        note: `S зростає у 4× (${w * h * 4} ${unit}²)`,
      },
    ];
  }

  if (widgetType === 'pythagoras_squares') {
    const a = numArg(args, {}, ['a'], 3, 0);
    const b = numArg(args, {}, ['b'], 4, 1);
    const isEgyptian = a === 3 && b === 4;
    const altA = isEgyptian ? 6 : 3;
    const altB = isEgyptian ? 8 : 4;
    return [
      {
        title: `Катети ${a} і ${b}`,
        badge: 'Приклад уроку',
        svgMarkup: buildStandaloneWidgetSvg('pythagoras_squares', `a=${a};b=${b}`, palette),
        note: `c² = ${a * a + b * b}`,
      },
      {
        title: `Порівняння: ${altA} і ${altB}`,
        badge: isEgyptian ? 'Масштаб 2×' : 'Еталон 3–4–5',
        svgMarkup: buildStandaloneWidgetSvg('pythagoras_squares', `a=${altA};b=${altB}`, palette),
        note: `c² = ${altA * altA + altB * altB}`,
      },
    ];
  }

  if (widgetType === 'split') {
    const total = numArg(args, {}, ['total', 'whole', 'sum'], 15, 0);
    const left = Math.max(1, Math.min(total - 1, numArg(args, {}, ['left', 'a', 'part1'], 10, 1)));
    const balancedLeft = Math.max(1, Math.floor(total / 2));
    if (balancedLeft === left) return [];
    return [
      {
        title: `Поточний розклад (${left} + ${total - left})`,
        badge: 'Приклад уроку',
        svgMarkup: buildStandaloneWidgetSvg('split', `total=${total};left=${left}`, palette),
      },
      {
        title: `Майже навпіл (${balancedLeft} + ${total - balancedLeft})`,
        badge: 'Альтернативний розклад',
        svgMarkup: buildStandaloneWidgetSvg('split', `total=${total};left=${balancedLeft}`, palette),
      },
    ];
  }

  return [];
}

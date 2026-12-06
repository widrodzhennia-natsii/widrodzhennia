import { parseWidgetArgString, numArg, strArg } from '../../components/widgets/widget.types';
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

  if (widgetType === 'fraction') {
    const slash = args.positional[0]?.includes('/') ? args.positional[0].split('/') : null;
    const den = Math.max(
      1,
      Math.min(12, Math.round(numArg(args, {}, ['den', 'd'], slash ? Number(slash[1]) || 4 : 4, 1)))
    );
    const num = Math.max(
      0,
      Math.min(den, Math.round(numArg(args, {}, ['num', 'n'], slash ? Number(slash[0]) || 1 : 3, 0)))
    );
    const mode = strArg(args, ['mode'], 'pie') === 'bar' ? 'bar' : 'pie';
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
      <text x="192" y="72" font-size="11.5" font-weight="700" fill="${p.textMuted}">${typeLabel}</text>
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
      <text x="150" y="119" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.textMuted}">${stateLabel}</text>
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

  return '';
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

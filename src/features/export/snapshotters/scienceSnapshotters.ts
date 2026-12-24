import { numArg, strArg, type ParsedWidgetArgs } from '../../../components/widgets/widget.types';
import type { ExportThemePalette } from '../exportThemeStyles';
import { escapeXml } from './sharedSvgPrimitives';

export function renderScienceWidgetSvg(
  widgetType: string,
  args: ParsedWidgetArgs,
  p: ExportThemePalette
): string | null {
  if (widgetType === 'atom_shell') {
    const element = escapeXml(strArg(args, ['element', 'el'], 'C', 0));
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
      <text x="134" y="70" font-size="9.5" fill="${p.textMuted}">Рівні e⁻: ${escapeXml(shells.join(', '))}</text>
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
    const leftExpr = escapeXml(strArg(args, ['leftExpr', 'le'], String(leftVal)));
    const rightExpr = escapeXml(strArg(args, ['rightExpr', 're'], String(rightVal)));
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
      <text x="150" y="119" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.textMuted}">${escapeXml(stateLabel)}</text>
    </svg>`;
  }

  if (widgetType === 'scale_gauge') {
    const kind = strArg(args, ['type', 'kind'], 'thermometer') === 'beaker' ? 'beaker' : 'thermometer';
    const min = numArg(args, {}, ['min'], kind === 'thermometer' ? -10 : 0);
    const max = numArg(args, {}, ['max'], kind === 'thermometer' ? 40 : 100);
    const safeMax = max <= min ? min + 10 : max;
    const step = Math.max(0.5, numArg(args, {}, ['step'], kind === 'beaker' ? 10 : 2));
    const unit = escapeXml(strArg(args, ['unit'], kind === 'beaker' ? 'мл' : '°C'));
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

  return null;
}

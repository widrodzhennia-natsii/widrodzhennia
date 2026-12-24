import { numArg, strArg, type ParsedWidgetArgs } from '../../../components/widgets/widget.types';
import { evaluateSafeExpression } from '../../../core/vars/var-engine';
import type { ExportThemePalette } from '../exportThemeStyles';
import { escapeXml } from './sharedSvgPrimitives';

export function renderMathModelsSvg(
  widgetType: string,
  args: ParsedWidgetArgs,
  p: ExportThemePalette
): string | null {
  if (widgetType === 'venn') {
    const a = escapeXml(strArg(args, ['a'], 'Множина A', 0).slice(0, 18));
    const b = escapeXml(strArg(args, ['b'], 'Множина B', 1).slice(0, 18));
    const both = escapeXml(strArg(args, ['both', 'intersection'], 'A ∩ B', 2).slice(0, 22));
    return `<svg viewBox="0 0 320 118" width="300" xmlns="http://www.w3.org/2000/svg">
      <circle cx="132" cy="54" r="38" fill="${p.hlBg}" fill-opacity="0.65" stroke="${p.accent}" stroke-width="2" />
      <circle cx="188" cy="54" r="38" fill="${p.okBg}" fill-opacity="0.55" stroke="${p.primaryDark}" stroke-width="2" stroke-dasharray="4 2" />
      <text x="48" y="58" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.primaryDark}">${a}</text>
      <text x="272" y="58" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.primaryDark}">${b}</text>
      <text x="160" y="108" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.textMuted}">Спільне (∩): ${both}</text>
    </svg>`;
  }

  if (widgetType === 'compare') {
    const a = numArg(args, {}, ['a', 'v1'], 12, 0);
    const b = numArg(args, {}, ['b', 'v2'], 8, 1);
    const labelA = escapeXml(strArg(args, ['labelA', 'la'], 'A').slice(0, 24));
    const labelB = escapeXml(strArg(args, ['labelB', 'lb'], 'B').slice(0, 24));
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
    const wholeLabel = escapeXml(strArg(args, ['whole'], `Усього: ${total}`).slice(0, 34));
    const totalW = 280;
    let curX = 20;
    const segs = parts
      .map((val, idx) => {
        const segW = Math.max(24, (val / total) * totalW);
        const x = curX;
        curX += segW;
        const fill = idx % 2 === 0 ? p.hlBg : p.okBg;
        const lbl = escapeXml((labels[idx] || String(val)).slice(0, 14));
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
    const formulaLabel = escapeXml((op || `× ${factor} ${add >= 0 ? `+ ${add}` : `- ${Math.abs(add)}`}`).slice(0, 18));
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

  return null;
}

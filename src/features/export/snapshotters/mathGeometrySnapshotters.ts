import { numArg, strArg, type ParsedWidgetArgs } from '../../../components/widgets/widget.types';
import type { ExportThemePalette } from '../exportThemeStyles';
import { escapeXml } from './sharedSvgPrimitives';

export function renderMathGeometrySvg(
  widgetType: string,
  args: ParsedWidgetArgs,
  p: ExportThemePalette
): string | null {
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
    const unit = escapeXml(strArg(args, ['unit'], 'см'));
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
      <text x="192" y="72" font-size="11.5" font-weight="700" fill="${p.textMuted}">${escapeXml(typeLabel)}</text>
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
      <text x="14" y="20" font-size="10" font-weight="800" fill="${p.primaryDark}">${escapeXml(fnLabel)}</text>
    </svg>`;
  }

  return null;
}

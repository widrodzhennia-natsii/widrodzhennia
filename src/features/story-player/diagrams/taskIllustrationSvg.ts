import type {
  TaskIllustrationPreset,
  TaskIllustrationSpec,
} from '../../../core/contracts/campaign.contract';
import {
  interpolateVarTemplate,
  type VarMap,
} from '../../../core/vars/var-engine';
import { isSafeOfflineAssetUrl } from '../../../core/ingestion/canvasGameSanitizer';

export interface IllustrationPalette {
  stroke: string;
  accent: string;
  fillSoft: string;
  fillBg: string;
  muted: string;
  text: string;
}

const DEFAULT_CSS_PALETTE: IllustrationPalette = {
  stroke: 'var(--primary-dark, #334155)',
  accent: 'var(--accent, #2563eb)',
  fillSoft: 'var(--hl-bg, #dbeafe)',
  fillBg: 'var(--surface, #ffffff)',
  muted: 'var(--text-muted, #64748b)',
  text: 'var(--text, #0f172a)',
};

function escapeXml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveIllustrationParams(
  rawParams?: Record<string, string | number | boolean>,
  vars?: VarMap
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!rawParams || typeof rawParams !== 'object') return out;
  const safeVars: VarMap = vars ?? {};
  for (const [k, v] of Object.entries(rawParams)) {
    const str = String(v ?? '');
    out[k] = str.includes('{{')
      ? interpolateVarTemplate(str, safeVars).trim()
      : str.trim();
  }
  return out;
}

function parseFinite(val: string | undefined, fallback: number): number {
  if (val === undefined || val === '') return fallback;
  const n = Number(val.replace(',', '.'));
  return Number.isFinite(n) ? n : fallback;
}

function buildFractionCircleInner(
  params: Record<string, string>,
  p: IllustrationPalette,
  highlighted: boolean
): string {
  const den = Math.max(1, Math.min(24, Math.round(parseFinite(params.den, 8))));
  const num = Math.max(0, Math.min(den, Math.round(parseFinite(params.num, 3))));
  const cx = 120;
  const cy = 72;
  const r = 52;
  const parts: string[] = [];

  parts.push(
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${p.fillBg}" stroke="${p.stroke}" stroke-width="2.5" />`
  );

  for (let i = 0; i < den; i++) {
    const a0 = -Math.PI / 2 + (2 * Math.PI * i) / den;
    const a1 = -Math.PI / 2 + (2 * Math.PI * (i + 1)) / den;
    const x0 = (cx + r * Math.cos(a0)).toFixed(2);
    const y0 = (cy + r * Math.sin(a0)).toFixed(2);
    const x1 = (cx + r * Math.cos(a1)).toFixed(2);
    const y1 = (cy + r * Math.sin(a1)).toFixed(2);
    const isFilled = i < num;
    const largeArc = 2 * Math.PI / den > Math.PI ? 1 : 0;
    const fill = isFilled ? p.accent : p.fillSoft;
    const fillOpacity = isFilled ? (highlighted ? '0.96' : '0.82') : '0.28';

    if (den === 1) {
      parts.push(
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${p.stroke}" stroke-width="2" />`
      );
    } else {
      parts.push(
        `<path d="M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${largeArc} 1 ${x1} ${y1} Z" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${p.stroke}" stroke-width="1.6" />`
      );
    }
  }

  parts.push(
    `<text x="${cx}" y="140" text-anchor="middle" font-size="13" font-weight="800" fill="${p.text}">${escapeXml(num)} / ${escapeXml(den)}</text>`
  );
  return parts.join('');
}

function buildFractionBarInner(
  params: Record<string, string>,
  p: IllustrationPalette,
  highlighted: boolean
): string {
  const den = Math.max(1, Math.min(20, Math.round(parseFinite(params.den, 8))));
  const num = Math.max(0, Math.min(den, Math.round(parseFinite(params.num, 3))));
  const xStart = 20;
  const totalW = 200;
  const cellW = totalW / den;
  const yTop = 44;
  const h = 44;
  const parts: string[] = [];

  for (let i = 0; i < den; i++) {
    const x = (xStart + i * cellW).toFixed(2);
    const isFilled = i < num;
    const fill = isFilled ? p.accent : p.fillSoft;
    const fillOpacity = isFilled ? (highlighted ? '0.96' : '0.82') : '0.28';
    parts.push(
      `<rect x="${x}" y="${yTop}" width="${cellW.toFixed(2)}" height="${h}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${p.stroke}" stroke-width="1.8" />`
    );
  }
  parts.push(
    `<rect x="${xStart}" y="${yTop}" width="${totalW}" height="${h}" rx="3" fill="none" stroke="${p.stroke}" stroke-width="2.5" />`
  );
  parts.push(
    `<text x="120" y="114" text-anchor="middle" font-size="13" font-weight="800" fill="${p.text}">${escapeXml(num)} / ${escapeXml(den)}</text>`
  );
  return parts.join('');
}

function buildBalanceScaleInner(
  params: Record<string, string>,
  p: IllustrationPalette,
  highlighted: boolean
): string {
  const leftVal = parseFinite(params.left, 1);
  const rightVal = parseFinite(params.right, 1);
  const leftLabel = params.leftLabel || params.left || 'a';
  const rightLabel = params.rightLabel || params.right || 'b';
  const tilt =
    leftVal > rightVal ? -7 : rightVal > leftVal ? 7 : 0;
  const strokeAccent = highlighted ? p.accent : p.stroke;

  return `
    <polygon points="120,76 104,124 136,124" fill="${p.fillSoft}" stroke="${p.stroke}" stroke-width="2.2" />
    <line x1="88" y1="124" x2="152" y2="124" stroke="${p.stroke}" stroke-width="3" stroke-linecap="round" />
    <g transform="rotate(${tilt} 120 76)">
      <line x1="38" y1="76" x2="202" y2="76" stroke="${strokeAccent}" stroke-width="3.2" stroke-linecap="round" />
      <rect x="28" y="42" width="52" height="28" rx="5" fill="${p.accent}" fill-opacity="0.86" stroke="${p.stroke}" stroke-width="1.8" />
      <text x="54" y="61" text-anchor="middle" font-size="12" font-weight="800" fill="${p.fillBg}">${escapeXml(leftLabel)}</text>
      <rect x="160" y="42" width="52" height="28" rx="5" fill="${p.fillSoft}" stroke="${p.stroke}" stroke-width="1.8" />
      <text x="186" y="61" text-anchor="middle" font-size="12" font-weight="800" fill="${p.text}">${escapeXml(rightLabel)}</text>
    </g>
    <text x="120" y="142" text-anchor="middle" font-size="11" font-weight="700" fill="${p.muted}">${tilt === 0 ? 'Рівновага (=)' : tilt < 0 ? 'Ліва чаша важча (&gt;)' : 'Права чаша важча (&lt;)'}</text>
  `;
}

function buildNumberJumpInner(
  params: Record<string, string>,
  p: IllustrationPalette,
  highlighted: boolean
): string {
  const start = parseFinite(params.start, 0);
  const jump = parseFinite(params.jump, 3);
  const endVal = start + jump;
  const ticks = 6;
  const x0 = 26;
  const x1 = 214;
  const yAxis = 96;
  const stepX = (x1 - x0) / ticks;

  const tickMarks: string[] = [];
  for (let i = 0; i <= ticks; i++) {
    const x = (x0 + i * stepX).toFixed(1);
    tickMarks.push(
      `<line x1="${x}" y1="${yAxis - 5}" x2="${x}" y2="${yAxis + 5}" stroke="${p.stroke}" stroke-width="2" />`
    );
  }

  const jumpStartX = x0 + stepX;
  const jumpEndX = x0 + stepX * 4;
  const midX = (jumpStartX + jumpEndX) / 2;
  const arcColor = p.accent;
  const jumpLabel = jump >= 0 ? `+${jump}` : `${jump}`;

  return `
    <line x1="16" y1="${yAxis}" x2="224" y2="${yAxis}" stroke="${p.stroke}" stroke-width="2.5" stroke-linecap="round" />
    <polygon points="220,${yAxis - 5} 232,${yAxis} 220,${yAxis + 5}" fill="${p.stroke}" />
    ${tickMarks.join('')}
    <path d="M ${jumpStartX} ${yAxis - 4} Q ${midX} ${highlighted ? 24 : 32} ${jumpEndX} ${yAxis - 4}" fill="none" stroke="${arcColor}" stroke-width="${highlighted ? 3.4 : 2.6}" stroke-dasharray="${highlighted ? 'none' : '5 3'}" />
    <circle cx="${jumpStartX}" cy="${yAxis}" r="5" fill="${p.fillBg}" stroke="${p.stroke}" stroke-width="2.2" />
    <circle cx="${jumpEndX}" cy="${yAxis}" r="5.5" fill="${arcColor}" stroke="${p.stroke}" stroke-width="2" />
    <text x="${midX}" y="42" text-anchor="middle" font-size="13" font-weight="800" fill="${arcColor}">${escapeXml(jumpLabel)}</text>
    <text x="${jumpStartX}" y="${yAxis + 22}" text-anchor="middle" font-size="12" font-weight="700" fill="${p.text}">${escapeXml(start)}</text>
    <text x="${jumpEndX}" y="${yAxis + 22}" text-anchor="middle" font-size="12" font-weight="800" fill="${arcColor}">${escapeXml(endVal)}</text>
  `;
}

export function buildTaskIllustrationSvgString(
  preset: TaskIllustrationPreset,
  params: Record<string, string>,
  alt = 'Ілюстрація до завдання',
  palette: IllustrationPalette = DEFAULT_CSS_PALETTE,
  highlighted = false
): string {
  let inner = '';
  switch (preset) {
    case 'fraction_circle':
      inner = buildFractionCircleInner(params, palette, highlighted);
      break;
    case 'fraction_bar':
      inner = buildFractionBarInner(params, palette, highlighted);
      break;
    case 'balance_scale':
      inner = buildBalanceScaleInner(params, palette, highlighted);
      break;
    case 'number_jump':
      inner = buildNumberJumpInner(params, palette, highlighted);
      break;
    default:
      inner = buildFractionCircleInner(params, palette, highlighted);
  }
  return `<svg viewBox="0 0 240 152" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeXml(alt)}" style="width:100%;max-width:280px;height:auto;display:block;margin:0 auto;">${inner}</svg>`;
}

export function buildTaskIllustrationExportHtml(
  spec: TaskIllustrationSpec | undefined,
  exportPalette?: {
    primary?: string;
    accent?: string;
    surface?: string;
    border?: string;
    text?: string;
    muted?: string;
  },
  vars?: VarMap
): string {
  if (!spec || typeof spec !== 'object') return '';
  const alt = spec.alt || spec.caption || 'Ілюстрація до завдання';
  const captionHtml = spec.caption
    ? `<figcaption style="font-size:11px;color:${escapeXml(exportPalette?.muted || '#64748b')};margin-top:6px;text-align:center;">${escapeXml(spec.caption)}</figcaption>`
    : '';

  if (spec.kind === 'image') {
    if (!spec.src || !isSafeOfflineAssetUrl(spec.src)) return '';
    return `<figure class="export-illustration" style="margin:10px 0;padding:8px;border:1px solid ${escapeXml(exportPalette?.border || '#cbd5e1')};border-radius:8px;text-align:center;background:${escapeXml(exportPalette?.surface || '#ffffff')};"><img src="${escapeXml(spec.src)}" alt="${escapeXml(alt)}" style="max-height:190px;max-width:100%;object-fit:contain;" />${captionHtml}</figure>`;
  }

  const preset: TaskIllustrationPreset = spec.preset || 'fraction_circle';
  const resolved = resolveIllustrationParams(spec.params, vars);
  const svg = buildTaskIllustrationSvgString(preset, resolved, alt, {
    stroke: exportPalette?.primary || '#334155',
    accent: exportPalette?.accent || '#2563eb',
    fillSoft: exportPalette?.border || '#dbeafe',
    fillBg: exportPalette?.surface || '#ffffff',
    muted: exportPalette?.muted || '#64748b',
    text: exportPalette?.text || '#0f172a',
  });

  return `<figure class="export-illustration" style="margin:10px 0;padding:10px;border:1px solid ${escapeXml(exportPalette?.border || '#cbd5e1')};border-radius:8px;background:${escapeXml(exportPalette?.surface || '#ffffff')};">${svg}${captionHtml}</figure>`;
}

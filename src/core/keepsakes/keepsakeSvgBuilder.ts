import {
  EarnedKeepsakeRecord,
  KEEPSAKE_STAMP_LABELS,
  KeepsakeStampKind,
  KeepsakeStampRecord,
  KeepsakeVisualPreset,
} from '../contracts/keepsake.contract';
import { isSafeOfflineAssetUrl } from '../ingestion/canvasGameSanitizer';
import type { ExportThemePalette } from '../../features/export/exportThemeStyles';

export interface KeepsakeSvgBuildOptions {
  mode?: 'ui' | 'export';
  isMono?: boolean;
  palette?: ExportThemePalette;
  title?: string;
}

export interface KeepsakePaletteTokens {
  bg: string;
  paper: string;
  paperAlt: string;
  stroke: string;
  accent: string;
  softFill: string;
  muted: string;
  text: string;
}

const CSS_UI_PALETTE: KeepsakePaletteTokens = {
  bg: 'var(--bg, #f8fafc)',
  paper: 'var(--surface, #ffffff)',
  paperAlt: 'var(--surface-alt, #f1f5f9)',
  stroke: 'var(--primary-dark, #1e293b)',
  accent: 'var(--accent, #2563eb)',
  softFill: 'var(--hl-bg, #dbeafe)',
  muted: 'var(--text-muted, #475569)',
  text: 'var(--text, #0f172a)',
};

const MONO_PALETTE: KeepsakePaletteTokens = {
  bg: '#ffffff',
  paper: '#ffffff',
  paperAlt: '#f1f5f9',
  stroke: '#0f172a',
  accent: '#1e293b',
  softFill: '#e2e8f0',
  muted: '#334155',
  text: '#0f172a',
};

function resolvePaletteTokens(opts: KeepsakeSvgBuildOptions = {}): KeepsakePaletteTokens {
  if (opts.isMono || opts.palette?.mode === 'bw') {
    return MONO_PALETTE;
  }
  if (opts.palette) {
    return {
      bg: opts.palette.bg,
      paper: opts.palette.surface,
      paperAlt: opts.palette.surfaceAlt,
      stroke: opts.palette.primaryDark,
      accent: opts.palette.accent,
      softFill: opts.palette.hlBg,
      muted: opts.palette.textMuted,
      text: opts.palette.text,
    };
  }
  return CSS_UI_PALETTE;
}

export function hashSeed32(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function computeKeepsakeVisualSeed(
  profileSeed: string,
  relicId: string,
  runStatsSignature: string = ''
): string {
  const hash = hashSeed32(`${profileSeed}::${relicId}::${runStatsSignature}`);
  return hash.toString(36).padStart(7, '0');
}

function escapeXml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateLine(text: string | undefined, maxLen: number): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(4, maxLen - 1)).trimEnd()}…`;
}

/**
 * Sanitizes an author-provided svgAsset (either an inline `<svg>...</svg>` string or a safe offline URL).
 * Strips active scripts, event handlers, foreignObject, and unsafe URIs.
 */
export function sanitizeKeepsakeSvgAsset(
  rawAsset?: string
): { kind: 'none' } | { kind: 'url'; href: string } | { kind: 'inline_svg'; dataUri: string } {
  const raw = String(rawAsset || '').trim();
  if (!raw) return { kind: 'none' };

  if (raw.toLowerCase().includes('<svg')) {
    const cleaned = raw
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '')
      .trim();
    if (!/<svg[\s>]/i.test(cleaned)) return { kind: 'none' };
    const encoded = encodeURIComponent(cleaned)
      .replace(/'/g, '%27')
      .replace(/"/g, '%22');
    return { kind: 'inline_svg', dataUri: `data:image/svg+xml;charset=utf-8,${encoded}` };
  }

  if (isSafeOfflineAssetUrl(raw)) {
    return { kind: 'url', href: raw };
  }
  return { kind: 'none' };
}

function buildSeedTraits(record: Pick<EarnedKeepsakeRecord, 'visualSeed' | 'relicId' | 'profileTraitMarks'>) {
  const h = hashSeed32(`${record.visualSeed}::${record.relicId}`);
  const cornerStyle = h % 3; // 0 = rivets, 1 = notches, 2 = brackets
  const hatchVariant = (h >>> 3) % 3; // 0 = diagonal, 1 = cross, 2 = dots
  const baseRayCount = 8 + ((h >>> 6) % 3) * 4; // 8, 12, or 16
  const bonusTicks = Math.min(8, record.profileTraitMarks?.attemptsCount || 0);
  const rayCount = Math.min(20, baseRayCount + (bonusTicks > 0 ? bonusTicks % 4 : 0));
  const notchOffset = 4 + ((h >>> 9) % 7); // subtle unique geometry offset (4..10)
  const waveAmplitude = 3 + ((h >>> 12) % 4); // 3..6
  return {
    seedInt: h,
    cornerStyle,
    hatchVariant,
    rayCount,
    notchOffset,
    waveAmplitude,
  };
}

function buildHatchPatternDef(
  patternId: string,
  hatchVariant: number,
  strokeColor: string,
  isMono: boolean
): string {
  const opacity = isMono ? '0.32' : '0.18';
  if (hatchVariant === 0) {
    return `<pattern id="${patternId}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="8" stroke="${strokeColor}" stroke-opacity="${opacity}" stroke-width="1.2"/></pattern>`;
  }
  if (hatchVariant === 1) {
    return `<pattern id="${patternId}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 4 H8 M4 0 V8" stroke="${strokeColor}" stroke-opacity="${opacity}" stroke-width="0.9"/></pattern>`;
  }
  return `<pattern id="${patternId}" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.1" fill="${strokeColor}" fill-opacity="${opacity}"/></pattern>`;
}

function buildPresetGeometry(
  preset: KeepsakeVisualPreset,
  traits: ReturnType<typeof buildSeedTraits>,
  p: KeepsakePaletteTokens,
  patternId: string,
  excerptText?: string
): string {
  const cx = 120;
  const cy = 78;
  const no = traits.notchOffset;
  const lineText = truncateLine(excerptText, 24);

  switch (preset) {
    case 'tablet': {
      // Beveled stone/clay tablet with unique chip marks and carved lines
      return [
        `<path d="M46 22 L188 22 L196 32 L196 ${124 - no} L188 134 L50 134 L42 124 L42 ${34 + no} Z" fill="${p.paperAlt}" stroke="${p.stroke}" stroke-width="2.4" stroke-linejoin="round"/>`,
        `<path d="M46 22 L188 22 L196 32 L196 ${124 - no} L188 134 L50 134 L42 124 L42 ${34 + no} Z" fill="url(#${patternId})"/>`,
        `<circle cx="${cx}" cy="31" r="3.5" fill="${p.paper}" stroke="${p.stroke}" stroke-width="1.8"/>`,
        `<path d="M58 50 H180 M58 64 H168 M58 78 H176 M58 92 H152 M58 106 H134" stroke="${p.stroke}" stroke-width="1.8" stroke-linecap="round" stroke-opacity="0.78"/>`,
        `<path d="M42 ${70 + no} L50 ${72 + no} M196 ${56 + no} L187 ${59 + no}" stroke="${p.stroke}" stroke-width="1.8" stroke-linecap="round"/>`,
        lineText
          ? `<text x="${cx}" y="124" text-anchor="middle" font-size="9.5" font-weight="700" fill="${p.text}">${escapeXml(lineText)}</text>`
          : '',
      ].join('');
    }
    case 'scroll': {
      // Rolled chronicle parchment with cylindrical rollers & center tie
      const wAmp = traits.waveAmplitude;
      return [
        `<rect x="54" y="28" width="132" height="100" rx="4" fill="${p.paper}" stroke="${p.stroke}" stroke-width="2.2"/>`,
        `<rect x="54" y="28" width="132" height="100" rx="4" fill="url(#${patternId})" opacity="0.65"/>`,
        `<rect x="40" y="22" width="160" height="14" rx="7" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="2.2"/>`,
        `<rect x="40" y="120" width="160" height="14" rx="7" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="2.2"/>`,
        `<path d="M68 54 Q94 ${54 - wAmp} 120 54 T172 54 M68 72 H172 M68 88 H162 M68 104 H146" fill="none" stroke="${p.stroke}" stroke-width="1.7" stroke-linecap="round"/>`,
        `<rect x="112" y="122" width="16" height="12" rx="3" fill="${p.accent}" stroke="${p.stroke}" stroke-width="1.5"/>`,
      ].join('');
    }
    case 'poetry_sheet': {
      // Scalloped curved parchment for literary quotes & verse lines
      const w = traits.waveAmplitude;
      return [
        `<path d="M48 24 Q120 ${24 + w} 192 24 L196 132 Q120 ${132 - w} 44 132 Z" fill="${p.paper}" stroke="${p.stroke}" stroke-width="2.2"/>`,
        `<path d="M58 34 H182" stroke="${p.accent}" stroke-width="1.5" stroke-dasharray="4 3"/>`,
        `<line x1="62" y1="54" x2="178" y2="54" stroke="${p.muted}" stroke-width="1.2" stroke-opacity="0.5"/>`,
        `<line x1="62" y1="74" x2="178" y2="74" stroke="${p.muted}" stroke-width="1.2" stroke-opacity="0.5"/>`,
        `<line x1="62" y1="94" x2="164" y2="94" stroke="${p.muted}" stroke-width="1.2" stroke-opacity="0.5"/>`,
        `<path d="M168 42 C178 44 182 58 164 76 L154 80 L158 70 Z" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="1.6"/>`,
        lineText
          ? `<text x="${cx}" y="114" text-anchor="middle" font-size="10" font-style="italic" font-weight="700" fill="${p.text}">«${escapeXml(truncateLine(lineText, 22))}»</text>`
          : '',
      ].join('');
    }
    case 'medallion': {
      // Faceted circular medallion with suspension ring & radial notches
      const rOuter = 44;
      const rInner = 33;
      const ticks: string[] = [];
      for (let i = 0; i < traits.rayCount; i += 1) {
        const a = (2 * Math.PI * i) / traits.rayCount;
        const x1 = (cx + (rInner + 2) * Math.cos(a)).toFixed(1);
        const y1 = (cy + (rInner + 2) * Math.sin(a)).toFixed(1);
        const x2 = (cx + (rOuter - 2) * Math.cos(a)).toFixed(1);
        const y2 = (cy + (rOuter - 2) * Math.sin(a)).toFixed(1);
        ticks.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${p.stroke}" stroke-width="1.5"/>`);
      }
      return [
        `<circle cx="${cx}" cy="24" r="8" fill="none" stroke="${p.stroke}" stroke-width="2.5"/>`,
        `<circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="2.5"/>`,
        `<circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="url(#${patternId})"/>`,
        ...ticks,
        `<circle cx="${cx}" cy="${cy}" r="${rInner}" fill="${p.paper}" stroke="${p.stroke}" stroke-width="2"/>`,
        `<polygon points="${cx},${cy - 19} ${cx + 6},${cy - 6} ${cx + 20},${cy - 5} ${cx + 9},${cy + 5} ${cx + 12},${cy + 19} ${cx},${cy + 11} ${cx - 12},${cy + 19} ${cx - 9},${cy + 5} ${cx - 20},${cy - 5} ${cx - 6},${cy - 6}" fill="${p.accent}" fill-opacity="0.26" stroke="${p.stroke}" stroke-width="1.8" stroke-linejoin="round"/>`,
      ].join('');
    }
    case 'compass': {
      // Navigation compass rose with cardinal & variable degree ticks
      const ticks: string[] = [];
      for (let i = 0; i < traits.rayCount; i += 1) {
        const a = (2 * Math.PI * i) / traits.rayCount;
        const len = i % 2 === 0 ? 42 : 38;
        const x1 = (cx + len * Math.cos(a)).toFixed(1);
        const y1 = (cy + len * Math.sin(a)).toFixed(1);
        const x2 = (cx + 46 * Math.cos(a)).toFixed(1);
        const y2 = (cy + 46 * Math.sin(a)).toFixed(1);
        ticks.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${p.stroke}" stroke-width="1.5"/>`);
      }
      return [
        `<circle cx="${cx}" cy="${cy}" r="48" fill="${p.paper}" stroke="${p.stroke}" stroke-width="2.6"/>`,
        `<circle cx="${cx}" cy="${cy}" r="41" fill="url(#${patternId})" stroke="${p.stroke}" stroke-width="1.2" stroke-dasharray="3 2"/>`,
        ...ticks,
        `<polygon points="${cx},${cy - 32} ${cx + 8},${cy} ${cx},${cy + 32} ${cx - 8},${cy}" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="1.8"/>`,
        `<polygon points="${cx},${cy - 32} ${cx + 8},${cy} ${cx - 8},${cy}" fill="${p.accent}" fill-opacity="0.72" stroke="${p.stroke}" stroke-width="1.4"/>`,
        `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${p.paper}" stroke="${p.stroke}" stroke-width="2"/>`,
      ].join('');
    }
    case 'lens': {
      // Optical inspection magnifier with diagonal handle & measurement reticle
      return [
        `<line x1="148" y1="102" x2="186" y2="136" stroke="${p.stroke}" stroke-width="8" stroke-linecap="round"/>`,
        `<line x1="148" y1="102" x2="186" y2="136" stroke="${p.softFill}" stroke-width="3.5" stroke-linecap="round"/>`,
        `<circle cx="114" cy="72" r="44" fill="${p.paperAlt}" stroke="${p.stroke}" stroke-width="3"/>`,
        `<circle cx="114" cy="72" r="36" fill="${p.softFill}" fill-opacity="0.45" stroke="${p.stroke}" stroke-width="1.6"/>`,
        `<circle cx="114" cy="72" r="36" fill="url(#${patternId})"/>`,
        `<line x1="114" y1="42" x2="114" y2="102" stroke="${p.stroke}" stroke-width="1.2" stroke-dasharray="3 3"/>`,
        `<line x1="84" y1="72" x2="144" y2="72" stroke="${p.stroke}" stroke-width="1.2" stroke-dasharray="3 3"/>`,
        `<path d="M90 54 A28 28 0 0 1 124 44" fill="none" stroke="${p.paper}" stroke-width="3" stroke-linecap="round"/>`,
      ].join('');
    }
    case 'leaf': {
      // Herbarium botanical specimen frame with central vein & side ribs
      const ribCount = 4 + (traits.seedInt % 3);
      const ribs: string[] = [];
      for (let i = 0; i < ribCount; i += 1) {
        const yy = 46 + i * 13;
        ribs.push(
          `<path d="M${cx} ${yy} Q${cx - 16} ${yy - 6} ${cx - 24} ${yy - 12} M${cx} ${yy} Q${cx + 16} ${yy - 6} ${cx + 24} ${yy - 12}" fill="none" stroke="${p.stroke}" stroke-width="1.4" stroke-linecap="round"/>`
        );
      }
      return [
        `<rect x="46" y="20" width="148" height="116" rx="8" fill="${p.paper}" stroke="${p.stroke}" stroke-width="2" stroke-dasharray="6 3"/>`,
        `<path d="M${cx} 28 C${cx + 40} 44 ${cx + 42} 96 ${cx} 122 C${cx - 42} 96 ${cx - 40} 44 ${cx} 28 Z" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="2.2"/>`,
        `<path d="M${cx} 28 C${cx + 40} 44 ${cx + 42} 96 ${cx} 122 C${cx - 42} 96 ${cx - 40} 44 ${cx} 28 Z" fill="url(#${patternId})"/>`,
        `<line x1="${cx}" y1="32" x2="${cx}" y2="130" stroke="${p.stroke}" stroke-width="2.2" stroke-linecap="round"/>`,
        ...ribs,
      ].join('');
    }
    case 'blueprint': {
      // Engineering drafting sheet with grid, dimension arrows & crosshairs
      return [
        `<rect x="34" y="22" width="172" height="112" rx="4" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="2.3"/>`,
        `<rect x="42" y="30" width="156" height="96" fill="${p.paper}" fill-opacity="0.72" stroke="${p.stroke}" stroke-width="1.2"/>`,
        `<path d="M42 54 H198 M42 78 H198 M42 102 H198 M80 30 V126 M120 30 V126 M160 30 V126" stroke="${p.muted}" stroke-opacity="0.32" stroke-width="1"/>`,
        `<polygon points="74,98 158,98 158,${48 + (no % 6)}" fill="url(#${patternId})" stroke="${p.stroke}" stroke-width="2.2" stroke-linejoin="round"/>`,
        `<rect x="148" y="88" width="10" height="10" fill="none" stroke="${p.stroke}" stroke-width="1.4"/>`,
        `<line x1="74" y1="112" x2="158" y2="112" stroke="${p.accent}" stroke-width="1.8" stroke-dasharray="4 2"/>`,
      ].join('');
    }
    case 'seal_stamp': {
      // Wavy wax/ink seal stamp with scalloped perimeter
      const lobes = 12 + (traits.seedInt % 4) * 2;
      const pts: string[] = [];
      for (let i = 0; i < lobes * 2; i += 1) {
        const a = (Math.PI * i) / lobes;
        const rad = i % 2 === 0 ? 48 : 41;
        pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
      }
      return [
        `<polygon points="${pts.join(' ')}" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="2.4" stroke-linejoin="round"/>`,
        `<circle cx="${cx}" cy="${cy}" r="33" fill="${p.paper}" stroke="${p.stroke}" stroke-width="2"/>`,
        `<circle cx="${cx}" cy="${cy}" r="26" fill="url(#${patternId})" stroke="${p.stroke}" stroke-width="1.3" stroke-dasharray="3 2"/>`,
        `<path d="M104 78 L115 89 L138 64" fill="none" stroke="${p.stroke}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`,
      ].join('');
    }
    case 'archive_card': {
      // Expedition/library index card with top folder tab & catalog punch
      return [
        `<path d="M36 32 H102 L112 22 H198 V130 H36 Z" fill="${p.paper}" stroke="${p.stroke}" stroke-width="2.3" stroke-linejoin="round"/>`,
        `<rect x="36" y="38" width="162" height="12" fill="url(#${patternId})"/>`,
        `<circle cx="52" cy="114" r="5" fill="${p.bg}" stroke="${p.stroke}" stroke-width="1.8"/>`,
        `<line x1="50" y1="62" x2="184" y2="62" stroke="${p.stroke}" stroke-width="1.7"/>`,
        `<line x1="50" y1="78" x2="176" y2="78" stroke="${p.muted}" stroke-width="1.3"/>`,
        `<line x1="50" y1="94" x2="156" y2="94" stroke="${p.muted}" stroke-width="1.3"/>`,
        `<rect x="150" y="102" width="36" height="18" rx="3" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="1.5"/>`,
      ].join('');
    }
    case 'key_token': {
      // Symbolic key token (bow + warded teeth + shaft)
      return [
        `<rect x="34" y="24" width="172" height="108" rx="14" fill="${p.paperAlt}" stroke="${p.stroke}" stroke-width="2" stroke-dasharray="5 3"/>`,
        `<circle cx="80" cy="${cy}" r="24" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="2.6"/>`,
        `<circle cx="80" cy="${cy}" r="11" fill="${p.paper}" stroke="${p.stroke}" stroke-width="2"/>`,
        `<rect x="103" y="${cy - 5}" width="76" height="10" rx="3" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="2.4"/>`,
        `<path d="M148 ${cy + 5} V${cy + 20} M162 ${cy + 5} V${cy + 16} M173 ${cy + 5} V${cy + 22}" stroke="${p.stroke}" stroke-width="3.2" stroke-linecap="round"/>`,
      ].join('');
    }
    case 'certificate':
    default: {
      // Traditional diploma/certificate with double border & bottom ribbon seal
      return [
        `<rect x="32" y="22" width="176" height="110" rx="6" fill="${p.paper}" stroke="${p.stroke}" stroke-width="2.4"/>`,
        `<rect x="40" y="30" width="160" height="94" rx="3" fill="url(#${patternId})" fill-opacity="0.45" stroke="${p.stroke}" stroke-width="1.3" stroke-dasharray="5 3"/>`,
        `<line x1="62" y1="54" x2="178" y2="54" stroke="${p.stroke}" stroke-width="2"/>`,
        `<line x1="72" y1="70" x2="168" y2="70" stroke="${p.muted}" stroke-width="1.5"/>`,
        `<line x1="82" y1="86" x2="158" y2="86" stroke="${p.muted}" stroke-width="1.5"/>`,
        `<polygon points="112,118 120,104 128,118 124,138 120,132 116,138" fill="${p.accent}" fill-opacity="0.7" stroke="${p.stroke}" stroke-width="1.5"/>`,
        `<circle cx="120" cy="108" r="11" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="2"/>`,
      ].join('');
    }
  }
}

function buildCornerAccents(
  cornerStyle: number,
  notchOffset: number,
  p: KeepsakePaletteTokens
): string {
  const c = [
    [14, 14],
    [226, 14],
    [14, 166],
    [226, 166],
  ];
  if (cornerStyle === 0) {
    return c
      .map(
        ([x, y]) =>
          `<circle cx="${x}" cy="${y}" r="2.8" fill="${p.softFill}" stroke="${p.stroke}" stroke-width="1.4"/>`
      )
      .join('');
  }
  if (cornerStyle === 1) {
    const d = 6 + (notchOffset % 4);
    return [
      `<path d="M10 ${10 + d} V10 H${10 + d}" fill="none" stroke="${p.stroke}" stroke-width="1.8"/>`,
      `<path d="M${230 - d} 10 H230 V${10 + d}" fill="none" stroke="${p.stroke}" stroke-width="1.8"/>`,
      `<path d="M10 ${170 - d} V170 H${10 + d}" fill="none" stroke="${p.stroke}" stroke-width="1.8"/>`,
      `<path d="M${230 - d} 170 H230 V${170 - d}" fill="none" stroke="${p.stroke}" stroke-width="1.8"/>`,
    ].join('');
  }
  return c
    .map(
      ([x, y]) =>
        `<rect x="${x - 2.5}" y="${y - 2.5}" width="5" height="5" transform="rotate(45 ${x} ${y})" fill="${p.accent}" fill-opacity="0.45" stroke="${p.stroke}" stroke-width="1.2"/>`
    )
    .join('');
}

function renderStampOverlay(
  stamps: KeepsakeStampRecord[],
  p: KeepsakePaletteTokens
): string {
  if (!stamps || stamps.length === 0) return '';
  const visible = stamps.slice(0, 4);
  const anchors = [
    { x: 194, y: 40 },
    { x: 46, y: 42 },
    { x: 192, y: 122 },
    { x: 48, y: 122 },
  ];

  return visible
    .map((stamp, idx) => {
      const pos = anchors[idx % anchors.length];
      const angle = Number.isFinite(stamp.angleDeg) ? stamp.angleDeg : -6 + idx * 5;
      const shortTag = resolveShortStampGlyph(stamp.kind);
      return [
        `<g transform="translate(${pos.x} ${pos.y}) rotate(${angle})">`,
        `<circle cx="0" cy="0" r="17" fill="${p.paper}" fill-opacity="0.92" stroke="${p.stroke}" stroke-width="1.8" stroke-dasharray="${stamp.kind === 'revisited' ? '3 2' : 'none'}"/>`,
        `<circle cx="0" cy="0" r="13" fill="${p.softFill}" fill-opacity="0.65" stroke="${p.accent}" stroke-width="1.1"/>`,
        `<text x="0" y="3.5" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.text}">${escapeXml(shortTag)}</text>`,
        `</g>`,
      ].join('');
    })
    .join('');
}

function resolveShortStampGlyph(kind: KeepsakeStampKind): string {
  switch (kind) {
    case 'first_try':
      return '★1';
    case 'effort_step_by_step':
      return '⛰';
    case 'after_pause':
      return '〰';
    case 'exploration':
      return '✦';
    case 'own_thought':
      return '✎';
    case 'revisited':
      return '↺';
    default:
      return '✓';
  }
}

/**
 * Dual-layer Keepsake SVG generator (offline, deterministic, monochrome-safe):
 * - Mode A (no valid svgAsset): procedural geometric SVG silhouette matching visualPreset + seed details.
 * - Mode B (svgAsset provided): renders sanitized author SVG/image underneath the SAME shared overlay layer.
 */
export function buildKeepsakeSvgString(
  record: EarnedKeepsakeRecord,
  options: KeepsakeSvgBuildOptions = {}
): string {
  const p = resolvePaletteTokens(options);
  const traits = buildSeedTraits(record);
  const patternId = `ks-hatch-${traits.seedInt.toString(36)}`;
  const assetRes = sanitizeKeepsakeSvgAsset(record.svgAsset);

  const engravingText = truncateLine(
    record.personalFact || record.highlightedExcerpt || record.excerptText || record.title,
    36
  );

  const ariaLabel = options.title || record.title || 'Пам’ятка навчання';
  const baseLayer =
    assetRes.kind === 'inline_svg' || assetRes.kind === 'url'
      ? [
          `<g data-keepsake-layer="author-asset">`,
          `<rect x="26" y="18" width="188" height="122" rx="10" fill="${p.paper}" stroke="${p.stroke}" stroke-width="1.8"/>`,
          `<image href="${escapeXml(assetRes.kind === 'inline_svg' ? assetRes.dataUri : assetRes.href)}" x="32" y="22" width="176" height="114" preserveAspectRatio="xMidYMid meet"/>`,
          `</g>`,
        ].join('')
      : [
          `<g data-keepsake-layer="procedural-preset" data-preset="${escapeXml(record.visualPreset)}">`,
          buildPresetGeometry(
            record.visualPreset,
            traits,
            p,
            patternId,
            record.highlightedExcerpt || record.excerptText
          ),
          `</g>`,
        ].join('');

  const personalOverlayLayer = [
    `<g data-keepsake-layer="personal-overlay" data-seed="${escapeXml(record.visualSeed)}">`,
    buildCornerAccents(traits.cornerStyle, traits.notchOffset, p),
    renderStampOverlay(record.stamps || [], p),
    engravingText
      ? `<g><rect x="24" y="144" width="192" height="24" rx="5" fill="${p.paper}" fill-opacity="0.94" stroke="${p.stroke}" stroke-width="1.4"/><text x="120" y="160" text-anchor="middle" font-size="10.5" font-weight="700" fill="${p.text}">${escapeXml(engravingText)}</text></g>`
      : '',
    `</g>`,
  ].join('');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180" role="img" aria-label="${escapeXml(ariaLabel)}" data-keepsake-seed="${escapeXml(record.visualSeed)}" data-keepsake-preset="${escapeXml(record.visualPreset)}">`,
    `<defs>${buildHatchPatternDef(patternId, traits.hatchVariant, p.stroke, Boolean(options.isMono || options.palette?.mode === 'bw'))}</defs>`,
    `<rect x="2" y="2" width="236" height="176" rx="12" fill="${p.bg}" stroke="${p.stroke}" stroke-width="2"/>`,
    baseLayer,
    personalOverlayLayer,
    `</svg>`,
  ].join('');
}

export function buildKeepsakeExportHtml(
  record: EarnedKeepsakeRecord,
  palette: ExportThemePalette
): string {
  const svg = buildKeepsakeSvgString(record, {
    mode: 'export',
    isMono: palette.mode === 'bw',
    palette,
    title: record.title,
  });
  const stampLabels = (record.stamps || [])
    .map((s) => escapeXml(KEEPSAKE_STAMP_LABELS[s.kind] || s.label))
    .join(' · ');

  return `
    <div class="export-layer-window" style="page-break-inside: avoid;">
      <div style="display: flex; flex-wrap: wrap; gap: 12px; align-items: center;">
        <div style="width: 180px; max-width: 100%; flex-shrink: 0;">${svg}</div>
        <div style="flex: 1 1 220px; min-width: 0;">
          <div class="export-layer-badge">${escapeXml(record.iconEmoji || '🏛️')} ${escapeXml(record.title)}</div>
          <p class="export-meta-line">${escapeXml(record.storyCaption)}</p>
          <p style="margin: 4px 0;"><strong>Правило-спогад:</strong> ${escapeXml(record.memoryRuleLine)}</p>
          ${record.userNote ? `<p style="margin: 4px 0;"><strong>Особистий підпис:</strong> «${escapeXml(record.userNote)}»</p>` : ''}
          ${stampLabels ? `<p class="export-meta-line">Штампики: ${stampLabels}</p>` : ''}
        </div>
      </div>
    </div>`;
}

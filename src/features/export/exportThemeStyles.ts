export type ExportColorTheme = 'active' | 'bw';

export type ExportTextAiriness = 'normal' | 'relaxed';

export interface ExportTypographyOptions {
  preserveFontSettings?: boolean;
  fontScale?: number;
  easyReadingFont?: boolean;
  textAiriness?: ExportTextAiriness;
}

export interface ExportThemePalette {
  mode: ExportColorTheme;
  themeId: string;
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  surfaceHover: string;
  border: string;
  borderHover: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryDark: string;
  accent: string;
  accentText: string;
  hlBg: string;
  hlBorder: string;
  hlText: string;
  okBg: string;
  okBorder: string;
  okText: string;
  codeBg: string;
  codeBorder: string;
  codeText: string;
  fontFamily: string;
  monoFontFamily: string;
  fontSizePx: number;
  preserveTypography: boolean;
  fontScale: number;
  easyReadingFont: boolean;
  textAiriness: ExportTextAiriness;
  lineHeight: number;
  letterSpacing: string;
  wordSpacing: string;
}

function parseColorChannels(raw: string): [number, number, number, number] | null {
  const s = String(raw || '').trim();
  const hex6 = s.match(/^#([0-9a-f]{6})$/i);
  if (hex6) {
    const n = parseInt(hex6[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const hex3 = s.match(/^#([0-9a-f]{3})$/i);
  if (hex3) {
    const h = hex3[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), 1];
  }
  const rgb = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/i);
  if (rgb) {
    return [
      Math.max(0, Math.min(255, Number(rgb[1]))),
      Math.max(0, Math.min(255, Number(rgb[2]))),
      Math.max(0, Math.min(255, Number(rgb[3]))),
      rgb[4] !== undefined ? Math.max(0, Math.min(1, Number(rgb[4]))) : 1,
    ];
  }
  return null;
}

function channelsToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

/**
 * Normalizes any CSS color (#hex, rgb, rgba) into a solid #rrggbb hex string by compositing
 * semi-transparent colors against backdropHex. Essential for strict EPUB SVG 1.1 compatibility.
 */
export function normalizeColorToSolidHex(
  rawColor: string,
  backdropHex: string,
  fallbackHex: string
): string {
  const fg = parseColorChannels(rawColor);
  if (!fg) return fallbackHex;
  if (fg[3] >= 0.995) {
    return channelsToHex(fg[0], fg[1], fg[2]);
  }
  const bg = parseColorChannels(backdropHex) || [255, 255, 255, 1];
  const a = fg[3];
  return channelsToHex(
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a)
  );
}

export function isDarkHexColor(colorStr: string): boolean {
  const ch = parseColorChannels(colorStr);
  if (!ch) return false;
  const luminance = (0.299 * ch[0] + 0.587 * ch[1] + 0.114 * ch[2]) / 255;
  return luminance < 0.42;
}

export const BW_PRINT_PALETTE: ExportThemePalette = {
  mode: 'bw',
  themeId: 'bw',
  isDark: false,
  bg: '#ffffff',
  surface: '#ffffff',
  surfaceAlt: '#f8fafc',
  surfaceHover: '#f1f5f9',
  border: '#cbd5e1',
  borderHover: '#64748b',
  text: '#0f172a',
  textMuted: '#475569',
  primary: '#1e293b',
  primaryDark: '#0f172a',
  accent: '#1e293b',
  accentText: '#ffffff',
  hlBg: '#f8fafc',
  hlBorder: '#64748b',
  hlText: '#0f172a',
  okBg: '#f1f5f9',
  okBorder: '#334155',
  okText: '#0f172a',
  codeBg: '#f8fafc',
  codeBorder: '#cbd5e1',
  codeText: '#0f172a',
  fontFamily: "'Noto Sans', 'e-Ukraine', system-ui, -apple-system, 'Segoe UI', sans-serif",
  monoFontFamily: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSizePx: 14,
  preserveTypography: true,
  fontScale: 1,
  easyReadingFont: false,
  textAiriness: 'normal',
  lineHeight: 1.62,
  letterSpacing: '0em',
  wordSpacing: '0em',
};

export const CREAM_FALLBACK_PALETTE: ExportThemePalette = {
  mode: 'active',
  themeId: 'cream',
  isDark: false,
  bg: '#efe9dc',
  surface: '#faf7f0',
  surfaceAlt: '#e6dfd0',
  surfaceHover: '#efe8d8',
  border: '#cfc4ae',
  borderHover: '#a99b80',
  text: '#2a2118',
  textMuted: '#655746',
  primary: '#7a4118',
  primaryDark: '#572b0c',
  accent: '#8c4a1c',
  accentText: '#faf7f0',
  hlBg: '#fbf1da',
  hlBorder: '#b87324',
  hlText: '#6e3b10',
  okBg: '#e7f2e8',
  okBorder: '#2e7346',
  okText: '#1d512f',
  codeBg: '#ede6d6',
  codeBorder: '#c8bca4',
  codeText: '#382a1b',
  fontFamily: "'Noto Sans', 'e-Ukraine', system-ui, -apple-system, 'Segoe UI', sans-serif",
  monoFontFamily: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSizePx: 14,
  preserveTypography: true,
  fontScale: 1,
  easyReadingFont: false,
  textAiriness: 'normal',
  lineHeight: 1.62,
  letterSpacing: '0em',
  wordSpacing: '0em',
};

function readCssVar(cs: CSSStyleDeclaration, name: string, fallback: string): string {
  const val = cs.getPropertyValue(name)?.trim();
  return val || fallback;
}

function finalizeNormalizedPalette(raw: ExportThemePalette): ExportThemePalette {
  const bg = normalizeColorToSolidHex(raw.bg, '#ffffff', '#ffffff');
  const surface = normalizeColorToSolidHex(raw.surface, bg, bg);
  const surfaceAlt = normalizeColorToSolidHex(raw.surfaceAlt, surface, surface);
  const surfaceHover = normalizeColorToSolidHex(raw.surfaceHover, surface, surfaceAlt);

  return {
    ...raw,
    bg,
    surface,
    surfaceAlt,
    surfaceHover,
    border: normalizeColorToSolidHex(raw.border, surface, '#cbd5e1'),
    borderHover: normalizeColorToSolidHex(raw.borderHover, surface, '#64748b'),
    text: normalizeColorToSolidHex(raw.text, surface, '#0f172a'),
    textMuted: normalizeColorToSolidHex(raw.textMuted, surface, '#475569'),
    primary: normalizeColorToSolidHex(raw.primary, surface, raw.accent),
    primaryDark: normalizeColorToSolidHex(raw.primaryDark, surface, raw.text),
    accent: normalizeColorToSolidHex(raw.accent, surface, '#1e293b'),
    accentText: normalizeColorToSolidHex(raw.accentText, surface, '#ffffff'),
    hlBg: normalizeColorToSolidHex(raw.hlBg, surface, surfaceAlt),
    hlBorder: normalizeColorToSolidHex(raw.hlBorder, surface, raw.accent),
    hlText: normalizeColorToSolidHex(raw.hlText, surface, raw.text),
    okBg: normalizeColorToSolidHex(raw.okBg, surface, surfaceAlt),
    okBorder: normalizeColorToSolidHex(raw.okBorder, surface, raw.accent),
    okText: normalizeColorToSolidHex(raw.okText, surface, raw.text),
    codeBg: normalizeColorToSolidHex(raw.codeBg, surface, surfaceAlt),
    codeBorder: normalizeColorToSolidHex(raw.codeBorder, surface, raw.border),
    codeText: normalizeColorToSolidHex(raw.codeText, surface, raw.text),
    isDark: isDarkHexColor(surface) || isDarkHexColor(bg),
  };
}

export function resolveExportThemePalette(
  colorTheme: ExportColorTheme = 'bw',
  overridePalette?: Partial<ExportThemePalette>,
  typography?: ExportTypographyOptions
): ExportThemePalette {
  const isDom = typeof document !== 'undefined' && typeof window !== 'undefined';
  const preserveTypography = typography?.preserveFontSettings ?? true;

  const domEasyFont = isDom && document.body?.getAttribute('data-easy-font') === 'true';
  const domScaleRaw = isDom ? Number(document.documentElement.getAttribute('data-font-scale') || '1') : 1;
  const domAiriness: ExportTextAiriness =
    isDom && document.body?.getAttribute('data-airiness') === 'relaxed' ? 'relaxed' : 'normal';

  const easyReadingFont = preserveTypography
    ? (typography?.easyReadingFont ?? domEasyFont)
    : false;
  const rawScale = preserveTypography ? (typography?.fontScale ?? domScaleRaw) : 1;
  const fontScale = Number.isFinite(rawScale) ? Math.min(1.6, Math.max(0.85, rawScale)) : 1;
  const textAiriness: ExportTextAiriness = preserveTypography
    ? (typography?.textAiriness ?? domAiriness)
    : 'normal';

  const fontFamily = easyReadingFont
    ? "'Andika', 'Noto Sans', 'e-Ukraine', system-ui, -apple-system, sans-serif"
    : "'Noto Sans', 'e-Ukraine', system-ui, -apple-system, 'Segoe UI', sans-serif";
  const fontSizePx = Math.round(14 * fontScale);
  const lineHeight = textAiriness === 'relaxed' ? 1.76 : 1.62;
  const letterSpacing = textAiriness === 'relaxed' ? '0.035em' : '0em';
  const wordSpacing = textAiriness === 'relaxed' ? '0.12em' : '0em';

  const typographyPatch = {
    fontFamily,
    fontSizePx,
    preserveTypography,
    fontScale,
    easyReadingFont,
    textAiriness,
    lineHeight,
    letterSpacing,
    wordSpacing,
  };

  if (colorTheme === 'bw') {
    return finalizeNormalizedPalette({
      ...BW_PRINT_PALETTE,
      ...typographyPatch,
      ...overridePalette,
      mode: 'bw',
    });
  }

  if (!isDom) {
    return finalizeNormalizedPalette({
      ...CREAM_FALLBACK_PALETTE,
      ...typographyPatch,
      ...overridePalette,
      mode: 'active',
    });
  }

  const cs = window.getComputedStyle(document.documentElement);
  const themeId = document.documentElement.getAttribute('data-theme') || 'cream';

  return finalizeNormalizedPalette({
    mode: 'active',
    themeId,
    isDark: document.documentElement.classList.contains('dark'),
    bg: readCssVar(cs, '--bg', CREAM_FALLBACK_PALETTE.bg),
    surface: readCssVar(cs, '--surface', CREAM_FALLBACK_PALETTE.surface),
    surfaceAlt: readCssVar(cs, '--surface-alt', CREAM_FALLBACK_PALETTE.surfaceAlt),
    surfaceHover: readCssVar(cs, '--surface-hover', CREAM_FALLBACK_PALETTE.surfaceHover),
    border: readCssVar(cs, '--border', CREAM_FALLBACK_PALETTE.border),
    borderHover: readCssVar(cs, '--border-hover', CREAM_FALLBACK_PALETTE.borderHover),
    text: readCssVar(cs, '--text', CREAM_FALLBACK_PALETTE.text),
    textMuted: readCssVar(cs, '--text-muted', CREAM_FALLBACK_PALETTE.textMuted),
    primary: readCssVar(cs, '--primary', CREAM_FALLBACK_PALETTE.primary),
    primaryDark: readCssVar(cs, '--primary-dark', CREAM_FALLBACK_PALETTE.primaryDark),
    accent: readCssVar(cs, '--accent', CREAM_FALLBACK_PALETTE.accent),
    accentText: readCssVar(cs, '--accent-text', CREAM_FALLBACK_PALETTE.accentText),
    hlBg: readCssVar(cs, '--hl-bg', CREAM_FALLBACK_PALETTE.hlBg),
    hlBorder: readCssVar(cs, '--hl-border', CREAM_FALLBACK_PALETTE.hlBorder),
    hlText: readCssVar(cs, '--hl-text', CREAM_FALLBACK_PALETTE.hlText),
    okBg: readCssVar(cs, '--ok-bg', CREAM_FALLBACK_PALETTE.okBg),
    okBorder: readCssVar(cs, '--ok-border', CREAM_FALLBACK_PALETTE.okBorder),
    okText: readCssVar(cs, '--ok-text', CREAM_FALLBACK_PALETTE.okText),
    codeBg: readCssVar(cs, '--code-bg', CREAM_FALLBACK_PALETTE.codeBg),
    codeBorder: readCssVar(cs, '--code-border', CREAM_FALLBACK_PALETTE.codeBorder),
    codeText: readCssVar(cs, '--code-text', CREAM_FALLBACK_PALETTE.codeText),
    monoFontFamily: CREAM_FALLBACK_PALETTE.monoFontFamily,
    ...typographyPatch,
    ...overridePalette,
  });
}

export function buildExportDocumentCss(palette: ExportThemePalette, forEpub = false): string {
  const isBw = palette.mode === 'bw';
  const pageRadius = forEpub ? '8px' : '12px';
  const epubBodyEm = (palette.fontSizePx / 14).toFixed(2);
  const printPt = palette.preserveTypography
    ? (11 * (palette.fontSizePx / 14)).toFixed(1)
    : '11';

  return `
    ${forEpub ? '' : '@page { size: A4; margin: 12mm; }'}
    * { box-sizing: border-box; }
    :root {
      color-scheme: ${palette.isDark ? 'dark' : 'light'};
      --exp-bg: ${palette.bg};
      --exp-surface: ${palette.surface};
      --exp-surface-alt: ${palette.surfaceAlt};
      --exp-border: ${palette.border};
      --exp-text: ${palette.text};
      --exp-muted: ${palette.textMuted};
      --exp-primary-dark: ${palette.primaryDark};
      --exp-accent: ${palette.accent};
      --exp-accent-text: ${palette.accentText};
      --exp-hl-bg: ${palette.hlBg};
      --exp-hl-border: ${palette.hlBorder};
      --exp-hl-text: ${palette.hlText};
      --exp-ok-bg: ${palette.okBg};
      --exp-ok-border: ${palette.okBorder};
      --exp-ok-text: ${palette.okText};
      --exp-code-bg: ${palette.codeBg};
      --exp-code-border: ${palette.codeBorder};
      --exp-code-text: ${palette.codeText};
    }
    body {
      font-family: ${palette.fontFamily};
      color: var(--exp-text);
      background-color: ${isBw ? '#ffffff' : 'var(--exp-bg)'};
      line-height: ${palette.lineHeight};
      letter-spacing: ${palette.letterSpacing};
      word-spacing: ${palette.wordSpacing};
      ${forEpub ? 'margin: 0; padding: 0.75em 0.9em 1.5em;' : 'max-width: 820px; margin: 22px auto; padding: 0 20px 44px;'}
      font-size: ${forEpub ? `${epubBodyEm}em` : `${palette.fontSizePx}px`};
      overflow-wrap: break-word;
    }
    .export-doc-header {
      background-color: var(--exp-surface);
      color: var(--exp-text);
      border: 1.5px solid var(--exp-border);
      border-top: 5px solid var(--exp-accent);
      border-radius: ${pageRadius};
      padding: 14px 18px;
      margin-bottom: 16px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    h1 { font-size: 1.55em; line-height: 1.28; margin: 0 0 6px; color: var(--exp-primary-dark); font-weight: 800; }
    h2 {
      font-size: 1.28em;
      line-height: 1.3;
      margin: 22px 0 10px;
      padding-bottom: 6px;
      border-bottom: 2px solid var(--exp-accent);
      color: var(--exp-primary-dark);
      font-weight: 800;
      break-after: avoid;
      page-break-after: avoid;
    }
    h3 { font-size: 1.12em; line-height: 1.35; margin: 6px 0 6px; color: var(--exp-primary-dark); font-weight: 800; }
    h4 { font-size: 1.02em; line-height: 1.35; margin: 8px 0 4px; color: var(--exp-text); font-weight: 700; }
    p { margin: 6px 0; }
    ul, ol { margin: 6px 0; padding-left: 22px; }
    li { margin: 4px 0; }
    .export-meta-line { font-size: 0.86em; color: var(--exp-muted); margin-bottom: 6px; }
    .export-toc {
      border: 1.5px solid var(--exp-border);
      border-radius: ${pageRadius};
      padding: 14px 18px;
      background-color: var(--exp-surface);
      color: var(--exp-text);
      margin: 14px 0 22px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-toc h3 { margin-top: 0; color: var(--exp-primary-dark); }
    .export-toc ol { margin-bottom: 0; }
    .export-toc a { color: var(--exp-primary-dark); text-decoration: none; font-weight: 600; }
    .export-toc a:hover { text-decoration: underline; }
    .export-chapter { margin-bottom: 26px; }
    .export-chapter--break { break-before: page; page-break-before: always; }
    .export-step {
      background-color: var(--exp-surface);
      color: var(--exp-text);
      border: 1.25px solid var(--exp-border);
      border-radius: ${pageRadius};
      padding: 12px 16px;
      margin: 11px 0;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-step--theory {
      background-color: ${isBw ? '#f8fafc' : 'var(--exp-surface)'};
      border-left: 4px solid var(--exp-accent);
    }
    .export-step--dialogue {
      background-color: var(--exp-surface);
      border-left: 4px solid var(--exp-hl-border);
    }
    .export-step--task {
      background-color: var(--exp-surface);
      border-left: 4px solid var(--exp-ok-border);
    }
    .export-step--pause {
      background-color: ${isBw ? '#f8fafc' : 'var(--exp-ok-bg)'};
      border-left: 4px solid var(--exp-ok-border);
    }
    .export-step-tag {
      display: inline-block;
      font-size: 0.78em;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--exp-primary-dark);
      background-color: var(--exp-surface-alt);
      border: 1px solid var(--exp-border);
      border-radius: 6px;
      padding: 2px 8px;
      margin-bottom: 7px;
    }
    .export-step-body > p:first-child { margin-top: 2px; }
    .export-step-body > p:last-child { margin-bottom: 2px; }
    .export-sublabel { font-size: 0.88em; font-weight: 800; color: var(--exp-primary-dark); margin: 8px 0 4px; }
    .export-options-list {
      list-style: none;
      padding-left: 0;
      margin: 10px 0 2px;
      display: grid;
      gap: 8px 12px;
    }
    .export-options-grid--2col {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .export-options-grid--1col {
      grid-template-columns: 1fr;
    }
    @media (max-width: 480px) {
      .export-options-grid--2col { grid-template-columns: 1fr; }
    }
    .export-option-card {
      margin: 0;
      border: 1px solid var(--exp-border);
      border-radius: 8px;
      padding: 7px 10px;
      background-color: var(--exp-surface-alt);
      color: var(--exp-text);
      display: flex;
      align-items: flex-start;
      gap: 7px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-option-letter {
      font-weight: 800;
      color: var(--exp-primary-dark);
      flex-shrink: 0;
      min-width: 18px;
    }
    .export-option-body {
      min-width: 0;
      flex: 1;
    }
    .export-option-body p { margin: 0; }
    .export-layer-group {
      margin: 10px 0 4px;
      border: 1px dashed var(--exp-border);
      border-radius: 8px;
      padding: 10px 12px;
      background-color: var(--exp-surface-alt);
      color: var(--exp-text);
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-layer-title { font-size: 0.88em; font-weight: 800; margin-bottom: 7px; color: var(--exp-primary-dark); }
    .export-layer-submeta { font-size: 0.82em; color: var(--exp-muted); margin-bottom: 5px; font-weight: 600; }
    .export-layer-windows {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 8px;
    }
    .export-layer-window {
      border: 1px solid var(--exp-border);
      border-radius: 7px;
      padding: 8px 10px;
      background-color: var(--exp-surface);
      color: var(--exp-text);
      margin: 4px 0;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-layer-window--before { border-left: 3px solid var(--exp-muted); }
    .export-layer-window--after { border-left: 3px solid var(--exp-ok-border); }
    .export-layer-window--callout { background-color: var(--exp-hl-bg); border-color: var(--exp-hl-border); border-left: 3px solid var(--exp-hl-border); color: var(--exp-hl-text); }
    .export-layer-badge { font-size: 0.82em; font-weight: 800; text-transform: uppercase; color: var(--exp-primary-dark); margin-bottom: 4px; }
    .export-chip-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
    .export-chip-item {
      display: inline-block;
      border: 1px solid var(--exp-border);
      background-color: var(--exp-surface-alt);
      color: var(--exp-text);
      border-radius: 6px;
      padding: 3px 8px;
      font-size: 0.86em;
      font-weight: 600;
    }
    .export-morpheme-row { display: flex; flex-wrap: wrap; gap: 6px; }
    .export-morpheme-cell {
      border: 1px solid var(--exp-border);
      background-color: var(--exp-surface);
      color: var(--exp-text);
      border-radius: 6px;
      padding: 5px 9px;
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      min-width: 58px;
    }
    .export-morpheme-role { font-size: 0.72em; text-transform: uppercase; color: var(--exp-muted); font-weight: 700; }
    .export-morpheme-val { font-size: 1em; color: var(--exp-primary-dark); }
    .export-morpheme-inline { display: inline-flex; flex-wrap: wrap; gap: 3px; vertical-align: baseline; }
    .export-morpheme-chip { border: 1px solid var(--exp-border); border-radius: 4px; padding: 0 5px; background-color: var(--exp-surface-alt); font-weight: 700; }
    .export-morpheme-chip sub { font-size: 0.68em; font-weight: 600; color: var(--exp-muted); margin-left: 2px; }
    .export-sem-tag { font-size: 0.7em; font-weight: 700; color: var(--exp-muted); margin-left: 2px; }
    .export-canvas-frame {
      margin: 10px 0;
      border: 1px solid var(--exp-border);
      border-radius: 8px;
      padding: 8px;
      background-color: var(--exp-surface-alt);
      color: var(--exp-text);
      text-align: center;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-canvas-frame img {
      max-width: 100%;
      max-height: 360px;
      object-fit: contain;
      border-radius: 4px;
      border: 1px solid var(--exp-border);
      background-color: var(--exp-surface);
    }
    .export-canvas-frame figcaption, .export-interactive-note {
      margin-top: 6px;
      font-size: 0.8em;
      font-weight: 700;
      color: var(--exp-muted);
    }
    .export-svg-box {
      text-align: center;
      margin: 8px 0;
      padding: 8px 10px;
      background-color: var(--exp-surface);
      color: var(--exp-text);
      border: 1px solid var(--exp-border);
      border-radius: 8px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-svg-box svg { max-width: 100%; height: auto; display: block; margin: 0 auto; }
    .export-storyboard-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 9px;
      margin-top: 7px;
    }
    @media (max-width: 520px) {
      .export-storyboard-grid { grid-template-columns: 1fr; }
    }
    .export-storyboard-card {
      border: 1px solid var(--exp-border);
      border-radius: 8px;
      padding: 8px 9px;
      background-color: var(--exp-surface);
      color: var(--exp-text);
      display: flex;
      flex-direction: column;
      gap: 5px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-storyboard-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
    }
    .export-storyboard-title {
      font-size: 0.84em;
      font-weight: 800;
      color: var(--exp-primary-dark);
    }
    .export-storyboard-badge {
      font-size: 0.72em;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 4px;
      background-color: var(--exp-hl-bg);
      color: var(--exp-hl-text);
      border: 1px solid var(--exp-hl-border);
    }
    .export-storyboard-svg {
      padding: 4px 2px;
      text-align: center;
    }
    .export-storyboard-svg svg { max-width: 100%; height: auto; display: block; margin: 0 auto; }
    .export-storyboard-note {
      font-size: 0.78em;
      color: var(--exp-muted);
      font-weight: 600;
      text-align: center;
    }
    .export-table { width: 100%; border-collapse: collapse; font-size: 0.9em; background-color: var(--exp-surface); color: var(--exp-text); }
    .export-table th, .export-table td { border: 1px solid var(--exp-border); padding: 5px 8px; text-align: left; }
    .export-table th { background-color: var(--exp-surface-alt); font-weight: 800; color: var(--exp-primary-dark); }
    .export-formula-box {
      border: 1px solid var(--exp-hl-border);
      background-color: var(--exp-hl-bg);
      color: var(--exp-hl-text);
      border-radius: 7px;
      padding: 8px 12px;
      margin: 8px 0;
      text-align: center;
      font-weight: 700;
      font-size: 1.06em;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-formula-grid {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 7px 9px;
      margin: 8px 0;
      padding: 8px 10px;
      border: 1px solid var(--exp-hl-border);
      background-color: var(--exp-hl-bg);
      border-radius: 8px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-formula-chip {
      display: inline-block;
      background-color: var(--exp-surface);
      color: var(--exp-primary-dark);
      border: 1px solid var(--exp-border);
      border-radius: 6px;
      padding: 4px 10px;
      font-weight: 700;
      font-size: 0.98em;
      line-height: 1.35;
    }
    .export-math-inline {
      font-family: ${palette.monoFontFamily};
      font-weight: 700;
      padding: 1px 5px;
      background-color: var(--exp-surface-alt);
      border-radius: 4px;
    }
    .export-math-block {
      font-family: ${palette.monoFontFamily};
      font-weight: 700;
      padding: 8px 10px;
      margin: 8px 0;
      background-color: var(--exp-surface-alt);
      border: 1px solid var(--exp-border);
      border-radius: 6px;
      text-align: center;
      break-inside: avoid;
    }
    .export-frac { display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; line-height: 1.08; margin: 0 2px; font-size: 0.9em; }
    .export-frac-num { border-bottom: 1.2px solid currentColor; padding: 0 3px 1px; }
    .export-frac-den { padding: 1px 3px 0; }
    .export-code-inline {
      font-family: ${palette.monoFontFamily};
      font-size: 0.88em;
      background-color: var(--exp-code-bg);
      color: var(--exp-code-text);
      padding: 1px 5px;
      border-radius: 4px;
      border: 1px solid var(--exp-code-border);
    }
    .export-code-block {
      border: 1px solid var(--exp-code-border);
      border-radius: 7px;
      background-color: var(--exp-code-bg);
      color: var(--exp-code-text);
      margin: 8px 0;
      overflow: hidden;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-code-lang { font-size: 0.78em; font-weight: 700; padding: 4px 10px; border-bottom: 1px solid var(--exp-code-border); color: var(--exp-muted); }
    .export-code-block pre { margin: 0; padding: 10px; white-space: pre-wrap; font-family: ${palette.monoFontFamily}; font-size: 0.88em; }
    .export-callout {
      padding: 8px 11px;
      margin: 7px 0;
      border-radius: 7px;
      border: 1px solid var(--exp-hl-border);
      background-color: var(--exp-hl-bg);
      color: var(--exp-hl-text);
      break-inside: avoid;
    }
    .export-sem--subj {
      text-decoration: none;
      padding-bottom: 5px;
      font-weight: 700;
      background-image: linear-gradient(var(--exp-primary-dark), var(--exp-primary-dark));
      background-repeat: repeat-x;
      background-position: 0 calc(100% - 1.5px);
      background-size: 100% 2px;
    }
    .export-sem--pred {
      text-decoration: none;
      padding-bottom: 6px;
      font-weight: 700;
      background-image: linear-gradient(
        to top,
        var(--exp-primary-dark) 0 1.6px,
        transparent 1.6px 4px,
        var(--exp-primary-dark) 4px 5.6px,
        transparent 5.6px
      );
      background-repeat: repeat-x;
      background-position: 0 100%;
      background-size: 100% 5.6px;
    }
    .export-sem--obj {
      text-decoration: none;
      padding-bottom: 5px;
      background-image: repeating-linear-gradient(
        to right,
        var(--exp-muted) 0 6px,
        transparent 6px 10px
      );
      background-repeat: repeat-x;
      background-position: 0 calc(100% - 1.5px);
      background-size: 10px 2px;
    }
    .export-sem--attr {
      text-decoration: underline wavy var(--exp-muted);
      text-underline-offset: 4px;
      text-decoration-thickness: 1.5px;
    }
    .export-sem--adv {
      text-decoration: none;
      padding-bottom: 5px;
      background-image: repeating-linear-gradient(
        to right,
        var(--exp-muted) 0 8px,
        transparent 8px 11px,
        var(--exp-muted) 11px 13px,
        transparent 13px 16px
      );
      background-repeat: repeat-x;
      background-position: 0 calc(100% - 1.5px);
      background-size: 16px 2px;
    }
    .export-ortho { padding: 0 3px; border: 1px dashed var(--exp-muted); border-radius: 4px; font-weight: 700; }
    .export-inline-pill { padding: 1px 6px; border: 1px solid var(--exp-border); border-radius: 4px; background-color: var(--exp-surface-alt); }
    .export-student-appendix {
      margin-top: 14px;
      padding: 12px 14px;
      border: 1.5px solid var(--exp-hl-border);
      border-radius: ${pageRadius};
      background-color: var(--exp-hl-bg);
      color: var(--exp-hl-text);
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-answer-appendix {
      margin-top: 24px;
      padding: 14px 16px;
      border: 2px solid var(--exp-ok-border);
      border-radius: ${pageRadius};
      background-color: var(--exp-surface);
      color: var(--exp-text);
      break-before: page;
      page-break-before: always;
    }
    @media print {
      body { margin: 0; max-width: 100%; padding: 0; font-size: ${printPt}pt; }
      ${isBw ? '.export-step, .export-layer-window, .export-student-appendix, .export-answer-appendix { background: #ffffff !important; }' : ''}
    }
  `;
}

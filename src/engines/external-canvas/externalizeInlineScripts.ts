/**
 * Converts executable inline `<script>` elements inside standalone HTML5/Canvas
 * game documents into `blob:` URL external scripts so games execute cleanly
 * under a strict CSP (`script-src 'self' blob:` / `script-src blob:`) without
 * allowing `'unsafe-inline'`.
 *
 * Pure and SSR-safe: leaves HTML untouched if no `createObjectUrl` callback or
 * browser `URL.createObjectURL` is available.
 */

export interface ExternalizeInlineScriptsOptions {
  createObjectUrl?: (blob: Blob) => string;
}

export interface ExternalizeInlineScriptsResult {
  html: string;
  blobUrls: string[];
}

interface ParsedAttribute {
  name: string;
  value: string | null;
}

const CLASSIC_JS_MIME_TYPES = new Set([
  'text/javascript',
  'application/javascript',
  'text/ecmascript',
  'application/ecmascript',
  'text/jscript',
  'text/livescript',
  'text/x-javascript',
  'text/x-ecmascript',
  'application/x-javascript',
  'application/x-ecmascript',
]);

const REGEX_PRECEDING_KEYWORDS = new Set([
  'return',
  'throw',
  'case',
  'typeof',
  'void',
  'delete',
  'in',
  'instanceof',
  'new',
  'of',
  'yield',
  'await',
  'else',
  'do',
  'export',
  'default',
]);

function isAsciiWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
}

function isTagNameBoundary(ch: string | undefined): boolean {
  return ch === undefined || isAsciiWhitespace(ch) || ch === '>' || ch === '/';
}

function isIdentStart(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$';
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function parseTagAttributes(rawAttrs: string): ParsedAttribute[] {
  const attrs: ParsedAttribute[] = [];
  let i = 0;
  const len = rawAttrs.length;

  while (i < len) {
    while (i < len && isAsciiWhitespace(rawAttrs[i])) i++;
    if (i >= len) break;

    const nameStart = i;
    while (i < len && !isAsciiWhitespace(rawAttrs[i]) && rawAttrs[i] !== '=' && rawAttrs[i] !== '>') {
      i++;
    }
    const name = rawAttrs.slice(nameStart, i).toLowerCase();
    if (!name) {
      i++;
      continue;
    }

    while (i < len && isAsciiWhitespace(rawAttrs[i])) i++;
    if (rawAttrs[i] !== '=') {
      attrs.push({ name, value: null });
      continue;
    }

    i++; // skip '='
    while (i < len && isAsciiWhitespace(rawAttrs[i])) i++;

    let value = '';
    const quote = rawAttrs[i];
    if (quote === '"' || quote === "'") {
      i++;
      const valStart = i;
      while (i < len && rawAttrs[i] !== quote) i++;
      value = rawAttrs.slice(valStart, i);
      if (i < len) i++;
    } else {
      const valStart = i;
      while (i < len && !isAsciiWhitespace(rawAttrs[i]) && rawAttrs[i] !== '>') i++;
      value = rawAttrs.slice(valStart, i);
    }

    attrs.push({ name, value });
  }

  return attrs;
}

function isExecutableScriptAttributes(attrs: readonly ParsedAttribute[]): boolean {
  const hasSrc = attrs.some((a) => a.name === 'src');
  if (hasSrc) return false;

  const typeAttr = attrs.find((a) => a.name === 'type');
  if (!typeAttr || typeAttr.value === null) return true;

  const normalized = typeAttr.value.trim().toLowerCase();
  if (!normalized) return true;
  if (normalized === 'module') return true;

  const mediaType = normalized.split(';')[0].trim();
  return CLASSIC_JS_MIME_TYPES.has(mediaType);
}

/**
 * Finds the end of a `<script ...>` opening tag starting at `startIndex`
 * (pointing at `<`), respecting quoted attribute values that may contain `>`.
 */
function findOpeningTagEnd(html: string, startIndex: number): number {
  let i = startIndex + 7; // after '<script'
  const len = html.length;
  let quote: '"' | "'" | null = null;

  while (i < len) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
    i++;
  }
  return -1;
}

/**
 * Matches a closing `</script ...>` tag starting at `pos` (pointing at `<`).
 * Returns the index immediately after `>`, or `-1` if no closing tag starts here.
 */
function matchClosingScriptTag(html: string, pos: number): number {
  if (html.slice(pos, pos + 8).toLowerCase() !== '</script') return -1;
  let i = pos + 8;
  const next = html[i];
  if (next !== '>' && (next === undefined || !isAsciiWhitespace(next))) {
    return -1;
  }
  while (i < html.length && html[i] !== '>') i++;
  return i < html.length ? i + 1 : -1;
}

function findRawClosingScriptTag(html: string, startPos: number): { contentEnd: number; tagEnd: number } | null {
  let i = startPos;
  const len = html.length;
  while (i < len) {
    const idx = html.indexOf('<', i);
    if (idx < 0) return null;
    const tagEnd = matchClosingScriptTag(html, idx);
    if (tagEnd > 0) {
      return { contentEnd: idx, tagEnd };
    }
    i = idx + 1;
  }
  return null;
}

/**
 * Scans JavaScript script body to locate its matching `</script>` closing tag
 * without being fooled by `</script>` inside JS strings, template literals,
 * regex literals, or comments. Falls back to raw search if the script body is
 * malformed (e.g. unclosed string/comment).
 */
function findJsClosingScriptTag(
  html: string,
  startPos: number
): { contentEnd: number; tagEnd: number } | null {
  const len = html.length;
  let i = startPos;

  type Mode = 'code' | 'single' | 'double' | 'template' | 'lineComment' | 'blockComment' | 'regex';
  let mode: Mode = 'code';
  let inRegexCharClass = false;
  let regexStartPos = -1;
  let canStartRegex = true;
  const templateBraceDepths: number[] = [];

  while (i < len) {
    const ch = html[i];
    const next = html[i + 1];

    if (mode === 'lineComment') {
      if (ch === '\n' || ch === '\r') {
        mode = 'code';
      }
      i++;
      continue;
    }

    if (mode === 'blockComment') {
      if (ch === '*' && next === '/') {
        mode = 'code';
        i += 2;
        continue;
      }
      i++;
      continue;
    }

    if (mode === 'single' || mode === 'double') {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if ((mode === 'single' && ch === "'") || (mode === 'double' && ch === '"')) {
        mode = 'code';
        canStartRegex = false;
      }
      i++;
      continue;
    }

    if (mode === 'template') {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '`') {
        mode = 'code';
        canStartRegex = false;
        i++;
        continue;
      }
      if (ch === '$' && next === '{') {
        templateBraceDepths.push(1);
        mode = 'code';
        canStartRegex = true;
        i += 2;
        continue;
      }
      i++;
      continue;
    }

    if (mode === 'regex') {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      // JS regex literals cannot contain an unescaped newline; abort if heuristic misclassified division
      if (ch === '\n' || ch === '\r') {
        i = regexStartPos + 1;
        mode = 'code';
        inRegexCharClass = false;
        canStartRegex = true;
        continue;
      }
      if (ch === '[') {
        inRegexCharClass = true;
      } else if (ch === ']') {
        inRegexCharClass = false;
      } else if (ch === '/' && !inRegexCharClass) {
        mode = 'code';
        canStartRegex = false;
        i++;
        while (i < len && isIdentPart(html[i])) i++;
        continue;
      }
      i++;
      continue;
    }

    // mode === 'code'
    if (ch === '<') {
      const closeEnd = matchClosingScriptTag(html, i);
      if (closeEnd > 0) {
        return { contentEnd: i, tagEnd: closeEnd };
      }
      canStartRegex = true;
      i++;
      continue;
    }

    if (isAsciiWhitespace(ch)) {
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      mode = 'lineComment';
      i += 2;
      continue;
    }

    if (ch === '/' && next === '*') {
      mode = 'blockComment';
      i += 2;
      continue;
    }

    if (ch === '/') {
      if (canStartRegex) {
        mode = 'regex';
        inRegexCharClass = false;
        regexStartPos = i;
        i++;
        continue;
      }
      canStartRegex = true;
      i++;
      continue;
    }

    if (ch === "'") {
      mode = 'single';
      i++;
      continue;
    }

    if (ch === '"') {
      mode = 'double';
      i++;
      continue;
    }

    if (ch === '`') {
      mode = 'template';
      i++;
      continue;
    }

    if (ch === '{') {
      if (templateBraceDepths.length > 0) {
        templateBraceDepths[templateBraceDepths.length - 1]++;
      }
      canStartRegex = true;
      i++;
      continue;
    }

    if (ch === '}') {
      if (templateBraceDepths.length > 0) {
        const top = templateBraceDepths[templateBraceDepths.length - 1] - 1;
        if (top === 0) {
          templateBraceDepths.pop();
          mode = 'template';
          i++;
          continue;
        }
        templateBraceDepths[templateBraceDepths.length - 1] = top;
      }
      canStartRegex = true;
      i++;
      continue;
    }

    if (isIdentStart(ch)) {
      const wordStart = i;
      i++;
      while (i < len && isIdentPart(html[i])) i++;
      const word = html.slice(wordStart, i);
      canStartRegex = REGEX_PRECEDING_KEYWORDS.has(word);
      continue;
    }

    if (ch >= '0' && ch <= '9') {
      i++;
      while (i < len && (isIdentPart(html[i]) || html[i] === '.')) i++;
      canStartRegex = false;
      continue;
    }

    if (ch === ')' || ch === ']') {
      canStartRegex = false;
      i++;
      continue;
    }

    if ((ch === '+' && next === '+') || (ch === '-' && next === '-')) {
      canStartRegex = false;
      i += 2;
      continue;
    }

    canStartRegex = true;
    i++;
  }

  return findRawClosingScriptTag(html, startPos);
}

/**
 * Replaces executable inline `<script>` elements with `<script ... src="blob:..."></script>`.
 * Non-JS `<script>` blocks (e.g. `application/json`, `importmap`), `<script src="...">`,
 * HTML comments, and all markup outside executable scripts are preserved verbatim.
 */
export function externalizeInlineScripts(
  html: string,
  options: ExternalizeInlineScriptsOptions = {}
): ExternalizeInlineScriptsResult {
  if (!html) return { html, blobUrls: [] };

  const createObjectUrl =
    options.createObjectUrl ??
    (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
      ? (blob: Blob) => URL.createObjectURL(blob)
      : undefined);

  if (!createObjectUrl || typeof Blob === 'undefined') {
    return { html, blobUrls: [] };
  }

  const parts: string[] = [];
  const blobUrls: string[] = [];
  let cursor = 0;
  let pos = 0;
  const len = html.length;

  try {
    while (pos < len) {
      const ltIdx = html.indexOf('<', pos);
      if (ltIdx < 0) break;

      // Skip HTML comments verbatim
      if (html.startsWith('<!--', ltIdx)) {
        const commentEnd = html.indexOf('-->', ltIdx + 4);
        pos = commentEnd < 0 ? len : commentEnd + 3;
        continue;
      }

      if (
        html.slice(ltIdx, ltIdx + 7).toLowerCase() !== '<script' ||
        !isTagNameBoundary(html[ltIdx + 7])
      ) {
        pos = ltIdx + 1;
        continue;
      }

      const openTagEnd = findOpeningTagEnd(html, ltIdx);
      if (openTagEnd < 0) {
        break;
      }

      const rawAttrsSlice = html.slice(ltIdx + 7, openTagEnd);
      const isSelfClosing = rawAttrsSlice.trimEnd().endsWith('/');
      if (isSelfClosing) {
        pos = openTagEnd + 1;
        continue;
      }

      const attrs = parseTagAttributes(rawAttrsSlice);
      const executable = isExecutableScriptAttributes(attrs);
      const bodyStart = openTagEnd + 1;

      const closing = executable
        ? findJsClosingScriptTag(html, bodyStart)
        : findRawClosingScriptTag(html, bodyStart);

      if (!closing) {
        pos = bodyStart;
        continue;
      }

      if (!executable) {
        pos = closing.tagEnd;
        continue;
      }

      const scriptBody = html.slice(bodyStart, closing.contentEnd);
      if (!scriptBody.trim()) {
        pos = closing.tagEnd;
        continue;
      }

      const blob = new Blob([scriptBody], { type: 'text/javascript' });
      const blobUrl = createObjectUrl(blob);
      blobUrls.push(blobUrl);

      parts.push(html.slice(cursor, ltIdx));
      parts.push(`<script${rawAttrsSlice} src="${escapeHtmlAttribute(blobUrl)}"></script>`);
      cursor = closing.tagEnd;
      pos = closing.tagEnd;
    }
  } catch (err) {
    revokeBlobUrls(blobUrls);
    throw err;
  }

  if (blobUrls.length === 0) {
    return { html, blobUrls };
  }

  parts.push(html.slice(cursor));
  return { html: parts.join(''), blobUrls };
}

/**
 * Safely revokes an array of `blob:` object URLs created by `externalizeInlineScripts`.
 */
export function revokeBlobUrls(
  urls: readonly string[],
  revoke?: (url: string) => void
): void {
  if (urls.length === 0) return;
  const revokeFn =
    revoke ??
    (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function'
      ? (url: string) => URL.revokeObjectURL(url)
      : undefined);
  if (!revokeFn) return;

  for (const url of urls) {
    try {
      revokeFn(url);
    } catch {
      // Ignore already-revoked or invalid blob URLs during teardown
    }
  }
}

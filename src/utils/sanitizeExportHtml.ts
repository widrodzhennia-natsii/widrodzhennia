const DANGEROUS_HTML_TAGS = [
  'script',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'foreignobject',
  'base',
  'meta',
  'link',
  'form',
];

const DANGEROUS_TAG_BLOCK_RE = new RegExp(
  `<(${DANGEROUS_HTML_TAGS.join('|')})\\b[^>]*>[\\s\\S]*?<\\/\\1>`,
  'gi'
);
const DANGEROUS_SELF_CLOSING_TAG_RE = new RegExp(
  `<(${DANGEROUS_HTML_TAGS.join('|')})\\b[^>]*\\/?>`,
  'gi'
);
const INLINE_EVENT_HANDLER_DOUBLE_RE = /\s+on[a-z0-9_-]+\s*=\s*"[^"]*"/gi;
const INLINE_EVENT_HANDLER_SINGLE_RE = /\s+on[a-z0-9_-]+\s*=\s*'[^']*'/gi;
const INLINE_EVENT_HANDLER_UNQUOTED_RE = /\s+on[a-z0-9_-]+\s*=\s*[^\s>]+/gi;

const URL_ATTR_DOUBLE_RE = /\s+(href|src|xlink:href|formaction|poster)\s*=\s*"([^"]*)"/gi;
const URL_ATTR_SINGLE_RE = /\s+(href|src|xlink:href|formaction|poster)\s*=\s*'([^']*)'/gi;

export function isSafeExportUrl(rawUrl: string): boolean {
  const normalized = rawUrl.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
  if (!normalized) return false;
  if (
    normalized.startsWith('#') ||
    normalized.startsWith('./') ||
    normalized.startsWith('../') ||
    normalized.startsWith('/')
  ) {
    return true;
  }
  if (normalized.startsWith('blob:')) return true;
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(normalized)) {
    return true;
  }
  if (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('data:')
  ) {
    return false;
  }
  return !normalized.includes(':');
}

function stripDangerousAttrsAndUrlsRegex(markup: string): string {
  return markup
    .replace(DANGEROUS_TAG_BLOCK_RE, '')
    .replace(DANGEROUS_SELF_CLOSING_TAG_RE, '')
    .replace(INLINE_EVENT_HANDLER_DOUBLE_RE, '')
    .replace(INLINE_EVENT_HANDLER_SINGLE_RE, '')
    .replace(INLINE_EVENT_HANDLER_UNQUOTED_RE, '')
    .replace(URL_ATTR_DOUBLE_RE, (full, attr: string, val: string) =>
      isSafeExportUrl(val) ? full : ` ${attr}=""`
    )
    .replace(URL_ATTR_SINGLE_RE, (full, attr: string, val: string) =>
      isSafeExportUrl(val) ? full : ` ${attr}=""`
    );
}

function sanitizeParsedElementTree(root: Element): void {
  const blockedSet = new Set(DANGEROUS_HTML_TAGS);
  const walker: Element[] = Array.from(root.querySelectorAll('*'));
  for (const el of walker) {
    const tag = el.tagName.toLowerCase();
    if (blockedSet.has(tag)) {
      el.remove();
      continue;
    }
    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (
        name === 'href' ||
        name === 'src' ||
        name === 'xlink:href' ||
        name === 'formaction' ||
        name === 'poster'
      ) {
        if (!isSafeExportUrl(attr.value)) {
          el.removeAttribute(attr.name);
        }
      }
    }
  }
}

export function sanitizeExportCss(css: string): string {
  if (!css) return '';
  return css
    .replace(/<\/style/gi, '')
    .replace(/@import\b[^;]*(?:;|$)/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, 'none')
    .replace(/behavior\s*:[^;]*(?:;|$)/gi, '')
    .replace(/-moz-binding\s*:[^;]*(?:;|$)/gi, '')
    .replace(/url\(\s*['"]?\s*(?:javascript:|vbscript:|data:text\/html)[^)]*\)/gi, 'none');
}

export function sanitizeExportHtml(html: string): string {
  if (!html) return '';
  const regexCleaned = stripDangerousAttrsAndUrlsRegex(html);
  if (typeof DOMParser === 'undefined') {
    return regexCleaned;
  }
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<body>${regexCleaned}</body>`, 'text/html');
    sanitizeParsedElementTree(doc.body);
    return doc.body.innerHTML;
  } catch {
    return regexCleaned;
  }
}

export function sanitizeSvgMarkup(svgMarkup: string): string {
  if (!svgMarkup) return '';
  const trimmed = svgMarkup.trim();
  if (!trimmed) return '';
  const regexCleaned = stripDangerousAttrsAndUrlsRegex(trimmed);
  if (typeof DOMParser === 'undefined') {
    return /^<svg\b/i.test(regexCleaned) ? regexCleaned : '';
  }
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(regexCleaned, 'image/svg+xml');
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) {
      const htmlDoc = parser.parseFromString(`<body>${regexCleaned}</body>`, 'text/html');
      sanitizeParsedElementTree(htmlDoc.body);
      const svgEl = htmlDoc.body.querySelector('svg');
      return svgEl ? svgEl.outerHTML : '';
    }
    sanitizeParsedElementTree(root);
    return root.outerHTML;
  } catch {
    return /^<svg\b/i.test(regexCleaned) ? regexCleaned : '';
  }
}

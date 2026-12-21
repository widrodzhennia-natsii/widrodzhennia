/**
 * Offline security sanitizer and runtime isolation guard for imported/embedded
 * HTML5/Canvas games and curriculum asset URLs.
 *
 * Blocks all external network schemes (`http:`, `https:`, `ws:`, `wss:`, `ftp:`,
 * `ftps:`, `file:`, `javascript:`, `vbscript:`, protocol-relative `//`, and
 * dangerous `data:text/html` payloads) across both static HTML/CSS attributes
 * and dynamic runtime APIs (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`,
 * `sendBeacon`, `window.open`, external link clicks & form submissions).
 */

export const GAME_SANDBOX_CSP_MARKER = 'id="combine-sandbox-csp"';
export const GAME_OFFLINE_GUARD_MARKER = 'id="combine-offline-guard"';

export const GAME_SANDBOX_CSP_META = `<meta ${GAME_SANDBOX_CSP_MARKER} http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; worker-src 'none'; frame-src 'none'; child-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';" />`;

export const GAME_OFFLINE_RUNTIME_GUARD_SCRIPT = `<script ${GAME_OFFLINE_GUARD_MARKER}>
(function () {
  var blockMsg = 'Offline sandbox: external requests and navigation are disabled.';
  try {
    Object.defineProperty(window, 'fetch', {
      configurable: false,
      writable: false,
      value: function () { return Promise.reject(new Error(blockMsg)); }
    });
  } catch (_) {
    try { window.fetch = function () { return Promise.reject(new Error(blockMsg)); }; } catch (__) {}
  }
  try {
    var BlockedXHR = function () { throw new Error(blockMsg); };
    BlockedXHR.prototype = { open: function () { throw new Error(blockMsg); }, send: function () { throw new Error(blockMsg); } };
    window.XMLHttpRequest = BlockedXHR;
  } catch (_) {}
  try {
    var BlockedSocket = function () { throw new Error(blockMsg); };
    window.WebSocket = BlockedSocket;
    window.EventSource = BlockedSocket;
  } catch (_) {}
  try {
    if (typeof navigator !== 'undefined') {
      navigator.sendBeacon = function () { return false; };
    }
  } catch (_) {}
  try {
    window.open = function () { return null; };
  } catch (_) {}
  function isDisallowedHref(raw) {
    if (!raw) return false;
    var trimmed = String(raw).replace(/[\\u0000-\\u001F\\u007F\\s]+/g, '');
    if (!trimmed || trimmed.charAt(0) === '#') return false;
    if (trimmed.indexOf('//') === 0) return true;
    return /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  }
  try {
    document.addEventListener('click', function (e) {
      var target = e.target;
      var anchor = target && typeof target.closest === 'function' ? target.closest('a[href], area[href]') : null;
      if (anchor) {
        var href = anchor.getAttribute('href');
        if (isDisallowedHref(href)) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    }, true);
    document.addEventListener('submit', function (e) {
      e.preventDefault();
      e.stopPropagation();
    }, true);
  } catch (_) {}
})();
</script>`;

const SAFE_IMAGE_DATA_URL_RE =
  /^data:image\/(?:png|jpeg|jpg|gif|webp|avif|bmp|x-icon|vnd\.microsoft\.icon|svg\+xml)(?:;|,)/i;

const CONTROL_AND_SPACE_RE = /[\u0000-\u0020\u007F]+/g;

function decodeBasicHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#([0-9]+);?/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&sol;/gi, '/')
    .replace(/&tab;|&newline;/gi, '');
}

/**
 * Normalizes obfuscated / HTML-entity-encoded URLs and returns `true`
 * if the value targets any network protocol (`http:`, `https:`, `ws:`, `wss:`,
 * `ftp:`, `file:`, protocol-relative `//`, etc.) or active script/HTML scheme.
 */
export function isExternalOrUnsafeUrl(
  rawUrl: string,
  options: { allowSafeImageDataUrl?: boolean; allowBlobUrl?: boolean } = {}
): boolean {
  if (!rawUrl) return false;
  const { allowSafeImageDataUrl = true, allowBlobUrl = true } = options;

  const decoded = decodeBasicHtmlEntities(rawUrl);
  const compact = decoded.replace(CONTROL_AND_SPACE_RE, '');
  if (!compact) return false;

  // Protocol-relative URL (//example.com/...)
  if (compact.startsWith('//') || compact.startsWith('\\\\') || compact.startsWith('/\\')) {
    return true;
  }

  // Scheme check (http:, https:, ws:, wss:, ftp:, file:, javascript:, vbscript:, data:, etc.)
  const schemeMatch = compact.match(/^([a-z][a-z0-9+.-]*):/i);
  if (!schemeMatch) {
    return false;
  }

  const scheme = schemeMatch[1].toLowerCase();
  if (scheme === 'data') {
    return !(allowSafeImageDataUrl && SAFE_IMAGE_DATA_URL_RE.test(compact));
  }
  if (scheme === 'blob') {
    return !allowBlobUrl;
  }

  // Reject ALL other explicit schemes: http, https, ws, wss, ftp, ftps, file, javascript, vbscript, intent, etc.
  return true;
}

/**
 * Validates whether an avatar or curriculum media asset URL is safe for local offline rendering.
 * Rejects all remote network URLs (`http:`, `https:`, `ws:`, `wss:`, `ftp:`, `//`) and unsafe schemes.
 */
export function isSafeOfflineAssetUrl(rawUrl: string): boolean {
  if (!rawUrl || !rawUrl.trim()) return false;
  return !isExternalOrUnsafeUrl(rawUrl, {
    allowSafeImageDataUrl: true,
    allowBlobUrl: true,
  });
}

function sanitizeStyleBlockContent(cssText: string): string {
  // Strip CSS @import statements pointing to external or unsafe URLs
  let cleaned = cssText.replace(/@import\s+(?:url\(\s*)?(['"]?)([^)'";\n]+)\1\s*\)?[^;]*;?/gi, (full, _q, target) => {
    return isExternalOrUnsafeUrl(target, { allowSafeImageDataUrl: false, allowBlobUrl: false })
      ? '/* blocked-external-import */'
      : full;
  });

  // Neutralize CSS url(...) references pointing to external or unsafe origins
  cleaned = cleaned.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (full, _q, target) => {
    if (isExternalOrUnsafeUrl(target, { allowSafeImageDataUrl: true, allowBlobUrl: true })) {
      return 'url("data:,")';
    }
    return full;
  });

  return cleaned;
}

function sanitizeTagAttributes(tagHtml: string, tagNameLower: string): string {
  // Strip ping attributes unconditionally
  let updated = tagHtml.replace(/\s+ping\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Sanitize srcset attributes containing external URLs
  updated = updated.replace(
    /\s(srcset)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (full, attrName, dqVal, sqVal) => {
      const rawVal = dqVal ?? sqVal ?? '';
      const hasUnsafe = rawVal
        .split(',')
        .some((candidate: string) =>
          isExternalOrUnsafeUrl(candidate.trim().split(/\s+/)[0] || '', {
            allowSafeImageDataUrl: true,
            allowBlobUrl: true,
          })
        );
      return hasUnsafe ? ` ${attrName}=""` : full;
    }
  );

  // Sanitize URL-bearing attributes (never touch XML namespaces xmlns="..."!)
  updated = updated.replace(
    /\s(href|xlink:href|src|poster|action|formaction|data)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi,
    (full, attrName, dqVal, sqVal, uqVal) => {
      const rawVal = dqVal ?? sqVal ?? uqVal ?? '';
      const attrLower = String(attrName).toLowerCase();
      const allowImageData =
        tagNameLower === 'img' ||
        tagNameLower === 'link' ||
        tagNameLower === 'source' ||
        tagNameLower === 'image';
      if (
        !isExternalOrUnsafeUrl(rawVal, {
          allowSafeImageDataUrl: allowImageData,
          allowBlobUrl: true,
        })
      ) {
        return full;
      }

      if (attrLower === 'href' || attrLower === 'xlink:href') {
        return ` ${attrName}="#blocked-external-link"`;
      }
      if (attrLower === 'action' || attrLower === 'formaction') {
        return ` ${attrName}="#blocked-form-action"`;
      }
      return ` ${attrName}=""`;
    }
  );

  // Remove target="_blank" or target="_top"/"_parent" on anchors so links never spawn popups
  if (tagNameLower === 'a' || tagNameLower === 'area') {
    updated = updated.replace(/\s+target\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }

  return updated;
}

/**
 * Strips external network elements/URLs from standalone HTML5/Canvas game HTML
 * and idempotently injects a strict zero-network CSP meta tag + runtime network guard.
 */
export function sanitizeOfflineHtmlGame(htmlContent: string): string {
  if (!htmlContent) return htmlContent;

  // 1. Remove dangerous embedded external containers completely
  let sanitized = htmlContent
    .replace(/<base\b[^>]*>/gi, '')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*refresh\s*["']?[^>]*>/gi, '')
    .replace(/<iframe\b[\s\S]*?(?:<\/iframe>|\/?>)/gi, '')
    .replace(/<object\b[\s\S]*?(?:<\/object>|\/?>)/gi, '')
    .replace(/<embed\b[^>]*>/gi, '');

  // 2. Remove external <script src="..."> tags while keeping inline <script> blocks intact
  sanitized = sanitized.replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (full, attrs) => {
      const srcMatch = String(attrs).match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
      if (srcMatch) {
        const srcVal = srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? '';
        if (
          isExternalOrUnsafeUrl(srcVal, {
            allowSafeImageDataUrl: false,
            allowBlobUrl: false,
          })
        ) {
          return '';
        }
      }
      return full;
    }
  );

  // 3. Remove external <link href="..."> (e.g., Google Fonts / CDNs / preconnect), keeping safe data:image icons
  sanitized = sanitized.replace(/<link\b[^>]*>/gi, (tagHtml) => {
    const relMatch = tagHtml.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
    const relVal = (relMatch?.[1] ?? relMatch?.[2] ?? relMatch?.[3] ?? '').toLowerCase();
    if (
      relVal.includes('preconnect') ||
      relVal.includes('dns-prefetch') ||
      relVal.includes('prefetch') ||
      relVal.includes('preload')
    ) {
      return '';
    }
    const hrefMatch = tagHtml.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
    if (hrefMatch) {
      const hrefVal = hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '';
      if (
        isExternalOrUnsafeUrl(hrefVal, {
          allowSafeImageDataUrl: relVal.includes('icon'),
          allowBlobUrl: true,
        })
      ) {
        return '';
      }
    }
    return tagHtml;
  });

  // 4. Sanitize <style> blocks
  sanitized = sanitized.replace(
    /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
    (_, openTag, cssBody, closeTag) => `${openTag}${sanitizeStyleBlockContent(cssBody)}${closeTag}`
  );

  // 5. Sanitize attributes on non-script HTML tags (split by <script>...</script> so JS literals aren't altered)
  const segments = sanitized.split(/(<script\b[^>]*>[\s\S]*?<\/script>)/gi);
  sanitized = segments
    .map((segment) => {
      if (/^<script\b/i.test(segment)) {
        return segment;
      }
      return segment.replace(/<([a-z][a-z0-9-]*)\b([^>]*)>/gi, (tagHtml, tagName) => {
        const tagLower = String(tagName).toLowerCase();
        return sanitizeTagAttributes(tagHtml, tagLower);
      });
    })
    .join('');

  // 6. Inject strict CSP meta + runtime guard idempotently at start of <head> (or before <body> / document start)
  const injectionChunks: string[] = [];
  if (!sanitized.includes(GAME_SANDBOX_CSP_MARKER)) {
    injectionChunks.push(GAME_SANDBOX_CSP_META);
  }
  if (!sanitized.includes(GAME_OFFLINE_GUARD_MARKER)) {
    injectionChunks.push(GAME_OFFLINE_RUNTIME_GUARD_SCRIPT);
  }

  if (injectionChunks.length > 0) {
    const payload = injectionChunks.join('\n');
    const headOpenMatch = sanitized.match(/<head\b[^>]*>/i);
    if (headOpenMatch && headOpenMatch.index !== undefined) {
      const insertAt = headOpenMatch.index + headOpenMatch[0].length;
      sanitized = `${sanitized.slice(0, insertAt)}\n${payload}\n${sanitized.slice(insertAt)}`;
    } else {
      const htmlOpenMatch = sanitized.match(/<html\b[^>]*>/i);
      if (htmlOpenMatch && htmlOpenMatch.index !== undefined) {
        const insertAt = htmlOpenMatch.index + htmlOpenMatch[0].length;
        sanitized = `${sanitized.slice(0, insertAt)}\n<head>\n${payload}\n</head>\n${sanitized.slice(insertAt)}`;
      } else {
        sanitized = `${payload}\n${sanitized}`;
      }
    }
  }

  return sanitized;
}

import { findMatchingDoubleBracketClose, findMatchingDoubleBraceClose } from '../../components/ui/richtext/inlineTokenScanner';
import { parseWidgetArgString, strArg } from '../../components/widgets/widget.types';
import {
  formatLatexToPlainText,
  normalizeEscapedNewlines,
} from '../utils/formatMathAndNewlines';

/**
 * Widgets rendered inline inside a prose sentence (number scrubbers, live scope readouts),
 * as opposed to standalone block/diagram widget frames.
 */
export const INLINE_PROSE_WIDGET_TYPES = new Set(['tangle', 'scope_var', 'scope_expr', 'calc']);

export interface WidgetPartitionResult {
  proseWithInlineWidgets: string;
  visualWidgets: string[];
}

function parseWidgetTypeName(inner: string): string | null {
  const trimmed = inner.trim();
  if (!trimmed) return null;
  const colonIdx = trimmed.indexOf(':');
  const candidate = (colonIdx > 0 ? trimmed.slice(0, colonIdx) : trimmed).trim();
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(candidate)) return null;
  return candidate.toLowerCase();
}

/**
 * Separates inline prose widgets (`tangle`, `scope_expr`, `scope_var`, `calc`) which stay
 * inside the text stream from standalone visual/diagram widgets (`rect_geo`, `compare`,
 * `morpheme_builder`, `before_after`, `deep_dive`, etc.) which are extracted into `inlineWidgetMarkup`.
 */
export function partitionInlineAndVisualWidgets(raw: string): WidgetPartitionResult {
  if (!raw || typeof raw !== 'string') {
    return { proseWithInlineWidgets: '', visualWidgets: [] };
  }

  let out = '';
  const visualWidgets: string[] = [];
  const seenVisual = new Set<string>();
  let i = 0;

  while (i < raw.length) {
    if (raw[i] === '{' && raw[i + 1] === '{') {
      const close = findMatchingDoubleBraceClose(raw, i);
      if (close > i + 2) {
        const fullToken = raw.slice(i, close + 2);
        const inner = raw.slice(i + 2, close);
        const widgetType = parseWidgetTypeName(inner);
        if (widgetType) {
          if (INLINE_PROSE_WIDGET_TYPES.has(widgetType)) {
            out += fullToken;
          } else {
            const normalizedToken = fullToken.trim();
            if (!seenVisual.has(normalizedToken)) {
              seenVisual.add(normalizedToken);
              visualWidgets.push(normalizedToken);
            }
            if (out.length > 0 && !/\s$/.test(out) && close + 2 < raw.length && !/^\s/.test(raw.slice(close + 2))) {
              out += ' ';
            }
          }
          i = close + 2;
          continue;
        }
      }
    }
    out += raw[i];
    i++;
  }

  return {
    proseWithInlineWidgets: normalizeRichWhitespace(out),
    visualWidgets,
  };
}

function normalizeRichWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractAllVisualWidgets(...sources: Array<string | undefined>): string | undefined {
  const collected: string[] = [];
  const seen = new Set<string>();
  for (const src of sources) {
    if (!src || typeof src !== 'string') continue;
    const { visualWidgets } = partitionInlineAndVisualWidgets(src);
    for (const w of visualWidgets) {
      if (!seen.has(w)) {
        seen.add(w);
        collected.push(w);
      }
    }
  }
  return collected.length > 0 ? collected.join('\n') : undefined;
}

export function countVisualWidgets(raw: unknown): number {
  if (typeof raw !== 'string' || !raw) return 0;
  return partitionInlineAndVisualWidgets(raw).visualWidgets.length;
}

function formatProseWidgetForVisiblePlain(widgetType: string, rawArgs: string): string {
  const parsed = parseWidgetArgString(rawArgs);
  const label = strArg(parsed, ['label'], '');
  const unit = strArg(parsed, ['unit'], '');
  if (widgetType === 'tangle' || widgetType === 'scope_var') {
    const val = strArg(parsed, ['value', 'val', 'default'], '');
    const valuePart = [val, unit].filter(Boolean).join(' ').trim();
    if (label && valuePart) return `${label} = ${valuePart}`;
    return label || valuePart || '0';
  }
  const expr = strArg(parsed, ['expr', 'formula'], '');
  if (label && unit) return `${label} (${unit})`;
  return label || expr || 'значення';
}

/**
 * Strips rich markup (`[[tag:...]]`, `**...**`, `*...*`, `` `...` ``, visual `{{...}}`)
 * into visible plain text for length/sentence budgeting and plain headlines.
 */
export function toVisiblePlainText(raw: unknown): string {
  if (typeof raw !== 'string' || !raw) return '';
  const normalizedRaw = normalizeEscapedNewlines(raw);

  // Remove visual widgets while replacing inline prose widgets with compact human text
  let out = '';
  let i = 0;
  while (i < normalizedRaw.length) {
    if (normalizedRaw[i] === '{' && normalizedRaw[i + 1] === '{') {
      const close = findMatchingDoubleBraceClose(normalizedRaw, i);
      if (close > i + 2) {
        const inner = normalizedRaw.slice(i + 2, close).trim();
        const colonIdx = inner.indexOf(':');
        const widgetType = (colonIdx > 0 ? inner.slice(0, colonIdx) : inner).trim().toLowerCase();
        const rawArgs = colonIdx > 0 ? inner.slice(colonIdx + 1).trim() : '';
        if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(widgetType)) {
          if (INLINE_PROSE_WIDGET_TYPES.has(widgetType)) {
            out += formatProseWidgetForVisiblePlain(widgetType, rawArgs);
          } else {
            out += ' ';
          }
          i = close + 2;
          continue;
        }
      }
    }
    out += normalizedRaw[i];
    i++;
  }

  // Preserve $...$ / $$...$$ spans while stripping markdown ** and *
  const mathTokens: string[] = [];
  out = out.replace(/\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/g, (m) => {
    const idx = mathTokens.push(m) - 1;
    return `__MATH_TOK_${idx}__`;
  });

  // Unwrap [[tag:body]] using balanced bracket finder so nested `[e/и]` inside ortho works
  let unwrapped = '';
  let bIdx = 0;
  while (bIdx < out.length) {
    if (out[bIdx] === '[' && out[bIdx + 1] === '[') {
      const close = findMatchingDoubleBracketClose(out, bIdx);
      if (close > bIdx + 2) {
        const inner = out.slice(bIdx + 2, close);
        const colonIdx = inner.indexOf(':');
        if (colonIdx > 0) {
          const tag = inner.slice(0, colonIdx).trim().toLowerCase();
          const body = inner.slice(colonIdx + 1);
          if (tag === 'morpheme' && body.includes('|')) {
            unwrapped += body
              .split('|')
              .map((part) => {
                const c = part.indexOf(':');
                return c > 0 ? part.slice(c + 1) : part;
              })
              .join('');
          } else {
            unwrapped += body.trim();
          }
        } else {
          unwrapped += inner.trim();
        }
        bIdx = close + 2;
        continue;
      }
      const unclosedMatch = out
        .slice(bIdx + 2)
        .match(
          /^(subj|pred|attr|obj|adv|ortho|key_term|term|highlight|quote|citation|cite|thesis|note|important|fact|rule|tip|law_warn|warn|warning|attention|hint|morpheme|morpheme_parts|morpheme_word|gap|cause|evidence):/i
        );
      if (unclosedMatch) {
        bIdx += 2 + unclosedMatch[0].length;
        continue;
      }
    }
    unwrapped += out[bIdx];
    bIdx++;
  }

  out = unwrapped
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1');

  out = out.replace(/__MATH_TOK_(\d+)__/g, (_m, idxStr: string) => {
    const rawMath = mathTokens[Number(idxStr)] || '';
    return formatLatexToPlainText(rawMath) || rawMath;
  });
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Cleans prose for student MicroFrame rendering while KEEPING rich inline markup
 * (`[[thesis:...]]`, `[[ortho:...]]`, `[[subj:...]]`, `[[morpheme:...]]`, `[[quote:...]]`,
 * `[[warn:...]]`, `**bold**`, `*italic*`, `` `code` ``, `$math$`, `{{tangle:...}}`, `{{scope_expr:...}}`)
 * so `<RichBlockText>` highlights them identically to the full lesson.
 */
export function preserveRichTextForCard(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return partitionInlineAndVisualWidgets(raw).proseWithInlineWidgets;
}

export function cleanPlainTextForHeadline(raw: unknown, maxLen: number = 76): string {
  const plain = toVisiblePlainText(raw);
  if (!plain) return '';
  if (plain.length <= maxLen) return plain;
  return `${plain.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

/**
 * Splits rich text into sentences WITHOUT splitting inside `{{...}}`, `[[...]]`, or `$...$`/`$$...$$`.
 * Preserves multi-sentence `[[thesis:...]]` blocks if they form a single callout or splits between top-level sentences.
 */
export function splitRichSentences(richText: string): string[] {
  if (!richText || !richText.trim()) return [];
  const sentences: string[] = [];
  let start = 0;
  let i = 0;

  while (i < richText.length) {
    if (richText[i] === '{' && richText[i + 1] === '{') {
      const close = findMatchingDoubleBraceClose(richText, i);
      if (close > i + 2) {
        i = close + 2;
        continue;
      }
    }
    if (richText[i] === '[' && richText[i + 1] === '[') {
      const close = findMatchingDoubleBracketClose(richText, i);
      if (close > i + 2) {
        // Check if this bracket callout itself ends a sentence/thought and is followed by whitespace
        const afterClose = close + 2;
        if (afterClose < richText.length && /\s/.test(richText[afterClose])) {
          const inner = richText.slice(i + 2, close);
          if (/[.!?…][»"')]*\s*$/.test(inner)) {
            const chunk = richText.slice(start, afterClose).trim();
            if (chunk) sentences.push(chunk);
            let nextStart = afterClose;
            while (nextStart < richText.length && /\s/.test(richText[nextStart])) nextStart++;
            start = nextStart;
            i = nextStart;
            continue;
          }
        }
        i = close + 2;
        continue;
      }
    }
    if (richText[i] === '$' && (i === 0 || richText[i - 1] !== '\\')) {
      if (richText[i + 1] === '$') {
        const close = richText.indexOf('$$', i + 2);
        if (close > i + 2) {
          i = close + 2;
          continue;
        }
      } else {
        let close = i + 1;
        while (close < richText.length) {
          if (richText[close] === '\\') {
            close += 2;
            continue;
          }
          if (richText[close] === '$') break;
          close++;
        }
        if (close < richText.length) {
          i = close + 1;
          continue;
        }
      }
    }

    const ch = richText[i];
    if (ch === '.' || ch === '!' || ch === '?' || ch === '…') {
      let endIdx = i + 1;
      while (endIdx < richText.length && /[»"')\]*]/.test(richText[endIdx])) {
        endIdx++;
      }
      if (endIdx < richText.length && /\s/.test(richText[endIdx])) {
        const chunk = richText.slice(start, endIdx).trim();
        if (chunk) sentences.push(chunk);
        while (endIdx < richText.length && /\s/.test(richText[endIdx])) endIdx++;
        start = endIdx;
        i = endIdx;
        continue;
      }
    }

    i++;
  }

  const tail = richText.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences;
}

const WRAPPER_TAGS_ALLOWED_TRUNCATE = new Set([
  'thesis',
  'quote',
  'citation',
  'cite',
  'note',
  'important',
  'fact',
  'rule',
  'tip',
  'warn',
  'warning',
  'law_warn',
  'attention',
  'hint',
]);

/**
 * Truncates rich text to `maxVisibleLen` visible characters without breaking any `[[tag:...]]`,
 * `{{widget:...}}`, `**...**`, `*...*`, `` `...` ``, or `$...$` tokens.
 */
export function truncateRichTextSafely(raw: string, maxVisibleLen: number = 150): string {
  const clean = preserveRichTextForCard(raw);
  if (!clean) return '';
  if (toVisiblePlainText(clean).length <= maxVisibleLen) return clean;

  const { result } = truncateChunk(clean, Math.max(12, maxVisibleLen - 1));
  const trimmed = result.replace(/\s+/g, ' ').trim();
  if (!trimmed) {
    const plain = toVisiblePlainText(clean);
    if (plain.length <= maxVisibleLen) return plain;
    return `${plain.slice(0, maxVisibleLen - 1).trimEnd()}…`;
  }
  return trimmed.endsWith('…') ? trimmed : `${trimmed}…`;
}

function truncateChunk(src: string, budget: number): { result: string; used: number; truncated: boolean } {
  let out = '';
  let used = 0;
  let i = 0;

  while (i < src.length && used < budget) {
    // 1. Inline widget {{...}} — atomic
    if (src[i] === '{' && src[i + 1] === '{') {
      const close = findMatchingDoubleBraceClose(src, i);
      if (close > i + 2) {
        const token = src.slice(i, close + 2);
        const visLen = toVisiblePlainText(token).length;
        if (used + visLen <= budget || used === 0) {
          out += token;
          used += visLen;
          i = close + 2;
          continue;
        }
        return { result: out.trimEnd(), used, truncated: true };
      }
    }

    // 2. Bracket marker [[tag:body]]
    if (src[i] === '[' && src[i + 1] === '[') {
      const close = findMatchingDoubleBracketClose(src, i);
      if (close > i + 2) {
        const token = src.slice(i, close + 2);
        const inner = src.slice(i + 2, close);
        const colonIdx = inner.indexOf(':');
        const visLen = toVisiblePlainText(token).length;
        if (used + visLen <= budget || used === 0) {
          out += token;
          used += visLen;
          i = close + 2;
          continue;
        }
        if (colonIdx > 0) {
          const tag = inner.slice(0, colonIdx).trim().toLowerCase();
          const body = inner.slice(colonIdx + 1);
          const rem = budget - used;
          if (WRAPPER_TAGS_ALLOWED_TRUNCATE.has(tag) && rem >= 12) {
            const innerRes = truncateChunk(body, rem);
            if (innerRes.result.trim()) {
              out += `[[${tag}:${innerRes.result.trimEnd()}…]]`;
              used += innerRes.used;
              return { result: out, used, truncated: true };
            }
          }
        }
        return { result: out.trimEnd(), used, truncated: true };
      }
    }

    // 3. Math $$...$$ or $...$ — atomic
    if (src[i] === '$' && (i === 0 || src[i - 1] !== '\\')) {
      const isDisplay = src[i + 1] === '$';
      let close = -1;
      if (isDisplay) {
        close = src.indexOf('$$', i + 2);
        if (close > i + 2) close += 2;
      } else if (src[i + 1] && !/\s/.test(src[i + 1])) {
        let p = i + 1;
        while (p < src.length) {
          if (src[p] === '\\') {
            p += 2;
            continue;
          }
          if (src[p] === '$' && src[p + 1] !== '$') {
            close = p + 1;
            break;
          }
          p++;
        }
      }
      if (close > i) {
        const token = src.slice(i, close);
        const visLen = token.length;
        if (used + visLen <= budget || used === 0) {
          out += token;
          used += visLen;
          i = close;
          continue;
        }
        return { result: out.trimEnd(), used, truncated: true };
      }
    }

    // 4. Bold **...**
    if (src[i] === '*' && src[i + 1] === '*') {
      const close = src.indexOf('**', i + 2);
      if (close > i + 2) {
        const inner = src.slice(i + 2, close);
        const visLen = toVisiblePlainText(inner).length;
        if (used + visLen <= budget || used === 0) {
          out += src.slice(i, close + 2);
          used += visLen;
          i = close + 2;
          continue;
        }
        const rem = budget - used;
        if (rem >= 8) {
          const innerRes = truncateChunk(inner, rem);
          if (innerRes.result.trim()) {
            out += `**${innerRes.result.trimEnd()}**`;
            used += innerRes.used;
          }
        }
        return { result: out.trimEnd(), used, truncated: true };
      }
    }

    // 5. Italic *...* or Code `...`
    if (src[i] === '`') {
      const close = src.indexOf('`', i + 1);
      if (close > i + 1) {
        const token = src.slice(i, close + 1);
        const visLen = close - i - 1;
        if (used + visLen <= budget || used === 0) {
          out += token;
          used += visLen;
          i = close + 1;
          continue;
        }
        return { result: out.trimEnd(), used, truncated: true };
      }
    }

    // Plain character
    const ch = src[i] === '\n' ? ' ' : src[i];
    out += ch;
    if (!(ch === ' ' && out.endsWith('  '))) {
      used++;
    }
    i++;
  }

  return {
    result: out.trimEnd(),
    used,
    truncated: i < src.length,
  };
}

export function extractFirstCompletedRichSentence(raw: unknown, maxLen: number = 140): string {
  const cleaned = preserveRichTextForCard(raw);
  if (!cleaned) return '';
  const sentences = splitRichSentences(cleaned);
  if (sentences.length === 0) return truncateRichTextSafely(cleaned, maxLen);
  const first = sentences[0];
  if (toVisiblePlainText(first).length <= maxLen) return first;
  return truncateRichTextSafely(first, maxLen);
}

export function limitToRichThesisBudget(
  raw: unknown,
  maxLen: number = 150,
  maxSentences: number = 2
): string {
  const cleaned = preserveRichTextForCard(raw);
  if (!cleaned) return '';
  const sentences = splitRichSentences(cleaned);
  if (sentences.length <= maxSentences && toVisiblePlainText(cleaned).length <= maxLen) {
    return cleaned;
  }
  const picked: string[] = [];
  for (const s of sentences.slice(0, maxSentences)) {
    const candidate = [...picked, s].join(' ').trim();
    if (toVisiblePlainText(candidate).length <= maxLen || picked.length === 0) {
      picked.push(s);
    } else {
      break;
    }
  }
  return truncateRichTextSafely(picked.join(' ') || cleaned, maxLen);
}

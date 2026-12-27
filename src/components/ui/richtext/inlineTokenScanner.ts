import { TextShorthandParser } from '../../../core/ingestion/text-shorthand-parser';
import {
  formatLatexToPlainText,
  normalizeEscapedNewlines,
} from '../../../core/utils/formatMathAndNewlines';
import {
  findMatchingDoubleBracketClose,
  isLikelyMathMatrix,
  isTechnicalBracketTag,
} from '../../../core/utils/doubleBracketMarkup';

export { findMatchingDoubleBracketClose };

export type InlineToken =
  | { kind: 'text'; value: string }
  | { kind: 'code'; value: string }
  | { kind: 'bold'; value: string }
  | { kind: 'italic'; value: string }
  | { kind: 'syntax'; role: 'subj' | 'pred' | 'attr' | 'obj' | 'adv'; value: string }
  | { kind: 'morpheme'; parts: Array<{ partKind: string; text: string }> }
  | { kind: 'ortho'; value: string }
  | { kind: 'callout'; role: 'quote' | 'thesis' | 'warn'; value: string }
  | { kind: 'math'; displayMode: boolean; value: string }
  | { kind: 'widget'; widgetType: string; rawArgs: string };

/**
 * Finds the matching closing `}}` starting after an opening `{{` at `openIdx`,
 * respecting quoted strings and nested `{{...}}` pairs.
 */
export function findMatchingDoubleBraceClose(line: string, openIdx: number): number {
  let depth = 1;
  let quote: '"' | "'" | null = null;
  let i = openIdx + 2;

  while (i < line.length - 1) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\' && i + 1 < line.length) {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      i++;
      continue;
    }
    if (ch === '{' && line[i + 1] === '{') {
      depth++;
      i += 2;
      continue;
    }
    if (ch === '}' && line[i + 1] === '}') {
      depth--;
      if (depth === 0) return i;
      i += 2;
      continue;
    }
    i++;
  }
  return -1;
}


export function sanitizeProseSegment(rawProse: string): string {
  // 0. Shield inline backtick code spans BEFORE normalizing `\n`/`/n` so code examples keep literal escapes
  const codeSpans: string[] = [];
  const rawWithShieldedCode = rawProse.replace(/`[^`]+`/g, (m) => `\uE002${codeSpans.push(m) - 1}\uE003`);

  // 0b. Normalize literal `\n`, `\r\n`, `\t`, and standalone `/n` markers in prose (never runs on code blocks)
  const normalized = normalizeEscapedNewlines(rawWithShieldedCode);

  // 1. Convert accidental inline HTML tags in prose (never runs on fenced code blocks)
  const htmlCleaned = normalized
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:p|div|li|ul|ol|blockquote|section|article)\b[^>]*>/gi, '\n')
    .replace(/<(?:strong|b)\b[^>]*>/gi, '**')
    .replace(/<\/(?:strong|b)>/gi, '**')
    .replace(/<(?:em|i)\b[^>]*>/gi, '*')
    .replace(/<\/(?:em|i)>/gi, '*')
    .replace(/<code\b[^>]*>/gi, '`')
    .replace(/<\/code>/gi, '`')
    .replace(/<\/?[a-zA-Z][a-zA-Z0-9:-]*(?:\s+[^<>]*)?\/?>/g, '');

  // 2. Drop stray technical YAML metadata lines and unwrap YAML prose field prefixes
  const lines = htmlCleaned.split(/\r?\n/);
  const cleanedLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (cleanedLines.length > 0 && cleanedLines[cleanedLines.length - 1] !== '') {
        cleanedLines.push('');
      }
      continue;
    }
    if (TextShorthandParser.isTechnicalMetadataLine(trimmed)) {
      continue;
    }
    const unwrapped = TextShorthandParser.unwrapYamlProseLine(trimmed);
    const candidate = unwrapped.text.trim();
    if (!candidate || TextShorthandParser.isTechnicalMetadataLine(candidate)) {
      continue;
    }
    cleanedLines.push(candidate);
  }

  const joined = cleanedLines.join('\n').trim();
  const restoreCode = (s: string) =>
    s.replace(/\uE002(\d+)\uE003/g, (_m, idx: string) => codeSpans[Number(idx)] || '');

  // 3. Clean stray raw LaTeX commands written in prose without `$...$` delimiters
  //    while leaving `$...$`, `$$...$$`, inline code `` `...` ``, and `{{widget:...}}` untouched.
  const STRAY_LATEX_RE =
    /\\(?:d?frac|tfrac|sqrt|binom|cdot|times|div|pm|leq|le|geq|ge|neq|ne|approx|rho|alpha|beta|gamma|delta|Delta|pi|theta|mu|sigma|omega|Omega|infty|degree|circ|text|mathrm|left|right|to|rightarrow|xrightarrow|xleftarrow|Rightarrow|Leftarrow|leftarrow|leftrightarrow|Leftrightarrow|rightleftharpoons|angle|perp|parallel)\b/;
  if (!STRAY_LATEX_RE.test(joined)) return restoreCode(joined);

  const protectedSpans: string[] = [];
  const stash = (m: string) => `\uE000${protectedSpans.push(m) - 1}\uE001`;
  const shielded = joined
    .replace(/\$\$[\s\S]+?\$\$/g, stash)
    .replace(/\$[^$\n]+?\$/g, stash)
    .replace(/\{\{(?:[^{}]|\{\{[^{}]*\}\})*\}\}/g, stash);

  const cleanedProse = STRAY_LATEX_RE.test(shielded)
    ? formatLatexToPlainText(shielded)
    : shielded;

  return restoreCode(
    cleanedProse.replace(/\uE000(\d+)\uE001/g, (_m, idx: string) => protectedSpans[Number(idx)] || '')
  );
}

/**
 * Single-pass balanced scanner that never re-scans already matched spans.
 */
export function scanInlineTokens(line: string, depth = 0): InlineToken[] {
  const tokens: InlineToken[] = [];
  let i = 0;
  let plainStart = 0;

  const flushPlain = (endIdx: number) => {
    if (endIdx > plainStart) {
      tokens.push({ kind: 'text', value: line.slice(plainStart, endIdx) });
    }
  };

  while (i < line.length) {
    // 1. Inline code: `...`
    if (line[i] === '`') {
      const close = line.indexOf('`', i + 1);
      if (close > i + 1) {
        flushPlain(i);
        tokens.push({ kind: 'code', value: line.slice(i + 1, close) });
        i = close + 1;
        plainStart = i;
        continue;
      }
    }

    // 2. Bold: **...**
    if (line[i] === '*' && line[i + 1] === '*') {
      const close = line.indexOf('**', i + 2);
      if (close > i + 2) {
        flushPlain(i);
        tokens.push({ kind: 'bold', value: line.slice(i + 2, close) });
        i = close + 2;
        plainStart = i;
        continue;
      }
    }

    // 2a. Math blocks: $$...$$ and inline math: $...$
    if (line[i] === '$' && (i === 0 || line[i - 1] !== '\\')) {
      if (line[i + 1] === '$') {
        const close = line.indexOf('$$', i + 2);
        if (close > i + 2) {
          const expr = line.slice(i + 2, close).trim();
          if (expr) {
            flushPlain(i);
            tokens.push({ kind: 'math', displayMode: true, value: expr });
            i = close + 2;
            plainStart = i;
            continue;
          }
        }
      } else if (line[i + 1] && !/\s/.test(line[i + 1])) {
        let close = i + 1;
        let foundClose = -1;
        while (close < line.length) {
          if (line[close] === '\\') {
            close += 2;
            continue;
          }
          if (line[close] === '$' && line[close + 1] !== '$') {
            if (close > i + 1 && !/\s/.test(line[close - 1])) {
              foundClose = close;
              break;
            }
          }
          close++;
        }
        if (foundClose > i + 1) {
          const expr = line.slice(i + 1, foundClose);
          const startsWithCurrencyNumber = /^\d/.test(expr) && !/[\\^_=<>+\-*/(){}]/.test(expr);
          if (!startsWithCurrencyNumber) {
            flushPlain(i);
            tokens.push({ kind: 'math', displayMode: false, value: expr });
            i = foundClose + 1;
            plainStart = i;
            continue;
          }
        }
      }
    }

    // 2b. Italic: *...* (avoid math multiplication like `a * b`)
    if (line[i] === '*' && line[i + 1] !== '*' && line[i + 1] && !/\s/.test(line[i + 1])) {
      let close = i + 1;
      let foundClose = -1;
      while (close < line.length) {
        if (line[close] === '*' && line[close + 1] !== '*') {
          if (close > i + 1 && !/\s/.test(line[close - 1])) {
            foundClose = close;
            break;
          }
        }
        close++;
      }
      if (foundClose > i + 1) {
        flushPlain(i);
        tokens.push({ kind: 'italic', value: line.slice(i + 1, foundClose) });
        i = foundClose + 1;
        plainStart = i;
        continue;
      }
    }

    // 3. Bracket markers: [[tag:content]]
    if (line[i] === '[' && line[i + 1] === '[') {
      const close = findMatchingDoubleBracketClose(line, i);
      if (close > i + 2) {
        const inner = line.slice(i + 2, close);

        // Preserve mathematical matrices/arrays such as `det([[3, 2], [4, 5]])`
        if (isLikelyMathMatrix(inner)) {
          flushPlain(i);
          tokens.push({ kind: 'text', value: `[[${inner}]]` });
          i = close + 2;
          plainStart = i;
          continue;
        }

        const colonIdx = inner.indexOf(':');
        if (colonIdx > 0) {
          const tag = inner.slice(0, colonIdx).trim().toLowerCase();
          const body = inner.slice(colonIdx + 1);

          // Drop internal/technical metadata tags completely so they never reach the lesson UI
          if (isTechnicalBracketTag(tag)) {
            flushPlain(i);
            i = close + 2;
            plainStart = i;
            continue;
          }

          if (tag === 'subj' || tag === 'pred' || tag === 'attr' || tag === 'obj' || tag === 'adv') {
            flushPlain(i);
            tokens.push({ kind: 'syntax', role: tag, value: body });
            i = close + 2;
            plainStart = i;
            continue;
          }

          if (tag === 'ortho' || tag === 'key_term' || tag === 'term' || tag === 'highlight') {
            flushPlain(i);
            tokens.push({ kind: 'ortho', value: body });
            i = close + 2;
            plainStart = i;
            continue;
          }

          if (
            tag === 'quote' ||
            tag === 'citation' ||
            tag === 'cite' ||
            tag === 'thesis' ||
            tag === 'note' ||
            tag === 'important' ||
            tag === 'fact' ||
            tag === 'rule' ||
            tag === 'tip' ||
            tag === 'law_warn' ||
            tag === 'warn' ||
            tag === 'warning' ||
            tag === 'attention' ||
            tag === 'hint'
          ) {
            flushPlain(i);
            const role: 'quote' | 'thesis' | 'warn' =
              tag === 'quote' || tag === 'citation' || tag === 'cite'
                ? 'quote'
                : tag === 'law_warn' || tag === 'warn' || tag === 'warning' || tag === 'attention' || tag === 'hint'
                ? 'warn'
                : 'thesis';
            tokens.push({ kind: 'callout', role, value: body });
            i = close + 2;
            plainStart = i;
            continue;
          }

          if (tag === 'morpheme') {
            // Supports both `[[morpheme:prefix:при|root:ліс|ending:а]]` and `[[morpheme:при-клад-н-ий]]`
            const rawChunks = body.includes('|')
              ? body.split('|').filter(Boolean)
              : body.split('-').filter(Boolean);
            const parts = rawChunks.map((chunk) => {
              const cIdx = chunk.indexOf(':');
              if (cIdx > 0) {
                return {
                  partKind: chunk.slice(0, cIdx).trim().toLowerCase(),
                  text: chunk.slice(cIdx + 1),
                };
              }
              return { partKind: 'root', text: chunk };
            });
            flushPlain(i);
            tokens.push({ kind: 'morpheme', parts });
            i = close + 2;
            plainStart = i;
            continue;
          }

          // Unknown [[tag:body]] -> unwrap body cleanly (recursively if nested `[[...]]` exist)
          const trimmedBody = body.trim();
          const isTagLike =
            /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tag) ||
            /^(підказка|увага|теза|правило|порада|цитата|факт|нотатка|приклад|примітка)$/i.test(tag);
          const payload = isTagLike ? trimmedBody : inner.trim();
          flushPlain(i);
          if (payload) {
            if (depth < 3 && (payload.includes('[[') || payload.includes('{{'))) {
              tokens.push(...scanInlineTokens(payload, depth + 1));
            } else {
              tokens.push({ kind: 'text', value: payload });
            }
          }
          i = close + 2;
          plainStart = i;
          continue;
        }

        // Unknown [[plain]] -> unwrap brackets cleanly (recursively if nested `[[...]]` exist)
        const trimmedInner = inner.trim();
        flushPlain(i);
        if (trimmedInner) {
          if (depth < 3 && (trimmedInner.includes('[[') || trimmedInner.includes('{{'))) {
            tokens.push(...scanInlineTokens(trimmedInner, depth + 1));
          } else {
            tokens.push({ kind: 'text', value: trimmedInner });
          }
        }
        i = close + 2;
        plainStart = i;
        continue;
      }

      // Recover gracefully from truncated/unclosed `[[tag:body` at end of line
      const unclosedTechMatch = line
        .slice(i + 2)
        .match(/^(meta|metadata|internal|debug|ai_note|ai|author_note|system_note|system|prompt_note|dev_note|todo|fixme|comment|hidden|raw_note|internal_note|editorial_note|tech_note|службове|технічне|примітка_автора|нотатка_ші):/i);
      if (unclosedTechMatch) {
        flushPlain(i);
        i = line.length;
        plainStart = i;
        continue;
      }

      const unclosedMatch = line
        .slice(i + 2)
        .match(
          /^(subj|pred|attr|obj|adv|ortho|key_term|term|highlight|quote|citation|cite|thesis|note|important|fact|rule|tip|law_warn|warn|warning|attention|hint):([\s\S]*)$/i
        );
      if (unclosedMatch) {
        const tag = unclosedMatch[1].toLowerCase();
        const body = unclosedMatch[2].trimStart();
        flushPlain(i);
        if (tag === 'subj' || tag === 'pred' || tag === 'attr' || tag === 'obj' || tag === 'adv') {
          tokens.push({ kind: 'syntax', role: tag, value: body });
        } else if (tag === 'ortho' || tag === 'key_term' || tag === 'term' || tag === 'highlight') {
          tokens.push({ kind: 'ortho', value: body });
        } else {
          const role: 'quote' | 'thesis' | 'warn' =
            tag === 'quote' || tag === 'citation' || tag === 'cite'
              ? 'quote'
              : tag === 'law_warn' || tag === 'warn' || tag === 'warning' || tag === 'attention' || tag === 'hint'
              ? 'warn'
              : 'thesis';
          tokens.push({ kind: 'callout', role, value: body });
        }
        i = line.length;
        plainStart = i;
        continue;
      }

      // If `[[` is unclosed and immediately precedes prose letters (e.g., `[[Матеріал [[ortho:слово]]`),
      // strip the orphaned opening `[[` so it never leaks into rendered text.
      if (/^[\p{L}]/u.test(line.slice(i + 2))) {
        flushPlain(i);
        i += 2;
        plainStart = i;
        continue;
      }
    }

    // 4. Widget / template tags: {{type:args}} or {{type}}
    if (line[i] === '{' && line[i + 1] === '{') {
      const close = findMatchingDoubleBraceClose(line, i);
      if (close > i + 2) {
        const inner = line.slice(i + 2, close).trim();
        const colonIdx = inner.indexOf(':');
        const widgetType = (colonIdx > 0 ? inner.slice(0, colonIdx) : inner).trim();
        const rawArgs = colonIdx > 0 ? inner.slice(colonIdx + 1).trim() : '';
        if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(widgetType)) {
          flushPlain(i);
          tokens.push({ kind: 'widget', widgetType, rawArgs });
          i = close + 2;
          plainStart = i;
          continue;
        }
      }
    }

    i++;
  }

  flushPlain(line.length);
  return tokens;
}

export function normalizeReadableText(input: unknown): string {
  if (input === undefined || input === null) return '';
  if (typeof input === 'string') return input;
  if (typeof input === 'number' || typeof input === 'boolean') return String(input);
  if (Array.isArray(input)) {
    return input.map((item) => normalizeReadableText(item)).filter(Boolean).join('\n');
  }
  if (typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    const preferred =
      obj.text ??
      obj.content ??
      obj.body ??
      obj.description ??
      obj.summary ??
      obj.ruleSummary ??
      obj.contentSummary ??
      obj.explanation;
    if (preferred !== undefined) {
      return normalizeReadableText(preferred);
    }
    return Object.values(obj)
      .map((v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : ''))
      .filter(Boolean)
      .join('\n');
  }
  return String(input);
}

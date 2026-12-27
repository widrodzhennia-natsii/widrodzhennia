/**
 * Shared balanced parser and sanitizer for inline `[[...]]` educational markers.
 * Handles nested `[[outer: ... [[inner: ...]] ...]]`, single-bracket orthography hints
 * like `[[ortho:з[е/и]лений]]` / `[[ortho:word [e]]]`, technical metadata suppression,
 * and preservation of genuine math/array matrices such as `det([[3, 2], [4, 5]])`.
 */

export const TECHNICAL_BRACKET_TAGS = new Set([
  'meta',
  'metadata',
  'internal',
  'debug',
  'ai_note',
  'ai',
  'author_note',
  'system_note',
  'system',
  'prompt_note',
  'dev_note',
  'todo',
  'fixme',
  'comment',
  'hidden',
  'raw_note',
  'internal_note',
  'editorial_note',
  'tech_note',
  'службове',
  'технічне',
  'примітка_автора',
  'нотатка_ші',
]);

const KNOWN_ORPHAN_PREFIX_RE =
  /\[\[(?:subj|pred|attr|obj|adv|ortho|key_term|term|highlight|quote|citation|cite|thesis|note|important|fact|rule|tip|law_warn|warn|warning|attention|hint|morpheme|morpheme_parts|morpheme_word|gap|cause|evidence|fine_print|meta|metadata|internal|debug|ai_note|author_note|system_note|prompt_note|dev_note|todo|fixme|comment|hidden|raw_note|internal_note|editorial_note|tech_note|службове|технічне|примітка_автора|нотатка_ші):/gi;

const KNOWN_CYRILLIC_UNWRAP_TAGS = new Set([
  'підказка',
  'увага',
  'теза',
  'правило',
  'порада',
  'цитата',
  'факт',
  'нотатка',
  'приклад',
  'примітка',
]);

export function isTechnicalBracketTag(tag: string): boolean {
  return TECHNICAL_BRACKET_TAGS.has(tag.trim().toLowerCase());
}

/**
 * Detects 2D matrix/array literals like `[[3, 2], [4, 5]]` or `[[a, b], [c, d]]`
 * (where `inner` is `3, 2], [4, 5`) so math expressions are never stripped.
 */
export function isLikelyMathMatrix(inner: string): boolean {
  const trimmed = inner.trim();
  if (!trimmed || trimmed.includes(':')) return false;
  // 2D matrix rows: `3, 2], [4, 5` or `a, b], [c, d`
  if (/^[^\s[\]:]+(?:\s*,\s*[^\s[\]:]+)*\s*\]\s*,\s*\[/.test(trimmed)) {
    return true;
  }
  // Pure numeric / math punctuation vector: `[[1, 2, 3]]` or `[[0]]`
  if (/^[\d\s.,+\-*/^();]+$/.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Finds the matching closing `]]` for an opening `[[` at `openIdx`,
 * tracking both nested `[[...]]` pairs (`doubleDepth`) and inner single `[...]`
 * pairs (`singleDepth`) like `[[ortho:з[е/и]лений]]` or `[[ortho:word [e]]]`.
 */
export function findMatchingDoubleBracketClose(line: string, openIdx: number): number {
  let i = openIdx + 2;
  let doubleDepth = 1;
  let singleDepth = 0;

  while (i < line.length - 1) {
    const ch = line[i];

    // Nested opening `[[`
    if (ch === '[' && line[i + 1] === '[') {
      doubleDepth++;
      i += 2;
      continue;
    }

    // Closing `]]`
    if (ch === ']' && line[i + 1] === ']') {
      // e.g. `[[ortho:word [e]]]` -> consume single `]` first, then `]]` closes outer tag
      if (singleDepth > 0 && line[i + 2] === ']') {
        singleDepth--;
        i++;
        continue;
      }
      if (doubleDepth > 1) {
        doubleDepth--;
        i += 2;
        continue;
      }
      return i;
    }

    if (ch === '[') {
      singleDepth++;
    } else if (ch === ']' && singleDepth > 0) {
      singleDepth--;
    }
    i++;
  }

  return -1;
}

export function formatMorphemeBodyToPlain(body: string): string {
  if (body.includes('|')) {
    return body
      .split('|')
      .map((part) => {
        const idx = part.indexOf(':');
        return idx > 0 ? part.slice(idx + 1) : part;
      })
      .join('');
  }
  return body.replace(/-/g, '').trim();
}

function splitBracketTagPrefix(inner: string): { tag: string; body: string } | null {
  const colonIdx = inner.indexOf(':');
  if (colonIdx <= 0) return null;
  const candidateTag = inner.slice(0, colonIdx).trim();
  const body = inner.slice(colonIdx + 1);
  if (
    /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(candidateTag) ||
    TECHNICAL_BRACKET_TAGS.has(candidateTag.toLowerCase()) ||
    KNOWN_CYRILLIC_UNWRAP_TAGS.has(candidateTag.toLowerCase())
  ) {
    return { tag: candidateTag.toLowerCase(), body };
  }
  return null;
}

/**
 * Recursively unwraps `[[...]]` markers (including nested tags) into clean readable text,
 * drops purely technical metadata tags, and preserves math matrices like `det([[3, 2], [4, 5]])`.
 */
export function unwrapDoubleBracketMarkup(input: string, depth = 0): string {
  if (!input || !input.includes('[[') && !input.includes(']]')) return input;
  if (depth > 6) return input.replace(/\[\[|\]\]/g, '');

  let out = '';
  let i = 0;
  const protectedMatrices: string[] = [];

  while (i < input.length) {
    if (input[i] === '[' && input[i + 1] === '[') {
      const close = findMatchingDoubleBracketClose(input, i);
      if (close > i + 2) {
        const inner = input.slice(i + 2, close);
        if (isLikelyMathMatrix(inner)) {
          const placeholder = `\uE020${protectedMatrices.push(`[[${inner}]]`) - 1}\uE021`;
          out += placeholder;
          i = close + 2;
          continue;
        }

        const tagged = splitBracketTagPrefix(inner);
        if (tagged) {
          if (isTechnicalBracketTag(tagged.tag)) {
            i = close + 2;
            continue;
          }
          const cleanBody = unwrapDoubleBracketMarkup(tagged.body, depth + 1);
          if (
            tagged.tag === 'morpheme' ||
            tagged.tag === 'morpheme_parts' ||
            tagged.tag === 'morpheme_word'
          ) {
            out += formatMorphemeBodyToPlain(cleanBody);
          } else {
            out += cleanBody.trim();
          }
        } else {
          out += unwrapDoubleBracketMarkup(inner, depth + 1).trim();
        }
        i = close + 2;
        continue;
      }

      // Unclosed `[[tag:body` recovery: drop technical notes, unwrap known tags
      const rest = input.slice(i + 2);
      const unclosedMatch = rest.match(
        /^([a-zA-Z_][a-zA-Z0-9_]*|службове|технічне|примітка_автора|нотатка_ші|підказка|увага|теза|правило|порада|цитата|факт|нотатка):([\s\S]*)$/i
      );
      if (unclosedMatch) {
        const tag = unclosedMatch[1].toLowerCase();
        if (isTechnicalBracketTag(tag)) {
          break;
        }
        out += unwrapDoubleBracketMarkup(unclosedMatch[2].trimStart(), depth + 1);
        break;
      }

      // Unclosed plain `[[...` — drop opening `[[` so it doesn't leak
      i += 2;
      continue;
    }

    out += input[i];
    i++;
  }

  // Clean stray orphaned prefixes / brackets outside protected math matrices
  out = out.replace(KNOWN_ORPHAN_PREFIX_RE, '');
  out = out.replace(/\[\[|\]\]/g, '');

  // Restore protected math matrices
  if (protectedMatrices.length > 0) {
    out = out.replace(/\uE020(\d+)\uE021/g, (_m, idx: string) => protectedMatrices[Number(idx)] || '');
  }

  return out;
}

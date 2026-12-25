import {
  findMatchingDoubleBraceClose,
  findMatchingDoubleBracketClose,
} from '../../../components/ui/richtext/inlineTokenScanner';
import { REGISTERED_WIDGET_TYPES } from '../../../components/widgets/WidgetRegistry';

export type RichSegment =
  | {
      id: string;
      kind: 'text';
      raw: string;
    }
  | {
      id: string;
      kind: 'widget';
      raw: string;
      widgetType: string;
      rawArgs: string;
    }
  | {
      id: string;
      kind: 'math';
      raw: string;
      displayMode: boolean;
      latex: string;
    }
  | {
      id: string;
      kind: 'bracket_tag';
      raw: string;
      tag: string;
      body: string;
    };

const KNOWN_WIDGET_OR_REACTIVE = new Set<string>([
  ...REGISTERED_WIDGET_TYPES,
  'tangle',
  'scope_var',
  'scope_expr',
  'calc',
]);

export const BRACKET_ROLE_LABELS: Record<string, { icon: string; label: string }> = {
  gap: { icon: '🧩', label: 'Пропуск у тексті' },
  ortho: { icon: '🔍', label: 'Орфограма' },
  key_term: { icon: '◆', label: 'Ключовий термін' },
  term: { icon: '◆', label: 'Термін' },
  highlight: { icon: '✨', label: 'Виділення' },
  morpheme: { icon: '🔤', label: 'Морфеми (візуально)' },
  morpheme_parts: { icon: '🔤', label: 'Морфеми (інтерактив)' },
  morpheme_word: { icon: '🔤', label: 'Морфеми (інтерактив)' },
  subj: { icon: '───', label: 'Підмет' },
  pred: { icon: '═══', label: 'Присудок' },
  attr: { icon: '〰', label: 'Означення' },
  obj: { icon: '- - -', label: 'Додаток' },
  adv: { icon: '─·─·', label: 'Обставина' },
  quote: { icon: '❝', label: 'Цитата' },
  citation: { icon: '❝', label: 'Цитата' },
  cite: { icon: '❝', label: 'Цитата' },
  thesis: { icon: '📌', label: 'Головна теза' },
  note: { icon: '📌', label: 'Примітка' },
  important: { icon: '📌', label: 'Важливо' },
  fact: { icon: '◈', label: 'Факт' },
  rule: { icon: '⚖️', label: 'Правило' },
  tip: { icon: '💡', label: 'Порада' },
  law_warn: { icon: '⚠️', label: 'Виняток / Увага' },
  warn: { icon: '⚠️', label: 'Застереження' },
  warning: { icon: '⚠️', label: 'Попередження' },
  attention: { icon: '⚠️', label: 'Увага' },
  hint: { icon: '💡', label: 'Підказка' },
  evidence: { icon: '📌', label: 'Аргумент / Доказ' },
  fine_print: { icon: '⚠️', label: 'Прихована умова / Пастка' },
  cause: { icon: '→', label: 'Причина / Наслідок' },
};

/**
 * Splits a rich field string into structured editable segments (plain text,
 * inline widgets/reactive values, LaTeX math, and bracket semantic/cloze tags)
 * with 100% lossless round-trip serialization.
 */
export function decomposeRichText(input: string): RichSegment[] {
  const source = typeof input === 'string' ? input : '';
  if (!source) return [{ id: 'seg_0', kind: 'text', raw: '' }];

  const segments: RichSegment[] = [];
  let i = 0;
  let plainStart = 0;
  let seq = 0;

  const nextId = () => `seg_${seq++}`;

  const flushPlain = (endIdx: number) => {
    if (endIdx > plainStart) {
      const chunk = source.slice(plainStart, endIdx);
      const prev = segments[segments.length - 1];
      if (prev && prev.kind === 'text') {
        prev.raw += chunk;
      } else {
        segments.push({ id: nextId(), kind: 'text', raw: chunk });
      }
    }
  };

  while (i < source.length) {
    // Skip fenced code blocks ```...``` verbatim as text
    if (source[i] === '`' && source.slice(i, i + 3) === '```') {
      const closeFence = source.indexOf('```', i + 3);
      if (closeFence !== -1) {
        i = closeFence + 3;
        continue;
      }
    }

    // Skip inline code `...` verbatim as text
    if (source[i] === '`') {
      const closeTick = source.indexOf('`', i + 1);
      if (closeTick > i + 1 && !source.slice(i + 1, closeTick).includes('\n')) {
        i = closeTick + 1;
        continue;
      }
    }

    // Math: $$...$$ or $...$
    if (source[i] === '$' && (i === 0 || source[i - 1] !== '\\')) {
      if (source[i + 1] === '$') {
        const close = source.indexOf('$$', i + 2);
        if (close > i + 2) {
          const expr = source.slice(i + 2, close);
          if (expr.trim()) {
            flushPlain(i);
            segments.push({
              id: nextId(),
              kind: 'math',
              raw: source.slice(i, close + 2),
              displayMode: true,
              latex: expr.trim(),
            });
            i = close + 2;
            plainStart = i;
            continue;
          }
        }
      } else if (source[i + 1] && !/\s/.test(source[i + 1])) {
        let close = i + 1;
        let foundClose = -1;
        while (close < source.length) {
          if (source[close] === '\n') break;
          if (source[close] === '\\') {
            close += 2;
            continue;
          }
          if (source[close] === '$' && source[close + 1] !== '$') {
            if (close > i + 1 && !/\s/.test(source[close - 1])) {
              foundClose = close;
              break;
            }
          }
          close++;
        }
        if (foundClose > i + 1) {
          const expr = source.slice(i + 1, foundClose);
          const startsWithCurrencyNumber =
            /^\d/.test(expr) && !/[\\^_=<>+\-*/(){}]/.test(expr);
          if (!startsWithCurrencyNumber) {
            flushPlain(i);
            segments.push({
              id: nextId(),
              kind: 'math',
              raw: source.slice(i, foundClose + 1),
              displayMode: false,
              latex: expr,
            });
            i = foundClose + 1;
            plainStart = i;
            continue;
          }
        }
      }
    }

    // Bracket markers: [[tag:body]]
    if (source[i] === '[' && source[i + 1] === '[') {
      const close = findMatchingDoubleBracketClose(source, i);
      if (close > i + 2) {
        const inner = source.slice(i + 2, close);
        const colonIdx = inner.indexOf(':');
        if (colonIdx > 0) {
          const tag = inner.slice(0, colonIdx).trim().toLowerCase();
          const body = inner.slice(colonIdx + 1);
          if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tag)) {
            flushPlain(i);
            segments.push({
              id: nextId(),
              kind: 'bracket_tag',
              raw: source.slice(i, close + 2),
              tag,
              body,
            });
            i = close + 2;
            plainStart = i;
            continue;
          }
        }
      }
    }

    // Widget / reactive expression tags: {{type:args}} or known {{type}}
    if (source[i] === '{' && source[i + 1] === '{') {
      const close = findMatchingDoubleBraceClose(source, i);
      if (close > i + 2) {
        const inner = source.slice(i + 2, close).trim();
        const colonIdx = inner.indexOf(':');
        const widgetType = (colonIdx > 0 ? inner.slice(0, colonIdx) : inner).trim();
        const rawArgs = colonIdx > 0 ? inner.slice(colonIdx + 1).trim() : '';
        if (
          /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(widgetType) &&
          (colonIdx > 0 || KNOWN_WIDGET_OR_REACTIVE.has(widgetType))
        ) {
          flushPlain(i);
          segments.push({
            id: nextId(),
            kind: 'widget',
            raw: source.slice(i, close + 2),
            widgetType,
            rawArgs,
          });
          i = close + 2;
          plainStart = i;
          continue;
        }
      }
    }

    i++;
  }

  flushPlain(source.length);
  return segments.length > 0 ? segments : [{ id: 'seg_0', kind: 'text', raw: '' }];
}

/**
 * Lossless serialization back into a rich-text string.
 */
export function serializeRichSegments(segments: RichSegment[]): string {
  return segments.map((s) => s.raw).join('');
}

export function formatWidgetArgValue(val: string | number | boolean): string {
  if (typeof val === 'number') return String(val);
  if (typeof val === 'boolean') return val ? '1' : '0';
  const trimmed = String(val);
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return trimmed;
  const safe = trimmed.replace(/"/g, "'").replace(/\r?\n/g, '|');
  return `"${safe}"`;
}

export function formatWidgetTag(
  widgetType: string,
  orderedEntries: Array<[string, string | number | boolean | undefined]>
): string {
  const parts: string[] = [];
  for (const [key, value] of orderedEntries) {
    if (value === undefined) continue;
    if (typeof value === 'string' && value === '') continue;
    parts.push(`${key}=${formatWidgetArgValue(value)}`);
  }
  return parts.length > 0 ? `{{${widgetType}:${parts.join(';')}}}` : `{{${widgetType}}}`;
}

export function formatBracketTag(tag: string, body: string): string {
  return `[[${tag.trim().toLowerCase()}:${body}]]`;
}

export function formatMathTag(latex: string, displayMode: boolean): string {
  const clean = latex.trim();
  return displayMode ? `$$${clean}$$` : `$${clean}$`;
}

export function describeBracketSegment(tag: string, body: string): {
  icon: string;
  title: string;
  summary: string;
} {
  const meta = BRACKET_ROLE_LABELS[tag] || { icon: '🏷️', label: `Позначка (${tag})` };
  if (tag === 'morpheme' || tag === 'morpheme_parts' || tag === 'morpheme_word') {
    const word = body
      .split(/[|-]/)
      .map((c) => {
        const idx = c.indexOf(':');
        return idx >= 0 ? c.slice(idx + 1) : c;
      })
      .join('');
    return {
      icon: meta.icon,
      title: meta.label,
      summary: word || body,
    };
  }
  const compact = body.length > 44 ? `${body.slice(0, 41)}…` : body;
  return {
    icon: meta.icon,
    title: meta.label,
    summary: compact,
  };
}

import { TextShorthandParser } from '../ingestion/text-shorthand-parser';
import {
  formatLatexToPlainText,
  normalizeEscapedNewlines,
} from './formatMathAndNewlines';

/**
 * Converts inline educational tags (`{{widget:...}}`, `[[role:word]]`, LaTeX `$...$`/`$$...$$`,
 * literal `\n`/`/n` newlines, markdown/HTML, leaked YAML lines) into clean human-readable plain text
 * for dialogue typewriter animation, topic list summaries, question bank cards, print sheets, and speech output.
 */
export function stripInlineMarkup(rawText: string): string {
  if (!rawText || typeof rawText !== 'string') return '';

  // 0. Normalize literal `\r\n`, `\n`, `\t`, and standalone `/n` markers before splitting lines
  const normalizedInput = normalizeEscapedNewlines(rawText);

  // Drop purely technical YAML metadata lines and unwrap accidental YAML prose prefixes
  const cleanedLines = normalizedInput
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      if (TextShorthandParser.isTechnicalMetadataLine(trimmed)) return '';
      const unwrapped = TextShorthandParser.unwrapYamlProseLine(trimmed);
      return TextShorthandParser.isTechnicalMetadataLine(unwrapped.text) ? '' : unwrapped.text;
    })
    .filter((l, idx, arr) => l !== '' || (idx > 0 && arr[idx - 1] !== ''));

  let text = cleanedLines.join('\n');

  // 1. Convert widget tags `{{type:...}}` (with balanced braces up to 2 levels)
  text = text.replace(/\{\{(?:[^{}]|\{\{[^{}]*\}\})*\}\}/g, (match) => {
    const lower = match.toLowerCase();
    const labelMatch = match.match(/label\s*=\s*["']([^"']+)["']/i);
    const unitMatch = match.match(/unit\s*=\s*["']([^"']+)["']/i);
    const valMatch = match.match(/(?:value|val|default)\s*=\s*([^;}\s"']+)/i);
    if (lower.startsWith('{{tangle') || lower.startsWith('{{scope_var')) {
      const val = valMatch?.[1] || '';
      const unit = unitMatch?.[1] || '';
      const valStr = [val, unit].filter(Boolean).join(' ').trim();
      if (labelMatch?.[1] && valStr) return `${labelMatch[1]} = ${valStr}`;
      return labelMatch?.[1] || valStr || '';
    }
    if (lower.startsWith('{{scope_expr') || lower.startsWith('{{calc')) {
      if (labelMatch?.[1] && unitMatch?.[1]) return `${labelMatch[1]} (${unitMatch[1]})`;
      return labelMatch?.[1] || '';
    }
    if (lower.startsWith('{{formula')) {
      const exprMatch = match.match(/(?:expr|f)\s*=\s*["']([^"']+)["']/i);
      const rawExpr = exprMatch?.[1] || match.replace(/^\{\{\s*formula\s*:\s*/i, '').replace(/\}\}$/, '').split(';')[0].trim();
      const cleanedExpr = formatLatexToPlainText(rawExpr);
      const legendMatch = match.match(/(?:vars|legend)\s*=\s*["']([^"']+)["']/i);
      if (cleanedExpr && legendMatch?.[1]) {
        return `${cleanedExpr} (${legendMatch[1].trim()})`;
      }
      return cleanedExpr;
    }
    const bodyMatch = match.match(/(?:title|body|text)\s*=\s*["']([^"']+)["']/i);
    if (lower.startsWith('{{deep_dive') && bodyMatch) {
      return `(${bodyMatch[1]})`;
    }
    return '';
  });

  // 2. Convert display & inline LaTeX math (`$$...$$`, `$...$`) BEFORE stripping `*` markdown
  text = text
    .replace(/\$\$([\s\S]+?)\$\$/g, (_m, expr: string) => formatLatexToPlainText(expr))
    .replace(/\$([^$\n]+?)\$/g, (full, expr: string) => {
      const startsWithCurrencyNumber = /^\d/.test(expr) && !/[\\^_=<>+\-*/(){}]/.test(expr);
      if (startsWithCurrencyNumber) return full;
      return formatLatexToPlainText(expr);
    });

  // 2b. Convert stray raw LaTeX commands in prose (when authors forgot `$...$`)
  if (/\\(?:d?frac|tfrac|sqrt|binom|cdot|times|div|pm|leq|le|geq|ge|neq|ne|approx|rho|alpha|beta|gamma|delta|Delta|pi|theta|mu|sigma|omega|Omega|infty|degree|circ|text|mathrm|left|right|to|rightarrow|xrightarrow|xleftarrow|Rightarrow|Leftarrow|leftarrow|leftrightarrow|Leftrightarrow|rightleftharpoons|angle|perp|parallel)\b/.test(text)) {
    text = formatLatexToPlainText(text);
  }

  // 3. Unwrap semantic & morpheme markers `[[tag:content]]` or `[[plain]]` -> readable text
  text = text.replace(/\[\[([a-zA-Z_][a-zA-Z0-9_]*):((?:(?!\]\]).)+)\]\]/g, (_m, tag: string, body: string) => {
    const cleanTag = tag.toLowerCase();
    if (cleanTag === 'morpheme') {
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
    return body.trim();
  });
  text = text.replace(/\[\[((?:(?!\]\]).)+)\]\]/g, '$1');
  text = text.replace(
    /\[\[(?:subj|pred|attr|obj|adv|ortho|key_term|term|highlight|quote|citation|cite|thesis|note|important|fact|rule|tip|law_warn|warn|warning|attention|hint|morpheme):/gi,
    ''
  );
  text = text.replace(/\]\]/g, '');

  // 4. Strip HTML comments and inline HTML formatting tags if present
  text = text
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/?(?:p|div|span|strong|em|b|i|u|br|ul|ol|li|h[1-6]|code|pre|blockquote)\b[^>]*\/?>/gi, ' ');

  // 5. Strip markdown headings, bold/italic markers, and backticks
  text = text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1');

  // 6. Collapse excessive blank lines/spaces created after removing widget tags
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

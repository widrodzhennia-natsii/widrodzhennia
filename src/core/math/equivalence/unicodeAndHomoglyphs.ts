import { normalizeMathExpressionDecimals } from '../decimalNormalization';

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': '(1/2)',
  '⅓': '(1/3)',
  '⅔': '(2/3)',
  '¼': '(1/4)',
  '¾': '(3/4)',
  '⅕': '(1/5)',
  '⅖': '(2/5)',
  '⅗': '(3/5)',
  '⅘': '(4/5)',
  '⅙': '(1/6)',
  '⅚': '(5/6)',
  '⅛': '(1/8)',
  '⅜': '(3/8)',
  '⅝': '(5/8)',
  '⅞': '(7/8)',
};

const SUPERSCRIPT_MAP: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
};

/** Visual Cyrillic keyboard lookalikes that Ukrainian students often type in Latin formulas */
const CYRILLIC_HOMOGLYPH_MAP: Record<string, string> = {
  'А': 'A',
  'а': 'a',
  'В': 'B',
  'Е': 'E',
  'е': 'e',
  'І': 'I',
  'і': 'i',
  'К': 'K',
  'к': 'k',
  'М': 'M',
  'Н': 'H',
  'О': 'O',
  'о': 'o',
  'Р': 'P',
  'р': 'p',
  'С': 'C',
  'с': 'c',
  'Т': 'T',
  'У': 'Y',
  'у': 'y',
  'Х': 'X',
  'х': 'x',
};

export function replaceCyrillicHomoglyphs(raw: string): string {
  return raw.replace(/[АаВЕеІіКкМНОоРрСсТУуХх]/g, (ch) => CYRILLIC_HOMOGLYPH_MAP[ch] || ch);
}

function normalizeAbsoluteValueBars(raw: string): string {
  if (!raw.includes('|')) return raw;
  // Convert paired `|inner|` into `abs(inner)` when no relational op sits inside
  return raw.replace(/\|([^|=<>]+)\|/g, 'abs($1)');
}

export function normalizeUnicodeDigitsAndOps(raw: string): string {
  let out = raw.trim();

  for (const [uf, rep] of Object.entries(UNICODE_FRACTIONS)) {
    if (out.includes(uf)) {
      out = out.replaceAll(uf, rep);
    }
  }

  // Convert sequences of superscript digits like `x²` -> `x^(2)`
  out = out.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (seq) => {
    const digits = seq
      .split('')
      .map((c) => SUPERSCRIPT_MAP[c] || '')
      .join('');
    return digits ? `^(${digits})` : '';
  });

  // Convert Unicode subscripts (`H₂O`, `v₁`) and underscore subscripts (`v_1`, `x_0`) uniformly
  out = out.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (ch) => SUBSCRIPT_MAP[ch] || ch);
  out = out.replace(/([a-zA-Zа-яА-ЯїієґЇІЄҐ])_(\d+)/g, '$1$2');

  // Normalize LaTeX shortcuts (e.g. `\frac{a}{b}`, `\sqrt{x}`, `\cdot`, `\pi`, `\left|x\right|`)
  out = out
    .replace(/\\left\s*\|([^|]+)\\right\s*\|/g, 'abs($1)')
    .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))')
    .replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)')
    .replace(/\\(?:cdot|times)/g, '*')
    .replace(/\\div/g, '/')
    .replace(/\\pi\b/g, 'pi')
    .replace(/\\le(?:q)?\b/g, '<=')
    .replace(/\\ge(?:q)?\b/g, '>=')
    .replace(/\\ne(?:q)?\b/g, '!=')
    .replace(/\\tg\b/g, 'tan')
    .replace(/\\left|\\right/g, '');

  out = normalizeAbsoluteValueBars(out);

  // Mixed numbers like `1 1/2` -> `(1+1/2)`
  out = out.replace(/\b(\d+)\s+(\d+)\s*\/\s*(\d+)\b/g, '($1+$2/$3)');

  // Normalize decimal commas (including Unicode variants, leading commas, and Cyrillic layout keys б/ю)
  out = normalizeMathExpressionDecimals(out);

  // Space thousands separator (`1 200` -> `1200`, `10 500.5` -> `10500.5`),
  // leaving mixed fractions (`1 1/2` already parenthesized) and division expressions intact.
  out = out.replace(
    /(^|[^\d.])(\d{1,3}(?:[\s\u00A0\u202F]\d{3})+)(?![\d/]|\s*\/\s*\d)/g,
    (_, prefix: string, numGroup: string) => prefix + numGroup.replace(/[\s\u00A0\u202F]/g, '')
  );

  // Math symbols
  out = out
    .replace(/[−–—]/g, '-')
    .replace(/[·×∗]/g, '*')
    .replace(/[÷:]/g, '/')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([a-zA-Zа-яА-ЯїієґЇІЄҐ0-9.]+)/g, 'sqrt($1)')
    .replace(/π/g, 'pi')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/∞/g, 'infinity');

  // Convert percentages like `50%` -> `(50/100)`
  out = out.replace(/(\d+(?:\.\d+)?)\s*%/g, '($1/100)');

  return out;
}

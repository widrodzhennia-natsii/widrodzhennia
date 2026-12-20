/**
 * Shared normalization for decimal separators across Ukrainian/Unicode/keyboard-layout inputs.
 * Handles:
 * - Standard comma & dot (`,`, `.`)
 * - Typographic/Unicode commas and decimal points (`‚`, `،`, `、`, `，`, `٫`, `．`, `․`, `‧`)
 * - Leading decimal separators (`,5`, `‚5`, `б5` -> `.5`)
 * - Spaced decimals (`0, 5` -> `0.5`) without corrupting coordinate pairs `(2, 3)`
 * - Accidental Cyrillic layout characters typed in decimal key positions (`3б5`, `3ю5`, `б5`, `ю5`)
 *   while strictly preserving real Cyrillic words (`більше`, `юнак`, `5 балів`).
 */

const PURE_NUMERIC_SHAPE_RE =
  /^\s*[+-]?(?:\d+(?:[\s\u00A0\u202F]\d{3})*\s*[,‚،、，٫．․‧.бБюЮ]\s*\d+|\s*[,‚،、，٫．․‧.бБюЮ]\s*\d+|\d+(?:[\s\u00A0\u202F]\d{3})*)\s*$/;

/**
 * Normalizes a standalone numeric input (slider draft, numeric quiz answer, spreadsheet numeric literal,
 * gate answer) so decimals typed with `,`, Unicode commas, or Cyrillic `б`/`ю` parse reliably.
 */
export function normalizeNumericDecimalInput(raw: string): string {
  let out = String(raw ?? '').trim();
  if (!out) return '';

  // Remove space between sign and digits (`- 12,5` -> `-12,5`)
  out = out.replace(/^([+-])\s+(?=[\d,‚،、，٫．․‧.бБюЮ])/, '$1');

  // Strip thousands-grouping whitespace between digits (`1 200,5` -> `1200,5`)
  out = out.replace(/(\d)[\s\u00A0\u202F]+(?=\d{3}(?:$|[^\d]))/g, '$1');

  // Replace comma/Unicode decimal glyphs or Cyrillic layout `б/Б/ю/Ю` between digits
  out = out.replace(/(\d)\s*[,‚،、，٫．․‧бБюЮ]\s*(\d)/g, '$1.$2');

  // Replace leading decimal glyph or Cyrillic layout `б/Б/ю/Ю` before digits (e.g. `,5`, `б5`, `-ю5`)
  out = out.replace(/^([+-]?)\s*[,‚،、，٫．․‧бБюЮ]\s*(\d+)(?![a-zA-Zа-яА-ЯіІїЇєЄґҐ])/g, '$1.$2');

  // Collapse remaining whitespace inside a pure numeric string
  return out.replace(/\s+/g, '');
}

/**
 * Normalizes decimal separators inside mathematical expressions or mixed text answers
 * without corrupting coordinate pairs like `(2, 3)` or Ukrainian words like `більше` / `5 балів`.
 */
export function normalizeMathExpressionDecimals(raw: string): string {
  let out = String(raw ?? '').trim();
  if (!out) return '';

  // Fast path for standalone numeric input with optional spaced comma (`0, 5`, `,5`, `3б5`)
  if (PURE_NUMERIC_SHAPE_RE.test(out)) {
    return normalizeNumericDecimalInput(out);
  }

  // Cyrillic layout comma/dot keys strictly in numeric decimal position:
  // 1) `<digit><optional space>[бБюЮ]<optional space><digit>` -> `<digit>.<digit>`
  out = out.replace(/(\d)\s*[бБюЮ]\s*(\d)/g, '$1.$2');
  // 2) Leading `[бБюЮ]<digits>` after start/whitespace/operator when NOT followed by letters
  out = out.replace(
    /(^|[\s(+\-*/=^<>])([+-]?)\s*[бБюЮ](\d+)(?![a-zA-Zа-яА-ЯіІїЇєЄґҐ])/g,
    '$1$2.$3'
  );

  // Unicode/typographic decimal glyphs adjacent to digits (without touching `,` inside `(2, 3)` yet)
  out = out.replace(/(\d)[‚،、，٫．․‧](\d)/g, '$1.$2');
  out = out.replace(
    /(^|[\s(+\-*/=^<>])([+-]?)[,‚،、，٫．․‧](\d)/g,
    '$1$2.$3'
  );

  // Standard comma decimal separator directly between digits (`3,5` -> `3.5`)
  // Note: preserves `(2, 3)` coordinates where there is whitespace after `,`.
  out = out.replace(/(\d),(\d)/g, '$1.$2');

  // If the user used a non-standard comma between digits with NO parentheses anywhere (`0، 5`), allow spaced Unicode decimal glyphs
  if (!out.includes('(') && !out.includes(')')) {
    out = out.replace(/(\d)\s*[‚،、，٫．․‧]\s*(\d)/g, '$1.$2');
  }

  // Only allow spaced standard comma decimals (`0, 5 + 1, 5`) when the expression does NOT contain coordinate/tuple syntax `(a, b)`
  const hasTupleSyntax = /\(\s*[+-]?\d+(?:[.,]\d+)?\s*,\s*[+-]?\d+/.test(out);
  if (!hasTupleSyntax && /^[\d\s+\-*/^().=<>,‚،、，٫．․‧]+$/.test(out)) {
    out = out.replace(/(\d)\s*[,‚،、，٫．․‧]\s*(\d)/g, '$1.$2');
  }

  return out;
}

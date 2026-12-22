/**
 * Shared pure utilities for:
 * 1) Safely normalizing literal escaped newlines (`\n`, `\r\n`, and standalone `/n`)
 *    without corrupting LaTeX commands (`\neq`, `\nu`, `\nabla`, `\notin`, `\newline`, etc.)
 *    or legitimate slash expressions (`m/n`, `1/n`, `a/num`, `днів/ночей`).
 * 2) Converting raw LaTeX math into clean, readable Unicode plain math for
 *    non-KaTeX surfaces (glossaries, print sheets, choice chips, headlines, KaTeX loading fallback).
 * 3) Splitting multi-formula strings across both ` | ` separators and real/escaped newlines.
 * 4) Preparing formula strings safely for KaTeX (multi-line `gathered`, braced multi-char subscripts).
 */

const LATEX_N_CMD_LOOKAHEAD =
  '(?:eq|e|u|abla|eg|ewline|mid|otin|atural|less|gtr|leq|geq|exists|i|ot|ormalsize|oindent|onumber|otag|cong|sim|parallel|subseteq|supseteq|subset|supset|prec|succ|vdash|Vdash|models|shortmid|shortparallel|triangleleft|triangleright)\\b';

const LITERAL_NEWLINE_RE = new RegExp(`(?<!\\\\)\\\\r\\\\n|(?<!\\\\)\\\\n(?!${LATEX_N_CMD_LOOKAHEAD})`, 'g');
const LITERAL_TAB_RE = /(?<!\\)\\t(?![a-zA-Z])/g;

// Standalone `/n` surrounded by start/whitespace on the left and end/whitespace on the right
const STANDALONE_SLASH_N_RE = /(?:^|[ \t]+)\/n(?:[ \t]+|$)|(?<=\n)[ \t]*\/n[ \t]*(?=\s|$)/g;
// Tight `/n` right after Cyrillic text or sentence/grouping punctuation, followed by space/EOL/Cyrillic/uppercase/math markers
const TIGHT_SLASH_N_RE = /(?<=[.,;:!?)\]\u0400-\u04FF])\/n(?=(?:[\s$*#\-•A-Z\u0400-\u04FF]|$))/g;

/**
 * Safely converts literal `\r\n`, `\n`, `\t`, and accidental `/n` newline markers into real newlines/spaces.
 * Preserves LaTeX commands (`\neq`, `\nu`, `\times`, `\text`, etc.), `m/n`, `1/n`, `a/num`, URLs, and `днів/ночей`.
 * Never call inside fenced code blocks or raw source-code snippets.
 */
export function normalizeEscapedNewlines(input: string): string {
  if (!input || typeof input !== 'string') return '';
  let out = input.replace(/\r\n/g, '\n');

  if (out.includes('\\')) {
    out = out.replace(LITERAL_NEWLINE_RE, '\n');
    out = out.replace(LITERAL_TAB_RE, ' ');
  }

  if (out.includes('/n')) {
    out = out.replace(STANDALONE_SLASH_N_RE, '\n');
    out = out.replace(TIGHT_SLASH_N_RE, '\n');
  }

  return out;
}

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '−': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '−': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
};

const PLAIN_LATEX_SYMBOL_MAP: Record<string, string> = {
  '\\rho': 'ρ',
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\delta': 'δ',
  '\\Delta': 'Δ',
  '\\epsilon': 'ε',
  '\\varepsilon': 'ε',
  '\\zeta': 'ζ',
  '\\eta': 'η',
  '\\theta': 'θ',
  '\\Theta': 'Θ',
  '\\kappa': 'κ',
  '\\lambda': 'λ',
  '\\Lambda': 'Λ',
  '\\mu': 'μ',
  '\\nu': 'ν',
  '\\xi': 'ξ',
  '\\pi': 'π',
  '\\Pi': 'Π',
  '\\sigma': 'σ',
  '\\Sigma': 'Σ',
  '\\tau': 'τ',
  '\\phi': 'φ',
  '\\varphi': 'φ',
  '\\Phi': 'Φ',
  '\\chi': 'χ',
  '\\psi': 'ψ',
  '\\omega': 'ω',
  '\\Omega': 'Ω',
  '\\cdot': '·',
  '\\times': '×',
  '\\div': '÷',
  '\\pm': '±',
  '\\mp': '∓',
  '\\leq': '≤',
  '\\le': '≤',
  '\\geq': '≥',
  '\\ge': '≥',
  '\\neq': '≠',
  '\\ne': '≠',
  '\\approx': '≈',
  '\\equiv': '≡',
  '\\sim': '∼',
  '\\propto': '∝',
  '\\infty': '∞',
  '\\rightarrow': '→',
  '\\leftarrow': '←',
  '\\leftrightarrow': '↔',
  '\\Rightarrow': '⇒',
  '\\Leftarrow': '⇐',
  '\\Leftrightarrow': '⇔',
  '\\rightleftharpoons': '⇌',
  '\\xrightarrow': '→',
  '\\xleftarrow': '←',
  '\\to': '→',
  '\\degree': '°',
  '\\circ': '°',
  '\\angle': '∠',
  '\\triangle': '△',
  '\\perp': '⊥',
  '\\parallel': '∥',
  '\\notin': '∉',
  '\\in': '∈',
  '\\subseteq': '⊆',
  '\\supseteq': '⊇',
  '\\subset': '⊂',
  '\\supset': '⊃',
  '\\cup': '∪',
  '\\cap': '∩',
  '\\emptyset': '∅',
  '\\varnothing': '∅',
  '\\forall': '∀',
  '\\exists': '∃',
  '\\nexists': '∄',
  '\\neg': '¬',
  '\\land': '∧',
  '\\lor': '∨',
  '\\sum': '∑',
  '\\prod': '∏',
  '\\int': '∫',
  '\\partial': '∂',
  '\\nabla': '∇',
  '\\ldots': '…',
  '\\cdots': '…',
  '\\dots': '…',
  '\\mid': '|',
  '\\nmid': '∤',
  '\\percent': '%',
  '\\quad': ' ',
  '\\qquad': '  ',
  '\\newline': '\n',
};

function readBalancedGroup(src: string, startIdx: number): { content: string; endIdx: number } | null {
  if (src[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < src.length; i++) {
    if (src[i] === '\\' && i + 1 < src.length) {
      i++;
      continue;
    }
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        return { content: src.slice(startIdx + 1, i), endIdx: i + 1 };
      }
    }
  }
  return null;
}

function replaceLatexCommandWithArgs(
  input: string,
  command: string,
  argCount: 1 | 2,
  formatter: (...args: string[]) => string
): string {
  let out = input;
  let searchFrom = 0;
  let guard = 0;

  while (guard++ < 60) {
    const idx = out.indexOf(command, searchFrom);
    if (idx === -1) break;
    const afterCmd = out[idx + command.length];
    if (afterCmd && /[a-zA-Z]/.test(afterCmd)) {
      searchFrom = idx + command.length;
      continue;
    }
    let cursor = idx + command.length;
    while (cursor < out.length && /\s/.test(out[cursor])) cursor++;
    const first = readBalancedGroup(out, cursor);
    if (!first) {
      searchFrom = idx + command.length;
      continue;
    }
    cursor = first.endIdx;

    if (argCount === 1) {
      const replacement = formatter(first.content);
      out = out.slice(0, idx) + replacement + out.slice(cursor);
      searchFrom = idx + replacement.length;
    } else {
      while (cursor < out.length && /\s/.test(out[cursor])) cursor++;
      const second = readBalancedGroup(out, cursor);
      if (!second) {
        searchFrom = idx + command.length;
        continue;
      }
      const replacement = formatter(first.content, second.content);
      out = out.slice(0, idx) + replacement + out.slice(second.endIdx);
      searchFrom = idx + replacement.length;
    }
  }
  return out;
}

function isSimpleFractionToken(tok: string): boolean {
  const t = tok.trim();
  if (!t) return true;
  if (/[\s+\-−=·×÷]/.test(t)) return false;
  return true;
}

function toUnicodeDigits(str: string, map: Record<string, string>): string | null {
  let res = '';
  for (const ch of str) {
    if (!(ch in map)) return null;
    res += map[ch];
  }
  return res || null;
}

/**
 * Converts a LaTeX math expression into clean, readable Unicode plain math
 * with no raw `\frac`, `\cdot`, `$$`, `$`, or stray braces.
 */
export function formatLatexToPlainText(rawLatex: string): string {
  if (!rawLatex || typeof rawLatex !== 'string') return '';
  let text = normalizeEscapedNewlines(rawLatex).trim();
  if (!text) return '';

  // Unwrap accidental outer $$...$$ or $...$ delimiters
  if (text.startsWith('$$') && text.endsWith('$$') && text.length > 4) {
    text = text.slice(2, -2).trim();
  } else if (text.startsWith('$') && text.endsWith('$') && text.length > 2 && text.indexOf('$', 1) === text.length - 1) {
    text = text.slice(1, -1).trim();
  }

  // Strip LaTeX environment wrappers and turn `\\` linebreaks into real newlines
  text = text
    .replace(/\\begin\{(?:aligned|align\*?|gathered|gather\*?|cases|array|matrix|pmatrix|bmatrix)\}(?:\{[^}]*\})?/g, '')
    .replace(/\\end\{(?:aligned|align\*?|gathered|gather\*?|cases|array|matrix|pmatrix|bmatrix)\}/g, '')
    .replace(/\\\\(?:\[[^\]]*\])?/g, '\n');

  // Remove sizing & spacing directives
  text = text
    .replace(/\\(?:left|right|big|Big|bigg|Bigg|displaystyle|textstyle|scriptstyle|displaylines)\b\s*/g, '')
    .replace(/\\[,;:!]/g, ' ');

  // Degree notation before general superscript conversion
  text = text.replace(/\^\s*\{\\circ\}|\^\s*\\circ/g, '°');

  // Unwrap formatting wrappers (run twice for simple nesting)
  for (let pass = 0; pass < 2; pass++) {
    for (const cmd of [
      '\\text',
      '\\mathrm',
      '\\mathbf',
      '\\mathit',
      '\\mathsf',
      '\\mathtt',
      '\\operatorname',
      '\\overline',
      '\\underline',
      '\\vec',
      '\\hat',
      '\\bar',
      '\\tilde',
    ]) {
      text = replaceLatexCommandWithArgs(text, cmd, 1, (inner) => inner);
    }

    // \sqrt[n]{x}
    text = text.replace(/\\sqrt\[([^\]]+)\]\s*\{([^{}]+)\}/g, (_m, deg: string, inner: string) => {
      const sup = toUnicodeDigits(deg.trim(), SUPERSCRIPT_MAP);
      return sup ? `${sup}√(${inner.trim()})` : `√[${deg.trim()}](${inner.trim()})`;
    });
    text = replaceLatexCommandWithArgs(text, '\\sqrt', 1, (inner) => `√(${inner.trim()})`);
    text = replaceLatexCommandWithArgs(text, '\\binom', 2, (n, k) => `C(${n.trim()}, ${k.trim()})`);

    for (const fracCmd of ['\\dfrac', '\\tfrac', '\\frac']) {
      text = text.replace(new RegExp(`(\\d)(${fracCmd.replace('\\', '\\\\')})\\b`, 'g'), '$1 $2');
      text = replaceLatexCommandWithArgs(text, fracCmd, 2, (num, den) => {
        const cleanNum = num.trim();
        const cleanDen = den.trim();
        const numOut = isSimpleFractionToken(cleanNum) ? cleanNum : `(${cleanNum})`;
        const denOut = isSimpleFractionToken(cleanDen) ? cleanDen : `(${cleanDen})`;
        return `${numOut}/${denOut}`;
      });
    }
  }

  // Replace escaped literal punctuation
  text = text
    .replace(/\\%/g, '%')
    .replace(/\\\{/g, '{')
    .replace(/\\\}/g, '}')
    .replace(/\\\$/g, '$')
    .replace(/\\_/g, '_');

  // Labeled arrows: \xrightarrow{label} / \xleftarrow{label} (optional [...] args stripped first)
  text = text.replace(/\\xrightarrow\s*\[[^\]]*\]/g, '\\xrightarrow');
  text = text.replace(/\\xleftarrow\s*\[[^\]]*\]/g, '\\xleftarrow');
  text = replaceLatexCommandWithArgs(text, '\\xrightarrow', 1, (label) => `—(${label.trim()})→`);
  text = replaceLatexCommandWithArgs(text, '\\xleftarrow', 1, (label) => `←(${label.trim()})—`);

  // Replace known Greek & math symbols
  for (const [cmd, sym] of Object.entries(PLAIN_LATEX_SYMBOL_MAP)) {
    const escaped = cmd.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text.replace(new RegExp(`${escaped}(?![a-zA-Z])`, 'g'), sym);
  }

  // Superscripts & subscripts
  text = text.replace(/\^\s*\{([^{}]+)\}/g, (_m, exp: string) => {
    const clean = exp.trim();
    return toUnicodeDigits(clean, SUPERSCRIPT_MAP) ?? `^(${clean})`;
  });
  text = text.replace(/\^\s*([0-9n])/g, (_m, ch: string) => SUPERSCRIPT_MAP[ch] ?? `^${ch}`);

  text = text.replace(/_\s*\{([^{}]+)\}/g, (_m, sub: string) => {
    const clean = sub.trim();
    return toUnicodeDigits(clean, SUBSCRIPT_MAP) ?? `_${clean}`;
  });
  text = text.replace(/_\s*([0-9])/g, (_m, ch: string) => SUBSCRIPT_MAP[ch] ?? `_${ch}`);

  // Strip remaining unknown LaTeX command backslashes (e.g. \sin -> sin, \cos -> cos)
  text = text.replace(/\\([a-zA-Z]+)/g, '$1');

  // Strip stray unescaped grouping braces
  text = text.replace(/[{}]/g, '');

  // Clean horizontal spaces per line while keeping intentional newlines
  return text
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
    .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n')
    .trim();
}

/**
 * Splits formula text across both pipe separators (` | `) and real/escaped newlines (`\n`, `/n`).
 * Unwraps an outer single `$$...$$` pair so multi-line display formulas split cleanly into chips.
 */
export function splitFormulaSegments(rawFormula: unknown): string[] {
  let raw = normalizeEscapedNewlines(String(rawFormula ?? '')).trim();
  if (!raw) return [];

  if (raw.startsWith('$$') && raw.endsWith('$$') && raw.length > 4) {
    const inner = raw.slice(2, -2).trim();
    if (!inner.includes('$$')) {
      raw = inner;
    }
  }

  const lines = raw.split(/\r?\n/);
  const segments: string[] = [];

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;
    // Do not split inside {{widget:...}} tags or `\begin{...}` blocks
    if (trimmedLine.includes('{{') || /\\begin\{/.test(trimmedLine)) {
      segments.push(trimmedLine);
      continue;
    }
    const parts = trimmedLine
      .split(/\s+\|\s+/)
      .map((p) => p.trim())
      .filter(Boolean);
    segments.push(...parts);
  }

  return segments;
}

/**
 * Prepares a LaTeX expression for safe KaTeX rendering:
 * - Normalizes literal `\n` / `/n` escape sequences.
 * - Unwraps accidental outer `$$...$$` or `$...$`.
 * - Braces unbraced multi-char ASCII/Cyrillic subscripts like `U_led` -> `U_{\text{led}}`
 *   and `S_фронт` -> `S_{\text{фронт}}` so KaTeX does not scatter italic letters.
 * - Wraps multi-line expressions outside environments in `\begin{gathered}...\end{gathered}`.
 */
export function prepareLatexForKatex(rawLatex: string): string {
  let latex = normalizeEscapedNewlines(rawLatex).trim();
  if (!latex) return '';

  if (latex.startsWith('$$') && latex.endsWith('$$') && latex.length > 4) {
    const inner = latex.slice(2, -2).trim();
    if (!inner.includes('$$')) latex = inner;
  } else if (latex.startsWith('$') && latex.endsWith('$') && latex.length > 2 && latex.indexOf('$', 1) === latex.length - 1) {
    latex = latex.slice(1, -1).trim();
  }

  // Brace unbraced multi-char word subscripts (e.g. U_led, S_фронт) while skipping already braced `_{...}` and `\command`
  latex = latex.replace(
    /([A-Za-z\u0400-\u04FF0-9)\]])_([A-Za-z\u0400-\u04FF]{2,})(?![A-Za-z\u0400-\u04FF{])/g,
    (_m, base: string, sub: string) => `${base}_{\\text{${sub}}}`
  );
  // Brace unbraced multi-digit subscripts/superscripts (e.g. x_12 -> x_{12}, a^10 -> a^{10})
  latex = latex.replace(/([A-Za-z\u0400-\u04FF)\]])_(\d{2,})(?!\d)/g, '$1_{$2}');
  latex = latex.replace(/([A-Za-z\u0400-\u04FF)\]])\^(\d{2,})(?!\d)/g, '$1^{$2}');

  // Support multi-line expressions safely inside KaTeX
  const hasEnv = /\\begin\{/.test(latex);
  if (!hasEnv && (latex.includes('\n') || /\\\\/.test(latex))) {
    const joined = latex
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .join(' \\\\ ');
    if (joined.includes('\\\\')) {
      latex = `\\begin{gathered}${joined}\\end{gathered}`;
    } else {
      latex = joined;
    }
  }

  return latex;
}

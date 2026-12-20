/**
 * Safe AST parser & multi-point equivalence checker for math & scientific answers.
 * Zero eval / zero new Function. Supports fractions, decimals, percentages,
 * Unicode fractions/superscripts/subscripts, algebraic expressions, and equations.
 */

import { normalizeMathExpressionDecimals } from './decimalNormalization';

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'ident'; name: string }
  | { kind: 'op'; op: '+' | '-' | '*' | '/' | '^' }
  | { kind: 'lparen' }
  | { kind: 'rparen' };

type ExprNode =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'unary'; op: '+' | '-'; arg: ExprNode }
  | { kind: 'bin'; op: '+' | '-' | '*' | '/' | '^'; left: ExprNode; right: ExprNode }
  | { kind: 'call'; fn: string; arg: ExprNode };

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

const ALLOWED_FUNCTIONS = new Set(['sqrt', 'abs', 'sin', 'cos', 'tan', 'ln', 'log']);

function normalizeUnicodeDigitsAndOps(raw: string): string {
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

  // Convert Unicode subscripts like `H₂O` -> `H2O`
  out = out.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (ch) => SUBSCRIPT_MAP[ch] || ch);

  // Normalize LaTeX shortcuts (e.g. `\frac{a}{b}`, `\sqrt{x}`, `\cdot`, `\pi`)
  out = out
    .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))')
    .replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)')
    .replace(/\\(?:cdot|times)/g, '*')
    .replace(/\\div/g, '/')
    .replace(/\\pi\b/g, 'pi')
    .replace(/\\leq\b/g, '<=')
    .replace(/\\geq\b/g, '>=')
    .replace(/\\neq\b/g, '!=')
    .replace(/\\left|\\right/g, '');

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
    .replace(/√\s*([a-zA-Z0-9.]+)/g, 'sqrt($1)')
    .replace(/π/g, 'pi')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/∞/g, 'infinity');

  // Convert percentages like `50%` -> `(50/100)`
  out = out.replace(/(\d+(?:\.\d+)?)\s*%/g, '($1/100)');

  return out;
}

function tokenizeMath(raw: string): Token[] | null {
  const s = normalizeUnicodeDigitsAndOps(raw);
  if (!s) return null;
  const rawTokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      let dotCount = 0;
      while (j < s.length && /[0-9.]/.test(s[j])) {
        if (s[j] === '.') dotCount++;
        j++;
      }
      if (dotCount > 1) return null;
      const num = Number(s.slice(i, j));
      if (!Number.isFinite(num)) return null;
      rawTokens.push({ kind: 'num', value: num });
      i = j;
      continue;
    }
    if (/[a-zA-Z_α-ωΑ-Ω]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z0-9_α-ωΑ-Ω]/.test(s[j])) j++;
      const name = s.slice(i, j).toLowerCase();
      if (name === 'pi') {
        rawTokens.push({ kind: 'num', value: Math.PI });
      } else if (name === 'e' && (j >= s.length || s[j] !== '(')) {
        // Treat standalone `e` as variable when comparing algebra, or Euler constant?
        // Using variable `e` unless constant is safer for expressions like `e + 2`,
        // except when both sides use `e` identically (both map identically!).
        rawTokens.push({ kind: 'ident', name });
      } else {
        rawTokens.push({ kind: 'ident', name });
      }
      i = j;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      rawTokens.push({ kind: 'op', op: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === '[') {
      rawTokens.push({ kind: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      rawTokens.push({ kind: 'rparen' });
      i++;
      continue;
    }
    return null;
  }

  // Insert implicit multiplication (`2x`, `2(x+1)`, `x(y)`, `(a)(b)`, `x sqrt(2)`)
  const withImplicit: Token[] = [];
  for (let k = 0; k < rawTokens.length; k++) {
    const prev = withImplicit[withImplicit.length - 1];
    const curr = rawTokens[k];
    if (prev) {
      const prevEndsValue =
        prev.kind === 'num' || prev.kind === 'ident' || prev.kind === 'rparen';
      const currStartsValue =
        curr.kind === 'num' || curr.kind === 'ident' || curr.kind === 'lparen';
      const isFnCall = prev.kind === 'ident' && ALLOWED_FUNCTIONS.has(prev.name) && curr.kind === 'lparen';
      if (prevEndsValue && currStartsValue && !isFnCall) {
        withImplicit.push({ kind: 'op', op: '*' });
      }
    }
    withImplicit.push(curr);
  }
  return withImplicit;
}

function parseMathAst(tokens: Token[]): ExprNode | null {
  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): ExprNode | null => parseAddSub();

  const parseAddSub = (): ExprNode | null => {
    let left = parseMulDiv();
    if (!left) return null;
    while (peek()?.kind === 'op' && ((peek() as any).op === '+' || (peek() as any).op === '-')) {
      const op = (consume() as any).op as '+' | '-';
      const right = parseMulDiv();
      if (!right) return null;
      left = { kind: 'bin', op, left, right };
    }
    return left;
  };

  const parseMulDiv = (): ExprNode | null => {
    let left = parseUnary();
    if (!left) return null;
    while (peek()?.kind === 'op' && ((peek() as any).op === '*' || (peek() as any).op === '/')) {
      const op = (consume() as any).op as '*' | '/';
      const right = parseUnary();
      if (!right) return null;
      left = { kind: 'bin', op, left, right };
    }
    return left;
  };

  const parseUnary = (): ExprNode | null => {
    if (peek()?.kind === 'op' && ((peek() as any).op === '+' || (peek() as any).op === '-')) {
      const op = (consume() as any).op as '+' | '-';
      const arg = parseUnary();
      if (!arg) return null;
      return { kind: 'unary', op, arg };
    }
    return parsePow();
  };

  const parsePow = (): ExprNode | null => {
    const base = parsePrimary();
    if (!base) return null;
    if (peek()?.kind === 'op' && (peek() as any).op === '^') {
      consume();
      const exp = parseUnary();
      if (!exp) return null;
      return { kind: 'bin', op: '^', left: base, right: exp };
    }
    return base;
  };

  const parsePrimary = (): ExprNode | null => {
    const tok = peek();
    if (!tok) return null;
    if (tok.kind === 'num') {
      consume();
      return { kind: 'num', value: tok.value };
    }
    if (tok.kind === 'ident') {
      consume();
      if (ALLOWED_FUNCTIONS.has(tok.name) && peek()?.kind === 'lparen') {
        consume();
        const arg = parseExpr();
        if (!arg || peek()?.kind !== 'rparen') return null;
        consume();
        return { kind: 'call', fn: tok.name, arg };
      }
      // Split multi-letter variable product if not a known function or chemical lookalike?
      // Single-letter product (`xy` -> `x * y`) when 2-3 lowercase ascii letters
      if (tok.name.length > 1 && /^[a-z]+$/.test(tok.name) && !ALLOWED_FUNCTIONS.has(tok.name)) {
        const chars = tok.name.split('');
        let acc: ExprNode = { kind: 'var', name: chars[0] };
        for (let idx = 1; idx < chars.length; idx++) {
          acc = { kind: 'bin', op: '*', left: acc, right: { kind: 'var', name: chars[idx] } };
        }
        return acc;
      }
      return { kind: 'var', name: tok.name };
    }
    if (tok.kind === 'lparen') {
      consume();
      const inner = parseExpr();
      if (!inner || peek()?.kind !== 'rparen') return null;
      consume();
      return inner;
    }
    return null;
  };

  const root = parseExpr();
  if (!root || pos !== tokens.length) return null;
  return root;
}

function collectVariables(node: ExprNode, out: Set<string>): void {
  if (node.kind === 'var') out.add(node.name);
  else if (node.kind === 'unary' || node.kind === 'call') collectVariables(node.arg, out);
  else if (node.kind === 'bin') {
    collectVariables(node.left, out);
    collectVariables(node.right, out);
  }
}

function evalAst(node: ExprNode, env: Record<string, number>): number | null {
  switch (node.kind) {
    case 'num':
      return node.value;
    case 'var':
      return node.name in env ? env[node.name] : null;
    case 'unary': {
      const v = evalAst(node.arg, env);
      if (v === null) return null;
      return node.op === '-' ? -v : v;
    }
    case 'call': {
      const v = evalAst(node.arg, env);
      if (v === null) return null;
      switch (node.fn) {
        case 'sqrt':
          return v < 0 ? null : Math.sqrt(v);
        case 'abs':
          return Math.abs(v);
        case 'sin':
          return Math.sin(v);
        case 'cos':
          return Math.cos(v);
        case 'tan':
          return Math.tan(v);
        case 'ln':
          return v <= 0 ? null : Math.log(v);
        case 'log':
          return v <= 0 ? null : Math.log10(v);
        default:
          return null;
      }
    }
    case 'bin': {
      const l = evalAst(node.left, env);
      const r = evalAst(node.right, env);
      if (l === null || r === null) return null;
      switch (node.op) {
        case '+':
          return l + r;
        case '-':
          return l - r;
        case '*':
          return l * r;
        case '/':
          return Math.abs(r) < 1e-12 ? null : l / r;
        case '^': {
          const res = Math.pow(l, r);
          return Number.isFinite(res) ? res : null;
        }
      }
    }
  }
}

export function evaluateSafeMathExpression(
  expr: string,
  env: Record<string, number> = {}
): number | null {
  const tokens = tokenizeMath(expr);
  if (!tokens) return null;
  const ast = parseMathAst(tokens);
  if (!ast) return null;
  const val = evalAst(ast, env);
  return val !== null && Number.isFinite(val) ? val : null;
}

function normalizeSymbolicFallback(raw: string): string {
  return normalizeUnicodeDigitsAndOps(raw)
    .replace(/\s+/g, '')
    .toLowerCase();
}

const SAMPLE_POINTS = [0.7, 1.3, 2.1, 3.7, 5.3, -1.7, 4.1];

function areSingleExpressionsEquivalent(
  actualExpr: string,
  expectedExpr: string,
  numericTolerance?: number
): boolean {
  const normA = normalizeSymbolicFallback(actualExpr);
  const normB = normalizeSymbolicFallback(expectedExpr);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  // Check if equation (`lhs = rhs`)
  if (actualExpr.includes('=') && expectedExpr.includes('=')) {
    const aParts = actualExpr.split('=');
    const bParts = expectedExpr.split('=');
    if (aParts.length === 2 && bParts.length === 2) {
      // Compare lhs-rhs up to scalar factor or exact lhs===lhs & rhs===rhs
      if (
        (areSingleExpressionsEquivalent(aParts[0], bParts[0], numericTolerance) &&
          areSingleExpressionsEquivalent(aParts[1], bParts[1], numericTolerance)) ||
        (areSingleExpressionsEquivalent(aParts[0], bParts[1], numericTolerance) &&
          areSingleExpressionsEquivalent(aParts[1], bParts[0], numericTolerance))
      ) {
        return true;
      }
      return areSingleExpressionsEquivalent(
        `(${aParts[0]})-(${aParts[1]})`,
        `(${bParts[0]})-(${bParts[1]})`,
        numericTolerance
      );
    }
  }

  const tokensA = tokenizeMath(actualExpr);
  const tokensB = tokenizeMath(expectedExpr);
  if (!tokensA || !tokensB) return false;

  const astA = parseMathAst(tokensA);
  const astB = parseMathAst(tokensB);
  if (!astA || !astB) return false;

  const varsA = new Set<string>();
  const varsB = new Set<string>();
  collectVariables(astA, varsA);
  collectVariables(astB, varsB);

  const allVars = Array.from(new Set([...varsA, ...varsB]));

  if (allVars.length === 0) {
    const vA = evalAst(astA, {});
    const vB = evalAst(astB, {});
    if (vA === null || vB === null) return false;
    const baseTol = 1e-6 * Math.max(1, Math.abs(vA), Math.abs(vB));
    const effectiveTol =
      typeof numericTolerance === 'number' && Number.isFinite(numericTolerance) && numericTolerance > 0
        ? Math.max(baseTol, numericTolerance + 1e-9)
        : baseTol;
    return Math.abs(vA - vB) <= effectiveTol;
  }

  let validSamples = 0;
  for (let sIdx = 0; sIdx < SAMPLE_POINTS.length; sIdx++) {
    const env: Record<string, number> = {};
    allVars.forEach((vName, vIdx) => {
      env[vName] = SAMPLE_POINTS[(sIdx + vIdx * 2) % SAMPLE_POINTS.length] + vIdx * 0.37;
    });
    const vA = evalAst(astA, env);
    const vB = evalAst(astB, env);
    if (vA === null || vB === null) continue;
    validSamples++;
    const tol = 1e-5 * Math.max(1, Math.abs(vA), Math.abs(vB));
    if (Math.abs(vA - vB) > tol) return false;
  }

  return validSamples >= 3;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripExpectedUnit(raw: string, expectedUnit?: string): string {
  const trimmed = raw.trim();
  const unitClean = String(expectedUnit ?? '').trim();
  if (!trimmed || !unitClean) return trimmed;

  const baseUnit = unitClean.replace(/\.+$/, '');
  const candidates = new Set<string>([unitClean]);
  if (baseUnit) candidates.add(baseUnit);

  const lowerUnit = unitClean.toLowerCase();
  if (lowerUnit === '°' || lowerUnit.startsWith('град')) {
    candidates.add('°');
  }

  for (const cand of candidates) {
    if (!cand) continue;
    const isSymbol = cand === '°';
    const suffixRe = isSymbol
      ? new RegExp(`\\s*${escapeRegex(cand)}\\s*$`, 'i')
      : new RegExp(`(?:^|\\s)${escapeRegex(cand)}\\.?\\s*$`, 'i');
    const attachedRe = new RegExp(`^(.+\\d)${escapeRegex(cand)}\\.?\\s*$`, 'i');

    if (suffixRe.test(trimmed)) {
      const stripped = trimmed.replace(suffixRe, '').trim();
      if (stripped) return stripped;
    } else if (attachedRe.test(trimmed)) {
      const match = attachedRe.exec(trimmed);
      if (match && match[1].trim()) return match[1].trim();
    }
  }
  return trimmed;
}

/**
 * Checks if `actual` and `expected` represent the same mathematical, fractional,
 * percentage, chemical, or algebraic answer.
 * Also supports semicolon/pipe separated alternative accepted answers in `expected` (e.g. `0.5|1/2`).
 */
export function areMathAnswersEquivalent(
  actual: string | number | undefined | null,
  expected: string | number | undefined | null,
  tolerance?: number,
  expectedUnit?: string
): boolean {
  const rawActual = String(actual ?? '').trim();
  const expectedStr = String(expected ?? '').trim();
  if (!rawActual || !expectedStr) return false;

  if (rawActual.toLowerCase() === expectedStr.toLowerCase()) return true;

  const actualStr = stripExpectedUnit(rawActual, expectedUnit);

  const alternatives = expectedStr.includes('|')
    ? expectedStr.split('|').map((s) => s.trim()).filter(Boolean)
    : [expectedStr];

  return alternatives.some((alt) => {
    const cleanAlt = stripExpectedUnit(alt, expectedUnit);
    return (
      actualStr.toLowerCase() === cleanAlt.toLowerCase() ||
      areSingleExpressionsEquivalent(actualStr, cleanAlt, tolerance)
    );
  });
}

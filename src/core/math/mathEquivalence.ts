/**
 * Safe AST parser & multi-point equivalence checker for math, formula, inequality,
 * logic, and scientific answers.
 * Zero eval / zero new Function. Supports fractions, decimals, percentages,
 * Unicode fractions/superscripts/subscripts, Cyrillic homoglyphs, algebraic expressions,
 * equations, inequalities, absolute value, and logic/set notation.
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

type RelOp = '<=' | '>=' | '<' | '>' | '!=' | '≈';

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

const ALLOWED_FUNCTIONS = new Set(['sqrt', 'abs', 'sin', 'cos', 'tan', 'ln', 'log']);

function replaceCyrillicHomoglyphs(raw: string): string {
  return raw.replace(/[АаВЕеІіКкМНОоРрСсТУуХх]/g, (ch) => CYRILLIC_HOMOGLYPH_MAP[ch] || ch);
}

function normalizeAbsoluteValueBars(raw: string): string {
  if (!raw.includes('|')) return raw;
  // Convert paired `|inner|` into `abs(inner)` when no relational op sits inside
  return raw.replace(/\|([^|=<>]+)\|/g, 'abs($1)');
}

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

function tokenizeMath(raw: string): Token[] | null {
  const s = replaceCyrillicHomoglyphs(normalizeUnicodeDigitsAndOps(raw));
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
      let name = s.slice(i, j).toLowerCase();
      if (name === 'tg') name = 'tan';
      if (name === 'pi') {
        rawTokens.push({ kind: 'num', value: Math.PI });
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
      // Single-letter product (`xy` -> `x * y`, `abc` -> `a * b * c`) when pure ASCII letters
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
  return replaceCyrillicHomoglyphs(normalizeUnicodeDigitsAndOps(raw))
    .replace(/\s+/g, '')
    .toLowerCase();
}

const SAMPLE_POINTS = [0.7, 1.3, 2.1, 3.7, 5.3, -1.7, 4.1];

function compileTwoExpressions(
  exprA: string,
  exprB: string
): {
  astA: ExprNode;
  astB: ExprNode;
  allVars: string[];
} | null {
  const tokensA = tokenizeMath(exprA);
  const tokensB = tokenizeMath(exprB);
  if (!tokensA || !tokensB) return null;
  const astA = parseMathAst(tokensA);
  const astB = parseMathAst(tokensB);
  if (!astA || !astB) return null;
  const varsA = new Set<string>();
  const varsB = new Set<string>();
  collectVariables(astA, varsA);
  collectVariables(astB, varsB);
  return {
    astA,
    astB,
    allVars: Array.from(new Set([...varsA, ...varsB])),
  };
}

/**
 * Checks whether `(exprA)` and `(exprB)` are proportional by a non-zero constant scalar `k`
 * across multi-point sampling (used for equivalent rearranged equations and inequalities).
 */
function areExpressionsProportional(
  exprA: string,
  exprB: string,
  signConstraint: 'any_nonzero' | 'positive'
): boolean {
  const compiled = compileTwoExpressions(exprA, exprB);
  if (!compiled || compiled.allVars.length === 0) return false;
  const { astA, astB, allVars } = compiled;

  let expectedRatio: number | null = null;
  let validSamples = 0;

  for (let sIdx = 0; sIdx < SAMPLE_POINTS.length; sIdx++) {
    const env: Record<string, number> = {};
    allVars.forEach((vName, vIdx) => {
      env[vName] = SAMPLE_POINTS[(sIdx + vIdx * 2) % SAMPLE_POINTS.length] + vIdx * 0.37;
    });
    const vA = evalAst(astA, env);
    const vB = evalAst(astB, env);
    if (vA === null || vB === null || Math.abs(vB) < 1e-9) continue;
    const ratio = vA / vB;
    if (!Number.isFinite(ratio) || Math.abs(ratio) < 1e-9) return false;
    if (signConstraint === 'positive' && ratio <= 0) return false;
    if (expectedRatio === null) {
      expectedRatio = ratio;
    } else {
      const tol = 1e-4 * Math.max(1, Math.abs(expectedRatio), Math.abs(ratio));
      if (Math.abs(ratio - expectedRatio) > tol) return false;
    }
    validSamples++;
  }

  return validSamples >= 3 && expectedRatio !== null;
}

function parseRelationalExpression(raw: string): { lhs: string; op: RelOp; rhs: string } | null {
  const norm = normalizeUnicodeDigitsAndOps(raw);
  const match = /^(.+?)\s*(<=|>=|!=|≈|<|>)\s*(.+)$/.exec(norm);
  if (!match) return null;
  const op = match[2] as RelOp;
  const lhs = match[1].trim();
  const rhs = match[3].trim();
  // Reject chained inequalities like `1 < x < 5` from naive binary split
  if (/(<=|>=|!=|≈|<|>|=)/.test(lhs) || /(<=|>=|!=|≈|<|>|=)/.test(rhs)) {
    return null;
  }
  return { lhs, op, rhs };
}

function canonicalizeInequality(rel: { lhs: string; op: RelOp; rhs: string }): {
  lhs: string;
  op: '>=' | '>' | '!=' | '≈';
  rhs: string;
} {
  if (rel.op === '<') return { lhs: rel.rhs, op: '>', rhs: rel.lhs };
  if (rel.op === '<=') return { lhs: rel.rhs, op: '>=', rhs: rel.lhs };
  return { lhs: rel.lhs, op: rel.op, rhs: rel.rhs };
}

function areLogicOrSetExpressionsEquivalent(actual: string, expected: string): boolean {
  const logicRe = /[∧∨¬→⇔∈∉∪∩∅∀∃]|->|<->|=>|<=>|&&/;
  if (!logicRe.test(actual) || !logicRe.test(expected)) return false;
  const normLogic = (s: string) =>
    replaceCyrillicHomoglyphs(s)
      .replace(/<=>|<->/g, '⇔')
      .replace(/=>|->/g, '→')
      .replace(/&&/g, '∧')
      .replace(/<=/g, '≤')
      .replace(/>=/g, '≥')
      .replace(/!=/g, '≠')
      .replace(/\s+/g, '')
      .toLowerCase();
  return normLogic(actual) === normLogic(expected);
}

function isIsolatedSingleVarWithConstantRhs(expr: string): string | null {
  const parts = expr.split('=');
  if (parts.length !== 2) return null;
  const lhs = replaceCyrillicHomoglyphs(parts[0].trim());
  const rhs = parts[1].trim();
  if (/^[a-zA-Z]$/.test(lhs)) {
    const rhsVal = evaluateSafeMathExpression(rhs);
    if (rhsVal !== null) return rhs;
  }
  const rhsAlt = replaceCyrillicHomoglyphs(parts[1].trim());
  if (/^[a-zA-Z]$/.test(rhsAlt)) {
    const lhsVal = evaluateSafeMathExpression(parts[0].trim());
    if (lhsVal !== null) return parts[0].trim();
  }
  return null;
}

function areSingleExpressionsEquivalent(
  actualExpr: string,
  expectedExpr: string,
  numericTolerance?: number
): boolean {
  const normA = normalizeSymbolicFallback(actualExpr);
  const normB = normalizeSymbolicFallback(expectedExpr);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  if (areLogicOrSetExpressionsEquivalent(actualExpr, expectedExpr)) {
    return true;
  }

  // Relational inequalities (`<`, `<=`, `>`, `>=`, `!=`, `≈`)
  const relA = parseRelationalExpression(actualExpr);
  const relB = parseRelationalExpression(expectedExpr);
  if (relA || relB) {
    if (!relA || !relB) return false;
    const canA = canonicalizeInequality(relA);
    const canB = canonicalizeInequality(relB);
    if (canA.op !== canB.op) return false;
    if (canA.op === '≈') {
      return (
        (areSingleExpressionsEquivalent(canA.lhs, canB.lhs, numericTolerance) &&
          areSingleExpressionsEquivalent(canA.rhs, canB.rhs, numericTolerance)) ||
        (areSingleExpressionsEquivalent(canA.lhs, canB.rhs, numericTolerance) &&
          areSingleExpressionsEquivalent(canA.rhs, canB.lhs, numericTolerance))
      );
    }
    if (
      areSingleExpressionsEquivalent(canA.lhs, canB.lhs, numericTolerance) &&
      areSingleExpressionsEquivalent(canA.rhs, canB.rhs, numericTolerance)
    ) {
      return true;
    }
    if (
      canA.op === '!=' &&
      areSingleExpressionsEquivalent(canA.lhs, canB.rhs, numericTolerance) &&
      areSingleExpressionsEquivalent(canA.rhs, canB.lhs, numericTolerance)
    ) {
      return true;
    }
    return areExpressionsProportional(
      `(${canA.lhs})-(${canA.rhs})`,
      `(${canB.lhs})-(${canB.rhs})`,
      canA.op === '!=' ? 'any_nonzero' : 'positive'
    );
  }

  // Equations (`lhs = rhs`)
  if (actualExpr.includes('=') && expectedExpr.includes('=')) {
    const aParts = actualExpr.split('=');
    const bParts = expectedExpr.split('=');
    if (aParts.length === 2 && bParts.length === 2) {
      if (
        (areSingleExpressionsEquivalent(aParts[0], bParts[0], numericTolerance) &&
          areSingleExpressionsEquivalent(aParts[1], bParts[1], numericTolerance)) ||
        (areSingleExpressionsEquivalent(aParts[0], bParts[1], numericTolerance) &&
          areSingleExpressionsEquivalent(aParts[1], bParts[0], numericTolerance))
      ) {
        return true;
      }
      if (
        areExpressionsProportional(
          `(${aParts[0]})-(${aParts[1]})`,
          `(${bParts[0]})-(${bParts[1]})`,
          'any_nonzero'
        )
      ) {
        return true;
      }
    }
    return false;
  }

  // Root-only shortcut: e.g. student typed `x = 27` when expected is `27` (or vice versa)
  if (actualExpr.includes('=') !== expectedExpr.includes('=')) {
    const constFromA = actualExpr.includes('=')
      ? isIsolatedSingleVarWithConstantRhs(actualExpr)
      : null;
    const constFromB = expectedExpr.includes('=')
      ? isIsolatedSingleVarWithConstantRhs(expectedExpr)
      : null;
    if (constFromA !== null && evaluateSafeMathExpression(expectedExpr) !== null) {
      return areSingleExpressionsEquivalent(constFromA, expectedExpr, numericTolerance);
    }
    if (constFromB !== null && evaluateSafeMathExpression(actualExpr) !== null) {
      return areSingleExpressionsEquivalent(actualExpr, constFromB, numericTolerance);
    }
    return false;
  }

  const compiled = compileTwoExpressions(actualExpr, expectedExpr);
  if (!compiled) return false;
  const { astA, astB, allVars } = compiled;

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

function parseQuotientRemainderTuple(raw: string): { quotient: string; remainder: string } | null {
  const cleaned = raw.trim().replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  const match =
    /^(-?\d+)\s*(?:,|;)?\s*(?:остача|ост\.?|rem\.?|r|та|і)\s*[:=]?\s*(\d+)$/i.exec(cleaned);
  if (!match) return null;
  return {
    quotient: String(Number(match[1])),
    remainder: String(Number(match[2])),
  };
}

/** Splits expected alternatives on `|` while preserving `|expr|` absolute-value bars. */
export function splitAnswerAlternatives(expectedStr: string): string[] {
  if (!expectedStr.includes('|')) return [expectedStr];
  const tokens: string[] = [];
  const masked = expectedStr.replace(
    /(^|[=<>!≈+\-*/^(\s])\|([^|=<>]+)\|(?=$|[=<>!≈+\-*/^)\s])/g,
    (_, lead: string, inner: string) => {
      const idx = tokens.push(`|${inner}|`) - 1;
      return `${lead}__ABS_TOKEN_${idx}__`;
    }
  );
  return masked
    .split('|')
    .map((part) =>
      part
        .replace(/__ABS_TOKEN_(\d+)__/g, (_, i: string) => tokens[Number(i)] || '')
        .trim()
    )
    .filter(Boolean);
}

/**
 * Checks if `actual` and `expected` represent the same mathematical, fractional,
 * percentage, algebraic, formula, inequality, logic, or chemical answer.
 * Also supports pipe-separated alternative accepted answers in `expected` (e.g. `0.5|1/2`).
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
  const actualRem = parseQuotientRemainderTuple(actualStr);

  const alternatives = splitAnswerAlternatives(expectedStr);

  return alternatives.some((alt) => {
    const cleanAlt = stripExpectedUnit(alt, expectedUnit);
    if (actualRem) {
      const altRem = parseQuotientRemainderTuple(cleanAlt);
      if (altRem) {
        return (
          actualRem.quotient === altRem.quotient &&
          actualRem.remainder === altRem.remainder
        );
      }
    }
    return (
      actualStr.toLowerCase() === cleanAlt.toLowerCase() ||
      areSingleExpressionsEquivalent(actualStr, cleanAlt, tolerance)
    );
  });
}

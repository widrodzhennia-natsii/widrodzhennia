import {
  normalizeUnicodeDigitsAndOps,
  replaceCyrillicHomoglyphs,
} from './unicodeAndHomoglyphs';

export type Token =
  | { kind: 'num'; value: number }
  | { kind: 'ident'; name: string }
  | { kind: 'op'; op: '+' | '-' | '*' | '/' | '^' }
  | { kind: 'lparen' }
  | { kind: 'rparen' };

export type ExprNode =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'unary'; op: '+' | '-'; arg: ExprNode }
  | { kind: 'bin'; op: '+' | '-' | '*' | '/' | '^'; left: ExprNode; right: ExprNode }
  | { kind: 'call'; fn: string; arg: ExprNode };

export const ALLOWED_FUNCTIONS = new Set(['sqrt', 'abs', 'sin', 'cos', 'tan', 'ln', 'log']);

export function tokenizeMath(raw: string): Token[] | null {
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

export function parseMathAst(tokens: Token[]): ExprNode | null {
  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): ExprNode | null => parseAddSub();

  const parseAddSub = (): ExprNode | null => {
    let left = parseMulDiv();
    if (!left) return null;
    for (;;) {
      const tok = peek();
      if (tok?.kind !== 'op' || (tok.op !== '+' && tok.op !== '-')) break;
      consume();
      const right = parseMulDiv();
      if (!right) return null;
      left = { kind: 'bin', op: tok.op, left, right };
    }
    return left;
  };

  const parseMulDiv = (): ExprNode | null => {
    let left = parseUnary();
    if (!left) return null;
    for (;;) {
      const tok = peek();
      if (tok?.kind !== 'op' || (tok.op !== '*' && tok.op !== '/')) break;
      consume();
      const right = parseUnary();
      if (!right) return null;
      left = { kind: 'bin', op: tok.op, left, right };
    }
    return left;
  };

  const parseUnary = (): ExprNode | null => {
    const tok = peek();
    if (tok?.kind === 'op' && (tok.op === '+' || tok.op === '-')) {
      consume();
      const arg = parseUnary();
      if (!arg) return null;
      return { kind: 'unary', op: tok.op, arg };
    }
    return parsePow();
  };

  const parsePow = (): ExprNode | null => {
    const base = parsePrimary();
    if (!base) return null;
    const tok = peek();
    if (tok?.kind === 'op' && tok.op === '^') {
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

export function collectVariables(node: ExprNode, out: Set<string>): void {
  if (node.kind === 'var') out.add(node.name);
  else if (node.kind === 'unary' || node.kind === 'call') collectVariables(node.arg, out);
  else if (node.kind === 'bin') {
    collectVariables(node.left, out);
    collectVariables(node.right, out);
  }
}

export function evalAst(node: ExprNode, env: Record<string, number>): number | null {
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

/** Extracts normalized variable names from an expression or equation (LHS/RHS) safely without eval. */
export function extractMathVariables(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const parts = trimmed.includes('=') ? trimmed.split('=') : [trimmed];
  const out = new Set<string>();
  for (const part of parts) {
    const tokens = tokenizeMath(part.trim());
    if (!tokens) continue;
    const ast = parseMathAst(tokens);
    if (ast) {
      collectVariables(ast, out);
    } else {
      for (const tok of tokens) {
        if (tok.kind === 'ident' && !ALLOWED_FUNCTIONS.has(tok.name)) {
          if (tok.name.length > 1 && /^[a-z]+$/.test(tok.name)) {
            for (const ch of tok.name) out.add(ch);
          } else {
            out.add(tok.name);
          }
        }
      }
    }
  }
  return Array.from(out);
}

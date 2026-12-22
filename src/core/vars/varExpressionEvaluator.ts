import { normalizeNumericDecimalInput } from '../math/decimalNormalization';

/**
 * Safe Recursive-Descent Tokenizer & Expression Evaluator (zero `eval` / `Function`).
 */

export type VarPrimitive = number | string | boolean;

type TokenType = 'num' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma' | 'qmark' | 'colon';

interface ExprToken {
  type: TokenType;
  value: string;
}

function tokenizeExpression(input: string): ExprToken[] {
  const tokens: ExprToken[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    const three = input.slice(i, i + 3);
    if (three === '===' || three === '!==') {
      tokens.push({ type: 'op', value: three === '===' ? '==' : '!=' });
      i += 3;
      continue;
    }

    const two = input.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }
    if (ch === '?') {
      tokens.push({ type: 'qmark', value: '?' });
      i++;
      continue;
    }
    if (ch === ':') {
      tokens.push({ type: 'colon', value: ':' });
      i++;
      continue;
    }

    if ('+-*/%^<>!'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let seenDot = false;
      while (i < input.length && (/[0-9]/.test(input[i]) || (!seenDot && input[i] === '.'))) {
        if (input[i] === '.') seenDot = true;
        numStr += input[i];
        i++;
      }
      tokens.push({ type: 'num', value: numStr });
      continue;
    }

    if (/[a-zA-Z_а-яА-ЯіІїЇєЄґҐ]/.test(ch)) {
      let ident = '';
      while (i < input.length && /[a-zA-Z0-9_а-яА-ЯіІїЇєЄґҐ]/.test(input[i])) {
        ident += input[i];
        i++;
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }

    i++;
  }
  return tokens;
}

const MATH_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  round: (x, digits = 0) => {
    const f = Math.pow(10, Math.max(0, Math.min(8, Math.trunc(digits))));
    return Math.round(x * f) / f;
  },
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  abs: (x) => Math.abs(x),
  min: (...args) => (args.length ? Math.min(...args) : 0),
  max: (...args) => (args.length ? Math.max(...args) : 0),
  sqrt: (x) => (x >= 0 ? Math.sqrt(x) : 0),
  pow: (x, y) => Math.pow(x, y),
  gcd: (a, b) => {
    let x = Math.abs(Math.trunc(Number.isFinite(a) ? a : 0));
    let y = Math.abs(Math.trunc(Number.isFinite(b) ? b : 0));
    while (y !== 0) {
      const t = y;
      y = x % y;
      x = t;
    }
    return x || 1;
  },
};

export interface ExpressionTraceResult {
  value: number;
  usedVars: string[];
  undefinedVars: string[];
  unknownFunctions: string[];
}

function toNum(v: VarPrimitive): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const cleaned = normalizeNumericDecimalInput(String(v));
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toBool(v: VarPrimitive): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0 && !Number.isNaN(v);
  return String(v).trim() !== '' && v !== 'false' && v !== '0';
}

function lookupEnvKey(env: Record<string, VarPrimitive>, name: string): string | null {
  if (Object.prototype.hasOwnProperty.call(env, name)) return name;
  const lower = name.toLowerCase();
  const ciMatches = Object.keys(env).filter((k) => k.toLowerCase() === lower);
  return ciMatches.length === 1 ? ciMatches[0] : null;
}

/**
 * Recursive-descent safe expression evaluator with diagnostic tracing.
 * Supports arithmetic (+ - * / % ^), comparisons (< <= > >= == != === !==),
 * logic (&& || !), ternary (?:), parentheses, variables, and safe math functions.
 */
export function evaluateSafeExpressionWithTrace(
  expression: string,
  env: Record<string, VarPrimitive> = {},
  extraFunctions?: Record<string, (...args: number[]) => number>
): ExpressionTraceResult {
  const usedVarsSet = new Set<string>();
  const undefinedVarsSet = new Set<string>();
  const unknownFunctionsSet = new Set<string>();

  const tokens = tokenizeExpression(String(expression || ''));
  if (tokens.length === 0) {
    return { value: 0, usedVars: [], undefinedVars: [], unknownFunctions: [] };
  }
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseTernary = (): number => {
    const cond = parseOr();
    if (peek()?.type === 'qmark') {
      consume();
      const whenTrue = parseTernary();
      if (peek()?.type === 'colon') {
        consume();
        const whenFalse = parseTernary();
        return toBool(cond) ? whenTrue : whenFalse;
      }
      return whenTrue;
    }
    return cond;
  };

  const parseOr = (): number => {
    let left = parseAnd();
    while (peek()?.type === 'op' && peek()?.value === '||') {
      consume();
      const right = parseAnd();
      left = toBool(left) || toBool(right) ? 1 : 0;
    }
    return left;
  };

  const parseAnd = (): number => {
    let left = parseEquality();
    while (peek()?.type === 'op' && peek()?.value === '&&') {
      consume();
      const right = parseEquality();
      left = toBool(left) && toBool(right) ? 1 : 0;
    }
    return left;
  };

  const parseEquality = (): number => {
    let left = parseComparison();
    while (peek()?.type === 'op' && (peek()?.value === '==' || peek()?.value === '!=')) {
      const op = consume().value;
      const right = parseComparison();
      left = op === '==' ? (Math.abs(left - right) < 1e-9 ? 1 : 0) : Math.abs(left - right) >= 1e-9 ? 1 : 0;
    }
    return left;
  };

  const parseComparison = (): number => {
    let left = parseAddSub();
    while (peek()?.type === 'op' && ['<', '<=', '>', '>='].includes(peek()!.value)) {
      const op = consume().value;
      const right = parseAddSub();
      if (op === '<') left = left < right ? 1 : 0;
      else if (op === '<=') left = left <= right ? 1 : 0;
      else if (op === '>') left = left > right ? 1 : 0;
      else if (op === '>=') left = left >= right ? 1 : 0;
    }
    return left;
  };

  const parseAddSub = (): number => {
    let left = parseMulDiv();
    while (peek()?.type === 'op' && (peek()?.value === '+' || peek()?.value === '-')) {
      const op = consume().value;
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseMulDiv = (): number => {
    let left = parsePower();
    while (peek()?.type === 'op' && ['*', '/', '%'].includes(peek()!.value)) {
      const op = consume().value;
      const right = parsePower();
      if (op === '*') left = left * right;
      else if (op === '/') left = Math.abs(right) < 1e-12 ? 0 : left / right;
      else left = Math.abs(right) < 1e-12 ? 0 : left % right;
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek()?.type === 'op' && peek()?.value === '^') {
      consume();
      const exp = parsePower();
      const res = Math.pow(base, exp);
      return Number.isFinite(res) ? res : 0;
    }
    return base;
  };

  const parseUnary = (): number => {
    const tk = peek();
    if (tk?.type === 'op' && (tk.value === '-' || tk.value === '+' || tk.value === '!')) {
      consume();
      const val = parseUnary();
      if (tk.value === '-') return -val;
      if (tk.value === '!') return toBool(val) ? 0 : 1;
      return val;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tk = peek();
    if (!tk) return 0;

    if (tk.type === 'num') {
      consume();
      const n = Number(tk.value);
      return Number.isFinite(n) ? n : 0;
    }

    if (tk.type === 'lparen') {
      consume();
      const inside = parseTernary();
      if (peek()?.type === 'rparen') consume();
      return inside;
    }

    if (tk.type === 'ident') {
      consume();
      const name = tk.value;

      if (peek()?.type === 'lparen') {
        consume();
        const args: number[] = [];
        while (peek() && peek()!.type !== 'rparen') {
          args.push(parseTernary());
          if (peek()?.type === 'comma') consume();
          else break;
        }
        if (peek()?.type === 'rparen') consume();

        const fn =
          (extraFunctions && extraFunctions[name.toLowerCase()]) ||
          MATH_FUNCTIONS[name.toLowerCase()];
        if (fn) {
          const out = fn(...args);
          return Number.isFinite(out) ? out : 0;
        }
        unknownFunctionsSet.add(name);
        return 0;
      }

      // Check user-defined variables BEFORE constants so a variable named `e` or `pi` isn't shadowed!
      const envKey = lookupEnvKey(env, name);
      if (envKey !== null) {
        usedVarsSet.add(envKey);
        return toNum(env[envKey]);
      }

      if (name === 'pi' || name === 'PI') return Math.PI;
      if (name === 'e') return Math.E;
      if (name === 'true') return 1;
      if (name === 'false') return 0;

      undefinedVarsSet.add(name);
      return 0;
    }

    consume();
    return 0;
  };

  try {
    const result = parseTernary();
    const safeResult = Number.isFinite(result) ? Number(result.toPrecision(12)) : 0;
    return {
      value: safeResult,
      usedVars: Array.from(usedVarsSet),
      undefinedVars: Array.from(undefinedVarsSet),
      unknownFunctions: Array.from(unknownFunctionsSet),
    };
  } catch {
    return {
      value: 0,
      usedVars: Array.from(usedVarsSet),
      undefinedVars: Array.from(undefinedVarsSet),
      unknownFunctions: Array.from(unknownFunctionsSet),
    };
  }
}

export function evaluateSafeExpression(
  expression: string,
  env: Record<string, VarPrimitive> = {},
  extraFunctions?: Record<string, (...args: number[]) => number>
): number {
  return evaluateSafeExpressionWithTrace(expression, env, extraFunctions).value;
}

export function evaluateBooleanCondition(
  conditionExpr: string,
  env: Record<string, VarPrimitive> = {}
): boolean {
  if (!conditionExpr || !conditionExpr.trim()) return false;
  return evaluateSafeExpressionWithTrace(conditionExpr, env).value !== 0;
}

import { normalizeNumericDecimalInput } from '../../core/math/decimalNormalization';

/**
 * Safe recursive-descent spreadsheet formula evaluator (zero eval / zero new Function).
 * Supports cell coordinates A1:E6, ranges B2:B5, arithmetic (+ - * / ^),
 * comparisons (=, <>, !=, <, <=, >, >=), and functions SUM, AVERAGE/AVG, MIN, MAX, COUNT, IF.
 */

export type CellValue = number | string | boolean;
export type CellMap = Record<string, string>;

const COLS = ['A', 'B', 'C', 'D', 'E'] as const;
const ROWS = [1, 2, 3, 4, 5, 6] as const;

export function getSpreadsheetCols(): readonly string[] {
  return COLS;
}

export function getSpreadsheetRows(): readonly number[] {
  return ROWS;
}

function colToIndex(col: string): number {
  return (COLS as readonly string[]).indexOf(col.toUpperCase());
}

function expandRange(startRef: string, endRef: string): string[] {
  const m1 = startRef.toUpperCase().match(/^([A-E])([1-6])$/);
  const m2 = endRef.toUpperCase().match(/^([A-E])([1-6])$/);
  if (!m1 || !m2) return [];
  const c1 = colToIndex(m1[1]);
  const c2 = colToIndex(m2[1]);
  const r1 = Number(m1[2]);
  const r2 = Number(m2[2]);
  if (c1 === -1 || c2 === -1) return [];
  const minC = Math.min(c1, c2);
  const maxC = Math.max(c1, c2);
  const minR = Math.min(r1, r2);
  const maxR = Math.max(r1, r2);
  const coords: string[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      coords.push(`${COLS[c]}${r}`);
    }
  }
  return coords;
}

type SheetToken =
  | { kind: 'num'; val: number }
  | { kind: 'str'; val: string }
  | { kind: 'cell'; coord: string }
  | { kind: 'ident'; name: string }
  | { kind: 'op'; op: string }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'comma' }
  | { kind: 'colon' };

function tokenizeFormula(expr: string): SheetToken[] {
  const tokens: SheetToken[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      let buf = '';
      while (j < expr.length && expr[j] !== quote) {
        buf += expr[j++];
      }
      tokens.push({ kind: 'str', val: buf });
      i = j + 1;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(expr[i + 1] || ''))) {
      let j = i;
      while (j < expr.length && /[0-9.]/.test(expr[j])) j++;
      const num = Number(expr.slice(i, j));
      tokens.push({ kind: 'num', val: Number.isFinite(num) ? num : 0 });
      i = j;
      continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) j++;
      const word = expr.slice(i, j).toUpperCase();
      if (/^[A-E][1-6]$/.test(word)) {
        tokens.push({ kind: 'cell', coord: word });
      } else {
        tokens.push({ kind: 'ident', name: word });
      }
      i = j;
      continue;
    }
    if (
      (ch === '<' && (expr[i + 1] === '=' || expr[i + 1] === '>')) ||
      (ch === '>' && expr[i + 1] === '=') ||
      (ch === '!' && expr[i + 1] === '=')
    ) {
      tokens.push({ kind: 'op', op: expr.slice(i, i + 2) });
      i += 2;
      continue;
    }
    if ('+-*/^=<>'.includes(ch)) {
      tokens.push({ kind: 'op', op: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',' || ch === ';') {
      tokens.push({ kind: 'comma' });
      i++;
      continue;
    }
    if (ch === ':') {
      tokens.push({ kind: 'colon' });
      i++;
      continue;
    }
    throw new Error(`Невідомий символ у формулі: "${ch}"`);
  }
  return tokens;
}

function toNumber(v: CellValue): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const trimmed = normalizeNumericDecimalInput(String(v));
  if (!trimmed) return 0;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) throw new Error(`Очікувалося число замість "${v}"`);
  return n;
}

export function evaluateCell(
  coord: string,
  cells: CellMap,
  visiting: Set<string> = new Set()
): CellValue {
  const key = coord.toUpperCase();
  if (visiting.has(key)) throw new Error('Циклічне посилання');
  const raw = (cells[key] ?? '').trim();
  if (!raw) return '';
  if (!raw.startsWith('=')) {
    const normalized = normalizeNumericDecimalInput(raw);
    if (/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(normalized)) {
      return Number(normalized);
    }
    return raw;
  }

  visiting.add(key);
  try {
    const tokens = tokenizeFormula(raw.slice(1));
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseRangeOrExpr = (): CellValue[] => {
      const cur = peek();
      const next = tokens[pos + 1];
      const after = tokens[pos + 2];
      if (cur?.kind === 'cell' && next?.kind === 'colon' && after?.kind === 'cell') {
        consume();
        consume();
        consume();
        const coords = expandRange(cur.coord, after.coord);
        return coords.map((c) => evaluateCell(c, cells, new Set(visiting)));
      }
      return [parseComparison()];
    };

    const parseComparison = (): CellValue => {
      const left = parseAddSub();
      const opTok = peek();
      if (
        opTok?.kind === 'op' &&
        ['=', '<>', '!=', '<', '<=', '>', '>='].includes(opTok.op)
      ) {
        consume();
        const right = parseAddSub();
        switch (opTok.op) {
          case '=':
            return typeof left === 'number' || typeof right === 'number'
              ? Number(left) === Number(right)
              : String(left) === String(right);
          case '<>':
          case '!=':
            return typeof left === 'number' || typeof right === 'number'
              ? Number(left) !== Number(right)
              : String(left) !== String(right);
          case '<':
            return toNumber(left) < toNumber(right);
          case '<=':
            return toNumber(left) <= toNumber(right);
          case '>':
            return toNumber(left) > toNumber(right);
          case '>=':
            return toNumber(left) >= toNumber(right);
        }
      }
      return left;
    };

    const parseAddSub = (): CellValue => {
      let left = parseMulDiv();
      for (;;) {
        const nextTok = peek();
        if (!nextTok || nextTok.kind !== 'op' || (nextTok.op !== '+' && nextTok.op !== '-')) {
          break;
        }
        consume();
        const right = parseMulDiv();
        left = nextTok.op === '+' ? toNumber(left) + toNumber(right) : toNumber(left) - toNumber(right);
      }
      return left;
    };

    const parseMulDiv = (): CellValue => {
      let left = parsePow();
      for (;;) {
        const nextTok = peek();
        if (!nextTok || nextTok.kind !== 'op' || (nextTok.op !== '*' && nextTok.op !== '/')) {
          break;
        }
        consume();
        const right = parsePow();
        if (nextTok.op === '*') {
          left = toNumber(left) * toNumber(right);
        } else {
          const denom = toNumber(right);
          if (Math.abs(denom) < 1e-12) throw new Error('#DIV/0!');
          left = toNumber(left) / denom;
        }
      }
      return left;
    };

    const parsePow = (): CellValue => {
      const base = parseUnary();
      const nextTok = peek();
      if (nextTok?.kind === 'op' && nextTok.op === '^') {
        consume();
        const exp = parseUnary();
        return Math.pow(toNumber(base), toNumber(exp));
      }
      return base;
    };

    const parseUnary = (): CellValue => {
      const nextTok = peek();
      if (nextTok?.kind === 'op' && (nextTok.op === '-' || nextTok.op === '+')) {
        consume();
        const val = parseUnary();
        return nextTok.op === '-' ? -toNumber(val) : toNumber(val);
      }
      return parsePrimary();
    };

    const parsePrimary = (): CellValue => {
      const tok = peek();
      if (!tok) throw new Error('Незавершена формула');
      if (tok.kind === 'num') {
        consume();
        return tok.val;
      }
      if (tok.kind === 'str') {
        consume();
        return tok.val;
      }
      if (tok.kind === 'cell') {
        consume();
        const v = evaluateCell(tok.coord, cells, new Set(visiting));
        return v === '' ? 0 : v;
      }
      if (tok.kind === 'ident') {
        consume();
        if (tok.name === 'TRUE') return true;
        if (tok.name === 'FALSE') return false;
        if (peek()?.kind === 'lparen') {
          consume();
          const args: CellValue[][] = [];
          if (peek()?.kind !== 'rparen') {
            args.push(parseRangeOrExpr());
            while (peek()?.kind === 'comma') {
              consume();
              args.push(parseRangeOrExpr());
            }
          }
          if (peek()?.kind !== 'rparen') throw new Error('Очікувалася дужка )');
          consume();
          return invokeSheetFunction(tok.name, args);
        }
        throw new Error(`Невідома функція або посилання: ${tok.name}`);
      }
      if (tok.kind === 'lparen') {
        consume();
        const inner = parseComparison();
        if (peek()?.kind !== 'rparen') throw new Error('Очікувалася дужка )');
        consume();
        return inner;
      }
      throw new Error('Синтаксична помилка');
    };

    const res = parseComparison();
    if (pos < tokens.length) throw new Error('Зайві символи у формулі');
    return res;
  } finally {
    visiting.delete(key);
  }
}

function invokeSheetFunction(fnName: string, args: CellValue[][]): CellValue {
  const flatNums = args
    .flat()
    .filter((v) => v !== '')
    .map((v) => toNumber(v));

  switch (fnName) {
    case 'SUM':
      return flatNums.reduce((acc, n) => acc + n, 0);
    case 'AVERAGE':
    case 'AVG':
      if (flatNums.length === 0) return 0;
      return flatNums.reduce((acc, n) => acc + n, 0) / flatNums.length;
    case 'MIN':
      return flatNums.length === 0 ? 0 : Math.min(...flatNums);
    case 'MAX':
      return flatNums.length === 0 ? 0 : Math.max(...flatNums);
    case 'COUNT':
      return flatNums.length;
    case 'ROUND': {
      const n = toNumber(args[0]?.[0] ?? 0);
      const digits = args[1]?.[0] !== undefined ? Math.round(toNumber(args[1][0])) : 0;
      const factor = Math.pow(10, digits);
      return Math.round(n * factor) / factor;
    }
    case 'IF': {
      const cond = args[0]?.[0];
      const truthy = Boolean(cond) && cond !== 0 && cond !== 'FALSE';
      return truthy ? (args[1]?.[0] ?? '') : (args[2]?.[0] ?? '');
    }
    default:
      throw new Error(`Непідтримувана функція: ${fnName}`);
  }
}

export function evaluateAllCells(
  cells: CellMap
): Record<string, { display: string; rawValue: CellValue | null; error?: string }> {
  const result: Record<string, { display: string; rawValue: CellValue | null; error?: string }> = {};
  for (const r of ROWS) {
    for (const c of COLS) {
      const coord = `${c}${r}`;
      try {
        const val = evaluateCell(coord, cells);
        let display = '';
        if (typeof val === 'number') {
          display = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)));
        } else if (typeof val === 'boolean') {
          display = val ? 'TRUE' : 'FALSE';
        } else {
          display = val;
        }
        result[coord] = { display, rawValue: val };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : undefined;
        result[coord] = {
          display: msg && msg.startsWith('#') ? msg : '#ERROR',
          rawValue: null,
          error: msg || 'Помилка формули',
        };
      }
    }
  }
  return result;
}

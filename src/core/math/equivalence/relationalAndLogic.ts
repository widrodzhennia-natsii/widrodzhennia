import {
  ExprNode,
  collectVariables,
  evalAst,
  evaluateSafeMathExpression,
  parseMathAst,
  tokenizeMath,
} from './tokenizeAndParseAst';
import {
  normalizeUnicodeDigitsAndOps,
  replaceCyrillicHomoglyphs,
} from './unicodeAndHomoglyphs';

export type RelOp = '<=' | '>=' | '<' | '>' | '!=' | '≈';

export const SAMPLE_POINTS = [0.7, 1.3, 2.1, 3.7, 5.3, -1.7, 4.1];

export function compileTwoExpressions(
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
export function areExpressionsProportional(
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

export function parseRelationalExpression(raw: string): { lhs: string; op: RelOp; rhs: string } | null {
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

export function canonicalizeInequality(rel: { lhs: string; op: RelOp; rhs: string }): {
  lhs: string;
  op: '>=' | '>' | '!=' | '≈';
  rhs: string;
} {
  if (rel.op === '<') return { lhs: rel.rhs, op: '>', rhs: rel.lhs };
  if (rel.op === '<=') return { lhs: rel.rhs, op: '>=', rhs: rel.lhs };
  return { lhs: rel.lhs, op: rel.op, rhs: rel.rhs };
}

export function areLogicOrSetExpressionsEquivalent(actual: string, expected: string): boolean {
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

export function isIsolatedSingleVarWithConstantRhs(expr: string): string | null {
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

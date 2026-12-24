import {
  evalAst,
  evaluateSafeMathExpression,
} from './tokenizeAndParseAst';
import {
  normalizeUnicodeDigitsAndOps,
  replaceCyrillicHomoglyphs,
} from './unicodeAndHomoglyphs';
import {
  parseQuotientRemainderTuple,
  splitAnswerAlternatives,
  stripExpectedUnit,
} from './unitsAndFractions';
import {
  SAMPLE_POINTS,
  areExpressionsProportional,
  areLogicOrSetExpressionsEquivalent,
  canonicalizeInequality,
  compileTwoExpressions,
  isIsolatedSingleVarWithConstantRhs,
  parseRelationalExpression,
} from './relationalAndLogic';

function normalizeSymbolicFallback(raw: string): string {
  return replaceCyrillicHomoglyphs(normalizeUnicodeDigitsAndOps(raw))
    .replace(/\s+/g, '')
    .toLowerCase();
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

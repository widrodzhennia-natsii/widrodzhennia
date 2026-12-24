import type {
  AnswerFieldSpec,
  AnswerMode,
  AnswerOrderMode,
  ExpressionCheckSpec,
  UnitPolicy,
} from '../contracts/campaign.contract';
import {
  areMathAnswersEquivalent,
  extractMathVariables,
  normalizeUnicodeDigitsAndOps,
  replaceCyrillicHomoglyphs,
  splitAnswerAlternatives,
  stripExpectedUnit,
} from './mathEquivalence';

export type AnswerEvalStatus =
  | 'correct'
  | 'empty'
  | 'missing_or_wrong_unit'
  | 'partial_match'
  | 'wrong_order'
  | 'invalid_variables'
  | 'incorrect';

export interface FieldEvalResult {
  id: string;
  isCorrect: boolean;
  status: AnswerEvalStatus;
  feedback?: string;
}

export interface AnswerEvaluationResult {
  isCorrect: boolean;
  status: AnswerEvalStatus;
  feedback?: string;
  matchedCount?: number;
  expectedCount?: number;
  fieldResults?: FieldEvalResult[];
}

export interface AnswerEvaluationOptions {
  answerMode?: AnswerMode;
  unit?: string;
  answerUnit?: string | string[];
  unitPolicy?: UnitPolicy;
  answerOrder?: AnswerOrderMode;
  answerTolerance?: number;
  expressionCheck?: ExpressionCheckSpec;
  answerFields?: AnswerFieldSpec[];
}

const KNOWN_INLINE_UNITS = [
  'см²',
  'м²',
  'дм²',
  'мм²',
  'км²',
  'см³',
  'м³',
  'см^2',
  'м^2',
  'кв. см',
  'кв. м',
  'грн',
  'год',
  'хв',
  'сек',
  'км/год',
  'м/с',
  'см',
  'мм',
  'дм',
  'км',
  'кг',
  'м',
  'г',
  'л',
  'с',
  '°',
  '%',
];

function collectUnitList(answerUnit?: string | string[], legacyUnit?: string): string[] {
  const out = new Set<string>();
  const add = (val: unknown) => {
    const clean = String(val ?? '').trim();
    if (clean) out.add(clean);
  };
  if (Array.isArray(answerUnit)) {
    answerUnit.forEach(add);
  } else if (answerUnit) {
    add(answerUnit);
  }
  if (legacyUnit) add(legacyUnit);
  return Array.from(out);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function inferTrailingUnit(expectedRaw: string): string | undefined {
  const trimmed = expectedRaw.trim();
  if (!trimmed) return undefined;
  for (const unit of KNOWN_INLINE_UNITS) {
    const re =
      unit === '°' || unit === '%'
        ? new RegExp(`${escapeRegExp(unit)}\\s*$`, 'i')
        : new RegExp(`(?:\\d|\\s)${escapeRegExp(unit)}\\.?\\s*$`, 'i');
    if (re.test(trimmed)) return unit;
  }
  return undefined;
}

function stripAnyUnit(raw: string, units: string[]): string {
  let curr = raw.trim();
  for (const unit of units) {
    const next = stripExpectedUnit(curr, unit);
    if (next !== curr) {
      curr = next;
    }
  }
  return curr;
}

function expandUnitAliases(unit: string): string[] {
  const clean = unit.trim();
  const lower = clean.toLowerCase();
  const aliases = new Set<string>([clean]);
  if (lower === '°' || lower.startsWith('град')) {
    aliases.add('°');
    aliases.add('град');
  } else if (lower === 'см²' || lower === 'см^2') {
    aliases.add('см²');
    aliases.add('см^2');
    aliases.add('кв. см');
    aliases.add('кв.см');
  } else if (lower === 'м²' || lower === 'м^2') {
    aliases.add('м²');
    aliases.add('м^2');
    aliases.add('кв. м');
    aliases.add('кв.м');
  }
  return Array.from(aliases);
}

function hasRequiredUnitInline(raw: string, requiredUnits: string[]): boolean {
  const trimmed = raw.trim();
  if (!trimmed || requiredUnits.length === 0) return false;
  for (const unit of requiredUnits) {
    for (const alias of expandUnitAliases(unit)) {
      const re =
        alias === '°' || alias === '%'
          ? new RegExp(`${escapeRegExp(alias)}\\s*$`, 'i')
          : new RegExp(`(?:\\d|\\s)${escapeRegExp(alias)}\\.?\\s*$`, 'i');
      if (re.test(trimmed)) return true;
    }
  }
  return false;
}

function detectTrailingUnexpectedUnit(raw: string): string | undefined {
  const trimmed = raw.trim();
  for (const unit of KNOWN_INLINE_UNITS) {
    const re =
      unit === '°' || unit === '%'
        ? new RegExp(`${escapeRegExp(unit)}\\s*$`, 'i')
        : new RegExp(`(?:\\d|\\s)${escapeRegExp(unit)}\\.?\\s*$`, 'i');
    if (re.test(trimmed)) return unit;
  }
  return undefined;
}

/**
 * Splits a multi-value student answer (`30, 60`, `30; 60`, `30 і 60`, `30° 60°`, `2,5; 3,5`)
 * without breaking decimal commas (`2,5`), mixed fractions (`1 1/2`), or algebraic expressions.
 */
export function splitMultiAnswerTokens(
  raw: string,
  options?: { allowTightCommaSplit?: boolean }
): string[] {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return [];

  // 1. Protect mixed fractions (`1 1/2`) from space splitting
  const protectedTokens: string[] = [];
  let working = trimmed.replace(/\b(-?\d+\s+\d+\s*\/\s*\d+)\b/g, (match) => {
    const idx = protectedTokens.push(match) - 1;
    return `__MIXED_${idx}__`;
  });

  // 2. Replace Ukrainian conjunctions (`і`, `та`, `й`, `або`) when acting as separators
  working = working.replace(
    /([\d°%a-zA-Zа-яА-ЯїієґЇІЄҐ)])\s+(?:і|та|й|або)\s+(?=[-+−\d(a-zA-Zа-яА-ЯїієґЇІЄҐ])/gi,
    '$1 ; '
  );

  // 3. Replace comma followed by whitespace (`, `) -> list separator (preserves `2,5` without space!)
  working = working.replace(/,\s+/g, ' ; ');

  // 4. Split by explicit `;` or newline first
  let parts = working
    .split(/[;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  // 5. Within each part, if there are whitespace-separated values without arithmetic operators (`30° 60°`, `2.5 3.5`, `30 60`)
  const expanded: string[] = [];
  for (const part of parts) {
    // Keep algebraic expressions, equations, or quotient-remainder strings intact
    if (/[+=<>^≤≥≠≈]|остач|ост\.|rem/i.test(part)) {
      expanded.push(part);
      continue;
    }
    // Check if spaces separate standalone numeric/unit tokens (e.g. `30 60`, `30° 60°`, `2,5 3,5`)
    // Avoid splitting `12 см` (number followed by unit word without digits) or `1 200` if single expected
    const spaceTokens = part.split(/\s+/).filter(Boolean);
    if (
      spaceTokens.length >= 2 &&
      spaceTokens.every((t) =>
        /^[-+−]?(?:\d+(?:[.,]\d+)?|[.,]\d+|__MIXED_\d+__)(?:°|%|см²|см|м²|м|грн)?$/i.test(t)
      )
    ) {
      expanded.push(...spaceTokens);
    } else {
      expanded.push(part);
    }
  }

  parts = expanded;

  // 6. Optional tight comma split (`30,60`) ONLY when explicitly allowed and unambiguous
  if (options?.allowTightCommaSplit && parts.length === 1 && parts[0].includes(',')) {
    const tight = parts[0].split(',').map((p) => p.trim()).filter(Boolean);
    if (tight.length >= 2) {
      parts = tight;
    }
  }

  return parts
    .map((p) =>
      p.replace(/__MIXED_(\d+)__/g, (_, i: string) => protectedTokens[Number(i)] || '')
    )
    .map((p) => p.trim())
    .filter(Boolean);
}

function evaluateSingleItem(
  actualRaw: string,
  expectedRaw: string,
  options: {
    answerMode?: AnswerMode;
    unitPolicy?: UnitPolicy;
    units: string[];
    tolerance?: number;
    expressionCheck?: ExpressionCheckSpec;
  }
): AnswerEvaluationResult {
  const actual = actualRaw.trim();
  const expected = expectedRaw.trim();
  if (!actual) {
    return { isCorrect: false, status: 'empty' };
  }

  const unitPolicy: UnitPolicy = options.unitPolicy ?? 'optional_strip';
  const expectedInferredUnit = inferTrailingUnit(expected);
  const allUnits = Array.from(
    new Set([
      ...options.units,
      ...(expectedInferredUnit ? [expectedInferredUnit] : []),
    ])
  );

  // 1. Expression / Equation checks (when mode is 'expression' or 'equation')
  if (options.answerMode === 'equation' || options.answerMode === 'expression') {
    const expectedAlts = splitAnswerAlternatives(expected);
    const expectedVars = Array.from(
      new Set(expectedAlts.flatMap((alt) => extractMathVariables(alt)))
    );
    const actualVars = extractMathVariables(actual);
    const requireVariables =
      options.expressionCheck?.requireVariables ?? expectedVars.length > 0;

    if (requireVariables && actualVars.length === 0) {
      const sampleVar = options.expressionCheck?.variables?.[0] || expectedVars[0] || 'x';
      return {
        isCorrect: false,
        status: 'invalid_variables',
        feedback: `Запишіть вираз або рівняння зі змінною (наприклад, ${sampleVar}), а не лише готове число.`,
      };
    }

    if (options.answerMode === 'equation' && !actual.includes('=')) {
      return {
        isCorrect: false,
        status: 'incorrect',
        feedback: 'У цьому завданні потрібно скласти повне рівняння зі знаком «=».',
      };
    }

    if (
      options.expressionCheck?.variables &&
      options.expressionCheck.variables.length > 0
    ) {
      const actualVarSet = new Set(actualVars.map((v) => v.toLowerCase()));
      const missingVars = options.expressionCheck.variables.filter(
        (v) => !actualVarSet.has(replaceCyrillicHomoglyphs(v).toLowerCase())
      );
      if (missingVars.length > 0) {
        return {
          isCorrect: false,
          status: 'invalid_variables',
          feedback: `Перевірте використання потрібних змінних у записі: ${missingVars.join(', ')}.`,
        };
      }
    }

    if (options.expressionCheck?.allowEquivalentForms === false) {
      const canonical = (s: string) =>
        replaceCyrillicHomoglyphs(normalizeUnicodeDigitsAndOps(s))
          .replace(/\s+/g, '')
          .toLowerCase();
      const actNorm = canonical(actual);
      const matched = expectedAlts.some((alt) => canonical(alt) === actNorm);
      return matched
        ? { isCorrect: true, status: 'correct' }
        : {
            isCorrect: false,
            status: 'incorrect',
            feedback: 'Перевірте точну форму запису виразу або рівняння.',
          };
    }

    const equiv = areMathAnswersEquivalent(actual, expected, options.tolerance, allUnits[0]);
    if (equiv) {
      return { isCorrect: true, status: 'correct' };
    }

    // Helpful partial hint for equations
    if (options.answerMode === 'equation' && actual.includes('=') && expected.includes('=')) {
      const [aL, aR] = actual.split('=');
      const [eL, eR] = expected.split('=');
      if (
        aL &&
        aR &&
        eL &&
        eR &&
        (areMathAnswersEquivalent(aL, eL, options.tolerance) ||
          areMathAnswersEquivalent(aR, eR, options.tolerance) ||
          areMathAnswersEquivalent(aL, eR, options.tolerance) ||
          areMathAnswersEquivalent(aR, eL, options.tolerance))
      ) {
        return {
          isCorrect: false,
          status: 'incorrect',
          feedback: 'Одна частина рівняння правильна — перевірте іншу частину або знаки.',
        };
      }
    }

    return {
      isCorrect: false,
      status: 'incorrect',
      feedback:
        options.answerMode === 'equation'
          ? 'Рівняння не відповідає умові задачі. Перевірте знаки, коефіцієнти й праву частину.'
          : 'Вираз не еквівалентний правильному. Перевірте операції та дужки.',
    };
  }

  // 2. Unit policy: 'required_inline'
  if (unitPolicy === 'required_inline' && allUnits.length > 0) {
    const hasRightUnit = hasRequiredUnitInline(actual, allUnits);
    const strippedActual = stripAnyUnit(actual, allUnits);
    const unexpectedUnit = !hasRightUnit ? detectTrailingUnexpectedUnit(actual) : undefined;
    const baseActualForCheck = unexpectedUnit
      ? stripExpectedUnit(strippedActual, unexpectedUnit)
      : strippedActual;

    const strippedExpectedAlts = splitAnswerAlternatives(expected).map((alt) =>
      stripAnyUnit(alt, allUnits)
    );

    const isNumericOrValueMatch = strippedExpectedAlts.some((expClean) => {
      // Guard against `%` being converted to /100 when one side stripped `%` and the other didn't
      if (allUnits.includes('%') && !hasRightUnit) {
        return (
          baseActualForCheck.toLowerCase() === expClean.toLowerCase() ||
          areMathAnswersEquivalent(baseActualForCheck, expClean, options.tolerance)
        );
      }
      return areMathAnswersEquivalent(baseActualForCheck, expClean, options.tolerance);
    });

    if (isNumericOrValueMatch && !hasRightUnit) {
      const displayUnit = allUnits[0];
      return {
        isCorrect: false,
        status: 'missing_or_wrong_unit',
        feedback: `Обчислення правильне, але в цьому завданні важливо також записати ${displayUnit === '°' ? 'знак °' : `одиницю «${displayUnit}»`}.`,
      };
    }

    if (isNumericOrValueMatch && hasRightUnit) {
      return { isCorrect: true, status: 'correct' };
    }

    return { isCorrect: false, status: 'incorrect' };
  }

  // 3. Standard / template_outside / optional_strip
  const strippedActual = stripAnyUnit(actual, allUnits);
  const matched = splitAnswerAlternatives(expected).some((alt) => {
    const strippedAlt = stripAnyUnit(alt, allUnits);
    return (
      areMathAnswersEquivalent(strippedActual, strippedAlt, options.tolerance, allUnits[0]) ||
      areMathAnswersEquivalent(actual, alt, options.tolerance, allUnits[0])
    );
  });

  return matched
    ? { isCorrect: true, status: 'correct' }
    : { isCorrect: false, status: 'incorrect' };
}

function matchUnorderedMultiset(
  actualItems: string[],
  expectedItems: string[],
  evalFn: (a: string, e: string) => AnswerEvaluationResult
): {
  allCorrect: boolean;
  matchedCount: number;
  unitWarnings: string[];
} {
  const n = expectedItems.length;
  const used = new Array<boolean>(actualItems.length).fill(false);
  let matchedCount = 0;
  const unitWarnings: string[] = [];

  for (let i = 0; i < n; i++) {
    let foundIdx = -1;
    for (let j = 0; j < actualItems.length; j++) {
      if (used[j]) continue;
      const res = evalFn(actualItems[j], expectedItems[i]);
      if (res.isCorrect) {
        foundIdx = j;
        break;
      } else if (res.status === 'missing_or_wrong_unit' && res.feedback) {
        unitWarnings.push(res.feedback);
      }
    }
    if (foundIdx !== -1) {
      used[foundIdx] = true;
      matchedCount++;
    }
  }

  return {
    allCorrect: matchedCount === n && actualItems.length === n,
    matchedCount,
    unitWarnings,
  };
}

/**
 * Evaluates a single-string student answer (supporting single values, multi-values,
 * unitPolicy enforcement, expressions, and equations).
 */
export function evaluateAnswerWithFormat(
  actual: string | number | undefined | null,
  expected: string | number | undefined | null,
  options: AnswerEvaluationOptions = {}
): AnswerEvaluationResult {
  const rawActual = String(actual ?? '').trim();
  const rawExpected = String(expected ?? '').trim();
  if (!rawActual) {
    return { isCorrect: false, status: 'empty' };
  }
  if (!rawExpected) {
    return { isCorrect: true, status: 'correct' };
  }

  const units = collectUnitList(options.answerUnit, options.unit);
  const evalOne = (a: string, e: string) =>
    evaluateSingleItem(a, e, {
      answerMode: options.answerMode,
      unitPolicy: options.unitPolicy,
      units,
      tolerance: options.answerTolerance,
      expressionCheck: options.expressionCheck,
    });

  // For expression / equation mode, keep whole formula intact (do not split by spaces/commas)
  if (options.answerMode === 'expression' || options.answerMode === 'equation') {
    return evalOne(rawActual, rawExpected);
  }

  // Check if expected is a multi-value tuple (`30, 60`, `30; 60`, `30 і 60`)
  const expectedAlts = splitAnswerAlternatives(rawExpected);
  // If expected has alternatives separated by `|` where each alt is single, try single first unless multi-tokens detected
  const firstAltTokens = splitMultiAnswerTokens(expectedAlts[0], { allowTightCommaSplit: true });
  const isExpectedMulti =
    firstAltTokens.length >= 2 &&
    !(options.answerMode === 'value' && expectedAlts.length === 1 && /^\d+,\d+$/.test(rawExpected));

  if (!isExpectedMulti) {
    const singleRes = evalOne(rawActual, rawExpected);
    if (singleRes.isCorrect || singleRes.status === 'missing_or_wrong_unit' || singleRes.status === 'invalid_variables') {
      return singleRes;
    }
    return singleRes;
  }

  // Multi-value comparison
  const allowTightCommaSplit = firstAltTokens.every((tok) => !tok.includes(','));
  const actualTokens = splitMultiAnswerTokens(rawActual, { allowTightCommaSplit });
  if (actualTokens.length === 0) {
    return { isCorrect: false, status: 'empty' };
  }

  const orderMode: AnswerOrderMode = options.answerOrder ?? 'unordered';
  let bestMatchedCount = 0;
  let bestTotal = firstAltTokens.length;
  let sawUnitWarning: string | undefined;
  let sawWrongOrder = false;

  for (const alt of expectedAlts) {
    const expTokens = splitMultiAnswerTokens(alt, { allowTightCommaSplit: true });
    if (expTokens.length === 0) continue;
    bestTotal = expTokens.length;

    if (orderMode === 'ordered') {
      let orderedMatches = 0;
      const len = Math.min(actualTokens.length, expTokens.length);
      for (let i = 0; i < len; i++) {
        const res = evalOne(actualTokens[i], expTokens[i]);
        if (res.isCorrect) orderedMatches++;
        else if (res.status === 'missing_or_wrong_unit' && res.feedback && !sawUnitWarning) {
          sawUnitWarning = res.feedback;
        }
      }
      if (orderedMatches === expTokens.length && actualTokens.length === expTokens.length) {
        return { isCorrect: true, status: 'correct', matchedCount: orderedMatches, expectedCount: expTokens.length };
      }
      const unorderedCheck = matchUnorderedMultiset(actualTokens, expTokens, evalOne);
      if (unorderedCheck.allCorrect) {
        sawWrongOrder = true;
      }
      if (orderedMatches > bestMatchedCount) bestMatchedCount = orderedMatches;
      if (!sawUnitWarning && unorderedCheck.unitWarnings[0]) sawUnitWarning = unorderedCheck.unitWarnings[0];
    } else {
      const unordered = matchUnorderedMultiset(actualTokens, expTokens, evalOne);
      if (unordered.allCorrect) {
        return {
          isCorrect: true,
          status: 'correct',
          matchedCount: unordered.matchedCount,
          expectedCount: expTokens.length,
        };
      }
      if (unordered.matchedCount > bestMatchedCount) bestMatchedCount = unordered.matchedCount;
      if (!sawUnitWarning && unordered.unitWarnings[0]) sawUnitWarning = unordered.unitWarnings[0];
    }
  }

  if (sawUnitWarning) {
    return {
      isCorrect: false,
      status: 'missing_or_wrong_unit',
      feedback: sawUnitWarning,
      matchedCount: bestMatchedCount,
      expectedCount: bestTotal,
    };
  }

  if (sawWrongOrder) {
    return {
      isCorrect: false,
      status: 'wrong_order',
      feedback: 'Усі значення правильні, але у цьому завданні важливий порядок запису.',
      matchedCount: bestMatchedCount,
      expectedCount: bestTotal,
    };
  }

  if (bestMatchedCount > 0 && bestMatchedCount < bestTotal) {
    return {
      isCorrect: false,
      status: 'partial_match',
      feedback:
        bestTotal === 2
          ? 'Одне значення правильне, перевірте друге.'
          : `Правильних значень: ${bestMatchedCount} із ${bestTotal}. Перевірте решту.`,
      matchedCount: bestMatchedCount,
      expectedCount: bestTotal,
    };
  }

  return {
    isCorrect: false,
    status: 'incorrect',
    matchedCount: bestMatchedCount,
    expectedCount: bestTotal,
  };
}

/**
 * Evaluates a multi-cell form (`answerFields[]`) returning per-field feedback and aggregate correctness.
 */
export function evaluateMultiFieldAnswers(
  valuesByFieldId: Record<string, string>,
  fields: AnswerFieldSpec[],
  options: Omit<AnswerEvaluationOptions, 'answerFields'> = {}
): AnswerEvaluationResult {
  if (!fields || fields.length === 0) {
    return { isCorrect: false, status: 'empty' };
  }

  const allEmpty = fields.every((f) => !String(valuesByFieldId[f.id] ?? '').trim());
  if (allEmpty) {
    return { isCorrect: false, status: 'empty' };
  }

  const globalUnits = collectUnitList(options.answerUnit, options.unit);
  const orderMode: AnswerOrderMode = options.answerOrder ?? 'ordered';

  const evalFieldPair = (rawVal: string, fieldSpec: AnswerFieldSpec): FieldEvalResult => {
    const modeFromKind: AnswerMode =
      fieldSpec.kind === 'equation'
        ? 'equation'
        : fieldSpec.kind === 'expression'
        ? 'expression'
        : 'value';
    const fieldUnits = fieldSpec.unit ? [fieldSpec.unit] : globalUnits;
    const res = evaluateSingleItem(rawVal, String(fieldSpec.expected), {
      answerMode: modeFromKind,
      unitPolicy: fieldSpec.unitPolicy ?? options.unitPolicy,
      units: fieldUnits,
      tolerance: options.answerTolerance,
      expressionCheck: options.expressionCheck,
    });
    return {
      id: fieldSpec.id,
      isCorrect: res.isCorrect,
      status: res.status,
      feedback: res.feedback,
    };
  };

  if (orderMode === 'unordered' && fields.every((f) => f.kind !== 'equation' && f.kind !== 'expression')) {
    const actualList = fields.map((f) => String(valuesByFieldId[f.id] ?? '').trim());
    const expectedList = fields.map((f) => String(f.expected));
    const res = matchUnorderedMultiset(actualList, expectedList, (a, e) =>
      evaluateSingleItem(a, e, {
        answerMode: 'value',
        unitPolicy: options.unitPolicy,
        units: globalUnits,
        tolerance: options.answerTolerance,
      })
    );
    if (res.allCorrect) {
      return {
        isCorrect: true,
        status: 'correct',
        matchedCount: fields.length,
        expectedCount: fields.length,
        fieldResults: fields.map((f) => ({ id: f.id, isCorrect: true, status: 'correct' })),
      };
    }
    if (res.unitWarnings[0]) {
      return {
        isCorrect: false,
        status: 'missing_or_wrong_unit',
        feedback: res.unitWarnings[0],
        matchedCount: res.matchedCount,
        expectedCount: fields.length,
      };
    }
    if (res.matchedCount > 0) {
      return {
        isCorrect: false,
        status: 'partial_match',
        feedback:
          fields.length === 2
            ? 'Одне значення правильне, перевірте друге.'
            : `Правильних значень: ${res.matchedCount} із ${fields.length}. Перевірте решту.`,
        matchedCount: res.matchedCount,
        expectedCount: fields.length,
      };
    }
    return {
      isCorrect: false,
      status: 'incorrect',
      matchedCount: 0,
      expectedCount: fields.length,
    };
  }

  const fieldResults = fields.map((f) => evalFieldPair(String(valuesByFieldId[f.id] ?? ''), f));
  const matchedCount = fieldResults.filter((r) => r.isCorrect).length;
  if (matchedCount === fields.length) {
    return {
      isCorrect: true,
      status: 'correct',
      matchedCount,
      expectedCount: fields.length,
      fieldResults,
    };
  }

  const firstUnitIssue = fieldResults.find((r) => r.status === 'missing_or_wrong_unit');
  if (firstUnitIssue) {
    return {
      isCorrect: false,
      status: 'missing_or_wrong_unit',
      feedback: firstUnitIssue.feedback,
      matchedCount,
      expectedCount: fields.length,
      fieldResults,
    };
  }

  const firstVarIssue = fieldResults.find((r) => r.status === 'invalid_variables');
  if (firstVarIssue) {
    return {
      isCorrect: false,
      status: 'invalid_variables',
      feedback: firstVarIssue.feedback,
      matchedCount,
      expectedCount: fields.length,
      fieldResults,
    };
  }

  if (matchedCount > 0) {
    return {
      isCorrect: false,
      status: 'partial_match',
      feedback:
        fields.length === 2
          ? 'Одне поле заповнено правильно, перевірте інше.'
          : `Правильно заповнено ${matchedCount} із ${fields.length} полів.`,
      matchedCount,
      expectedCount: fields.length,
      fieldResults,
    };
  }

  return {
    isCorrect: false,
    status: 'incorrect',
    feedback: fieldResults.find((r) => r.feedback)?.feedback,
    matchedCount: 0,
    expectedCount: fields.length,
    fieldResults,
  };
}

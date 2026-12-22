import type { DifficultyTier, StoryBlock } from '../contracts/campaign.contract';
import {
  evaluateSafeExpressionWithTrace,
  interpolateVarTemplate,
  resolveVarsSpecWithTrace,
  scaleVarsSpecForTier,
  VarDefinition,
  VarMap,
} from './var-engine';
import { resolveBlockVariability } from './variabilityStrategy';

export interface GenerativeIssue {
  code:
    | 'UNDEFINED_VAR_IN_FORMULA'
    | 'UNKNOWN_FUNCTION_IN_FORMULA'
    | 'UNRESOLVED_ANSWER_TEMPLATE'
    | 'EMPTY_OR_NAN_GENERATED_ANSWER'
    | 'INVARIANT_VIOLATION'
    | 'DEGENERATE_MIXED_FRACTION'
    | 'STATIC_ANSWER_WITH_DYNAMIC_VARS';
  path: string;
  message: string;
  suggestion: string;
}

export interface GenerativeSampleTrace {
  nonce: number;
  tier: DifficultyTier;
  vars: VarMap;
  resolvedAnswer: string | number | undefined;
  traceLines: string[];
}

export interface GenerativeVerificationResult {
  hasGenerativeSpec: boolean;
  isValid: boolean;
  errors: GenerativeIssue[];
  warnings: GenerativeIssue[];
  formulaTraceLines: string[];
  samples: GenerativeSampleTrace[];
}

function hasUnresolvedTemplateTag(val: unknown): string | null {
  if (typeof val !== 'string' || !val.includes('{{')) return null;
  const re = /\{\{\s*([^{}]+)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(val)) !== null) {
    const inner = m[1].trim();
    // Skip non-variable widget tokens (keep `expr:` flagged if unresolved)
    if (/^[a-zA-Z_][a-zA-Z0-9_-]*\s*:/.test(inner) && !inner.startsWith('expr:')) {
      continue;
    }
    return m[0];
  }
  return null;
}

function unwrapTierVars(
  rawTierOverrides: Record<string, any> | undefined
): Record<string, VarDefinition> {
  if (!rawTierOverrides || typeof rawTierOverrides !== 'object') return {};
  if (
    rawTierOverrides.vars &&
    typeof rawTierOverrides.vars === 'object' &&
    !Array.isArray(rawTierOverrides.vars)
  ) {
    return {
      ...Object.fromEntries(
        Object.entries(rawTierOverrides).filter(([k]) => k !== 'vars')
      ),
      ...rawTierOverrides.vars,
    } as Record<string, VarDefinition>;
  }
  return rawTierOverrides as Record<string, VarDefinition>;
}

function detectGenerativeBlock(blk: Record<string, any>): boolean {
  if (blk.vars && typeof blk.vars === 'object' && Object.keys(blk.vars).length > 0) return true;
  if (blk.generatorSpecs && typeof blk.generatorSpecs === 'object') {
    if (
      (blk.generatorSpecs.vars && Object.keys(blk.generatorSpecs.vars).length > 0) ||
      (typeof blk.generatorSpecs.answerFormula === 'string' &&
        blk.generatorSpecs.answerFormula.trim() !== '')
    ) {
      return true;
    }
  }
  if (blk.difficultyProfiles && typeof blk.difficultyProfiles === 'object') {
    if (Object.keys(blk.difficultyProfiles).length > 0) return true;
  }
  if (blk.domainGenerator && typeof blk.domainGenerator === 'object') return true;

  const answerCandidates = [
    blk.correctAnswer,
    blk.expectedValue,
    blk.expected,
    blk.followUpAnswer,
    blk.templateText,
  ];
  if (answerCandidates.some((v) => typeof v === 'string' && v.includes('{{'))) return true;
  if (
    Array.isArray(blk.calculationSteps) &&
    blk.calculationSteps.some(
      (cs: any) => typeof cs?.correctAnswer === 'string' && cs.correctAnswer.includes('{{')
    )
  ) {
    return true;
  }
  return false;
}

function extractRawAnswerLabel(blk: Record<string, any>): string | null {
  if (blk.correctAnswer !== undefined && String(blk.correctAnswer).trim() !== '') {
    return String(blk.correctAnswer);
  }
  if (blk.expectedValue !== undefined && String(blk.expectedValue).trim() !== '') {
    return String(blk.expectedValue);
  }
  if (blk.expected !== undefined && String(blk.expected).trim() !== '') {
    return String(blk.expected);
  }
  if (
    typeof blk.generatorSpecs?.answerFormula === 'string' &&
    blk.generatorSpecs.answerFormula.trim() !== ''
  ) {
    return `answerFormula:${blk.generatorSpecs.answerFormula.trim()}`;
  }
  return null;
}

function extractResolvedAnswer(step: Record<string, any>): string | number | undefined {
  if (step.correctAnswer !== undefined && String(step.correctAnswer).trim() !== '') {
    return step.correctAnswer;
  }
  if (step.expectedValue !== undefined && String(step.expectedValue).trim() !== '') {
    return step.expectedValue;
  }
  if (step.expected !== undefined && String(step.expected).trim() !== '') {
    return step.expected;
  }
  if (step.followUpAnswer !== undefined && String(step.followUpAnswer).trim() !== '') {
    return step.followUpAnswer;
  }
  if (step.type === 'block_recognition_quiz' && Array.isArray(step.options)) {
    const idx = typeof step.correctIndex === 'number' ? step.correctIndex : 0;
    const opt = step.options[idx];
    return typeof opt === 'string' ? opt : opt?.text;
  }
  return undefined;
}

/**
 * Verifies generative variables, formulas, `answerFormula`, and answer template interpolation
 * across deterministic sample nonces and difficulty tiers, producing readable mathematical traces.
 */
export function verifyGenerativeBlock(
  rawBlock: Record<string, any>,
  options: {
    blockPathPrefix?: string;
    sampleNonces?: number[];
  } = {}
): GenerativeVerificationResult {
  if (!rawBlock || typeof rawBlock !== 'object' || !detectGenerativeBlock(rawBlock)) {
    return {
      hasGenerativeSpec: false,
      isValid: true,
      errors: [],
      warnings: [],
      formulaTraceLines: [],
      samples: [],
    };
  }

  const blockPathPrefix =
    options.blockPathPrefix || `Блок (${String(rawBlock.type || 'unknown')})`;
  const sampleNonces =
    Array.isArray(options.sampleNonces) && options.sampleNonces.length > 0
      ? options.sampleNonces
      : [0, 1, 2];

  const baseVars: Record<string, VarDefinition> = {
    ...(rawBlock.generatorSpecs?.vars || {}),
    ...(rawBlock.vars || {}),
  };

  const hasExplicitProfileFor = (t: DifficultyTier) =>
    Boolean(
      rawBlock.difficultyProfiles &&
        typeof rawBlock.difficultyProfiles === 'object' &&
        rawBlock.difficultyProfiles[t] &&
        typeof rawBlock.difficultyProfiles[t] === 'object'
    );

  const tiers: DifficultyTier[] = ['core'];
  const hasParametricVars = Object.values(baseVars).some((v) => {
    if (Array.isArray(v)) return true;
    if (v && typeof v === 'object' && (Array.isArray((v as any).range) || Array.isArray((v as any).pick))) {
      return true;
    }
    return typeof v === 'string' && /randInt|rand\(|pick\(/i.test(v);
  });
  (['scaffold', 'extension'] as DifficultyTier[]).forEach((t) => {
    if (
      hasExplicitProfileFor(t) ||
      (hasParametricVars && rawBlock.generatorSpecs?.autoScale !== false)
    ) {
      tiers.push(t);
    }
  });

  const errors: GenerativeIssue[] = [];
  const warnings: GenerativeIssue[] = [];
  const seenErrorKeys = new Set<string>();
  const seenWarningKeys = new Set<string>();
  const formulaTraceLines: string[] = [];
  const samples: GenerativeSampleTrace[] = [];

  const pushError = (err: GenerativeIssue) => {
    const key = `${err.code}::${err.path}::${err.message}`;
    if (seenErrorKeys.has(key)) return;
    seenErrorKeys.add(key);
    errors.push(err);
  };

  const pushWarning = (warn: GenerativeIssue) => {
    const key = `${warn.code}::${warn.path}::${warn.message}`;
    if (seenWarningKeys.has(key)) return;
    seenWarningKeys.add(key);
    warnings.push(warn);
  };

  const bType = String(rawBlock.type || 'unknown');
  const rawAnswerLabel = extractRawAnswerLabel(rawBlock);
  const answerFormula =
    typeof rawBlock.generatorSpecs?.answerFormula === 'string'
      ? rawBlock.generatorSpecs.answerFormula.trim()
      : '';
  const hasCalcSteps = Array.isArray(rawBlock.calculationSteps) && rawBlock.calculationSteps.length > 0;
  const hasEngine = Boolean(typeof rawBlock.engineId === 'string' && rawBlock.engineId.trim());

  // Warn if a task has dynamic vars but a hardcoded static answer (no {{...}} and no answerFormula)
  if (
    (bType === 'block_notebook_task' || bType === 'block_boss_challenge') &&
    !hasEngine &&
    !hasCalcSteps &&
    hasParametricVars &&
    !answerFormula
  ) {
    const rawAns =
      rawBlock.correctAnswer !== undefined
        ? String(rawBlock.correctAnswer)
        : rawBlock.expectedValue !== undefined
        ? String(rawBlock.expectedValue)
        : rawBlock.expected !== undefined
        ? String(rawBlock.expected)
        : '';
    const trimmedAns = rawAns.trim();
    const isDynamicAnswer =
      trimmedAns.includes('{{') ||
      trimmedAns.startsWith('=') ||
      trimmedAns.toLowerCase().startsWith('expr:') ||
      Object.keys(baseVars).some((k) => new RegExp(`\\b${k}\\b`).test(trimmedAns));
    if (trimmedAns && !isDynamicAnswer) {
      pushWarning({
        code: 'STATIC_ANSWER_WITH_DYNAMIC_VARS',
        path: `${blockPathPrefix}: correctAnswer`,
        message: `Блок має випадкові змінні у vars, але відповідь «${trimmedAns}» задана статично.`,
        suggestion: 'Обчислюйте відповідь через {{...}} або generatorSpecs.answerFormula, щоб вона відповідала згенерованій умові.',
      });
    }
  }

  for (const tier of tiers) {
    const hasExplicitTier = hasExplicitProfileFor(tier);
    const tierOverrides = unwrapTierVars(rawBlock.difficultyProfiles?.[tier]);
    const effectiveBase =
      !hasExplicitTier && tier !== 'core'
        ? scaleVarsSpecForTier(baseVars, tier, { autoScale: rawBlock.generatorSpecs?.autoScale })
        : baseVars;
    const mergedSpec: Record<string, VarDefinition> = {
      ...effectiveBase,
      ...tierOverrides,
    };

    const noncesForTier = sampleNonces;
    for (const nonce of noncesForTier) {
      const traceReport = resolveVarsSpecWithTrace(mergedSpec, {
        profileSeed: 'verify',
        lessonId: String(rawBlock.id || 'verify_block'),
        chapterId: 'verify_quest',
        variantNonce: nonce,
        where: rawBlock.generatorSpecs?.where,
        invariants: rawBlock.generatorSpecs?.invariants,
      });

      const resolved = resolveBlockVariability(rawBlock as StoryBlock, {
        recommendedTier: tier,
        profileSeed: 'verify',
        blockId: String(rawBlock.id || 'verify_block'),
        questId: 'verify_quest',
        variantNonce: nonce,
        allowInverseOnExtension: false,
      });

      const resolvedStep = resolved.step as Record<string, any>;
      const resolvedAnswer = extractResolvedAnswer(resolvedStep);

      if (!traceReport.constraintSatisfied && traceReport.failedConstraints.length > 0) {
        pushError({
          code: 'INVARIANT_VIOLATION',
          path: `${blockPathPrefix}: generatorSpecs`,
          message: `Рівень «${tier}» (#${nonce + 1}) порушує обмеження: ${traceReport.failedConstraints.join('; ')}.`,
          suggestion: 'Додайте явний difficultyProfiles для цього рівня, звузьте діапазони vars або встановіть autoScale: false.',
        });
      }

      // Report undefined variables & unknown functions in `vars` expressions
      for (const uv of traceReport.undefinedVars) {
        pushError({
          code: 'UNDEFINED_VAR_IN_FORMULA',
          path: `${blockPathPrefix}: vars.${uv.key}`,
          message: `У формулі «${uv.key} = ${uv.expr}» знайдено невідомі змінні: ${uv.missing.join(', ')}.`,
          suggestion: `Перевірте написання змінних (${uv.missing.join(', ')}) або оголосіть їх у vars.`,
        });
      }
      for (const uf of traceReport.unknownFunctions) {
        pushError({
          code: 'UNKNOWN_FUNCTION_IN_FORMULA',
          path: `${blockPathPrefix}: vars.${uf.key}`,
          message: `У формулі «${uf.key} = ${uf.expr}» викликано невідому функцію: ${uf.fns.join(', ')}.`,
          suggestion: 'Використовуйте підтримувані функції: pick, randInt, rand, round, floor, ceil, abs, min, max, sqrt, pow, gcd.',
        });
      }

      // Check `generatorSpecs.answerFormula`
      const lineParts = [...traceReport.traceLines];
      if (answerFormula) {
        const cleaned = answerFormula.startsWith('=') ? answerFormula.slice(1).trim() : answerFormula;
        const exprText = cleaned.includes('{{')
          ? interpolateVarTemplate(cleaned, resolved.resolvedVars)
          : cleaned;
        const tr = evaluateSafeExpressionWithTrace(exprText, resolved.resolvedVars);
        if (tr.undefinedVars.length > 0) {
          pushError({
            code: 'UNDEFINED_VAR_IN_FORMULA',
            path: `${blockPathPrefix}: generatorSpecs.answerFormula`,
            message: `У answerFormula «${answerFormula}» знайдено невідомі змінні: ${tr.undefinedVars.join(', ')}.`,
            suggestion: `Додайте ${tr.undefinedVars.join(', ')} у vars або виправте назву в answerFormula.`,
          });
        }
        if (tr.unknownFunctions.length > 0) {
          pushError({
            code: 'UNKNOWN_FUNCTION_IN_FORMULA',
            path: `${blockPathPrefix}: generatorSpecs.answerFormula`,
            message: `У answerFormula «${answerFormula}» викликано невідому функцію: ${tr.unknownFunctions.join(', ')}.`,
            suggestion: 'Використовуйте підтримувані математичні функції (round, floor, ceil, abs, min, max, sqrt, pow).',
          });
        }
        lineParts.push(`answerFormula = ${cleaned} → ${tr.value}`);
      }

      // Check unresolved {{...}} tags in answer fields
      const fieldsToCheck: Array<{ name: string; value: unknown }> = [
        { name: 'correctAnswer', value: resolvedStep.correctAnswer },
        { name: 'expectedValue', value: resolvedStep.expectedValue },
        { name: 'expected', value: resolvedStep.expected },
        { name: 'followUpAnswer', value: resolvedStep.followUpAnswer },
      ];
      if (Array.isArray(resolvedStep.calculationSteps)) {
        resolvedStep.calculationSteps.forEach((cs: any, cIdx: number) => {
          fieldsToCheck.push({
            name: `calculationSteps[${cIdx}].correctAnswer`,
            value: cs?.correctAnswer,
          });
        });
      }
      if (typeof resolvedStep.templateText === 'string') {
        const gapRe = /\[\[gap:([^\]]+)\]\]/g;
        let gm: RegExpExecArray | null;
        while ((gm = gapRe.exec(resolvedStep.templateText)) !== null) {
          fieldsToCheck.push({ name: 'templateText (gap)', value: gm[1] });
        }
      }

      for (const field of fieldsToCheck) {
        const unresolvedToken = hasUnresolvedTemplateTag(field.value);
        if (unresolvedToken) {
          pushError({
            code: 'UNRESOLVED_ANSWER_TEMPLATE',
            path: `${blockPathPrefix}: ${field.name}`,
            message: `У полі відповіді залишився нерозкритий тег «${unresolvedToken}».`,
            suggestion: 'Перевірте, що змінна з цього тегу оголошена у vars і формула не містить помилок.',
          });
        }
      }

      // Check empty/NaN answer and degenerate mixed fractions for numeric/notebook/boss tasks
      if (
        (bType === 'block_notebook_task' || bType === 'block_boss_challenge') &&
        !hasEngine &&
        !hasCalcSteps
      ) {
        const ansStr = resolvedAnswer !== undefined && resolvedAnswer !== null ? String(resolvedAnswer).trim() : '';
        if (!ansStr || ansStr === 'NaN' || ansStr === 'undefined' || ansStr === 'null') {
          pushError({
            code: 'EMPTY_OR_NAN_GENERATED_ANSWER',
            path: `${blockPathPrefix}: correctAnswer`,
            message: `Після генерації (${tier}, #${nonce + 1}) еталонна відповідь порожня або NaN.`,
            suggestion: 'Перевірте формулу у vars або задайте коректний correctAnswer / generatorSpecs.answerFormula.',
          });
        } else if (/^-?\d+\s+0\s*\/\s*\d+$/.test(ansStr)) {
          pushWarning({
            code: 'DEGENERATE_MIXED_FRACTION',
            path: `${blockPathPrefix}: correctAnswer`,
            message: `Згенеровано вироджений мішаний дріб «${ansStr}» (${tier}, #${nonce + 1}).`,
            suggestion: 'Додайте generatorSpecs.where: "num % den != 0", щоб чисельник не ділився націло без остачі.',
          });
        }
      }

      if (rawAnswerLabel) {
        lineParts.push(`відповідь: "${rawAnswerLabel}" → "${String(resolvedAnswer ?? '')}"`);
      } else if (resolvedAnswer !== undefined) {
        lineParts.push(`відповідь → "${String(resolvedAnswer)}"`);
      }

      const traceEntry = `[${tier} #${nonce + 1}] ${lineParts.join('; ')}`;
      samples.push({
        nonce,
        tier,
        vars: resolved.resolvedVars,
        resolvedAnswer,
        traceLines: lineParts,
      });

      // Keep formula trace concise: 1 sample per tier (first nonce)
      if (nonce === sampleNonces[0]) {
        formulaTraceLines.push(traceEntry);
      }
    }
  }

  return {
    hasGenerativeSpec: true,
    isValid: errors.length === 0,
    errors,
    warnings,
    formulaTraceLines,
    samples,
  };
}

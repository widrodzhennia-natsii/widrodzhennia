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

type UnknownRecord = Record<string, unknown>;

function unwrapTierVars(
  rawTierOverrides: unknown
): Record<string, VarDefinition> {
  if (!rawTierOverrides || typeof rawTierOverrides !== 'object') return {};
  const rec = rawTierOverrides as UnknownRecord;
  if (
    rec.vars &&
    typeof rec.vars === 'object' &&
    !Array.isArray(rec.vars)
  ) {
    return {
      ...Object.fromEntries(
        Object.entries(rec).filter(([k]) => k !== 'vars')
      ),
      ...(rec.vars as Record<string, VarDefinition>),
    } as Record<string, VarDefinition>;
  }
  return rec as Record<string, VarDefinition>;
}

function detectGenerativeBlock(blk: UnknownRecord): boolean {
  if (blk.vars && typeof blk.vars === 'object' && Object.keys(blk.vars).length > 0) return true;
  if (blk.generatorSpecs && typeof blk.generatorSpecs === 'object') {
    const gs = blk.generatorSpecs as UnknownRecord;
    if (
      (gs.vars && typeof gs.vars === 'object' && Object.keys(gs.vars).length > 0) ||
      (typeof gs.answerFormula === 'string' && gs.answerFormula.trim() !== '')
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
      (cs: unknown) =>
        cs &&
        typeof cs === 'object' &&
        typeof (cs as UnknownRecord).correctAnswer === 'string' &&
        ((cs as UnknownRecord).correctAnswer as string).includes('{{')
    )
  ) {
    return true;
  }
  return false;
}

function extractRawAnswerLabel(blk: UnknownRecord): string | null {
  if (blk.correctAnswer !== undefined && String(blk.correctAnswer).trim() !== '') {
    return String(blk.correctAnswer);
  }
  if (blk.expectedValue !== undefined && String(blk.expectedValue).trim() !== '') {
    return String(blk.expectedValue);
  }
  if (blk.expected !== undefined && String(blk.expected).trim() !== '') {
    return String(blk.expected);
  }
  const gs = blk.generatorSpecs && typeof blk.generatorSpecs === 'object'
    ? (blk.generatorSpecs as UnknownRecord)
    : null;
  if (typeof gs?.answerFormula === 'string' && gs.answerFormula.trim() !== '') {
    return `answerFormula:${gs.answerFormula.trim()}`;
  }
  return null;
}

function extractResolvedAnswer(step: UnknownRecord): string | number | undefined {
  const asAnswer = (v: unknown): string | number | undefined =>
    typeof v === 'string' || typeof v === 'number' ? v : undefined;
  if (step.correctAnswer !== undefined && String(step.correctAnswer).trim() !== '') {
    return asAnswer(step.correctAnswer);
  }
  if (step.expectedValue !== undefined && String(step.expectedValue).trim() !== '') {
    return asAnswer(step.expectedValue);
  }
  if (step.expected !== undefined && String(step.expected).trim() !== '') {
    return asAnswer(step.expected);
  }
  if (step.followUpAnswer !== undefined && String(step.followUpAnswer).trim() !== '') {
    return asAnswer(step.followUpAnswer);
  }
  if (step.type === 'block_recognition_quiz' && Array.isArray(step.options)) {
    const idx = typeof step.correctIndex === 'number' ? step.correctIndex : 0;
    const opt = step.options[idx];
    if (typeof opt === 'string') return opt;
    if (opt && typeof opt === 'object') return asAnswer((opt as UnknownRecord).text);
    return undefined;
  }
  return undefined;
}

/**
 * Verifies generative variables, formulas, `answerFormula`, and answer template interpolation
 * across deterministic sample nonces and difficulty tiers, producing readable mathematical traces.
 */
export function verifyGenerativeBlock(
  rawBlockInput: UnknownRecord | StoryBlock,
  options: {
    blockPathPrefix?: string;
    sampleNonces?: number[];
  } = {}
): GenerativeVerificationResult {
  const rawBlock = rawBlockInput as UnknownRecord;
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

  const genSpecs =
    rawBlock.generatorSpecs && typeof rawBlock.generatorSpecs === 'object'
      ? (rawBlock.generatorSpecs as UnknownRecord)
      : undefined;
  const baseVars: Record<string, VarDefinition> = {
    ...((genSpecs?.vars as Record<string, VarDefinition> | undefined) || {}),
    ...((rawBlock.vars as Record<string, VarDefinition> | undefined) || {}),
  };

  const profiles =
    rawBlock.difficultyProfiles && typeof rawBlock.difficultyProfiles === 'object'
      ? (rawBlock.difficultyProfiles as UnknownRecord)
      : undefined;

  const hasExplicitProfileFor = (t: DifficultyTier) =>
    Boolean(profiles && profiles[t] && typeof profiles[t] === 'object');

  const tiers: DifficultyTier[] = ['core'];
  const hasParametricVars = Object.values(baseVars).some((v) => {
    if (Array.isArray(v)) return true;
    if (v && typeof v === 'object') {
      const spec = v as { range?: unknown; pick?: unknown };
      if (Array.isArray(spec.range) || Array.isArray(spec.pick)) return true;
    }
    return typeof v === 'string' && /randInt|rand\(|pick\(/i.test(v);
  });
  (['scaffold', 'extension'] as DifficultyTier[]).forEach((t) => {
    if (
      hasExplicitProfileFor(t) ||
      (hasParametricVars && genSpecs?.autoScale !== false)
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
    typeof genSpecs?.answerFormula === 'string'
      ? genSpecs.answerFormula.trim()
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
    const tierOverrides = unwrapTierVars(profiles?.[tier]);
    const effectiveBase =
      !hasExplicitTier && tier !== 'core'
        ? scaleVarsSpecForTier(baseVars, tier, {
            autoScale: typeof genSpecs?.autoScale === 'boolean' ? genSpecs.autoScale : undefined,
          })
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
        where: Array.isArray(genSpecs?.where)
          ? (genSpecs.where as string[]).join(' && ')
          : typeof genSpecs?.where === 'string'
          ? genSpecs.where
          : undefined,
        invariants: Array.isArray(genSpecs?.invariants) ? (genSpecs.invariants as string[]) : undefined,
      });

      const resolved = resolveBlockVariability(rawBlock as unknown as StoryBlock, {
        recommendedTier: tier,
        profileSeed: 'verify',
        blockId: String(rawBlock.id || 'verify_block'),
        questId: 'verify_quest',
        variantNonce: nonce,
        allowInverseOnExtension: false,
      });

      const resolvedStep = resolved.step as unknown as UnknownRecord;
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
        resolvedStep.calculationSteps.forEach((cs: unknown, cIdx: number) => {
          const csRec = cs && typeof cs === 'object' ? (cs as UnknownRecord) : null;
          fieldsToCheck.push({
            name: `calculationSteps[${cIdx}].correctAnswer`,
            value: csRec?.correctAnswer,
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

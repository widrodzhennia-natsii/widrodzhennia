import type {
  DifficultyTier,
  DomainGeneratorSpec,
  StoryBlock,
} from '../contracts/campaign.contract';
import {
  applyVarsToValue,
  evaluateSafeExpressionWithTrace,
  generateVarScope,
  hasMixedPickAndRange,
  hashSeedString,
  interpolateVarTemplate,
  resolveTypedVarsValue,
  VarDefinition,
  VarMap,
} from './var-engine';
import { areMathAnswersEquivalent } from '../math/mathEquivalence';
import { DomainGeneratedScope, resolveDomainGenerator } from './domainGenerators';
import { buildInverseQuestion } from './inverseTaskBuilder';

export interface BlockVariabilityOptions {
  recommendedTier?: DifficultyTier;
  profileSeed?: string;
  questId?: string;
  blockId?: string;
  variantNonce?: number;
  allowInverseOnExtension?: boolean;
}

export interface ExactScienceVariationResult {
  resolvedVars: VarMap;
  domainDistractors?: DomainGeneratedScope['generatedDistractors'];
  hasParametricVars: boolean;
  effectiveTier: DifficultyTier;
  isSyntheticTier: boolean;
  isInverseActive: boolean;
  syntheticScaffoldTip?: string;
  stepWithInverse: StoryBlock;
}

export interface HumanitiesPoolVariationResult {
  pooledStep: StoryBlock;
  hasPool: boolean;
  poolIndex: number | null;
  poolSize: number;
  maxWrongOptions: number;
  maxBankDistractors: number;
  keepHintOpen: boolean;
}

export interface UnifiedBlockVariabilityResult {
  step: StoryBlock;
  resolvedVars: VarMap;
  domainDistractors?: DomainGeneratedScope['generatedDistractors'];
  hasVariability: boolean;
  effectiveTier: DifficultyTier;
  isSyntheticTier: boolean;
  isInverseActive: boolean;
  syntheticScaffoldTip?: string;
  maxWrongOptions: number;
  maxBankDistractors: number;
  keepHintOpen: boolean;
  poolIndex: number | null;
  poolSize: number;
  strategyUsed: 'exact_science' | 'humanities_pool' | 'hybrid' | 'none';
}

function adaptDomainSpecForTier(
  spec: DomainGeneratorSpec | undefined,
  tier: DifficultyTier
): DomainGeneratorSpec | undefined {
  if (!spec || tier === 'core') return spec;
  if (spec.kind === 'informatics_binary') {
    const baseBits = spec.bitWidth ?? 5;
    return {
      ...spec,
      bitWidth: tier === 'scaffold' ? Math.max(3, baseBits - 1) : Math.min(8, baseBits + 1),
    };
  }
  if (spec.kind === 'informatics_loop_trace') {
    return {
      ...spec,
      itersMin: tier === 'scaffold' ? 2 : Math.max(4, spec.itersMin ?? 3),
      itersMax: tier === 'scaffold' ? 3 : Math.min(8, (spec.itersMax ?? 6) + 2),
    };
  }
  if (spec.kind === 'history_bc_ad') {
    return {
      ...spec,
      min: tier === 'scaffold' ? 50 : spec.min ?? 120,
      max: tier === 'scaffold' ? 300 : Math.min(1200, (spec.max ?? 753) + 250),
    };
  }
  if (spec.kind === 'science_scale_tick') {
    return {
      ...spec,
      step: tier === 'scaffold' ? 2 : spec.step,
      divisions: tier === 'scaffold' ? 5 : spec.divisions,
    };
  }
  return spec;
}

type StepRecord = Record<string, unknown>;

function asStepRecord(step: unknown): StepRecord {
  return (step && typeof step === 'object' ? step : {}) as StepRecord;
}

function isRangeOrParametricSpec(varsObj: Record<string, VarDefinition> | undefined): boolean {
  if (!varsObj || typeof varsObj !== 'object') return false;
  return Object.values(varsObj).some((v) => {
    if (Array.isArray(v)) return true;
    if (v && typeof v === 'object') {
      const spec = v as { range?: unknown; pick?: unknown };
      if (Array.isArray(spec.range) || Array.isArray(spec.pick)) return true;
    }
    if (typeof v === 'string' && /randInt|rand\(/i.test(v)) return true;
    return false;
  });
}

/**
 * Checks whether a StoryBlock has enough structure to support synthetic `scaffold`
 * or `extension` variation inside the Combine Engine without authored duplicate blocks.
 */
export function blockSupportsSyntheticVariability(
  step: Partial<StoryBlock> | StepRecord | null | undefined
): boolean {
  if (!step) return false;
  const s = asStepRecord(step);
  const generatorSpecs = asStepRecord(s.generatorSpecs);
  const genVars = generatorSpecs.vars;
  const ownVars = s.vars;
  const hasVars =
    Boolean(s.difficultyProfiles) ||
    Boolean(s.domainGenerator) ||
    Boolean(genVars && typeof genVars === 'object' && Object.keys(genVars).length > 0) ||
    Boolean(ownVars && typeof ownVars === 'object' && Object.keys(ownVars).length > 0);
  const hasPool = Array.isArray(s.taskPool) && s.taskPool.length > 0;
  const hasChoices =
    (Array.isArray(s.distractorSpecs) && s.distractorSpecs.length > 0) ||
    (Array.isArray(s.options) && s.options.length >= 3) ||
    (Array.isArray(s.distractors) && s.distractors.length >= 2);
  return hasVars || hasPool || hasChoices;
}

/**
 * Strategy 1 — Exact Sciences (Mathematics, Physics, Informatics, Quantitative Chronology):
 * - Atomic `vars` + `where` validation
 * - Explicit `difficultyProfiles` OR synthetic `scaffold`/`extension` parameter scaling
 * - Automatic inverse task transformation on `extension` when `inverseVariants` exists
 * - First-step helper tip on synthetic `scaffold`
 */
export function resolveExactScienceVariation(
  rawStep: StoryBlock,
  options: BlockVariabilityOptions = {}
): ExactScienceVariationResult {
  const s = asStepRecord(rawStep);
  const requestedTier: DifficultyTier =
    options.recommendedTier && options.recommendedTier !== 'core'
      ? options.recommendedTier
      : rawStep.difficultyTier || options.recommendedTier || 'core';
  const baseVars: Record<string, VarDefinition> = {
    ...(rawStep.generatorSpecs?.vars || {}),
    ...(rawStep.vars || {}),
  };

  const hasExplicitProfile = Boolean(rawStep.difficultyProfiles?.[requestedTier]);
  const hasNumericDomain = Boolean(
    rawStep.domainGenerator && rawStep.domainGenerator.kind !== 'language_ortho_tuple'
  );
  const hasRangeVars = isRangeOrParametricSpec(baseVars);
  const hasAnyVars =
    Object.keys(baseVars).length > 0 ||
    Boolean(rawStep.difficultyProfiles) ||
    Boolean(rawStep.domainGenerator);

  const autoScaleDisabled = rawStep.generatorSpecs?.autoScale === false;
  const canScaleRanges =
    hasRangeVars && !autoScaleDisabled && !hasMixedPickAndRange(baseVars);
  const canSynthesize =
    requestedTier !== 'core' && !hasExplicitProfile && (canScaleRanges || hasNumericDomain);
  const effectiveTier: DifficultyTier =
    hasExplicitProfile || canSynthesize || requestedTier === 'core'
      ? requestedTier
      : rawStep.difficultyTier || 'core';

  const variantNonce = options.variantNonce ?? 0;
  const blockId = options.blockId || rawStep.id || 'block';
  const questId = options.questId || 'quest';
  const profileSeed = options.profileSeed || 'guest';

  const adaptedDomainSpec = adaptDomainSpecForTier(rawStep.domainGenerator, effectiveTier);
  const seedStr = `${profileSeed}::${blockId}::${questId}::${variantNonce}`;
  const domainScope = resolveDomainGenerator(adaptedDomainSpec, seedStr);

  const resolvedVars = generateVarScope(baseVars, {
    difficultyProfiles: rawStep.difficultyProfiles,
    tier: effectiveTier,
    where: rawStep.generatorSpecs?.where,
    invariants: rawStep.generatorSpecs?.invariants,
    autoScale: rawStep.generatorSpecs?.autoScale,
    domainVars: domainScope.vars,
    seedContext: {
      profileSeed,
      lessonId: blockId,
      chapterId: questId,
      variantNonce,
    },
  });

  // Extension inverse transformation when block defines `inverseVariants` and has no conflicting multi-step blueprint
  let stepWithInverse: StoryBlock = rawStep;
  let isInverseActive = false;
  const hasCalculationSteps = Array.isArray(s.calculationSteps) && s.calculationSteps.length > 0;
  if (
    options.allowInverseOnExtension !== false &&
    effectiveTier === 'extension' &&
    !hasCalculationSteps &&
    Array.isArray(rawStep.inverseVariants) &&
    rawStep.inverseVariants.length > 0
  ) {
    const inv = buildInverseQuestion(rawStep, resolvedVars, variantNonce);
    if (inv) {
      isInverseActive = true;
      stepWithInverse = {
        ...rawStep,
        prompt: inv.inversePrompt,
        ...(s.notebookPrompt !== undefined ? { notebookPrompt: inv.inversePrompt } : {}),
        ...(s.instruction !== undefined ? { instruction: inv.inversePrompt } : {}),
        ...(s.correctAnswer !== undefined ? { correctAnswer: inv.inverseAnswer } : {}),
        ...(s.expectedValue !== undefined ? { expectedValue: inv.inverseAnswer } : {}),
        ...(inv.inverseUnit ? { unit: inv.inverseUnit } : {}),
        ...(inv.inverseHint ? { hint: inv.inverseHint } : {}),
      } as StoryBlock;
    }
  }

  let syntheticScaffoldTip: string | undefined;
  if (effectiveTier === 'scaffold' && canSynthesize) {
    const firstVarEntry = Object.entries(resolvedVars).find(([, val]) => typeof val === 'number');
    if (s.formulaText) {
      syntheticScaffoldTip = `Опорний крок: підставте зменшені дані у формулу ${String(s.formulaText)}.`;
    } else if (s.scaffoldTemplate) {
      syntheticScaffoldTip = `Шаблон першого кроку: ${String(s.scaffoldTemplate)}.`;
    } else if (s.hint) {
      syntheticScaffoldTip = String(s.hint);
    } else if (firstVarEntry) {
      syntheticScaffoldTip = `Спрощений варіант зі зменшеними числами (${firstVarEntry[0]} = ${firstVarEntry[1]}): виконайте обчислення по одній дії.`;
    } else {
      syntheticScaffoldTip = 'Спрощений опорний варіант: перевірте умову крок за кроком.';
    }
  }

  return {
    resolvedVars,
    domainDistractors: domainScope.generatedDistractors,
    hasParametricVars: hasAnyVars,
    effectiveTier,
    isSyntheticTier: canSynthesize,
    isInverseActive,
    syntheticScaffoldTip,
    stepWithInverse,
  };
}

/**
 * Strategy 2 — Humanities, Languages, Literature, History Pools:
 * - Rotates deterministically through authored `taskPool` entries on retry / `variantNonce`
 *   so each click picks an unused variant rather than repeating the same sentence
 * - Scales distractor count and hint availability by difficulty tier without synthetic math
 */
export function resolveHumanitiesPoolVariation(
  rawStep: StoryBlock,
  options: BlockVariabilityOptions = {}
): HumanitiesPoolVariationResult {
  const s = asStepRecord(rawStep);
  const pool = Array.isArray(s.taskPool) ? (s.taskPool as unknown[]) : [];
  const tier: DifficultyTier =
    options.recommendedTier && options.recommendedTier !== 'core'
      ? options.recommendedTier
      : rawStep.difficultyTier || options.recommendedTier || 'core';
  const variantNonce = options.variantNonce ?? 0;
  const blockId = options.blockId || rawStep.id || 'block';
  const questId = options.questId || 'quest';
  const profileSeed = options.profileSeed || 'guest';

  let pooledStep: StoryBlock = rawStep;
  let poolIndex: number | null = null;

  if (pool.length > 0) {
    const startOffset =
      hashSeedString(`${profileSeed}::${questId}::${blockId}::pool`) % pool.length;
    poolIndex = (startOffset + Math.abs(variantNonce)) % pool.length;
    const chosen = pool[poolIndex];
    if (chosen && typeof chosen === 'object') {
      pooledStep = {
        ...rawStep,
        ...chosen,
        id: rawStep.id,
        type: rawStep.type,
        taskPool: rawStep.taskPool,
      } as StoryBlock;
    }
  }

  // Distractor density control by difficultyTier:
  // scaffold -> 2 distractors (3 total choices), core -> 3 distractors, extension -> 4-5+
  const maxWrongOptions = tier === 'scaffold' ? 2 : tier === 'extension' ? 5 : 3;
  const maxBankDistractors = tier === 'scaffold' ? 1 : tier === 'extension' ? 5 : 3;

  return {
    pooledStep,
    hasPool: pool.length > 1 || rawStep.domainGenerator?.kind === 'language_ortho_tuple',
    poolIndex,
    poolSize: pool.length,
    maxWrongOptions,
    maxBankDistractors,
    keepHintOpen: tier === 'scaffold',
  };
}

/**
 * Evaluates answer fields that may contain `= expr`, `expr: expr`, an unbraced math expression
 * referencing resolved `vars`, or an exact ASCII numeric variable identifier.
 * Plain text/units/algebraic expressions with unbound variables are returned untouched.
 */
export function resolveAnswerField(rawVal: unknown, vars: VarMap): unknown {
  if (rawVal === undefined || rawVal === null) return rawVal;
  if (typeof rawVal === 'number') return rawVal;
  if (typeof rawVal !== 'string') return rawVal;

  const trimmed = rawVal.trim();
  if (!trimmed) return rawVal;

  const hasVars = vars && Object.keys(vars).length > 0;
  if (!hasVars) return rawVal;

  const interpolated = trimmed.includes('{{') ? interpolateVarTemplate(trimmed, vars).trim() : trimmed;
  if (!interpolated) return interpolated;

  // Explicit formula prefix: `= expr` or `expr: expr`
  if (interpolated.startsWith('=') || interpolated.toLowerCase().startsWith('expr:')) {
    const expr = interpolated.startsWith('=') ? interpolated.slice(1).trim() : interpolated.slice(5).trim();
    if (!expr) return interpolated;
    const tr = evaluateSafeExpressionWithTrace(expr, vars);
    if (tr.undefinedVars.length === 0 && tr.unknownFunctions.length === 0 && Number.isFinite(tr.value)) {
      return tr.value;
    }
    return interpolated;
  }

  // Exact ASCII numeric variable identifier written without braces (e.g. `correctAnswer: ans`)
  if (
    /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(interpolated) &&
    Object.prototype.hasOwnProperty.call(vars, interpolated) &&
    typeof vars[interpolated] === 'number' &&
    Number.isFinite(vars[interpolated] as number)
  ) {
    return vars[interpolated];
  }

  // Pure unbraced arithmetic expression referencing ONLY defined vars (e.g. `a * b` or `2 * (a + b)`)
  if (
    /^[0-9a-zA-Z_а-яА-ЯіІїЇєЄґҐ().+\-*/%^<>=!&|?:\s]+$/.test(interpolated) &&
    /[+*/%^]|\s-\s/.test(interpolated) &&
    !interpolated.includes('{{')
  ) {
    const tr = evaluateSafeExpressionWithTrace(interpolated, vars);
    if (
      tr.usedVars.length > 0 &&
      tr.undefinedVars.length === 0 &&
      tr.unknownFunctions.length === 0 &&
      Number.isFinite(tr.value)
    ) {
      return tr.value;
    }
  }

  return interpolated;
}

function isEmptyAnswerValue(val: unknown): boolean {
  return val === undefined || val === null || String(val).trim() === '';
}

/**
 * Unified Variability Entry Point shared across QuestPipeline/StoryBlockRenderer,
 * QuestionBank extraction, and Micro-Feed extraction.
 */
export function resolveBlockVariability(
  rawStep: StoryBlock,
  options: BlockVariabilityOptions = {}
): UnifiedBlockVariabilityResult {
  const humanities = resolveHumanitiesPoolVariation(rawStep, options);
  const exact = resolveExactScienceVariation(humanities.pooledStep, options);

  const hasExactVars = exact.hasParametricVars;
  const rawStepWithInverse = asStepRecord(exact.stepWithInverse);
  let finalStep =
    Object.keys(exact.resolvedVars).length > 0 || hasExactVars
      ? ({
          ...applyVarsToValue(exact.stepWithInverse, exact.resolvedVars),
          ...(rawStepWithInverse.config !== undefined
            ? { config: resolveTypedVarsValue(rawStepWithInverse.config, exact.resolvedVars) }
            : {}),
          ...(rawStepWithInverse.engineConfig !== undefined
            ? {
                engineConfig: resolveTypedVarsValue(
                  rawStepWithInverse.engineConfig,
                  exact.resolvedVars
                ),
              }
            : {}),
        } as StoryBlock)
      : exact.stepWithInverse;

  if (Object.keys(exact.resolvedVars).length > 0) {
    const fs: StepRecord = { ...asStepRecord(finalStep) };
    const vars = exact.resolvedVars;

    // Evaluate generatorSpecs.answerFormula when no explicit answer is set (and not inverse mode)
    const genSpecs = asStepRecord(rawStepWithInverse.generatorSpecs);
    const answerFormula =
      typeof genSpecs.answerFormula === 'string' ? genSpecs.answerFormula.trim() : '';
    if (
      !exact.isInverseActive &&
      answerFormula &&
      isEmptyAnswerValue(fs.correctAnswer) &&
      isEmptyAnswerValue(fs.expectedValue) &&
      isEmptyAnswerValue(fs.expected)
    ) {
      const cleanedFormula = answerFormula.startsWith('=')
        ? answerFormula.slice(1).trim()
        : answerFormula;
      const formulaExpr = cleanedFormula.includes('{{')
        ? interpolateVarTemplate(cleanedFormula, vars)
        : cleanedFormula;
      const tr = evaluateSafeExpressionWithTrace(formulaExpr, vars);
      if (
        tr.undefinedVars.length === 0 &&
        tr.unknownFunctions.length === 0 &&
        Number.isFinite(tr.value)
      ) {
        fs.correctAnswer = tr.value;
        if (fs.type === 'block_notebook_task' && isEmptyAnswerValue(fs.expectedValue)) {
          fs.expectedValue = tr.value;
        }
        if (fs.type === 'block_boss_challenge' && isEmptyAnswerValue(fs.expected)) {
          fs.expected = tr.value;
        }
      }
    }

    // Resolve unbraced formula expressions in answer fields
    if (fs.correctAnswer !== undefined) {
      fs.correctAnswer = resolveAnswerField(fs.correctAnswer, vars);
    }
    if (fs.expectedValue !== undefined) {
      fs.expectedValue = resolveAnswerField(fs.expectedValue, vars);
    }
    if (fs.expected !== undefined) {
      fs.expected = resolveAnswerField(fs.expected, vars);
    }
    if (fs.followUpAnswer !== undefined) {
      fs.followUpAnswer = resolveAnswerField(fs.followUpAnswer, vars);
    }
    if (Array.isArray(fs.calculationSteps)) {
      fs.calculationSteps = fs.calculationSteps.map((cs: unknown) => {
        if (cs && typeof cs === 'object') {
          const csRec = cs as StepRecord;
          if (csRec.correctAnswer !== undefined) {
            return { ...csRec, correctAnswer: resolveAnswerField(csRec.correctAnswer, vars) };
          }
        }
        return cs;
      });
    }

    // For quizzes with templated options + correctAnswer, re-match correctIndex after interpolation
    if (
      fs.type === 'block_recognition_quiz' &&
      Array.isArray(fs.options) &&
      fs.options.length > 0 &&
      !isEmptyAnswerValue(fs.correctAnswer)
    ) {
      const targetAns = String(fs.correctAnswer).trim();
      const matchedIdx = fs.options.findIndex((opt: unknown) => {
        const optRec = opt && typeof opt === 'object' ? (opt as StepRecord) : null;
        const label = String(typeof opt === 'string' ? opt : optRec?.text ?? '').trim();
        return (
          label.toLowerCase() === targetAns.toLowerCase() ||
          areMathAnswersEquivalent(label, targetAns)
        );
      });
      if (matchedIdx !== -1) {
        fs.correctIndex = matchedIdx;
      }
    }

    finalStep = fs as unknown as StoryBlock;
  }

  const strategyUsed: UnifiedBlockVariabilityResult['strategyUsed'] =
    humanities.hasPool && hasExactVars
      ? 'hybrid'
      : humanities.hasPool
      ? 'humanities_pool'
      : hasExactVars
      ? 'exact_science'
      : 'none';

  return {
    step: finalStep,
    resolvedVars: exact.resolvedVars,
    domainDistractors: exact.domainDistractors,
    hasVariability: humanities.hasPool || hasExactVars,
    effectiveTier: exact.effectiveTier,
    isSyntheticTier: exact.isSyntheticTier,
    isInverseActive: exact.isInverseActive,
    syntheticScaffoldTip: exact.syntheticScaffoldTip,
    maxWrongOptions: humanities.maxWrongOptions,
    maxBankDistractors: humanities.maxBankDistractors,
    keepHintOpen: humanities.keepHintOpen,
    poolIndex: humanities.poolIndex,
    poolSize: humanities.poolSize,
    strategyUsed,
  };
}

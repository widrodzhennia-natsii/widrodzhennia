import type {
  DifficultyTier,
  DomainGeneratorSpec,
  StoryBlock,
} from '../contracts/campaign.contract';
import {
  applyVarsToValue,
  generateVarScope,
  hashSeedString,
  resolveTypedVarsValue,
  VarDefinition,
  VarMap,
} from './var-engine';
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

function isRangeOrParametricSpec(varsObj: Record<string, VarDefinition> | undefined): boolean {
  if (!varsObj || typeof varsObj !== 'object') return false;
  return Object.values(varsObj).some((v) => {
    if (Array.isArray(v)) return true;
    if (v && typeof v === 'object' && (Array.isArray((v as any).range) || Array.isArray((v as any).pick))) {
      return true;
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
  step: Partial<StoryBlock> | Record<string, any> | null | undefined
): boolean {
  if (!step) return false;
  const s = step as any;
  const hasVars =
    Boolean(s.difficultyProfiles) ||
    Boolean(s.domainGenerator) ||
    Boolean(s.generatorSpecs?.vars && Object.keys(s.generatorSpecs.vars).length > 0) ||
    Boolean(s.vars && Object.keys(s.vars).length > 0);
  const hasPool = Array.isArray(s.taskPool) && s.taskPool.length > 0;
  const hasChoices =
    Array.isArray(s.distractorSpecs) && s.distractorSpecs.length > 0 ||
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
  const s = rawStep as any;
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

  const canSynthesize =
    requestedTier !== 'core' && !hasExplicitProfile && (hasRangeVars || hasNumericDomain);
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
  const s = rawStep as any;
  const pool = Array.isArray(s.taskPool) ? s.taskPool : [];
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
  const rawStepWithInverse = exact.stepWithInverse as any;
  const finalStep =
    Object.keys(exact.resolvedVars).length > 0 || hasExactVars
      ? ({
          ...applyVarsToValue(rawStepWithInverse, exact.resolvedVars),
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

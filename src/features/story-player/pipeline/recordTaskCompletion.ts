import type { DifficultyTier, StoryBlock, TaskIllustrationSpec } from '../../../core/contracts/campaign.contract';
import type { ReflectionSummarySpec } from '../../../core/contracts/canvasGame.contract';
import type { SolutionStoryContext } from '../../../core/contracts/solutionLog.contract';
import {
  calculateProportionalReward,
  resolveLogPromptText,
  type ResourceReward,
} from '../../../core/pedagogy/proportionalRewardCalculator';
import {
  buildMiniGameRoundEntries,
  useSolutionLogStore,
} from '../../../core/state/useSolutionLogStore';
import { resolveBlockVariability } from '../../../core/vars/variabilityStrategy';
import type { TaskCompletionLogMeta } from '../blocks/blockProps';

export interface StepCompletionView {
  notebookPrompt?: string;
  question?: string;
  scenarioPrompt?: string;
  instruction?: string;
  prompt?: string;
  correctAnswer?: unknown;
  expectedValue?: unknown;
  engineId?: string;
  reflectionSummary?: ReflectionSummarySpec;
  illustration?: TaskIllustrationSpec;
  contextStory?: string;
  storyContext?: {
    location?: string;
    characterName?: string;
    characterId?: string;
    introLine?: string;
  };
}

interface RecordTaskCompletionParams {
  questId: string;
  questTitle?: string;
  subjectId: string;
  effectiveGradeId: string;
  blockId: string;
  stepObj: StoryBlock;
  stepIndexResolved: number;
  safeIndex: number;
  activeNonce: number;
  hasBlockVars: boolean;
  alreadyDoneBefore: boolean;
  firstTryClean: boolean;
  hintUsed: boolean;
  profileSeed: string;
  forcedTier?: DifficultyTier;
  reward: Partial<ResourceReward>;
  label?: string;
  logMeta?: TaskCompletionLogMeta;
}

export function recordCompletedTaskAndComputeReward(p: RecordTaskCompletionParams): ResourceReward {
  const view = p.stepObj as unknown as StepCompletionView;
  const draftKey = `${p.questId}::${p.blockId}::v${p.activeNonce}`;
  const solStore = useSolutionLogStore.getState();
  const accumulatedWrong = solStore.getWrongInputs(draftKey);
  const combinedWrong =
    p.logMeta?.wrongAttempts && p.logMeta.wrongAttempts.length > 0
      ? p.logMeta.wrongAttempts
      : accumulatedWrong;

  const resolvedForStep = resolveBlockVariability(p.stepObj, {
    recommendedTier: p.forcedTier || 'core',
    profileSeed: p.profileSeed,
    questId: p.questId,
    blockId: p.blockId,
    variantNonce: p.activeNonce,
  }).resolvedVars;

  const resolvedPrompt = resolveLogPromptText(
    p.logMeta?.promptText ||
      view.notebookPrompt ||
      view.question ||
      view.scenarioPrompt ||
      view.instruction ||
      view.prompt ||
      p.label ||
      p.questTitle ||
      'Завдання',
    resolvedForStep
  );

  const rawIllustration = p.logMeta?.storyContext?.illustration ?? view.illustration;
  const safeIllustration: TaskIllustrationSpec | undefined =
    rawIllustration && typeof rawIllustration === 'object' ? rawIllustration : undefined;

  const baseStoryCtx: SolutionStoryContext = {
    location: p.logMeta?.storyContext?.location || view.storyContext?.location || p.questTitle,
    characterName:
      p.logMeta?.storyContext?.characterName ||
      view.storyContext?.characterName ||
      view.storyContext?.characterId,
    roleLine: p.logMeta?.storyContext?.roleLine || view.storyContext?.introLine || view.contextStory,
    illustration: safeIllustration,
    illustrationRef: p.logMeta?.storyContext?.illustrationRef,
  };

  const isMiniGame =
    p.stepObj.type === 'block_interactive_sandbox' ||
    Boolean(view.engineId) ||
    Boolean(p.logMeta?.roundsLog);

  const hasRoundsLog = Array.isArray(p.logMeta?.roundsLog) && p.logMeta.roundsLog.length > 0;
  const roundsCount = hasRoundsLog ? p.logMeta!.roundsLog!.length : 1;
  const firstTryCount = hasRoundsLog
    ? p.logMeta!.roundsLog!.filter((r) => r.firstTry).length
    : p.firstTryClean && combinedWrong.length === 0
    ? 1
    : 0;
  const correctedCount = hasRoundsLog
    ? p.logMeta!.roundsLog!.filter((r) => !r.firstTry).length
    : firstTryCount === 0
    ? 1
    : 0;

  const primaryVariantKey = `${p.questId}::${p.blockId}::v${p.activeNonce}`;
  const alreadyCreditedVariant = solStore.hasCreditedVariant(primaryVariantKey);
  const isFreshGeneratedVariant = Boolean(
    p.alreadyDoneBefore && p.hasBlockVars && p.activeNonce > 0 && !alreadyCreditedVariant
  );
  const isRepeatSameVariant = Boolean(p.alreadyDoneBefore && !isFreshGeneratedVariant);

  const proportionalReward = calculateProportionalReward({
    roundsCount,
    firstTryCount,
    correctedAfterErrorCount: correctedCount,
    baseReward: p.reward,
    isMiniGame,
    isFreshGeneratedVariant,
    isRepeatSameVariant,
  });

  const rawReflection = p.logMeta?.reflectionSummary ?? view.reflectionSummary;
  const safeReflection: ReflectionSummarySpec | undefined =
    rawReflection && typeof rawReflection === 'object' ? rawReflection : undefined;

  if (isMiniGame) {
    const miniEntries = buildMiniGameRoundEntries({
      gradeId: p.effectiveGradeId,
      subjectId: p.subjectId,
      questId: p.questId,
      questTitle: p.questTitle || 'Навчальна тема',
      stepId: p.blockId,
      stepIndex: p.stepIndexResolved >= 0 ? p.stepIndexResolved : p.safeIndex,
      variantNonce: p.activeNonce,
      storyContext: baseStoryCtx,
      roundsLog: p.logMeta?.roundsLog,
      score: p.logMeta?.score,
      missedItems: p.logMeta?.missedItems,
      fallbackWrongAttempts: combinedWrong,
      fallbackPrompt: resolvedPrompt,
      practicalTotals: p.logMeta?.practicalTotals,
      reflectionSummary: safeReflection,
    }).map((e, i) => (i === 0 ? { ...e, awardedResources: proportionalReward } : e));
    solStore.appendEntries(miniEntries);
    solStore.markVariantsCredited([primaryVariantKey, ...miniEntries.map((e) => e.variantKey)]);
  } else {
    const resolvedExpected = resolveLogPromptText(
      p.logMeta?.expectedAnswer !== undefined
        ? String(p.logMeta.expectedAnswer)
        : String(view.correctAnswer ?? view.expectedValue ?? '—'),
      resolvedForStep
    );
    const resolvedUserAnswer = resolveLogPromptText(
      p.logMeta?.userAnswer !== undefined ? String(p.logMeta.userAnswer) : resolvedExpected,
      resolvedForStep
    );
    const sourceKind =
      p.activeNonce > 0 && p.hasBlockVars ? 'generated_variant' : p.logMeta?.sourceKind || 'story_task';

    solStore.appendEntries([
      {
        gradeId: p.effectiveGradeId,
        subjectId: p.subjectId,
        questId: p.questId,
        questTitle: p.questTitle || 'Навчальна тема',
        stepId: p.blockId,
        stepIndex: p.stepIndexResolved >= 0 ? p.stepIndexResolved : p.safeIndex,
        variantKey: primaryVariantKey,
        sourceKind,
        promptText: resolvedPrompt,
        userAnswer: resolvedUserAnswer,
        wrongAttempts: combinedWrong,
        expectedAnswer: resolvedExpected,
        attempts: Math.max(1, combinedWrong.length + 1),
        firstTry: p.firstTryClean && combinedWrong.length === 0,
        hintLevelUsed: p.hintUsed ? 1 : 0,
        storyContext: baseStoryCtx,
        practicalOutcome: p.logMeta?.practicalOutcome,
        practicalTotals: p.logMeta?.practicalTotals,
        reflectionSummary: safeReflection,
        awardedResources: proportionalReward,
      },
    ]);
    solStore.markVariantsCredited([primaryVariantKey]);
  }
  solStore.clearWrongInputs(draftKey);
  return proportionalReward;
}

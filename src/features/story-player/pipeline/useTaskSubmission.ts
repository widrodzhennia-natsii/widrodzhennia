import { DifficultyTier, StoryBlock } from '../../../core/contracts/campaign.contract';
import type { DevelopmentalScenario } from '../../../core/contracts/developmental.schema';
import type { HintGateQuestion } from '../../../hooks/useHintGate';
import { useHintGate } from '../../../hooks/useHintGate';
import { useSettingsStore } from '../../../core/state/useSettingsStore';
import { useLearningRhythmStore } from '../../analytics/useLearningRhythmStore';
import { useMasteryStore } from '../../../core/state/useMasteryStore';
import { useSolutionLogStore } from '../../../core/state/useSolutionLogStore';
import {
  resolveLogPromptText,
  type ResourceReward,
} from '../../../core/pedagogy/proportionalRewardCalculator';
import {
  deriveConceptId,
  deriveConceptLabel,
  diagnoseTaskMisconception,
} from '../../../core/pedagogy/conceptMasteryEngine';
import { autoEnrollFsrsFromTaskErrors } from '../../../core/pedagogy/autoFsrsService';
import type { VarMap } from '../../../core/vars/var-engine';
import { useFeedbackStore } from '../../../core/state/useFeedbackStore';
import { StepFeedbackState, TaskCompletionLogMeta } from '../blocks/blockProps';
import { resolveHintCareMeta, triggerMistakeCareBridge } from '../../care-rhythm/questCareHelpers';
import { useQuestNavigation } from './useQuestNavigation';
import { recordCompletedTaskAndComputeReward } from './recordTaskCompletion';

type BlockRecordView = Record<string, unknown> & {
  hint?: string;
  hints?: HintGateQuestion[];
  options?: Array<string | { text?: string; label?: string; value?: string }>;
};

interface UseTaskSubmissionParams {
  questId: string;
  questTitle?: string;
  subjectId: string;
  gradeId?: string;
  steps: StoryBlock[];
  nav: ReturnType<typeof useQuestNavigation>;
  onOpenCareScenario: (scenario: DevelopmentalScenario) => void;
}

export function useTaskSubmission({
  questId,
  questTitle,
  subjectId,
  gradeId,
  steps,
  nav,
  onOpenCareScenario,
}: UseTaskSubmissionParams) {
  const { openGate } = useHintGate();
  const { captchaErrorThreshold, captchaMaxCycles } = useSettingsStore();

  const {
    session,
    profile,
    addResilienceXp,
    completeTask,
    byBlock,
    recordWrongAttempt,
    recordCorrectAttempt,
    activePipelineSteps,
    safeIndex,
    activeRawStep,
    activeNearestTheoryIndex,
    setStepFeedback,
    setCleanFirstTryStreakInLesson,
    setFreshRetestBlocks,
    freshCleanEligible,
    setFreshCleanEligible,
    forcedTierOverrides,
    setForcedTierOverrides,
    stepEnteredAtRef,
    justSolvedDeferredRef,
  } = nav;

  const profileSeed = String((profile as { profileSeed?: string }).profileSeed || profile.id);

  const handleTriggerFreshRetest = (blockId: string) => {
    session.setInputDraft(blockId, '');
    setStepFeedback(null);
    stepEnteredAtRef.current = Date.now();
    setFreshRetestBlocks((prev) => ({ ...prev, [blockId]: true }));
    setFreshCleanEligible((prev) => ({ ...prev, [blockId]: true }));
    session.bumpVariantNonce();
  };

  const buildHintActionCallbacks = (blockId: string, step: StoryBlock) => {
    const care = resolveHintCareMeta(profile.currentGrade);
    return {
      step,
      theoryStep:
        activeNearestTheoryIndex !== null ? activePipelineSteps[activeNearestTheoryIndex] : undefined,
      questId,
      profileSeed,
      variantNonce: session.variantNonce,
      careExerciseTitle: care.careExerciseTitle,
      careExerciseDurationSec: care.careExerciseDurationSec,
      onRetryFreshVariant: () => handleTriggerFreshRetest(blockId),
      onRequestWarmupScaffold: () => {
        setForcedTierOverrides((prev) => ({ ...prev, [blockId]: 'scaffold' as DifficultyTier }));
        session.setInputDraft(blockId, '');
        setStepFeedback(null);
        session.bumpVariantNonce();
      },
      onRequestCareBreak: () => onOpenCareScenario(care.resolveScenario()),
    };
  };

  const handleOpenHint = (
    blockId: string,
    step: StoryBlock,
    theoryStepIndex: number | null,
    forcedMode?: 'standard' | 'captcha' | 'alternatives',
    vars?: VarMap
  ) => {
    const view = step as unknown as BlockRecordView;
    const stats = byBlock[blockId];
    const autoMode =
      forcedMode ||
      (stats && stats.captchaCyclesCompleted >= captchaMaxCycles ? 'alternatives' : 'standard');
    openGate({
      blockId,
      hintText: view.hint || view.hints?.[0]?.explanation,
      vars,
      hints: view.hints,
      mode: autoMode,
      theoryStepIndex,
      subjectId,
      bruteForceReason: stats?.bruteForceReason ?? null,
      ...buildHintActionCallbacks(blockId, step),
    });
  };

  const handleTaskWrongAttempt = (
    blockId: string,
    step: StoryBlock,
    theoryStepIndex: number | null,
    signature: string,
    vars?: VarMap
  ) => {
    const view = step as unknown as BlockRecordView;
    useLearningRhythmStore.getState().recordAttemptSample(subjectId, false);
    setCleanFirstTryStreakInLesson(0);
    setFreshCleanEligible((prev) => ({ ...prev, [blockId]: false }));

    const outcome = recordWrongAttempt(blockId, signature, {
      captchaErrorThreshold,
      captchaMaxCycles,
    });

    const selectedOptionIndex = signature.startsWith('quiz:') ? Number(signature.slice(5)) : undefined;
    const submittedRaw =
      selectedOptionIndex !== undefined
        ? undefined
        : signature.includes(':')
        ? signature.split(':').slice(1).join(':')
        : signature;

    const wrongDraftKey = `${questId}::${blockId}::v${session.variantNonce}`;
    let wrongLogText = submittedRaw;
    if (selectedOptionIndex !== undefined && Number.isFinite(selectedOptionIndex)) {
      const rawOpt = view.options?.[selectedOptionIndex];
      const optLabel =
        typeof rawOpt === 'string'
          ? rawOpt
          : rawOpt && typeof rawOpt === 'object'
          ? rawOpt.text || rawOpt.label || rawOpt.value
          : undefined;
      wrongLogText = resolveLogPromptText(
        optLabel ? String(optLabel) : `Варіант ${selectedOptionIndex + 1}`,
        vars
      );
    } else if (wrongLogText) {
      wrongLogText = resolveLogPromptText(wrongLogText, vars);
    }
    if (wrongLogText) {
      useSolutionLogStore.getState().recordWrongInput(wrongDraftKey, wrongLogText);
    }

    const diagnosed = diagnoseTaskMisconception({
      step,
      submittedRaw,
      selectedOptionIndex:
        selectedOptionIndex !== undefined && Number.isFinite(selectedOptionIndex)
          ? selectedOptionIndex
          : undefined,
    });

    const conceptId = deriveConceptId(step, questId, subjectId);
    const conceptLabel = deriveConceptLabel(step, questTitle);
    const hintUsed = profile.unlockedHintTaskIds.includes(blockId);
    const responseMs = Math.max(500, Date.now() - stepEnteredAtRef.current);

    void useMasteryStore.getState().recordConceptAttempt({
      conceptId,
      conceptLabel,
      subjectId,
      gradeId,
      isCorrect: false,
      firstTryClean: false,
      hintUsed,
      responseMs,
    });

    if (diagnosed) {
      const targetStepIdx = activePipelineSteps.findIndex((st, idx) => (st.id || `step_${idx}`) === blockId);
      setStepFeedback({
        stepIndex: targetStepIdx !== -1 ? targetStepIdx : safeIndex,
        isError: true,
        text: `🔎 ${diagnosed.title}: ${diagnosed.explanation}`,
      } satisfies StepFeedbackState);
      void useMasteryStore.getState().recordMisconceptionHit({
        misconceptionTag: diagnosed.misconceptionTag,
        title: diagnosed.title,
        explanation: diagnosed.explanation,
        subjectId,
        gradeId,
        conceptId,
        sampleWrongAnswer: diagnosed.sampleWrongAnswer,
      });
    }

    if (outcome.stats.totalErrors >= 2) {
      void autoEnrollFsrsFromTaskErrors({
        questId,
        subjectId,
        gradeId,
        step,
        stepsInLesson: steps,
        errorCount: outcome.stats.totalErrors,
        questTitle,
      });
    }

    const isOpeningHintGate =
      outcome.action === 'captcha' || outcome.action === 'alternatives' || outcome.shouldRefresh;
    if (isOpeningHintGate) {
      openGate({
        blockId,
        hintText: view.hint || view.hints?.[0]?.explanation,
        vars,
        hints: view.hints,
        mode: outcome.action === 'captcha' ? 'captcha' : 'alternatives',
        theoryStepIndex,
        subjectId,
        bruteForceReason: outcome.bruteForceReason,
        ...buildHintActionCallbacks(blockId, step),
      });
    } else {
      triggerMistakeCareBridge(
        profile.currentGrade,
        outcome.bruteForceReason,
        outcome.stats.consecutiveErrors
      );
    }
  };

  const handleTaskCorrectAttempt = (blockId: string) => {
    useLearningRhythmStore.getState().recordAttemptSample(subjectId, true);
    recordCorrectAttempt(blockId);
  };

  const handleCompleteTaskWithMastery = (
    blockId: string,
    reward: Partial<ResourceReward>,
    label?: string,
    variantMeta?: { variantNonce?: number; hasVars?: boolean },
    logMeta?: TaskCompletionLogMeta
  ) => {
    if (!activeRawStep) return;
    const stepIndexResolved = activePipelineSteps.findIndex((st, i) => (st.id || `step_${i}`) === blockId);
    const stepObj = (stepIndexResolved >= 0 ? activePipelineSteps[stepIndexResolved] : null) || activeRawStep;
    const errorsCount = byBlock[blockId]?.totalErrors || 0;
    const hintUsed = profile.unlockedHintTaskIds.includes(blockId);
    const recoveredOnFreshVariant = Boolean(freshCleanEligible[blockId]);
    const firstTryClean = recoveredOnFreshVariant || (errorsCount === 0 && !hintUsed);
    const responseMs = Math.max(500, Date.now() - stepEnteredAtRef.current);
    const activeNonce = variantMeta?.variantNonce ?? session.variantNonce;
    const hasBlockVars = Boolean(variantMeta?.hasVars);
    const alreadyDoneBefore =
      session.completedBlockIds.includes(blockId) || profile.completedTaskIds.includes(blockId);
    const effectiveGradeId = gradeId || String(profile.currentGrade || 'grade_5');

    const proportionalReward = recordCompletedTaskAndComputeReward({
      questId,
      questTitle,
      subjectId,
      effectiveGradeId,
      blockId,
      stepObj,
      stepIndexResolved,
      safeIndex,
      activeNonce,
      hasBlockVars,
      alreadyDoneBefore,
      firstTryClean,
      hintUsed,
      profileSeed,
      forcedTier: forcedTierOverrides[blockId],
      reward,
      label,
      logMeta,
    });

    if (session.deferredBlockIds.includes(blockId)) {
      justSolvedDeferredRef.current = blockId;
      addResilienceXp(15);
      useFeedbackStore
        .getState()
        .notify(
          '🛡️ Стратегічна витримка: ви повернулися до відкладеної задачі й розв’язали її (+15 стійкості)!',
          'success'
        );
    }

    completeTask(blockId, proportionalReward, label, variantMeta, {
      errorsCount: recoveredOnFreshVariant ? 0 : errorsCount,
      hintUsed: recoveredOnFreshVariant ? false : hintUsed,
      responseMs,
      firstTryClean,
    });

    setCleanFirstTryStreakInLesson((prev) => (firstTryClean ? prev + 1 : 0));

    void useMasteryStore.getState().recordConceptAttempt({
      conceptId: deriveConceptId(stepObj, questId, subjectId),
      conceptLabel: deriveConceptLabel(stepObj, label || questTitle),
      subjectId,
      gradeId: effectiveGradeId,
      isCorrect: true,
      firstTryClean,
      hintUsed,
      responseMs,
    });
  };

  return {
    handleTriggerFreshRetest,
    handleOpenHint,
    handleTaskWrongAttempt,
    handleTaskCorrectAttempt,
    handleCompleteTaskWithMastery,
  };
}

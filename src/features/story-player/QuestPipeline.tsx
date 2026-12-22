import React, { useState, useEffect, useMemo, useRef } from 'react';
import { DifficultyTier, StoryBlock } from '../../core/contracts/campaign.contract';
import type { MicroAnchorSpec } from '../../core/contracts/microFeed.contract';
import { CopilotBar } from './CopilotBar';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useSettingsStore } from '../../core/state/useSettingsStore';
import {
  useLayoutPrefsStore,
  resolveEffectiveDensity,
} from '../../core/state/useLayoutPrefsStore';
import { useAudioEngine } from '../../hooks/useAudioEngine';
import { useHintGate } from '../../hooks/useHintGate';
import { useAttemptTracker } from '../../hooks/useAttemptTracker';
import { computeCascadeWindow } from '../../hooks/useActiveLessonSession';
import { useLessonScopeStore } from '../../core/vars/useLessonScopeStore';
import { useLearningRhythmStore } from '../analytics/useLearningRhythmStore';
import { useBookReaderStore } from '../notebook/useBookReaderStore';
import { useNotebookStore } from '../notebook/useNotebookStore';
import { useDiaryStore } from '../diary/useDiaryStore';
import { useGuidedScheduleStore } from '../diary/useGuidedScheduleStore';
import { useMasteryStore } from '../../core/state/useMasteryStore';
import {
  deriveConceptId,
  deriveConceptLabel,
  diagnoseTaskMisconception,
} from '../../core/pedagogy/conceptMasteryEngine';
import {
  autoEnrollFsrsAfterLesson,
  autoEnrollFsrsFromTaskErrors,
} from '../../core/pedagogy/autoFsrsService';
import { evaluateZpdState } from '../../core/pedagogy/zpdRouter';
import { resolveBlockVariability } from '../../core/vars/variabilityStrategy';
import type { VarMap } from '../../core/vars/var-engine';
import { Button } from '../../components/ui/Button';
import { RichBlockText } from '../../components/ui/RichBlockText';
import { StepFeedbackState } from './blocks/blockProps';
import { isInteractiveTaskBlockType, resolveMicroAnchorLabel } from './blocks/blockCapabilities';
import { StoryBlockRenderer } from './blocks/StoryBlockRenderer';
import { useDocumentScrollTracker } from './hooks/useDocumentScrollTracker';
import { usePracticeTaskFilter } from './hooks/usePracticeTaskFilter';
import { DensityToolbar } from './components/DensityToolbar';
import { DocumentNavigationStrips } from './components/DocumentNavigationStrips';
import {
  DualPurposeTopicMapBar,
  buildDualPurposeTopicNodes,
} from './components/DualPurposeTopicMapBar';
import { QuestCompletionSummary } from './components/QuestCompletionSummary';
import { SomaticPauseModal } from './SomaticPauseModal';
import { DevelopmentalContentService } from '../../services/developmentalContentService';

const LessonBookExportModal = React.lazy(() =>
  import('../export/LessonBookExportModal').then((m) => ({
    default: m.LessonBookExportModal,
  }))
);
import { extractGradeNumber } from '../../services/content/contentPathRouter';
import type { DevelopmentalScenario } from '../../core/contracts/developmental.schema';

interface QuestPipelineProps {
  questId: string;
  questTitle?: string;
  questDescription?: string;
  questStoryText?: string;
  subjectId?: string;
  gradeId?: string;
  steps: StoryBlock[];
  microAnchors?: MicroAnchorSpec[];
  hasNextChapter?: boolean;
  nextChapterTitle?: string;
  onNextChapter?: () => void;
  onBackToSubject?: () => void;
  breadcrumbPath?: string;
  hasContext?: boolean;
  showContextPanel?: boolean;
  onToggleContextPanel?: () => void;
}

export const QuestPipeline: React.FC<QuestPipelineProps> = ({
  questId,
  questTitle,
  questDescription,
  questStoryText,
  subjectId = '',
  gradeId,
  steps,
  microAnchors,
  hasNextChapter = false,
  nextChapterTitle,
  onNextChapter,
  onBackToSubject,
  breadcrumbPath,
  hasContext = false,
  showContextPanel = false,
  onToggleContextPanel,
}) => {
  const {
    currentStepIndex,
    nextStep,
    goToStep,
    inputDrafts,
    completedBlockIds,
    setInputDraft,
    markBlockCompleted,
    isPracticeModeOnly,
    setPracticeModeOnly,
    isQuestCompletedSummaryVisible,
    setQuestCompletedSummaryVisible,
    variantNonce,
    bumpVariantNonce,
    returnFromTheoryStep,
    jumpToTheoryAndRemember,
    returnFromTheory,
    activeTextLens,
    setActiveTextLens,
    openRewardGame,
    openPortfolio,
    openDiary,
    openAudiobook,
    sandboxState,
    updateSandboxState,
  } = useSessionStore();

  const initLessonScope = useLessonScopeStore((s) => s.initScope);
  const resetLessonScope = useLessonScopeStore((s) => s.resetScope);
  const lessonScopeChanged = useLessonScopeStore((s) => s.hasChanges());

  const { profile, addResilienceXp, addTraitPoints, completeQuest, completeTask } = useProfileStore();
  const { captchaErrorThreshold, captchaMaxCycles } = useSettingsStore();
  const {
    densityMode,
    setDensityMode,
    bookPageMode,
    toggleBookPageMode,
    isDocumentExpanded,
    toggleDocumentExpanded,
    autoPlayDialoguesInDoc,
    toggleAutoPlayDialoguesInDoc,
    docScrollPercent,
    docActiveStepIndex,
    setDocReadingProgress,
  } = useLayoutPrefsStore();
  const audio = useAudioEngine();
  const { openGate } = useHintGate();
  const { byBlock, recordWrongAttempt, recordCorrectAttempt } = useAttemptTracker();
  const { conceptMastery, hydrateMastery } = useMasteryStore();

  const [stepFeedback, setStepFeedback] = useState<StepFeedbackState | null>(null);
  const [cleanFirstTryStreakInLesson, setCleanFirstTryStreakInLesson] = useState<number>(0);
  const [dismissedFastTrack, setDismissedFastTrack] = useState<boolean>(false);
  const [fastTrackCooldownUntilStep, setFastTrackCooldownUntilStep] = useState<number>(0);
  const [scaffoldExpanded, setScaffoldExpanded] = useState<boolean>(false);
  const [activeCareScenario, setActiveCareScenario] = useState<DevelopmentalScenario | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [freshRetestBlocks, setFreshRetestBlocks] = useState<Record<string, boolean>>({});
  const [freshCleanEligible, setFreshCleanEligible] = useState<Record<string, boolean>>({});
  const [forcedTierOverrides, setForcedTierOverrides] = useState<Record<string, DifficultyTier>>({});
  const pinnedTierRef = useRef<Record<string, DifficultyTier>>({});
  const stepEnteredAtRef = useRef<number>(Date.now());
  const graphTransitionCountsRef = useRef<Record<string, number>>({});
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024
  );
  const docContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const effectiveDensity = resolveEffectiveDensity(densityMode, viewportWidth);
  const { activePipelineSteps, findNearestTheoryIndex } = usePracticeTaskFilter(
    steps,
    isPracticeModeOnly
  );

  useEffect(() => {
    setStepFeedback(null);
    setScaffoldExpanded(false);
    stepEnteredAtRef.current = Date.now();
  }, [currentStepIndex, questId]);

  useEffect(() => {
    setCleanFirstTryStreakInLesson(0);
    setDismissedFastTrack(false);
    setFastTrackCooldownUntilStep(0);
    setScaffoldExpanded(false);
    setFreshRetestBlocks({});
    setFreshCleanEligible({});
    setForcedTierOverrides({});
    pinnedTierRef.current = {};
    graphTransitionCountsRef.current = {};
    initLessonScope(questId, {});
    useBookReaderStore.getState().loadForLesson(questId);
    useDiaryStore.getState().markLessonSessionStarted(questId);
    void hydrateMastery();
  }, [questId, initLessonScope, hydrateMastery]);

  const totalSteps = activePipelineSteps.length;
  const safeIndex = totalSteps > 0 ? Math.min(currentStepIndex, totalSteps - 1) : 0;
  const activeRawStep = totalSteps > 0 ? activePipelineSteps[safeIndex] || activePipelineSteps[0] : null;

  useDocumentScrollTracker({
    effectiveDensity,
    totalSteps,
    questId,
    docContainerRef,
    setDocReadingProgress,
  });

  const activeNearestTheoryIndex = totalSteps > 0 ? findNearestTheoryIndex(safeIndex) : null;

  const visibleStepIndices = useMemo(() => {
    if (totalSteps === 0) return [];
    if (effectiveDensity === 'document') {
      return activePipelineSteps.map((_, idx) => idx);
    }
    if (effectiveDensity === 'cascade') {
      const { start, end } = computeCascadeWindow(safeIndex, totalSteps);
      const windowIndices: number[] = [];
      for (let i = start; i <= end; i++) {
        windowIndices.push(i);
      }
      return windowIndices;
    }
    return [safeIndex];
  }, [activePipelineSteps, effectiveDensity, safeIndex, totalSteps]);

  if (!activeRawStep || totalSteps === 0) {
    return null;
  }

  const handleAdvanceStep = (stepIndex: number, blockId: string, targetStepId?: string) => {
    setStepFeedback(null);
    markBlockCompleted(blockId);

    if (targetStepId) {
      const targetIdx = activePipelineSteps.findIndex(
        (st, idx) => (st.id || `step_${idx}`) === targetStepId
      );
      if (targetIdx !== -1 && targetIdx !== stepIndex) {
        const edgeKey = `${blockId}->${targetStepId}`;
        const seenCount = graphTransitionCountsRef.current[edgeKey] || 0;
        const totalHops = Object.values(graphTransitionCountsRef.current).reduce((a, b) => a + b, 0);
        if (seenCount < 1 && totalHops < Math.max(8, activePipelineSteps.length * 2)) {
          graphTransitionCountsRef.current[edgeKey] = seenCount + 1;
          goToStep(targetIdx);
          return;
        }
        setStepFeedback({
          stepIndex,
          isError: false,
          text: 'Гілку графа вже пройдено — продовжуємо за основним маршрутом уроку.',
        });
      }
    }

    const stepIsLast = stepIndex >= totalSteps - 1;
    if (stepIsLast) {
      completeQuest(questId, questTitle);
      setQuestCompletedSummaryVisible(true);
      const lessonStepIds = new Set(steps.map((st, idx) => st.id || `step_${idx}`));
      const hintsUsed = profile.unlockedHintTaskIds.filter((id) => lessonStepIds.has(id)).length;
      const lessonErrorsCount = Array.from(lessonStepIds).reduce(
        (sum, stepKey) => sum + (byBlock[stepKey]?.totalErrors || 0),
        0
      );
      const linkedNoteIds = useNotebookStore
        .getState()
        .notes.filter((n) => n.contextRef.lessonId === questId)
        .map((n) => n.id);
      void useDiaryStore.getState().recordAutoLessonCompletion({
        subjectId,
        lessonId: questId,
        lessonTitle: questTitle,
        hintsUsed,
        linkedNoteIds,
      });
      void autoEnrollFsrsAfterLesson({
        questId,
        questTitle,
        subjectId,
        gradeId,
        steps,
        errorsCount: lessonErrorsCount,
        hintsCount: hintsUsed,
      });
      const guidedState = useGuidedScheduleStore.getState();
      const activeGuidedSlot = guidedState.slots[guidedState.currentSlotIndex];
      if (
        guidedState.phase === 'lesson' &&
        activeGuidedSlot &&
        (activeGuidedSlot.lessonId === questId || activeGuidedSlot.subjectId === subjectId)
      ) {
        guidedState.completeCurrentLesson(true);
      }
    } else if (stepIndex !== safeIndex) {
      goToStep(stepIndex + 1);
    } else {
      nextStep();
    }
  };

  const handleJumpToTheory = (fromIndex: number, theoryRefId?: string) => {
    let theoryIdx =
      typeof theoryRefId === 'string' && theoryRefId.trim()
        ? activePipelineSteps.findIndex((st, idx) => (st.id || `step_${idx}`) === theoryRefId.trim())
        : -1;
    if (theoryIdx === -1) {
      theoryIdx = findNearestTheoryIndex(fromIndex) ?? -1;
    }
    if (theoryIdx === -1) return;
    addTraitPoints('curiosity', 3);
    jumpToTheoryAndRemember(theoryIdx, fromIndex);
  };

  const handleTriggerFreshRetest = (blockId: string) => {
    setInputDraft(blockId, '');
    setStepFeedback(null);
    stepEnteredAtRef.current = Date.now();
    setFreshRetestBlocks((prev) => ({ ...prev, [blockId]: true }));
    setFreshCleanEligible((prev) => ({ ...prev, [blockId]: true }));
    bumpVariantNonce();
  };

  const buildHintActionCallbacks = (blockId: string, step: StoryBlock) => ({
    step,
    theoryStep:
      activeNearestTheoryIndex !== null
        ? activePipelineSteps[activeNearestTheoryIndex]
        : undefined,
    questId,
    profileSeed: String((profile as any).profileSeed || profile.id),
    variantNonce,
    onRetryFreshVariant: () => handleTriggerFreshRetest(blockId),
    onRequestWarmupScaffold: () => {
      setForcedTierOverrides((prev) => ({ ...prev, [blockId]: 'scaffold' }));
      setInputDraft(blockId, '');
      setStepFeedback(null);
      bumpVariantNonce();
    },
    onRequestCareBreak: () => {
      const gNum = extractGradeNumber(String(profile.currentGrade || 'grade_5'));
      const nextSc = DevelopmentalContentService.pickNextScenario('somatic_pause', gNum);
      if (nextSc) setActiveCareScenario(nextSc);
    },
  });

  const handleOpenHint = (
    blockId: string,
    step: StoryBlock,
    theoryStepIndex: number | null,
    forcedMode?: 'standard' | 'captcha' | 'alternatives',
    vars?: VarMap
  ) => {
    const stats = byBlock[blockId];
    const autoMode =
      forcedMode ||
      (stats && stats.captchaCyclesCompleted >= captchaMaxCycles ? 'alternatives' : 'standard');
    openGate({
      blockId,
      hintText: (step as any).hint || (step as any).hints?.[0]?.explanation,
      vars,
      hints: (step as any).hints,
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
    useLearningRhythmStore.getState().recordAttemptSample(subjectId, false);
    setCleanFirstTryStreakInLesson(0);
    setFreshCleanEligible((prev) => ({ ...prev, [blockId]: false }));

    const outcome = recordWrongAttempt(blockId, signature, {
      captchaErrorThreshold,
      captchaMaxCycles,
    });

    const selectedOptionIndex = signature.startsWith('quiz:')
      ? Number(signature.slice(5))
      : undefined;
    const submittedRaw =
      selectedOptionIndex !== undefined
        ? undefined
        : signature.includes(':')
        ? signature.split(':').slice(1).join(':')
        : signature;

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
      isCorrect: false,
      firstTryClean: false,
      hintUsed,
      responseMs,
    });

    if (diagnosed) {
      const targetStepIdx = activePipelineSteps.findIndex(
        (st, idx) => (st.id || `step_${idx}`) === blockId
      );
      setStepFeedback({
        stepIndex: targetStepIdx !== -1 ? targetStepIdx : safeIndex,
        isError: true,
        text: `🔎 ${diagnosed.title}: ${diagnosed.explanation}`,
      });
      void useMasteryStore.getState().recordMisconceptionHit({
        misconceptionTag: diagnosed.misconceptionTag,
        title: diagnosed.title,
        explanation: diagnosed.explanation,
        subjectId,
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

    if (outcome.action === 'captcha' || outcome.action === 'alternatives' || outcome.shouldRefresh) {
      openGate({
        blockId,
        hintText: (step as any).hint || (step as any).hints?.[0]?.explanation,
        vars,
        hints: (step as any).hints,
        mode: outcome.action === 'captcha' ? 'captcha' : 'alternatives',
        theoryStepIndex,
        subjectId,
        bruteForceReason: outcome.bruteForceReason,
        ...buildHintActionCallbacks(blockId, step),
      });
    }
  };

  const handleTaskCorrectAttempt = (blockId: string) => {
    useLearningRhythmStore.getState().recordAttemptSample(subjectId, true);
    recordCorrectAttempt(blockId);
  };

  const handleCompleteTaskWithMastery = (
    blockId: string,
    reward: any,
    label?: string,
    variantMeta?: { variantNonce?: number; hasVars?: boolean }
  ) => {
    const stepObj =
      activePipelineSteps.find((st, i) => (st.id || `step_${i}`) === blockId) || activeRawStep;
    const errorsCount = byBlock[blockId]?.totalErrors || 0;
    const hintUsed = profile.unlockedHintTaskIds.includes(blockId);
    const recoveredOnFreshVariant = Boolean(freshCleanEligible[blockId]);
    const firstTryClean = recoveredOnFreshVariant || (errorsCount === 0 && !hintUsed);
    const responseMs = Math.max(500, Date.now() - stepEnteredAtRef.current);

    completeTask(blockId, reward, label, variantMeta, {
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
      isCorrect: true,
      firstTryClean,
      hintUsed,
      responseMs,
    });
  };

  if (isQuestCompletedSummaryVisible) {
    return (
      <QuestCompletionSummary
        questId={questId}
        questTitle={questTitle}
        subjectId={subjectId}
        hasNextChapter={hasNextChapter}
        nextChapterTitle={nextChapterTitle}
        onNextChapter={onNextChapter}
        onBackToSubject={onBackToSubject}
        onOpenRewardGame={openRewardGame}
        onOpenPortfolio={openPortfolio}
        onOpenDiary={() => openDiary('diary')}
        onOpenNotebook={() => useNotebookStore.getState().openWithTab('current')}
        onReviewFromStart={() => {
          graphTransitionCountsRef.current = {};
          goToStep(0);
        }}
        branchHistory={sandboxState[`branchHistory_${questId}`]}
        branchMetrics={sandboxState[`branchMetrics_${questId}`]}
      />
    );
  }

  const isInteractiveTaskStep = isInteractiveTaskBlockType(activeRawStep.type);
  const nearestTheoryStep =
    activeNearestTheoryIndex !== null ? activePipelineSteps[activeNearestTheoryIndex] : null;
  const microAnchorLabel = resolveMicroAnchorLabel(activeRawStep, nearestTheoryStep, questTitle);
  const profileSeed = String((profile as any).profileSeed || profile.id);

  const activeStepId = activeRawStep.id || `step_${safeIndex}`;
  const activeStepVars = resolveBlockVariability(activeRawStep, {
    recommendedTier: forcedTierOverrides[activeStepId] || 'core',
    profileSeed,
    questId,
    blockId: activeStepId,
    variantNonce,
  }).resolvedVars;

  const zpd = evaluateZpdState({
    steps: activePipelineSteps,
    safeIndex,
    questId,
    subjectId,
    conceptMastery,
    byBlock,
    completedBlockIds,
    nearestTheoryIndex: activeNearestTheoryIndex,
    cleanFirstTryStreakInLesson,
  });

  const topicMapNodes = buildDualPurposeTopicNodes(activePipelineSteps, microAnchors);
  const hasExplicitMicroAnchors = Array.isArray(microAnchors) && microAnchors.length > 0;
  const hasTopicMapChip =
    !(bookPageMode && effectiveDensity === 'document') &&
    topicMapNodes.length > 0 &&
    (hasExplicitMicroAnchors || topicMapNodes.length >= 2);
  const canShowFastTrackChip = Boolean(
    zpd.fastTrackOffer &&
      !dismissedFastTrack &&
      completedBlockIds.includes(activeStepId) &&
      safeIndex >= fastTrackCooldownUntilStep
  );

  return (
    <div className="space-y-2 pb-2">
      <DensityToolbar
        densityMode={densityMode}
        effectiveDensity={effectiveDensity}
        setDensityMode={setDensityMode}
        bookPageMode={bookPageMode}
        toggleBookPageMode={toggleBookPageMode}
        autoPlayDialoguesInDoc={autoPlayDialoguesInDoc}
        toggleAutoPlayDialoguesInDoc={toggleAutoPlayDialoguesInDoc}
        hasContext={hasContext}
        showContextPanel={showContextPanel}
        onToggleContextPanel={onToggleContextPanel}
        isDocumentExpanded={isDocumentExpanded}
        toggleDocumentExpanded={toggleDocumentExpanded}
        activeTextLens={activeTextLens}
        setActiveTextLens={setActiveTextLens}
        lessonScopeChanged={lessonScopeChanged}
        resetLessonScope={resetLessonScope}
        activeStepType={activeRawStep.type}
        onBackToSubject={onBackToSubject}
        breadcrumbPath={breadcrumbPath}
        topicMapSlot={
          hasTopicMapChip ? (
            <DualPurposeTopicMapBar
              questId={questId}
              questTitle={questTitle}
              questDescription={questDescription}
              questStoryText={questStoryText}
              subjectId={subjectId}
              gradeId={gradeId || String(profile.currentGrade || 'grade_5')}
              steps={activePipelineSteps}
              microAnchors={microAnchors}
              safeIndex={safeIndex}
              variant="chip"
              onJumpToStep={goToStep}
            />
          ) : undefined
        }
        onOpenNotebook={() => useNotebookStore.getState().openWithTab('current')}
        onOpenAudiobook={openAudiobook}
        onOpenExport={() => setIsExportModalOpen(true)}
      />

      <DocumentNavigationStrips
        questId={questId}
        questTitle={questTitle}
        effectiveDensity={effectiveDensity}
        bookPageMode={bookPageMode}
        toggleBookPageMode={toggleBookPageMode}
        activePipelineSteps={activePipelineSteps}
        totalSteps={totalSteps}
        safeIndex={safeIndex}
        docScrollPercent={docScrollPercent}
        docActiveStepIndex={docActiveStepIndex}
        autoPlayDialoguesInDoc={autoPlayDialoguesInDoc}
        toggleAutoPlayDialoguesInDoc={toggleAutoPlayDialoguesInDoc}
        goToStep={goToStep}
        isInteractiveTaskStep={isInteractiveTaskStep}
        microAnchorLabel={microAnchorLabel}
        activeNearestTheoryIndex={activeNearestTheoryIndex}
        onJumpToTheory={handleJumpToTheory}
        returnFromTheoryStep={returnFromTheoryStep}
        onReturnFromTheory={returnFromTheory}
        isPracticeModeOnly={isPracticeModeOnly}
        onExitPracticeMode={() => setPracticeModeOnly(false)}
        onOpenExport={() => setIsExportModalOpen(true)}
      />

      {/* ZPD Dynamic Scaffolding Support — Collapsed to 1 line by default */}
      {zpd.scaffoldSupport && (
        <div
          role="region"
          aria-label="Підвідна опора при ускладненні"
          className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--text)] space-y-2 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-extrabold text-[var(--hl-text)] flex-prose-safe">
              🪜 {zpd.scaffoldSupport.headline}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {zpd.scaffoldSupport.theoryIndex !== null && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleJumpToTheory(safeIndex)}
                >
                  📖 Теорія (0 ₴)
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={scaffoldExpanded}
                onClick={() => setScaffoldExpanded((v) => !v)}
              >
                {scaffoldExpanded ? '▴ Згорнути' : '▾ Показати кроки'}
              </Button>
            </div>
          </div>

          {scaffoldExpanded && (
            <div className="space-y-2 pt-1.5 border-t border-[var(--hl-border)]">
              <div className="font-semibold leading-relaxed">
                <RichBlockText text={zpd.scaffoldSupport.simplifiedTip} vars={activeStepVars} />
              </div>
              {zpd.scaffoldSupport.steps.length > 0 && (
                <ul className="space-y-1 pl-4 list-disc text-[11px] font-medium opacity-95">
                  {zpd.scaffoldSupport.steps.map((line, i) => (
                    <li key={i}>
                      <RichBlockText text={line} vars={activeStepVars} />
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {zpd.scaffoldSupport.scaffoldStepIndex !== null && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => goToStep(zpd.scaffoldSupport!.scaffoldStepIndex!)}
                  >
                    🧩 Розминка-опора
                  </Button>
                )}
                {zpd.scaffoldSupport.canSynthesizeScaffold &&
                  forcedTierOverrides[activeRawStep.id || `step_${safeIndex}`] !== 'scaffold' && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        const bId = activeRawStep.id || `step_${safeIndex}`;
                        setForcedTierOverrides((prev) => ({ ...prev, [bId]: 'scaffold' }));
                        setInputDraft(bId, '');
                        setStepFeedback(null);
                        bumpVariantNonce();
                      }}
                    >
                      🪜 Спрощений варіант
                    </Button>
                  )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const gNum = extractGradeNumber(String(profile.currentGrade || 'grade_5'));
                    const nextSc = DevelopmentalContentService.pickNextScenario('somatic_pause', gNum);
                    if (nextSc) setActiveCareScenario(nextSc);
                  }}
                >
                  🌿 25-сек пауза
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Chronologically Ordered Steps (1 in Slides, 2-3 Window in Cascade, All 0->N in Document) */}
      <div
        ref={docContainerRef}
        className={
          bookPageMode && effectiveDensity === 'document'
            ? 'book-page-mode space-y-6'
            : effectiveDensity === 'slides'
            ? 'slides-viewport-compact space-y-2.5'
            : 'space-y-4'
        }
      >
        {visibleStepIndices.map((idx) => {
          const stepItem = activePipelineSteps[idx];
          if (!stepItem) return null;
          const bId = stepItem.id || `step_${idx}`;
          const draftVal = inputDrafts[bId] !== undefined ? String(inputDrafts[bId]) : '';
          const unlockedDraft =
            inputDrafts[`${bId}__unlocked`] !== undefined
              ? String(inputDrafts[`${bId}__unlocked`])
              : '';
          const verdictDraft =
            inputDrafts[`${bId}__verdict`] !== undefined
              ? String(inputDrafts[`${bId}__verdict`])
              : '';
          const needsFresh = Boolean(
            (profile.unlockedHintTaskIds.includes(bId) ||
              (byBlock[bId]?.consecutiveErrors ?? 0) >= 2 ||
              (stepItem.regenerateOnRetry && (byBlock[bId]?.totalErrors ?? 0) >= 1)) &&
              !completedBlockIds.includes(bId)
          );
          const matchedMicroAnchor = microAnchors?.find(
            (a) =>
              (a.sourceStepId && a.sourceStepId === bId) ||
              (a.targetConceptId && (stepItem as any).conceptId === a.targetConceptId)
          );
          return (
            <StoryBlockRenderer
              key={`${questId}_${bId}_${idx}`}
              questId={questId}
              subjectId={subjectId}
              gradeId={gradeId || String(profile.currentGrade || 'grade_5')}
              questTitle={questTitle}
              rawStep={stepItem}
              stepIndex={idx}
              totalSteps={totalSteps}
              isCurrent={idx === safeIndex}
              effectiveDensity={effectiveDensity}
              bookPageMode={bookPageMode}
              autoPlayDialoguesInDoc={autoPlayDialoguesInDoc}
              activeLens={activeTextLens}
              nearestTheoryStepIndex={findNearestTheoryIndex(idx)}
              inputValue={draftVal}
              isCompleted={completedBlockIds.includes(bId)}
              unlockedKeysRaw={unlockedDraft}
              verdictDraft={verdictDraft}
              sandboxState={sandboxState}
              stepFeedback={stepFeedback}
              profileSeed={profileSeed}
              variantNonce={variantNonce}
              recommendedTier={(() => {
                if (forcedTierOverrides[bId]) return forcedTierOverrides[bId];
                if (idx !== safeIndex) return 'core';
                const pinKey = `${bId}::${variantNonce}`;
                if (!pinnedTierRef.current[pinKey]) {
                  pinnedTierRef.current[pinKey] = zpd.recommendedDifficultyTier;
                }
                return pinnedTierRef.current[pinKey];
              })()}
              needsFreshRetest={needsFresh}
              isFreshRetestActive={Boolean(freshRetestBlocks[bId])}
              matchedMicroAnchor={matchedMicroAnchor}
              suppressAnchorBanner={hasTopicMapChip}
              onSetInputDraft={setInputDraft}
              onUpdateSandboxState={updateSandboxState}
              onSetStepFeedback={setStepFeedback}
              onBumpVariantNonce={bumpVariantNonce}
              onTriggerFreshRetest={handleTriggerFreshRetest}
              onFocusStep={goToStep}
              onAdvance={handleAdvanceStep}
              onJumpToTheory={handleJumpToTheory}
              onOpenHint={handleOpenHint}
              onWrongAttempt={handleTaskWrongAttempt}
              onCorrectAttempt={handleTaskCorrectAttempt}
              onAddResilienceXp={addResilienceXp}
              onAddTraitPoints={addTraitPoints}
              onCompleteTask={handleCompleteTaskWithMastery}
              onPlaySuccess={audio.playSuccess}
              onPlayError={audio.playError}
            />
          );
        })}
      </div>

      {/* Compact bottom ZPD fast-track chip (only after step completion with >= 2-step cooldown) */}
      {canShowFastTrackChip && zpd.fastTrackOffer && (
        <div
          role="region"
          aria-label="Швидкий перехід до виклику"
          className="flex flex-wrap items-center justify-end gap-2 pt-0.5 comfort-no-print"
        >
          <button
            type="button"
            onClick={() => {
              setFastTrackCooldownUntilStep(safeIndex + 2);
              setDismissedFastTrack(true);
              goToStep(zpd.fastTrackOffer!.targetIndex);
            }}
            title={`Перейти до «${zpd.fastTrackOffer.targetTitle}» (${zpd.fastTrackOffer.reason})`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)] text-xs font-extrabold cursor-pointer hover:opacity-90"
          >
            ⚡ Перейти до виклику
          </button>
          <button
            type="button"
            onClick={() => {
              setFastTrackCooldownUntilStep(safeIndex + 2);
              setDismissedFastTrack(true);
            }}
            aria-label="Сховати пропозицію переходу до виклику"
            className="px-2 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)] text-xs font-bold cursor-pointer hover:text-[var(--text)]"
          >
            ✕
          </button>
        </div>
      )}

      {/* Gentle Care Break Offer after 5+ rich steps when no somatic pause is active */}
      {totalSteps >= 6 &&
        safeIndex >= 4 &&
        activeRawStep.type !== 'block_somatic_pause' &&
        activeRawStep.type !== 'somatic_break' &&
        !zpd.scaffoldSupport && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs">
            <span className="flex-prose-safe text-[var(--text-muted)] font-semibold">
              🌿 Режим турботи: зробіть коротку перерву для очей або голосу, щоб зберегти ясність уваги
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const gNum = extractGradeNumber(String(profile.currentGrade || 'grade_5'));
                const category = safeIndex % 2 === 0 ? 'eye_rest' : 'voice_and_speech';
                const nextSc = DevelopmentalContentService.pickNextScenario(category, gNum);
                if (nextSc) setActiveCareScenario(nextSc);
              }}
            >
              🌿 25-сек ігрова пауза
            </Button>
          </div>
        )}

      {/* CO-PILOT BAR for active step */}
      <CopilotBar
        guideText={(activeRawStep as any).copilotAdvice || (activeRawStep as any).copilotHint}
        vars={activeStepVars}
      />

      {activeCareScenario && (
        <SomaticPauseModal
          isOpen={true}
          scenario={activeCareScenario}
          onComplete={() => {
            DevelopmentalContentService.recordRecentScenarioId(activeCareScenario.id);
            addResilienceXp(activeCareScenario.reward?.resilienceXp ?? 12);
            addTraitPoints(
              activeCareScenario.reward?.trait ?? 'selfRegulation',
              activeCareScenario.reward?.traitPoints ?? 10
            );
            setActiveCareScenario(null);
          }}
          onClose={() => setActiveCareScenario(null)}
        />
      )}

      {isExportModalOpen && (
        <React.Suspense fallback={null}>
          <LessonBookExportModal
            isOpen={true}
            onClose={() => setIsExportModalOpen(false)}
            defaultScope="lesson"
            currentLesson={{
              questId,
              questTitle,
              description: questDescription,
              storyText: questStoryText,
              steps,
            }}
            subjectId={subjectId || undefined}
            gradeId={gradeId}
          />
        </React.Suspense>
      )}
    </div>
  );
};

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { DifficultyTier, StoryBlock } from '../../../core/contracts/campaign.contract';
import { useShallow } from 'zustand/react/shallow';
import { useSessionStore } from '../../../core/state/useSessionStore';
import { useProfileStore } from '../../../core/state/useProfileStore';
import { useComfortStore } from '../../../core/state/useComfortStore';
import {
  resolveEffectiveDensity,
  useLayoutPrefsStore,
} from '../../../core/state/useLayoutPrefsStore';
import { useAttemptTracker } from '../../../hooks/useAttemptTracker';
import { computeCascadeWindow } from '../../../hooks/useActiveLessonSession';
import { useLessonScopeStore } from '../../../core/vars/useLessonScopeStore';
import { useBookReaderStore } from '../../notebook/useBookReaderStore';
import { useDiaryStore } from '../../diary/useDiaryStore';
import { useMasteryStore } from '../../../core/state/useMasteryStore';
import { StepFeedbackState } from '../blocks/blockProps';
import { useDocumentScrollTracker } from '../hooks/useDocumentScrollTracker';
import { usePracticeTaskFilter } from '../hooks/usePracticeTaskFilter';
import type { EarnedKeepsakeRecord } from '../../../core/contracts/keepsake.contract';
import {
  dismissExternalGameDiscovery,
  getNewlyAvailableExternalGamesForQuest,
  syncKnownExternalGamesBaseline,
} from '../../../core/ingestion/externalGameDiscoveryTracker';
import {
  getCanvasGamesAvailabilityRevision,
  subscribeCanvasGamesAvailability,
} from '../../../core/ingestion/bundledCanvasGamesIndex';
import { runFinalizeQuestCompletion } from './finalizeQuestCompletion';
import { getStepTitle, triggerCareBoundaryIfIdle } from '../../care-rhythm/questCareHelpers';
import {
  buildDeferredSummaryItems,
  computeVisibleStepIndices,
  findRemainingDeferredIndex,
  resolveGraphBranchHop,
} from './questStepTransitions';

interface UseQuestNavigationParams {
  questId: string;
  questTitle?: string;
  subjectId: string;
  gradeId?: string;
  steps: StoryBlock[];
}

export function useQuestNavigation({ questId, questTitle, subjectId, gradeId, steps }: UseQuestNavigationParams) {
  const session = useSessionStore(
    useShallow((s) => ({
      currentStepIndex: s.currentStepIndex,
      nextStep: s.nextStep,
      goToStep: s.goToStep,
      setQuest: s.setQuest,
      inputDrafts: s.inputDrafts,
      completedBlockIds: s.completedBlockIds,
      deferredBlockIds: s.deferredBlockIds,
      questLaunchMeta: s.questLaunchMeta,
      dismissQuestLaunchBanner: s.dismissQuestLaunchBanner,
      setInputDraft: s.setInputDraft,
      markBlockCompleted: s.markBlockCompleted,
      deferBlock: s.deferBlock,
      isPracticeModeOnly: s.isPracticeModeOnly,
      setPracticeModeOnly: s.setPracticeModeOnly,
      isQuestCompletedSummaryVisible: s.isQuestCompletedSummaryVisible,
      setQuestCompletedSummaryVisible: s.setQuestCompletedSummaryVisible,
      variantNonce: s.variantNonce,
      bumpVariantNonce: s.bumpVariantNonce,
      returnFromTheoryStep: s.returnFromTheoryStep,
      jumpToTheoryAndRemember: s.jumpToTheoryAndRemember,
      returnFromTheory: s.returnFromTheory,
      activeTextLens: s.activeTextLens,
      setActiveTextLens: s.setActiveTextLens,
      openRewardGame: s.openRewardGame,
      openPortfolio: s.openPortfolio,
      openDiary: s.openDiary,
      openAudiobook: s.openAudiobook,
      openKeepsakesHall: s.openKeepsakesHall,
      sandboxState: s.sandboxState,
      updateSandboxState: s.updateSandboxState,
    }))
  );

  const initLessonScope = useLessonScopeStore((s) => s.initScope);
  const resetLessonScope = useLessonScopeStore((s) => s.resetScope);
  const lessonScopeChanged = useLessonScopeStore((s) => s.hasChanges());
  const { profile, addResilienceXp, addTraitPoints, completeQuest, completeTask } = useProfileStore(
    useShallow((s) => ({
      profile: s.profile,
      addResilienceXp: s.addResilienceXp,
      addTraitPoints: s.addTraitPoints,
      completeQuest: s.completeQuest,
      completeTask: s.completeTask,
    }))
  );
  const depthMode = useComfortStore((s) => s.depthMode);
  const setDepthMode = useComfortStore((s) => s.setDepthMode);
  const layout = useLayoutPrefsStore();
  const { byBlock, recordWrongAttempt, recordCorrectAttempt } = useAttemptTracker();
  const { conceptMastery, hydrateMastery } = useMasteryStore();

  const [stepFeedback, setStepFeedback] = useState<StepFeedbackState | null>(null);
  const [cleanFirstTryStreakInLesson, setCleanFirstTryStreakInLesson] = useState(0);
  const [dismissedFastTrack, setDismissedFastTrack] = useState(false);
  const [fastTrackCooldownUntilStep, setFastTrackCooldownUntilStep] = useState(0);
  const [scaffoldExpanded, setScaffoldExpanded] = useState(false);
  const [freshRetestBlocks, setFreshRetestBlocks] = useState<Record<string, boolean>>({});
  const [freshCleanEligible, setFreshCleanEligible] = useState<Record<string, boolean>>({});
  const [forcedTierOverrides, setForcedTierOverrides] = useState<Record<string, DifficultyTier>>({});
  const [earnedKeepsakesSummary, setEarnedKeepsakesSummary] = useState<EarnedKeepsakeRecord[]>([]);
  const [suggestedKeepsakeNotes, setSuggestedKeepsakeNotes] = useState<string[]>([]);

  const pinnedTierRef = useRef<Record<string, DifficultyTier>>({});
  const stepEnteredAtRef = useRef<number>(Date.now());
  const graphTransitionCountsRef = useRef<Record<string, number>>({});
  const justSolvedDeferredRef = useRef<string | null>(null);
  const docContainerRef = useRef<HTMLDivElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1024));

  useEffect(() => {
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [discoveryDismissTick, setDiscoveryDismissTick] = useState(0);
  const availabilityRevision = useSyncExternalStore(
    subscribeCanvasGamesAvailability,
    getCanvasGamesAvailabilityRevision,
    getCanvasGamesAvailabilityRevision
  );

  useEffect(() => {
    syncKnownExternalGamesBaseline();
  }, [availabilityRevision]);

  const effectiveDensity = resolveEffectiveDensity(layout.densityMode, viewportWidth);
  const { activePipelineSteps, findNearestTheoryIndex } = usePracticeTaskFilter(
    steps,
    session.isPracticeModeOnly,
    subjectId
  );

  const newlyAvailableExternalGames = useMemo(() => {
    void availabilityRevision;
    void discoveryDismissTick;
    return getNewlyAvailableExternalGamesForQuest({
      questId,
      subjectId,
      steps,
      activeSteps: activePipelineSteps,
      completedQuestIds: profile.completedQuestIds,
      completedTaskIds: profile.completedTaskIds,
    });
  }, [
    questId,
    subjectId,
    steps,
    activePipelineSteps,
    profile.completedQuestIds,
    profile.completedTaskIds,
    availabilityRevision,
    discoveryDismissTick,
  ]);

  const handleDismissExternalGameDiscovery = (engineId: string) => {
    dismissExternalGameDiscovery(questId, engineId);
    setDiscoveryDismissTick((t) => t + 1);
  };

  const resetLocalState = () => {
    setCleanFirstTryStreakInLesson(0);
    setDismissedFastTrack(false);
    setFastTrackCooldownUntilStep(0);
    setScaffoldExpanded(false);
    setFreshRetestBlocks({});
    setFreshCleanEligible({});
    setForcedTierOverrides({});
    pinnedTierRef.current = {};
    graphTransitionCountsRef.current = {};
  };

  useEffect(() => {
    setStepFeedback(null);
    setScaffoldExpanded(false);
    stepEnteredAtRef.current = Date.now();
  }, [session.currentStepIndex, questId]);

  useEffect(() => {
    resetLocalState();
    initLessonScope(questId, {});
    useBookReaderStore.getState().loadForLesson(questId);
    useDiaryStore.getState().markLessonSessionStarted(questId);
    void hydrateMastery();
  }, [questId, initLessonScope, hydrateMastery]);

  const totalSteps = activePipelineSteps.length;
  const safeIndex = totalSteps > 0 ? Math.min(session.currentStepIndex, totalSteps - 1) : 0;
  const activeRawStep = totalSteps > 0 ? activePipelineSteps[safeIndex] || activePipelineSteps[0] : null;

  useDocumentScrollTracker({
    effectiveDensity,
    totalSteps,
    questId,
    docContainerRef,
    setDocReadingProgress: layout.setDocReadingProgress,
  });

  const activeNearestTheoryIndex = totalSteps > 0 ? findNearestTheoryIndex(safeIndex) : null;

  const visibleStepIndices = useMemo(
    () => computeVisibleStepIndices(totalSteps, effectiveDensity, safeIndex, computeCascadeWindow),
    [effectiveDensity, safeIndex, totalSteps]
  );

  const deferredSummaryItems = useMemo(
    () => buildDeferredSummaryItems(activePipelineSteps, session.deferredBlockIds, session.completedBlockIds),
    [activePipelineSteps, session.deferredBlockIds, session.completedBlockIds]
  );

  const finalizeQuestCompletion = () =>
    runFinalizeQuestCompletion({
      questId,
      questTitle,
      subjectId,
      gradeId,
      steps,
      byBlock,
      profileId: profile.id,
      profileSeed: (profile as { profileSeed?: string }).profileSeed,
      unlockedHintTaskIds: profile.unlockedHintTaskIds,
      deferredBlockIds: session.deferredBlockIds,
      completedBlockIds: session.completedBlockIds,
      variantNonce: session.variantNonce,
      completeQuest,
      setQuestCompletedSummaryVisible: session.setQuestCompletedSummaryVisible,
      setEarnedKeepsakesSummary,
      setSuggestedKeepsakeNotes,
    });

  const triggerCareTransition = (fromIdx: number, toIdx: number) =>
    triggerCareBoundaryIfIdle(profile.currentGrade, {
      fromTitle: getStepTitle(activePipelineSteps[fromIdx]),
      toTitle: getStepTitle(activePipelineSteps[toIdx]),
    });

  const handleSkipStep = (stepIndex: number) => {
    setStepFeedback(null);
    if (stepIndex >= totalSteps - 1) return finalizeQuestCompletion();
    const targetIdx = stepIndex !== safeIndex ? stepIndex + 1 : safeIndex + 1;
    if (stepIndex !== safeIndex) session.goToStep(targetIdx);
    else session.nextStep();
    triggerCareTransition(stepIndex, targetIdx);
  };

  const handleDeferStep = (stepIndex: number, blockId: string) => {
    session.deferBlock(blockId);
    handleSkipStep(stepIndex);
  };

  const handleRestartQuest = () => {
    setStepFeedback(null);
    resetLocalState();
    justSolvedDeferredRef.current = null;
    session.setQuest(questId, steps, 'restart');
  };

  const handleStartRandomVariant = () => {
    handleRestartQuest();
    session.bumpVariantNonce();
  };

  const handleAdvanceStep = (stepIndex: number, blockId: string, targetStepId?: string) => {
    setStepFeedback(null);
    const wasDeferred =
      justSolvedDeferredRef.current === blockId || session.deferredBlockIds.includes(blockId);
    justSolvedDeferredRef.current = null;
    session.markBlockCompleted(blockId);

    if (targetStepId) {
      const hop = resolveGraphBranchHop({
        activePipelineSteps,
        stepIndex,
        blockId,
        targetStepId,
        transitionCounts: graphTransitionCountsRef.current,
      });
      if (hop.action === 'jump') {
        graphTransitionCountsRef.current[hop.edgeKey] =
          (graphTransitionCountsRef.current[hop.edgeKey] || 0) + 1;
        session.goToStep(hop.targetIdx);
        triggerCareTransition(stepIndex, hop.targetIdx);
        return;
      }
      if (hop.action === 'loop_exhausted') {
        setStepFeedback({
          stepIndex,
          isError: false,
          text: 'Гілку графа вже пройдено — продовжуємо за основним маршрутом уроку.',
        });
      }
    }

    if (wasDeferred) {
      const remainingDeferredIdx = findRemainingDeferredIndex(
        activePipelineSteps,
        blockId,
        session.deferredBlockIds,
        session.completedBlockIds
      );
      const nextStepObj = activePipelineSteps[stepIndex + 1];
      const nextStepId = nextStepObj ? nextStepObj.id || `step_${stepIndex + 1}` : null;
      const isNextAlreadyDone = Boolean(nextStepId && session.completedBlockIds.includes(nextStepId));

      if (stepIndex >= totalSteps - 1 || isNextAlreadyDone) {
        if (remainingDeferredIdx !== -1) {
          session.goToStep(remainingDeferredIdx);
          triggerCareTransition(stepIndex, remainingDeferredIdx);
          return;
        }
        finalizeQuestCompletion();
        return;
      }
    }

    if (stepIndex >= totalSteps - 1) return finalizeQuestCompletion();
    const targetIdx = stepIndex !== safeIndex ? stepIndex + 1 : safeIndex + 1;
    if (stepIndex !== safeIndex) session.goToStep(targetIdx);
    else session.nextStep();
    triggerCareTransition(stepIndex, targetIdx);
  };

  const handleJumpToTheory = (fromIndex: number, theoryRefId?: string) => {
    let theoryIdx =
      typeof theoryRefId === 'string' && theoryRefId.trim()
        ? activePipelineSteps.findIndex((st, idx) => (st.id || `step_${idx}`) === theoryRefId.trim())
        : -1;
    if (theoryIdx === -1) theoryIdx = findNearestTheoryIndex(fromIndex) ?? -1;
    if (theoryIdx === -1) return;
    addTraitPoints('curiosity', 3);
    session.jumpToTheoryAndRemember(theoryIdx, fromIndex);
  };

  return {
    session,
    layout,
    profile,
    depthMode,
    setDepthMode,
    lessonScopeChanged,
    resetLessonScope,
    addResilienceXp,
    addTraitPoints,
    completeTask,
    byBlock,
    recordWrongAttempt,
    recordCorrectAttempt,
    conceptMastery,
    effectiveDensity,
    activePipelineSteps,
    findNearestTheoryIndex,
    totalSteps,
    safeIndex,
    activeRawStep,
    activeNearestTheoryIndex,
    visibleStepIndices,
    deferredSummaryItems,
    stepFeedback,
    setStepFeedback,
    cleanFirstTryStreakInLesson,
    setCleanFirstTryStreakInLesson,
    dismissedFastTrack,
    setDismissedFastTrack,
    fastTrackCooldownUntilStep,
    setFastTrackCooldownUntilStep,
    scaffoldExpanded,
    setScaffoldExpanded,
    freshRetestBlocks,
    setFreshRetestBlocks,
    freshCleanEligible,
    setFreshCleanEligible,
    forcedTierOverrides,
    setForcedTierOverrides,
    earnedKeepsakesSummary,
    suggestedKeepsakeNotes,
    pinnedTierRef,
    stepEnteredAtRef,
    graphTransitionCountsRef,
    justSolvedDeferredRef,
    docContainerRef,
    handleSkipStep,
    handleDeferStep,
    handleRestartQuest,
    handleStartRandomVariant,
    handleAdvanceStep,
    handleJumpToTheory,
    newlyAvailableExternalGames,
    handleDismissExternalGameDiscovery,
  };
}

import React, { useState } from 'react';
import { StoryBlock } from '../../core/contracts/campaign.contract';
import type { MicroAnchorSpec } from '../../core/contracts/microFeed.contract';
import type { DevelopmentalScenario } from '../../core/contracts/developmental.schema';
import { resolveEffectiveDepthMode } from '../../core/pedagogy/depthModeHelper';
import { useAudioEngine } from '../../hooks/useAudioEngine';
import { useNotebookStore } from '../notebook/useNotebookStore';
import { useSolutionLogStore } from '../../core/state/useSolutionLogStore';
import { CareRhythmToolbarPill } from '../care-rhythm/CareRhythmToolbarPill';
import { useQuestCareBarOffer } from '../care-rhythm/questCareHelpers';
import { evaluateZpdState } from '../../core/pedagogy/zpdRouter';
import { resolveBlockVariability } from '../../core/vars/variabilityStrategy';
import { isInteractiveTaskBlockType, resolveMicroAnchorLabel } from './blocks/blockCapabilities';
import { DensityToolbar } from './components/DensityToolbar';
import { DocumentNavigationStrips } from './components/DocumentNavigationStrips';
import { DualPurposeTopicMapBar, buildDualPurposeTopicNodes } from './components/DualPurposeTopicMapBar';
import { QuestCompletionSummary } from './components/QuestCompletionSummary';
import { QuestResumeBanner } from './components/QuestResumeBanner';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { extractGradeNumber } from '../../services/content/contentPathRouter';
import { useQuestNavigation } from './pipeline/useQuestNavigation';
import { useTaskSubmission } from './pipeline/useTaskSubmission';
import { ZpdFastTrackAndCareBar, ZpdScaffoldBanner } from './pipeline/ZpdSupportPanels';
import { QuestStepsList } from './pipeline/QuestStepsList';
import { QuestPipelineModals } from './pipeline/QuestPipelineModals';
import { CalmLoader } from '../../components/ui/CalmLoader';
import { useAdjacentBlockPreloader } from './pipeline/useAdjacentBlockPreloader';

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
  const audio = useAudioEngine();
  const [activeCareScenario, setActiveCareScenario] = useState<DevelopmentalScenario | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const nav = useQuestNavigation({ questId, questTitle, subjectId, gradeId, steps });
  useAdjacentBlockPreloader(nav.activePipelineSteps, nav.safeIndex);
  const gradeNumForCare = extractGradeNumber(String(nav.profile.currentGrade || 'grade_5'));
  const careOffer = useQuestCareBarOffer(gradeNumForCare);
  const sub = useTaskSubmission({
    questId,
    questTitle,
    subjectId,
    gradeId,
    steps,
    nav,
    onOpenCareScenario: setActiveCareScenario,
  });

  if (!nav.activeRawStep || nav.totalSteps === 0) {
    return (
      <div className="min-h-[260px] flex items-start">
        <CalmLoader mode="card" delayMs={120} label="Готуємо матеріали уроку…" />
      </div>
    );
  }
  const { session, layout, profile, depthMode, safeIndex, totalSteps, activeRawStep } = nav;
  const resolvedGradeId = gradeId || String(profile.currentGrade || 'grade_5');

  if (session.isQuestCompletedSummaryVisible) {
    return (
      <QuestCompletionSummary
        questId={questId}
        questTitle={questTitle}
        subjectId={subjectId}
        gradeId={resolvedGradeId}
        hasNextChapter={hasNextChapter}
        nextChapterTitle={nextChapterTitle}
        onNextChapter={onNextChapter}
        onBackToSubject={onBackToSubject}
        onOpenRewardGame={session.openRewardGame}
        onOpenPortfolio={session.openPortfolio}
        onOpenDiary={() => session.openDiary('diary')}
        onOpenNotebook={() => useNotebookStore.getState().openWithTab('current')}
        onOpenSolutionLog={() => useSolutionLogStore.getState().openSolutionLog({ questId, subjectId })}
        onReviewFromStart={() => {
          nav.graphTransitionCountsRef.current = {};
          session.goToStep(0);
        }}
        deferredItems={nav.deferredSummaryItems}
        onJumpToDeferredStep={(idx) => session.goToStep(idx)}
        branchHistory={session.sandboxState[`branchHistory_${questId}`]}
        branchMetrics={session.sandboxState[`branchMetrics_${questId}`]}
        earnedKeepsakes={nav.earnedKeepsakesSummary}
        suggestedKeepsakeNotes={nav.suggestedKeepsakeNotes}
        onOpenKeepsakesHall={session.openKeepsakesHall}
      />
    );
  }

  const isInteractiveTaskStep = isInteractiveTaskBlockType(activeRawStep.type);
  const nearestTheoryStep =
    nav.activeNearestTheoryIndex !== null ? nav.activePipelineSteps[nav.activeNearestTheoryIndex] : null;
  const microAnchorLabel = resolveMicroAnchorLabel(activeRawStep, nearestTheoryStep, questTitle);
  const profileSeed = String((profile as { profileSeed?: string }).profileSeed || profile.id);
  const activeStepId = activeRawStep.id || `step_${safeIndex}`;
  const effectiveStepDepthMode = resolveEffectiveDepthMode(depthMode, activeRawStep.depthMode);
  const activeStepVars = resolveBlockVariability(activeRawStep, {
    recommendedTier: nav.forcedTierOverrides[activeStepId] || 'core',
    profileSeed,
    questId,
    blockId: activeStepId,
    variantNonce: session.variantNonce,
  }).resolvedVars;

  const zpd = evaluateZpdState({
    steps: nav.activePipelineSteps,
    safeIndex,
    questId,
    subjectId,
    conceptMastery: nav.conceptMastery,
    byBlock: nav.byBlock,
    completedBlockIds: session.completedBlockIds,
    nearestTheoryIndex: nav.activeNearestTheoryIndex,
    cleanFirstTryStreakInLesson: nav.cleanFirstTryStreakInLesson,
    depthMode: effectiveStepDepthMode,
  });

  const topicMapNodes = buildDualPurposeTopicNodes(nav.activePipelineSteps, microAnchors);
  const hasExplicitMicroAnchors = Array.isArray(microAnchors) && microAnchors.length > 0;
  const hasTopicMapChip =
    !(layout.bookPageMode && nav.effectiveDensity === 'document') &&
    topicMapNodes.length > 0 &&
    (hasExplicitMicroAnchors || topicMapNodes.length >= 2);
  const canShowFastTrackChip = Boolean(
    zpd.fastTrackOffer &&
      !nav.dismissedFastTrack &&
      session.completedBlockIds.includes(activeStepId) &&
      safeIndex >= nav.fastTrackCooldownUntilStep
  );

  const openCareBreakByCategory = (category: 'somatic_pause' | 'eye_rest' | 'voice_and_speech') => {
    const nextSc = DevelopmentalContentService.pickNextScenario(category, gradeNumForCare);
    if (nextSc) setActiveCareScenario(nextSc);
  };

  const jumpWithOptionalScroll = (idx: number) => {
    session.goToStep(idx);
    if (nav.effectiveDensity !== 'slides' && typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        document.getElementById(`lesson-step-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  const copilotStepMeta = activeRawStep as unknown as { copilotAdvice?: string; copilotHint?: string };

  return (
    <div className="space-y-2 pb-2">
      <DensityToolbar
        densityMode={layout.densityMode}
        effectiveDensity={nav.effectiveDensity}
        setDensityMode={layout.setDensityMode}
        bookPageMode={layout.bookPageMode}
        toggleBookPageMode={layout.toggleBookPageMode}
        autoPlayDialoguesInDoc={layout.autoPlayDialoguesInDoc}
        toggleAutoPlayDialoguesInDoc={layout.toggleAutoPlayDialoguesInDoc}
        hasContext={hasContext}
        showContextPanel={showContextPanel}
        onToggleContextPanel={onToggleContextPanel}
        isDocumentExpanded={layout.isDocumentExpanded}
        toggleDocumentExpanded={layout.toggleDocumentExpanded}
        activeTextLens={session.activeTextLens}
        setActiveTextLens={session.setActiveTextLens}
        lessonScopeChanged={nav.lessonScopeChanged}
        resetLessonScope={nav.resetLessonScope}
        activeStepType={activeRawStep.type}
        depthMode={depthMode}
        onChangeDepthMode={nav.setDepthMode}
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
              gradeId={resolvedGradeId}
              steps={nav.activePipelineSteps}
              microAnchors={microAnchors}
              safeIndex={safeIndex}
              completedBlockIds={session.completedBlockIds}
              deferredBlockIds={session.deferredBlockIds}
              variant="chip"
              onJumpToStep={session.goToStep}
            />
          ) : undefined
        }
        careIndicatorSlot={<CareRhythmToolbarPill gradeNum={gradeNumForCare} />}
        onOpenNotebook={() => useNotebookStore.getState().openWithTab('current')}
        onOpenSolutionLog={() => useSolutionLogStore.getState().openSolutionLog({ questId, subjectId })}
        onOpenAudiobook={session.openAudiobook}
        onOpenExport={() => setIsExportModalOpen(true)}
      />

      <DocumentNavigationStrips
        questId={questId}
        questTitle={questTitle}
        effectiveDensity={nav.effectiveDensity}
        bookPageMode={layout.bookPageMode}
        toggleBookPageMode={layout.toggleBookPageMode}
        activePipelineSteps={nav.activePipelineSteps}
        totalSteps={totalSteps}
        safeIndex={safeIndex}
        docScrollPercent={layout.docScrollPercent}
        docActiveStepIndex={layout.docActiveStepIndex}
        autoPlayDialoguesInDoc={layout.autoPlayDialoguesInDoc}
        toggleAutoPlayDialoguesInDoc={layout.toggleAutoPlayDialoguesInDoc}
        goToStep={session.goToStep}
        isInteractiveTaskStep={isInteractiveTaskStep}
        microAnchorLabel={microAnchorLabel}
        activeNearestTheoryIndex={nav.activeNearestTheoryIndex}
        onJumpToTheory={nav.handleJumpToTheory}
        returnFromTheoryStep={session.returnFromTheoryStep}
        onReturnFromTheory={session.returnFromTheory}
        isPracticeModeOnly={session.isPracticeModeOnly}
        onExitPracticeMode={() => session.setPracticeModeOnly(false)}
        onOpenExport={() => setIsExportModalOpen(true)}
        completedBlockIds={session.completedBlockIds}
        deferredBlockIds={session.deferredBlockIds}
      />

      <QuestResumeBanner
        questId={questId}
        steps={nav.activePipelineSteps}
        currentStepIndex={safeIndex}
        completedBlockIds={session.completedBlockIds}
        deferredBlockIds={session.deferredBlockIds}
        launchMeta={session.questLaunchMeta}
        newlyAvailableGames={nav.newlyAvailableExternalGames}
        onDismissNewGame={nav.handleDismissExternalGameDiscovery}
        onResumeToStep={jumpWithOptionalScroll}
        onRestartQuest={nav.handleRestartQuest}
        onStartRandomVariant={nav.handleStartRandomVariant}
        onDismissBanner={session.dismissQuestLaunchBanner}
        onJumpToStep={jumpWithOptionalScroll}
      />

      {zpd.scaffoldSupport && (
        <ZpdScaffoldBanner
          scaffoldSupport={zpd.scaffoldSupport}
          safeIndex={safeIndex}
          activeStepVars={activeStepVars}
          scaffoldExpanded={nav.scaffoldExpanded}
          isForcedScaffold={nav.forcedTierOverrides[activeStepId] === 'scaffold'}
          onToggleExpanded={() => nav.setScaffoldExpanded((v) => !v)}
          onJumpToTheory={nav.handleJumpToTheory}
          onGoToStep={session.goToStep}
          onForceScaffold={() => {
            nav.setForcedTierOverrides((prev) => ({ ...prev, [activeStepId]: 'scaffold' }));
            session.setInputDraft(activeStepId, '');
            nav.setStepFeedback(null);
            session.bumpVariantNonce();
          }}
          onOpenCareBreak={() => openCareBreakByCategory('somatic_pause')}
        />
      )}

      <QuestStepsList
        questId={questId}
        questTitle={questTitle}
        subjectId={subjectId}
        gradeId={resolvedGradeId}
        microAnchors={microAnchors}
        hasTopicMapChip={hasTopicMapChip}
        recommendedZpdTier={zpd.recommendedDifficultyTier}
        nav={nav}
        sub={sub}
        onPlaySuccess={audio.playSuccess}
        onPlayError={audio.playError}
      />

      <ZpdFastTrackAndCareBar
        canShowFastTrackChip={canShowFastTrackChip}
        fastTrackOffer={zpd.fastTrackOffer}
        onAcceptFastTrack={(targetIdx) => {
          nav.setFastTrackCooldownUntilStep(safeIndex + 2);
          nav.setDismissedFastTrack(true);
          session.goToStep(targetIdx);
        }}
        onDismissFastTrack={() => {
          nav.setFastTrackCooldownUntilStep(safeIndex + 2);
          nav.setDismissedFastTrack(true);
        }}
        showCareBreakOffer={
          activeRawStep.type !== 'block_somatic_pause' &&
          activeRawStep.type !== 'somatic_break' &&
          !zpd.scaffoldSupport &&
          ((careOffer.careIsDue && careOffer.careMode !== 'off') || (totalSteps >= 6 && safeIndex >= 4))
        }
        carePromptText={careOffer.carePromptText}
        careActionLabel={careOffer.careActionLabel}
        onOpenCareBreak={careOffer.openCareNow}
        copilotText={copilotStepMeta.copilotAdvice || copilotStepMeta.copilotHint}
        activeStepVars={activeStepVars}
      />

      <QuestPipelineModals
        questId={questId}
        questTitle={questTitle}
        questDescription={questDescription}
        questStoryText={questStoryText}
        subjectId={subjectId}
        gradeId={gradeId}
        steps={steps}
        activeCareScenario={activeCareScenario}
        onCloseCareScenario={() => setActiveCareScenario(null)}
        addResilienceXp={nav.addResilienceXp}
        addTraitPoints={nav.addTraitPoints}
        isExportModalOpen={isExportModalOpen}
        onCloseExportModal={() => setIsExportModalOpen(false)}
      />
    </div>
  );
};

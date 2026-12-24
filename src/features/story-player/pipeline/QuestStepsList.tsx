import React from 'react';
import { DifficultyTier } from '../../../core/contracts/campaign.contract';
import type { MicroAnchorSpec } from '../../../core/contracts/microFeed.contract';
import { resolveEffectiveDepthMode } from '../../../core/pedagogy/depthModeHelper';
import { StoryBlockRenderer } from '../blocks/StoryBlockRenderer';
import { useQuestNavigation } from './useQuestNavigation';
import { useTaskSubmission } from './useTaskSubmission';

interface QuestStepsListProps {
  questId: string;
  questTitle?: string;
  subjectId: string;
  gradeId: string;
  microAnchors?: MicroAnchorSpec[];
  hasTopicMapChip: boolean;
  recommendedZpdTier: DifficultyTier;
  nav: ReturnType<typeof useQuestNavigation>;
  sub: ReturnType<typeof useTaskSubmission>;
  onPlaySuccess: () => void;
  onPlayError: () => void;
}

export const QuestStepsList: React.FC<QuestStepsListProps> = ({
  questId,
  questTitle,
  subjectId,
  gradeId,
  microAnchors,
  hasTopicMapChip,
  recommendedZpdTier,
  nav,
  sub,
  onPlaySuccess,
  onPlayError,
}) => {
  const {
    session,
    layout,
    profile,
    depthMode,
    byBlock,
    effectiveDensity,
    activePipelineSteps,
    findNearestTheoryIndex,
    totalSteps,
    safeIndex,
    visibleStepIndices,
    stepFeedback,
    setStepFeedback,
    freshRetestBlocks,
    forcedTierOverrides,
    pinnedTierRef,
    docContainerRef,
    addResilienceXp,
    addTraitPoints,
    handleAdvanceStep,
    handleDeferStep,
    handleSkipStep,
    handleJumpToTheory,
  } = nav;

  const profileSeed = String((profile as { profileSeed?: string }).profileSeed || profile.id);

  return (
    <div
      ref={docContainerRef}
      className={
        layout.bookPageMode && effectiveDensity === 'document'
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
        const draftVal = session.inputDrafts[bId] !== undefined ? String(session.inputDrafts[bId]) : '';
        const unlockedDraft =
          session.inputDrafts[`${bId}__unlocked`] !== undefined
            ? String(session.inputDrafts[`${bId}__unlocked`])
            : '';
        const verdictDraft =
          session.inputDrafts[`${bId}__verdict`] !== undefined
            ? String(session.inputDrafts[`${bId}__verdict`])
            : '';
        const needsFresh = Boolean(
          (profile.unlockedHintTaskIds.includes(bId) ||
            (byBlock[bId]?.consecutiveErrors ?? 0) >= 2 ||
            (stepItem.regenerateOnRetry && (byBlock[bId]?.totalErrors ?? 0) >= 1)) &&
            !session.completedBlockIds.includes(bId)
        );
        const stepConceptId = (stepItem as unknown as { conceptId?: string }).conceptId;
        const matchedMicroAnchor = microAnchors?.find(
          (a) =>
            (a.sourceStepId && a.sourceStepId === bId) ||
            (a.targetConceptId && stepConceptId === a.targetConceptId)
        );
        const stepDepthMode = resolveEffectiveDepthMode(depthMode, stepItem.depthMode);
        const resolveTierForStep = (): DifficultyTier => {
          if (forcedTierOverrides[bId]) return forcedTierOverrides[bId];
          if (idx !== safeIndex) return 'core';
          const pinKey = `${bId}::${session.variantNonce}::${stepDepthMode}`;
          if (!pinnedTierRef.current[pinKey]) {
            pinnedTierRef.current[pinKey] = recommendedZpdTier;
          }
          return pinnedTierRef.current[pinKey];
        };

        return (
          <StoryBlockRenderer
            key={`${questId}_${bId}_${idx}`}
            questId={questId}
            subjectId={subjectId}
            gradeId={gradeId}
            questTitle={questTitle}
            rawStep={stepItem}
            stepIndex={idx}
            totalSteps={totalSteps}
            isCurrent={idx === safeIndex}
            effectiveDensity={effectiveDensity}
            bookPageMode={layout.bookPageMode}
            autoPlayDialoguesInDoc={layout.autoPlayDialoguesInDoc}
            activeLens={session.activeTextLens}
            nearestTheoryStepIndex={findNearestTheoryIndex(idx)}
            inputValue={draftVal}
            isCompleted={session.completedBlockIds.includes(bId)}
            isDeferred={session.deferredBlockIds.includes(bId)}
            attemptErrorsCount={byBlock[bId]?.totalErrors || 0}
            unlockedKeysRaw={unlockedDraft}
            verdictDraft={verdictDraft}
            sandboxState={session.sandboxState}
            stepFeedback={stepFeedback}
            profileSeed={profileSeed}
            variantNonce={session.variantNonce}
            depthMode={stepDepthMode}
            recommendedTier={resolveTierForStep()}
            needsFreshRetest={needsFresh}
            isFreshRetestActive={Boolean(freshRetestBlocks[bId])}
            matchedMicroAnchor={matchedMicroAnchor}
            suppressAnchorBanner={hasTopicMapChip}
            onSetInputDraft={session.setInputDraft}
            onUpdateSandboxState={session.updateSandboxState}
            onSetStepFeedback={setStepFeedback}
            onBumpVariantNonce={session.bumpVariantNonce}
            onTriggerFreshRetest={sub.handleTriggerFreshRetest}
            onFocusStep={session.goToStep}
            onAdvance={handleAdvanceStep}
            onDeferStep={handleDeferStep}
            onSkipStep={handleSkipStep}
            onJumpToTheory={handleJumpToTheory}
            onOpenHint={sub.handleOpenHint}
            onWrongAttempt={sub.handleTaskWrongAttempt}
            onCorrectAttempt={sub.handleTaskCorrectAttempt}
            onAddResilienceXp={addResilienceXp}
            onAddTraitPoints={addTraitPoints}
            onCompleteTask={sub.handleCompleteTaskWithMastery}
            onPlaySuccess={onPlaySuccess}
            onPlayError={onPlayError}
          />
        );
      })}
    </div>
  );
};

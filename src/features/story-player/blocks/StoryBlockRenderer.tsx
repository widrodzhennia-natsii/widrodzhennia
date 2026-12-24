import React, { useMemo } from 'react';
import { resolveBlockVariability } from '../../../core/vars/variabilityStrategy';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { TextMarkingBlock } from '../TextMarkingBlock';
import { BookPageReaderToolsBar } from '../../notebook/BookPageReaderToolsBar';
import { DualPurposeAnchorBanner } from '../components/DualPurposeAnchorBanner';
import { StepDeferControl } from '../components/StepDeferControl';
import { canDeferStep } from '../../../core/state/questResumeHelpers';
import {
  extractFallbackBodyText,
  extractStepLabel,
  isInteractiveTaskBlockType,
  isSupportedStepBlockType,
} from './blockCapabilities';
import { ResolvedBlockContext, StepBlockCardProps } from './blockProps';
import { AnchorFactBlock, TheoryRuleBlock } from './TheoryAndFactBlock';
import { DialogueStepBlock, SomaticPauseStepBlock } from './DialogueAndSomaticBlock';
import { InteractiveSandboxBlock } from './InteractiveSandboxBlock';
import { RecognitionQuizBlock } from './RecognitionQuizBlock';
import { NotebookTaskBlock } from './NotebookTaskBlock';
import { BossChallengeBlock } from './BossChallengeBlock';
import { LogicReviewBlock } from './LogicReviewBlock';
import { ClozeFillBlock } from './ClozeFillBlock';
import { MatchingPairsBlock } from './MatchingPairsBlock';
import { OrderingSequenceBlock } from './OrderingSequenceBlock';
import { BiasDetectorBlock } from './BiasDetectorBlock';
import { BranchingDecisionBlock } from './BranchingDecisionBlock';

export const StoryBlockRenderer: React.FC<StepBlockCardProps> = ({
  questId,
  subjectId,
  gradeId,
  questTitle,
  rawStep,
  stepIndex,
  totalSteps,
  isCurrent,
  effectiveDensity,
  bookPageMode = false,
  autoPlayDialoguesInDoc,
  activeLens,
  nearestTheoryStepIndex,
  inputValue,
  isCompleted,
  isDeferred = false,
  attemptErrorsCount = 0,
  unlockedKeysRaw,
  verdictDraft,
  sandboxState = {},
  stepFeedback,
  profileSeed,
  variantNonce,
  recommendedTier = 'core',
  depthMode = 'standard',
  needsFreshRetest = false,
  isFreshRetestActive = false,
  previewMode = false,
  matchedMicroAnchor,
  suppressAnchorBanner = false,
  onSetInputDraft,
  onUpdateSandboxState = () => {},
  onSetStepFeedback,
  onBumpVariantNonce,
  onTriggerFreshRetest,
  onFocusStep,
  onAdvance,
  onDeferStep,
  onSkipStep,
  onJumpToTheory,
  onOpenHint,
  onWrongAttempt,
  onCorrectAttempt,
  onAddResilienceXp,
  onAddTraitPoints,
  onCompleteTask,
  onPlaySuccess,
  onPlayError,
}) => {
  const isLast = stepIndex >= totalSteps - 1;
  const blockId = rawStep.id || `step_${stepIndex}`;
  const resetSignal = `${questId}_${stepIndex}_${variantNonce}`;
  const variability = useMemo(
    () =>
      resolveBlockVariability(rawStep, {
        recommendedTier,
        profileSeed,
        questId,
        blockId,
        variantNonce,
      }),
    [rawStep, recommendedTier, profileSeed, blockId, questId, variantNonce]
  );

  const activeTier = variability.effectiveTier;
  const resolvedVars = variability.resolvedVars;
  const hasBlockVars = variability.hasVariability;
  const currentStep = variability.step;

  const localFeedback = stepFeedback?.stepIndex === stepIndex ? stepFeedback : null;
  const isStacked = !previewMode && effectiveDensity !== 'slides';
  const hideInlineNextCta = false;
  const stepLabel = extractStepLabel(currentStep);

  const ctx: ResolvedBlockContext = {
    questId,
    subjectId,
    gradeId,
    questTitle,
    blockId,
    stepIndex,
    isLast,
    isCurrent,
    isStacked,
    hideInlineNextCta,
    effectiveDensity,
    bookPageMode,
    autoPlayDialoguesInDoc,
    activeLens,
    nearestTheoryStepIndex,
    inputValue,
    isCompleted,
    unlockedKeysRaw,
    verdictDraft,
    sandboxState,
    localFeedback,
    resolvedVars,
    domainDistractors: variability.domainDistractors,
    hasBlockVars,
    variantNonce,
    recommendedTier: activeTier,
    depthMode: (currentStep.depthMode && depthMode === 'standard' ? currentStep.depthMode : depthMode),
    syntheticScaffoldTip: variability.syntheticScaffoldTip,
    maxWrongOptions: variability.maxWrongOptions,
    maxBankDistractors: variability.maxBankDistractors,
    isInverseActive: variability.isInverseActive,
    needsFreshRetest,
    isFreshRetestActive,
    resetSignal,
    previewMode,
    onSetInputDraft,
    onUpdateSandboxState,
    onSetStepFeedback,
    onBumpVariantNonce,
    onTriggerFreshRetest: () =>
      onTriggerFreshRetest ? onTriggerFreshRetest(blockId) : onBumpVariantNonce(),
    onFocusStep,
    onStepAdvance: () => onAdvance(stepIndex, blockId, currentStep.nextBlockId),
    onBranchAdvance: (targetStepId?: string) => onAdvance(stepIndex, blockId, targetStepId),
    onStepJumpTheory: () => onJumpToTheory(stepIndex),
    onJumpToTheoryById: (theoryRefId?: string) =>
      onJumpToTheory(stepIndex, typeof theoryRefId === 'string' ? theoryRefId : undefined),
    onOpenHint,
    onStepHint: (mode) => onOpenHint(blockId, currentStep, nearestTheoryStepIndex, mode, resolvedVars),
    onWrongAttempt,
    onStepWrong: (sig) => onWrongAttempt(blockId, currentStep, nearestTheoryStepIndex, sig, resolvedVars),
    onCorrectAttempt,
    onAddResilienceXp,
    onAddTraitPoints,
    onCompleteTask,
    onPlaySuccess,
    onPlayError,
  };

  const s = currentStep as any;
  const blockType = currentStep.type;
  const isBookPageFlow = Boolean(bookPageMode && effectiveDensity === 'document' && !previewMode);
  const isProseNarrativeBlock =
    blockType === 'block_dialogue' ||
    blockType === 'dialogue' ||
    blockType === 'block_anchor_fact' ||
    blockType === 'block_theory_rule';
  const isTaskForBookSpoiler = isBookPageFlow && isInteractiveTaskBlockType(blockType);

  const interactiveTaskElement = (
    <>
      {(blockType === 'block_interactive_sandbox' || blockType === 'sandbox') && (
        <InteractiveSandboxBlock step={currentStep} ctx={ctx} />
      )}
      {blockType === 'block_recognition_quiz' && (
        <RecognitionQuizBlock step={currentStep} ctx={ctx} />
      )}
      {blockType === 'block_notebook_task' && <NotebookTaskBlock step={currentStep} ctx={ctx} />}
      {blockType === 'block_boss_challenge' && <BossChallengeBlock step={currentStep} ctx={ctx} />}
      {blockType === 'block_text_marking' && (
        <TextMarkingBlock
          title={s.title}
          prompt={s.prompt}
          sentence={s.sentence}
          availableTools={s.availableTools}
          toleranceMode={s.toleranceMode}
          targetTokens={s.targetTokens}
          explanation={s.explanation}
          rewardWood={s.reward?.wood || 20}
          isLastStep={isLast}
          onOpenTheory={nearestTheoryStepIndex !== null ? ctx.onStepJumpTheory : undefined}
          onOpenHint={() => ctx.onStepHint()}
          onWrongAttempt={(sig) => ctx.onStepWrong(`mark:${sig}`)}
          onSuccessSound={onPlaySuccess}
          onErrorSound={onPlayError}
          onSolved={() => {
            if (previewMode) return;
            onCorrectAttempt(blockId);
            onAddResilienceXp(20);
            onAddTraitPoints('linguistic', 15);
            onCompleteTask(
              blockId,
              s.reward || { wood: 20, stone: 10, energy: 15 },
              s.title || s.prompt,
              { variantNonce, hasVars: hasBlockVars }
            );
            ctx.onStepAdvance();
          }}
        />
      )}
      {blockType === 'block_logic_review' && <LogicReviewBlock step={currentStep} ctx={ctx} />}
      {blockType === 'block_cloze_fill' && <ClozeFillBlock step={currentStep} ctx={ctx} />}
      {blockType === 'block_matching_pairs' && <MatchingPairsBlock step={currentStep} ctx={ctx} />}
      {blockType === 'block_ordering_sequence' && (
        <OrderingSequenceBlock step={currentStep} ctx={ctx} />
      )}
      {blockType === 'block_bias_detector' && <BiasDetectorBlock step={currentStep} ctx={ctx} />}
      {blockType === 'block_branching_decision' && (
        <BranchingDecisionBlock step={currentStep} ctx={ctx} />
      )}
    </>
  );

  return (
    <section
      id={previewMode ? undefined : `lesson-step-${stepIndex}`}
      onFocusCapture={() => {
        if (!previewMode && effectiveDensity === 'cascade' && !isCurrent) {
          onFocusStep(stepIndex);
        }
      }}
      onPointerDownCapture={() => {
        if (!previewMode && effectiveDensity === 'cascade' && !isCurrent) {
          onFocusStep(stepIndex);
        }
      }}
      className={`scroll-mt-24 transition-all ${
        isStacked && isCurrent && !isBookPageFlow
          ? 'border-l-2 sm:border-l-4 border-[var(--accent)] pl-2 sm:pl-3'
          : ''
      }`}
    >
      {isStacked && !(isBookPageFlow && isProseNarrativeBlock) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-1.5 text-[0.6875rem] min-w-0 max-w-full comfort-no-print">
          <button
            type="button"
            onClick={() => onFocusStep(stepIndex)}
            className={`font-extrabold uppercase tracking-wide flex items-center gap-1.5 cursor-pointer min-w-0 max-w-full ${
              isCurrent
                ? 'text-[var(--primary-dark)]'
                : 'text-[var(--text-muted)] hover:text-[var(--primary-dark)]'
            }`}
          >
            <span className="font-mono shrink-0">
              Крок {stepIndex + 1}/{totalSteps}
            </span>
            {stepLabel && (
              <span className="font-semibold normal-case truncate max-w-[240px] sm:max-w-[420px]">
                · {stepLabel}
              </span>
            )}
          </button>
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full text-[11px] font-bold text-[var(--text-muted)]">
            {(rawStep.difficultyProfiles || variability.isSyntheticTier || activeTier !== 'core') && (
              <span>
                {activeTier === 'scaffold'
                  ? 'Опорний рівень'
                  : activeTier === 'extension'
                  ? variability.isInverseActive
                    ? 'Поглиблений · Обернена задача'
                    : 'Поглиблений рівень'
                  : 'Стандарт'}
              </span>
            )}
            {isCompleted && (
              <span className="text-[var(--ok-text)]">· ✓ Виконано</span>
            )}
            {!isCompleted && isDeferred && (
              <span className="px-1.5 py-0.5 rounded-[var(--radius-sm)] border border-[var(--warn-border)] bg-[var(--warn-bg)] text-[var(--warn-text)]">
                ⏳ Відкладено
              </span>
            )}
            {isFreshRetestActive && (
              <span className="text-[var(--ok-text)]">· Новий варіант</span>
            )}
            {isCurrent && (
              <span className="text-[var(--hl-text)] font-extrabold">· Активний крок</span>
            )}
          </div>
        </div>
      )}

      {!isBookPageFlow && !suppressAnchorBanner && (
        <DualPurposeAnchorBanner
          step={currentStep}
          matchedAnchor={matchedMicroAnchor}
          vars={resolvedVars}
          activeLens={activeLens}
          previewMode={previewMode}
        />
      )}

      {(blockType === 'block_dialogue' || blockType === 'dialogue') && (
        <DialogueStepBlock step={currentStep} ctx={ctx} />
      )}

      {blockType === 'block_anchor_fact' && <AnchorFactBlock step={currentStep} ctx={ctx} />}

      {blockType === 'block_theory_rule' && <TheoryRuleBlock step={currentStep} ctx={ctx} />}

      {(blockType === 'block_somatic_pause' || blockType === 'somatic_break') && (
        <SomaticPauseStepBlock step={currentStep} ctx={ctx} />
      )}

      {isInteractiveTaskBlockType(blockType) && (
        <>
          {isTaskForBookSpoiler ? (
            <details className="book-page-spoiler" open={isCurrent && !isCompleted}>
              <summary className="book-page-spoiler-summary">
                <span>
                  ✍️ Перевір себе: практичне завдання
                  {stepLabel ? ` · ${stepLabel}` : ''}
                </span>
                <span className="text-[11px] font-bold text-[var(--text-muted)]">
                  {isCompleted ? '✓ Виконано' : isDeferred ? '⏳ Відкладено' : 'Розгорнути вправу'}
                </span>
              </summary>
              <div className="pt-3">{interactiveTaskElement}</div>
            </details>
          ) : (
            interactiveTaskElement
          )}
          {!previewMode &&
            !isCompleted &&
            (!isStacked || isCurrent) &&
            onDeferStep &&
            (isDeferred ||
              canDeferStep({
                blockType,
                recommendedTier: activeTier,
                isCompleted,
                previewMode,
                attemptErrorsCount,
              })) && (
              <StepDeferControl
                isDeferred={isDeferred}
                isLast={isLast}
                onDefer={() => onDeferStep(stepIndex, blockId)}
                onSkipNext={() => (onSkipStep ? onSkipStep(stepIndex) : onAdvance(stepIndex, blockId))}
              />
            )}
        </>
      )}

      {!isSupportedStepBlockType(blockType) && (
        <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-card space-y-3">
          <h3 className="text-base font-extrabold text-[var(--color-text)]">
            {s.title || s.headline || 'Навчальний етап'}
          </h3>
          <div className="text-[14px] text-[var(--color-text)] leading-relaxed">
            <RichBlockText
              text={extractFallbackBodyText(s)}
              codeSnippet={s.codeSnippet}
              codeLanguage={s.codeLanguage}
              vars={resolvedVars}
            />
          </div>
          {!previewMode && !hideInlineNextCta && (!isStacked || isCurrent) && !isBookPageFlow && (
            <Button variant="primary" onClick={ctx.onStepAdvance} className="w-full text-xs font-bold py-2.5">
              {isLast ? 'Завершити урок 🎯' : 'Продовжити далі →'}
            </Button>
          )}
        </div>
      )}

      {isBookPageFlow && isProseNarrativeBlock && (
        <BookPageReaderToolsBar
          lessonId={questId}
          stepId={blockId}
          stepIndex={stepIndex}
          fallbackExcerpt={extractFallbackBodyText(s)}
        />
      )}
    </section>
  );
};

import React, { useMemo } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { applyVarsToValue, generateVarScope } from '../../../core/vars/var-engine';
import { resolveDomainGenerator } from '../../../core/vars/domainGenerators';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { TextMarkingBlock } from '../TextMarkingBlock';
import { BookPageReaderToolsBar } from '../../notebook/BookPageReaderToolsBar';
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
  unlockedKeysRaw,
  verdictDraft,
  sandboxState = {},
  stepFeedback,
  profileSeed,
  variantNonce,
  recommendedTier = 'core',
  needsFreshRetest = false,
  isFreshRetestActive = false,
  previewMode = false,
  onSetInputDraft,
  onUpdateSandboxState = () => {},
  onSetStepFeedback,
  onBumpVariantNonce,
  onTriggerFreshRetest,
  onFocusStep,
  onAdvance,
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
  const activeTier = rawStep.difficultyProfiles ? recommendedTier : 'core';

  const resolvedVars = useMemo(() => {
    const seedStr = `${profileSeed}::${blockId}::${questId}::${variantNonce}`;
    const domainScope = resolveDomainGenerator(rawStep.domainGenerator, seedStr);
    const effectiveBaseVars = {
      ...(rawStep.generatorSpecs?.vars || {}),
      ...(rawStep.vars || {}),
    };
    return generateVarScope(effectiveBaseVars, {
      difficultyProfiles: rawStep.difficultyProfiles,
      tier: activeTier,
      where: rawStep.generatorSpecs?.where,
      domainVars: domainScope.vars,
      seedContext: {
        profileSeed,
        lessonId: blockId,
        chapterId: questId,
        variantNonce,
      },
    });
  }, [
    rawStep.vars,
    rawStep.difficultyProfiles,
    rawStep.domainGenerator,
    rawStep.generatorSpecs,
    activeTier,
    profileSeed,
    blockId,
    questId,
    variantNonce,
  ]);

  const hasBlockVars = Boolean(
    (rawStep.vars && Object.keys(rawStep.vars).length > 0) ||
      rawStep.difficultyProfiles ||
      rawStep.domainGenerator ||
      rawStep.generatorSpecs
  );

  const currentStep = useMemo<StoryBlock>(
    () =>
      Object.keys(resolvedVars).length > 0 || hasBlockVars
        ? applyVarsToValue(rawStep, resolvedVars)
        : rawStep,
    [rawStep, resolvedVars, hasBlockVars]
  );

  const localFeedback = stepFeedback?.stepIndex === stepIndex ? stepFeedback : null;
  const isStacked = !previewMode && effectiveDensity !== 'slides';
  const stepLabel = extractStepLabel(currentStep);

  const ctx: ResolvedBlockContext = {
    questId,
    blockId,
    stepIndex,
    isLast,
    isCurrent,
    isStacked,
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
    hasBlockVars,
    variantNonce,
    recommendedTier: activeTier,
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
    onStepHint: (mode) => onOpenHint(blockId, currentStep, nearestTheoryStepIndex, mode),
    onWrongAttempt,
    onStepWrong: (sig) => onWrongAttempt(blockId, currentStep, nearestTheoryStepIndex, sig),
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
          ? 'ring-2 ring-[var(--accent)] rounded-[var(--radius-md)] p-1 bg-[var(--surface-alt)]'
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
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            {rawStep.difficultyProfiles && (
              <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--text-muted)] text-[0.625rem] font-extrabold">
                {activeTier === 'scaffold'
                  ? '🪜 Опорний'
                  : activeTier === 'extension'
                  ? '🚀 Поглиблений'
                  : '📘 Стандарт'}
              </span>
            )}
            {isFreshRetestActive && (
              <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok-text)] text-[0.625rem] font-extrabold">
                🔄 Новий варіант
              </span>
            )}
            {isCurrent && (
              <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] text-[0.625rem] font-extrabold">
                Активний
              </span>
            )}
          </div>
        </div>
      )}

      {(blockType === 'block_dialogue' || blockType === 'dialogue') && (
        <DialogueStepBlock step={currentStep} ctx={ctx} />
      )}

      {blockType === 'block_anchor_fact' && <AnchorFactBlock step={currentStep} ctx={ctx} />}

      {blockType === 'block_theory_rule' && <TheoryRuleBlock step={currentStep} ctx={ctx} />}

      {(blockType === 'block_somatic_pause' || blockType === 'somatic_break') && (
        <SomaticPauseStepBlock step={currentStep} ctx={ctx} />
      )}

      {isInteractiveTaskBlockType(blockType) &&
        (isTaskForBookSpoiler ? (
          <details className="book-page-spoiler" open={isCurrent && !isCompleted}>
            <summary className="book-page-spoiler-summary">
              <span>
                ✍️ Перевір себе: практичне завдання
                {stepLabel ? ` · ${stepLabel}` : ''}
              </span>
              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                {isCompleted ? '✓ Виконано' : 'Розгорнути вправу'}
              </span>
            </summary>
            <div className="pt-3">{interactiveTaskElement}</div>
          </details>
        ) : (
          interactiveTaskElement
        ))}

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
          {!previewMode && (!isStacked || isCurrent) && !isBookPageFlow && (
            <Button variant="primary" onClick={ctx.onStepAdvance} className="w-full text-xs font-bold py-3">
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

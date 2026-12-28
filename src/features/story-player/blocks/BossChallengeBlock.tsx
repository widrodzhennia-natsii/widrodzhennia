import React, { Suspense, useMemo } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { EngineTopicPayload, EngineWrongAttemptDetails } from '../../../core/contracts/engine.contract';
import { canonicalizeSubjectKey } from '../../../core/pedagogy/subjectIdentity';
import { evaluateSafeExpressionWithTrace, resolveTypedVarsValue } from '../../../core/vars/var-engine';
import { EngineRegistry } from '../../../engines/registry';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ReadAloudBar } from '../../../components/comfort/ReadAloudBar';
import { BlueprintDiagramCard } from '../BlueprintDiagramCard';
import { resolveBlueprintProgression } from '../blueprintProgression';
import { ResolvedBlockContext } from './blockProps';
import { StructuredAnswerInput } from '../components/StructuredAnswerInput';
import { ExternalCanvasGameHost } from '../../../engines/external-canvas/ExternalCanvasGameHost';
import { useResolvedCanvasGame } from '../../../engines/external-canvas/useResolvedCanvasGame';
import { resolveBlockRoleTag } from './blockCapabilities';
import { useFocusPaletteControl } from './useFocusPaletteControl';
import { PaletteToggleButton } from './PaletteToggleButton';
import { useSolutionLogStore } from '../../../core/state/useSolutionLogStore';
import { formatWrongAttemptLabel } from '../../../engines/shared/roundLogBuilder';
import type { ReflectionSummarySpec } from '../../../core/contracts/canvasGame.contract';

interface BossChallengeBlockProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

export const BossChallengeBlock: React.FC<BossChallengeBlockProps> = ({ step, ctx }) => {
  const s = step as any;
  let bossTargetAns =
    s.correctAnswer !== undefined && String(s.correctAnswer).trim() !== ''
      ? s.correctAnswer
      : s.expected ?? s.validation?.expected;
  if (
    (bossTargetAns === undefined || String(bossTargetAns).trim() === '') &&
    typeof s.generatorSpecs?.answerFormula === 'string' &&
    s.generatorSpecs.answerFormula.trim() !== ''
  ) {
    const rawF = s.generatorSpecs.answerFormula.trim().replace(/^=\s*/, '');
    const tr = evaluateSafeExpressionWithTrace(rawF, ctx.resolvedVars || {});
    if (tr.undefinedVars.length === 0 && tr.unknownFunctions.length === 0 && Number.isFinite(tr.value)) {
      bossTargetAns = tr.value;
    }
  }
  const bossBpState = resolveBlueprintProgression(s, bossTargetAns, ctx.unlockedKeysRaw, ctx.isCompleted);
  const activeBossHintStep = bossBpState.activeCalcStep?.hint
    ? ({ ...step, hint: bossBpState.activeCalcStep.hint } as StoryBlock)
    : step;

  const engineAdapter = s.engineId ? EngineRegistry.getEngine(s.engineId) : undefined;
  const EngineComp = engineAdapter ? engineAdapter.component : null;
  const { resolvedGame: externalGame, isLoading: isLoadingExternalGame } = useResolvedCanvasGame(
    s.engineId,
    ctx.subjectId || s.subjectId,
    Boolean(EngineComp)
  );
  const isExternalGame = !EngineComp && Boolean(externalGame);
  const roleTag = resolveBlockRoleTag(step);
  const supportsBuiltInFocusToggle = Boolean(
    engineAdapter?.meta?.supportsFocusPaletteToggle ||
      engineAdapter?.meta?.role === 'sandbox_game' ||
      roleTag === 'sandbox_game'
  );
  const {
    effectivePaletteMode: effectiveBossPalette,
    canTogglePalette: canToggleBossPalette,
    togglePalette: toggleBossPalette,
  } = useFocusPaletteControl({
    isExternalGame,
    supportsBuiltInFocusToggle,
    yamlSandboxPalette: s.sandboxPalette,
    externalSandboxPalette: externalGame?.sandboxPalette,
    externalThemePolicy: externalGame?.themePolicy,
  });
  const bossPaletteToggleButton = canToggleBossPalette ? (
    <PaletteToggleButton
      paletteMode={effectiveBossPalette}
      isExternalGame={isExternalGame}
      onToggle={toggleBossPalette}
    />
  ) : null;
  const numericTarget = Number(bossTargetAns);
  const engineConfig = useMemo(() => {
    const rawEngineConfig = {
      ...(s.engineConfig || {}),
      ...(s.config || {}),
      ...(Array.isArray(s.tasks) ? { tasks: s.tasks } : {}),
      depthMode: ctx.depthMode,
      ...(s.difficultyTier ? { difficultyTier: s.difficultyTier } : {}),
      ...(s.reactionZones ? { reactionZones: s.reactionZones } : {}),
      ...(Number.isFinite(numericTarget) && bossTargetAns !== ''
        ? { targetValue: numericTarget, targetNumber: numericTarget, targetSum: numericTarget }
        : {}),
    };
    return resolveTypedVarsValue(rawEngineConfig, ctx.resolvedVars);
  }, [
    ctx.blockId,
    ctx.variantNonce,
    ctx.depthMode,
    ctx.resolvedVars,
    s.engineConfig,
    s.config,
    s.tasks,
    s.difficultyTier,
    s.reactionZones,
    numericTarget,
    bossTargetAns,
  ]);

  const topicPayload: EngineTopicPayload = useMemo(
    () => ({
      gradeId: ctx.gradeId || 'grade_5',
      subjectKey: canonicalizeSubjectKey(ctx.subjectId || s.subjectId || 'general'),
      chapterId: ctx.questId,
      chapterTitle: ctx.questTitle || s.title || 'Самостійна робота',
      conceptId: s.conceptId,
    }),
    [ctx.gradeId, ctx.subjectId, ctx.questId, ctx.questTitle, s.subjectId, s.title, s.conceptId]
  );

  const handleEngineWrongAttempt = (details: EngineWrongAttemptDetails) => {
    if (ctx.previewMode) return;
    ctx.onPlayError();
    if (details.actual !== undefined) {
      const actualLabel = formatWrongAttemptLabel(details.actual);
      if (actualLabel) {
        const draftKey = `${ctx.questId}::${ctx.blockId}::v${ctx.variantNonce}`;
        useSolutionLogStore.getState().recordWrongInput(draftKey, actualLabel);
      }
    }
    if (details.misconceptionHint) {
      ctx.onSetStepFeedback({
        stepIndex: ctx.stepIndex,
        isError: true,
        text: details.misconceptionHint,
      });
    }
    ctx.onWrongAttempt(
      ctx.blockId,
      activeBossHintStep,
      ctx.nearestTheoryStepIndex,
      details.signature || 'boss_engine_wrong'
    );
  };

  return (
    <div className="p-4 sm:p-5 bg-[var(--color-boss-bg)] border-2 border-[var(--color-boss-border)] rounded-[var(--radius-md)] shadow-card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[var(--color-primary-dark)]">
          <span aria-hidden="true">🎯</span> Самостійна робота
        </span>
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          {EngineComp && bossPaletteToggleButton}
          {!ctx.previewMode && (
            <>
              <ReadAloudBar
                sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
                text={[
                  s.title,
                  s.contextStory,
                  s.notebookPrompt || s.instruction,
                  bossBpState.activeCalcStep
                    ? `Крок (${bossBpState.activeCalcStep.label}): ${bossBpState.activeCalcStep.prompt}`
                    : '',
                ]
                  .filter(Boolean)
                  .join('. ')}
              />
              {ctx.nearestTheoryStepIndex !== null && (
                <Button type="button" variant="outline" size="sm" onClick={() => ctx.onStepJumpTheory()}>
                  📖 Теорія (0 ₴)
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => ctx.onOpenHint(ctx.blockId, activeBossHintStep, ctx.nearestTheoryStepIndex)}
              >
                💡 Підказка
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <h4 className="text-sm font-extrabold text-[var(--color-text)]">
          {s.title === 'Виклик Майстра' || !s.title ? 'Самостійна робота' : s.title}
        </h4>
        {s.contextStory && (
          <div className="text-xs text-[var(--color-muted)] font-medium">
            <RichBlockText text={s.contextStory} vars={ctx.resolvedVars} />
          </div>
        )}
      </div>

      <div className="reading-focus-item p-4 bg-[var(--color-surface)] rounded-[var(--radius-sm)] border border-[var(--color-border)] text-center font-semibold text-base sm:text-lg text-[var(--color-text)] shadow-xs">
        <RichBlockText
          text={s.notebookPrompt || s.instruction || 'Виконайте підсумковий розрахунок у чорновику'}
          codeSnippet={s.codeSnippet}
          codeLanguage={s.codeLanguage}
          vars={ctx.resolvedVars}
          interactiveWidgets={!ctx.previewMode}
          resetSignal={ctx.resetSignal}
        />
      </div>

      <BlueprintDiagramCard
        blueprint={s.blueprint}
        geometry={s.geometry}
        maskedKeys={bossBpState.maskedKeys}
        unlockedKeys={bossBpState.unlockedKeys}
      />

      {!EngineComp && isLoadingExternalGame && (
        <div className="p-4 text-center text-xs font-bold text-[var(--text-muted)]">
          Завантаження Canvas-гри…
        </div>
      )}

      {!EngineComp && externalGame && (
        <ExternalCanvasGameHost
          htmlContent={externalGame.htmlContent}
          passport={externalGame.passport}
          config={engineConfig}
          topicPayload={topicPayload}
          paletteMode={effectiveBossPalette}
          isReadOnly={ctx.previewMode}
          resetSignal={ctx.resetSignal}
          headerActions={bossPaletteToggleButton ?? undefined}
          onHintRequest={() =>
            ctx.onOpenHint(ctx.blockId, activeBossHintStep, ctx.nearestTheoryStepIndex)
          }
          onWrongAttempt={handleEngineWrongAttempt}
          onSubmitAnswer={(res) => {
            if (ctx.previewMode) return;
            ctx.onPlaySuccess();
            ctx.onCorrectAttempt(ctx.blockId);
            ctx.onAddResilienceXp(35);
            ctx.onAddTraitPoints('engineering', 15);
            ctx.onAddTraitPoints('spatial', 10);
            ctx.onCompleteTask(
              ctx.blockId,
              s.reward || { wood: 40, stone: 20, energy: 25 },
              s.title,
              { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
              {
                sourceKind: 'mini_game_round',
                promptText: s.notebookPrompt || s.instruction || s.title,
                score: res?.score,
                missedItems: res?.missedItems,
                roundsLog: res?.roundsLog,
                practicalTotals: res?.practicalTotals,
                storyContext: {
                  location: ctx.questTitle,
                  roleLine: s.contextStory,
                },
              }
            );
            ctx.onStepAdvance();
          }}
        />
      )}

      {EngineComp && (
        <Suspense
          fallback={
            <div className="p-4 text-center text-xs font-bold text-[var(--text-muted)]">
              Завантаження симулятора…
            </div>
          }
        >
          <EngineComp
            config={engineConfig}
            engineRole={engineAdapter?.meta?.role || 'practice_verify'}
            resolvedVars={ctx.resolvedVars}
            topicPayload={topicPayload}
            paletteMode={effectiveBossPalette}
            onHintRequest={() => ctx.onOpenHint(ctx.blockId, activeBossHintStep, ctx.nearestTheoryStepIndex)}
            onWrongAttempt={handleEngineWrongAttempt}
            onSubmitAnswer={(res) => {
              if (ctx.previewMode) return;
              const isResObj = Boolean(res && typeof res === 'object' && !Array.isArray(res));
              const resObj = isResObj ? (res as Record<string, any>) : undefined;
              const resolvedReflection =
                (resObj?.reflectionSummary as ReflectionSummarySpec | undefined) ||
                (s.reflectionSummary as ReflectionSummarySpec | undefined);
              ctx.onPlaySuccess();
              ctx.onCorrectAttempt(ctx.blockId);
              ctx.onAddResilienceXp(35);
              ctx.onAddTraitPoints('engineering', 15);
              ctx.onAddTraitPoints('spatial', 10);
              ctx.onCompleteTask(
                ctx.blockId,
                s.reward || { wood: 40, stone: 20, energy: 25 },
                s.title,
                { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
                {
                  sourceKind: 'mini_game_round',
                  promptText: s.notebookPrompt || s.instruction || s.title,
                  score: typeof resObj?.score === 'number' ? resObj.score : undefined,
                  missedItems: Array.isArray(resObj?.missedItems) ? resObj.missedItems : undefined,
                  roundsLog: Array.isArray(resObj?.roundsLog) ? resObj.roundsLog : undefined,
                  practicalTotals:
                    resObj?.practicalTotals && typeof resObj.practicalTotals === 'object'
                      ? resObj.practicalTotals
                      : undefined,
                  reflectionSummary: resolvedReflection,
                  storyContext: {
                    location: ctx.questTitle,
                    roleLine: s.contextStory,
                  },
                }
              );
              ctx.onStepAdvance();
            }}
          />
        </Suspense>
      )}

      {ctx.localFeedback && (
        <div className={`status-panel ${ctx.localFeedback.isError ? 'status-panel--warning' : 'status-panel--success'}`}>
          <RichBlockText text={ctx.localFeedback.text} vars={ctx.resolvedVars} />
        </div>
      )}

      {!ctx.previewMode &&
        !EngineComp &&
        !externalGame &&
        !isLoadingExternalGame &&
        (bossBpState.calcSteps.length > 0 ? (
          bossBpState.activeCalcStep ? (
            (() => {
              const sub = bossBpState.activeCalcStep!;
              return (
                <div className="space-y-2.5">
                  <div className="p-3 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-sm)] text-xs font-bold text-[var(--color-text)]">
                    <RichBlockText text={sub.prompt} vars={ctx.resolvedVars} />
                  </div>
                  <StructuredAnswerInput
                    value={ctx.inputValue}
                    onChange={(val) => {
                      ctx.onSetInputDraft(ctx.blockId, val);
                      ctx.onSetStepFeedback(null);
                    }}
                    expected={sub.correctAnswer}
                    unit={sub.unit || s.unit}
                    unitPolicy={sub.unitPolicy ?? s.unitPolicy}
                    answerMode={sub.answerMode}
                    answerFormatHint={sub.answerFormatHint}
                    inputPlaceholder={
                      sub.inputPlaceholder || `Введіть значення (${sub.label})...`
                    }
                    expressionCheck={sub.expressionCheck ?? s.expressionCheck}
                    answerTolerance={sub.answerTolerance ?? s.answerTolerance}
                    submitLabel={
                      bossBpState.activeCalcStepIndex < bossBpState.calcSteps.length - 1
                        ? 'Відкрити на кресленні →'
                        : ctx.isLast
                        ? 'Завершити урок 🏆'
                        : 'Перевірити відповідь'
                    }
                    onEvaluated={(res) => {
                      if (res.isCorrect) {
                        const nextUnlocked = Array.from(
                          new Set([...bossBpState.unlockedKeys, sub.fieldKey])
                        );
                        ctx.onPlaySuccess();
                        ctx.onSetInputDraft(`${ctx.blockId}__unlocked`, nextUnlocked.join(','));
                        ctx.onSetInputDraft(ctx.blockId, '');
                        if (nextUnlocked.length < bossBpState.calcSteps.length) {
                          ctx.onSetStepFeedback({
                            stepIndex: ctx.stepIndex,
                            isError: false,
                            text: `✅ «${sub.label}» відкрито на кресленні! Переходьте до наступної частини.`,
                          });
                        } else {
                          ctx.onCorrectAttempt(ctx.blockId);
                          ctx.onAddResilienceXp(35);
                          ctx.onAddTraitPoints('analytics', 20);
                          ctx.onCompleteTask(
                            ctx.blockId,
                            s.reward || { wood: 40, stone: 20, energy: 25 },
                            s.title,
                            { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
                            {
                              promptText: s.notebookPrompt || s.instruction || s.title,
                              userAnswer: String(ctx.inputValue || sub.correctAnswer || ''),
                              expectedAnswer: String(sub.correctAnswer ?? bossTargetAns ?? '—'),
                              storyContext: {
                                location: ctx.questTitle,
                                roleLine: s.contextStory,
                              },
                            }
                          );
                          ctx.onStepAdvance();
                        }
                      } else {
                        ctx.onPlayError();
                        ctx.onSetStepFeedback({
                          stepIndex: ctx.stepIndex,
                          isError: true,
                          text:
                            res.feedback ||
                            'Перевірте розрахунки ще раз, перегляньте правило теорії або відкрийте «💡 Підказка».',
                        });
                        ctx.onWrongAttempt(
                          ctx.blockId,
                          activeBossHintStep,
                          ctx.nearestTheoryStepIndex,
                          `${sub.fieldKey}:${ctx.inputValue}`
                        );
                      }
                    }}
                  />
                </div>
              );
            })()
          ) : !ctx.hideInlineNextCta ? (
            <Button
              variant="primary"
              onClick={ctx.onStepAdvance}
              className="w-full text-xs font-bold py-2"
            >
              {ctx.isLast ? 'Завершити урок 🏆' : 'Продовжити далі →'}
            </Button>
          ) : null
        ) : (
          <StructuredAnswerInput
            value={ctx.inputValue}
            onChange={(val) => {
              ctx.onSetInputDraft(ctx.blockId, val);
              ctx.onSetStepFeedback(null);
            }}
            expected={bossTargetAns}
            answerFields={s.answerFields}
            answerMode={s.answerMode}
            answerFormatHint={s.answerFormatHint}
            inputPlaceholder={
              s.inputPlaceholder || 'Введіть підсумковий результат (число, дріб або вираз)...'
            }
            unit={s.unit}
            answerUnit={s.answerUnit}
            unitPolicy={s.unitPolicy}
            answerOrder={s.answerOrder}
            answerTolerance={s.answerTolerance}
            expressionCheck={s.expressionCheck}
            submitLabel={ctx.isLast ? 'Завершити урок 🏆' : 'Перевірити відповідь'}
            onEvaluated={(res, rawSummary) => {
              const noTargetNeeded =
                !Array.isArray(s.answerFields) &&
                (bossTargetAns === undefined || String(bossTargetAns).trim() === '');
              if (noTargetNeeded || res.isCorrect) {
                ctx.onPlaySuccess();
                ctx.onCorrectAttempt(ctx.blockId);
                ctx.onAddResilienceXp(35);
                ctx.onAddTraitPoints('analytics', 20);
                ctx.onCompleteTask(
                  ctx.blockId,
                  s.reward || { wood: 40, stone: 20, energy: 25 },
                  s.title,
                  { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
                  {
                    promptText: s.notebookPrompt || s.instruction || s.title,
                    userAnswer: String(rawSummary || ctx.inputValue || bossTargetAns || ''),
                    expectedAnswer: String(
                      Array.isArray(s.answerFields) && s.answerFields.length > 0
                        ? s.answerFields.map((f: any) => `${f.label || f.id}: ${f.expected}`).join(', ')
                        : bossTargetAns ?? '—'
                    ),
                    storyContext: {
                      location: ctx.questTitle,
                      roleLine: s.contextStory,
                    },
                  }
                );
                ctx.onStepAdvance();
              } else {
                ctx.onPlayError();
                ctx.onSetStepFeedback({
                  stepIndex: ctx.stepIndex,
                  isError: true,
                  text:
                    res.feedback ||
                    'Перевірте розрахунки ще раз, перегляньте правило теорії або відкрийте «💡 Підказка».',
                });
                ctx.onStepWrong(rawSummary || String(ctx.inputValue));
              }
            }}
          />
        ))}
    </div>
  );
};

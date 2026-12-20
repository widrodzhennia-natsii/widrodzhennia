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
import { MathExpressionInput } from '../../../components/learning/MathExpressionInput';
import { areMathAnswersEquivalent } from '../../../core/math/mathEquivalence';
import { ExternalCanvasGameHost } from '../../../engines/external-canvas/ExternalCanvasGameHost';
import { useResolvedCanvasGame } from '../../../engines/external-canvas/useResolvedCanvasGame';
import { resolveEffectivePaletteMode } from '../../../engines/external-canvas/themeBridge';
import type { EnginePaletteMode } from '../../../core/contracts/engine.contract';
import { useState } from 'react';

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
  const [bossPaletteMode, setBossPaletteMode] = useState<EnginePaletteMode>(
    s.sandboxPalette === 'game_native' ? 'native_game' : 'combine_theme'
  );
  const effectiveBossPalette = resolveEffectivePaletteMode(
    externalGame?.themePolicy,
    bossPaletteMode
  );
  const numericTarget = Number(bossTargetAns);
  const rawEngineConfig = {
    ...(s.engineConfig || {}),
    ...(s.reactionZones ? { reactionZones: s.reactionZones } : {}),
    ...(Number.isFinite(numericTarget) && bossTargetAns !== ''
      ? { targetValue: numericTarget, targetNumber: numericTarget, targetSum: numericTarget }
      : {}),
  };
  const engineConfig = resolveTypedVarsValue(rawEngineConfig, ctx.resolvedVars);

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

  return (
    <div className="p-5 sm:p-6 bg-[var(--color-boss-bg)] border-2 border-[var(--color-boss-border)] rounded-[var(--radius-md)] shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[var(--color-primary-dark)]">
          <span aria-hidden="true">🎯</span> Самостійна робота
        </span>
        {!ctx.previewMode && (
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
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
          </div>
        )}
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
        <div className="space-y-2">
          {(!externalGame.themePolicy || externalGame.themePolicy === 'user_toggle') && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setBossPaletteMode((prev) =>
                    prev === 'combine_theme' ? 'native_game' : 'combine_theme'
                  )
                }
                className="px-2 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] text-[11px] font-bold cursor-pointer"
              >
                {effectiveBossPalette === 'combine_theme'
                  ? '🎨 Палітра комбайна'
                  : '🎮 Палітра гри'}
              </button>
            </div>
          )}
          <ExternalCanvasGameHost
            htmlContent={externalGame.htmlContent}
            passport={externalGame.passport}
            config={engineConfig}
            topicPayload={topicPayload}
            paletteMode={effectiveBossPalette}
            isReadOnly={ctx.previewMode}
            resetSignal={ctx.resetSignal}
            onHintRequest={() =>
              ctx.onOpenHint(ctx.blockId, activeBossHintStep, ctx.nearestTheoryStepIndex)
            }
            onWrongAttempt={(details: EngineWrongAttemptDetails) => {
              if (ctx.previewMode) return;
              ctx.onPlayError();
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
            }}
            onSubmitAnswer={() => {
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
                { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars }
              );
              ctx.onStepAdvance();
            }}
          />
        </div>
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
            paletteMode={s.sandboxPalette === 'game_native' ? 'native_game' : 'combine_theme'}
            onHintRequest={() => ctx.onOpenHint(ctx.blockId, activeBossHintStep, ctx.nearestTheoryStepIndex)}
            onWrongAttempt={(details: EngineWrongAttemptDetails) => {
              if (ctx.previewMode) return;
              ctx.onPlayError();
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
            }}
            onSubmitAnswer={() => {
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
                { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars }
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
        !s.engineId &&
        (bossBpState.calcSteps.length > 0 ? (
          bossBpState.activeCalcStep ? (
            (() => {
              const submitCalcBoss = () => {
                const sub = bossBpState.activeCalcStep!;
                if (
                  areMathAnswersEquivalent(
                    ctx.inputValue,
                    sub.correctAnswer,
                    sub.answerTolerance ?? s.answerTolerance,
                    sub.unit || s.unit
                  )
                ) {
                  const nextUnlocked = Array.from(new Set([...bossBpState.unlockedKeys, sub.fieldKey]));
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
                      { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars }
                    );
                    ctx.onStepAdvance();
                  }
                } else {
                  ctx.onPlayError();
                  ctx.onSetStepFeedback({
                    stepIndex: ctx.stepIndex,
                    isError: true,
                    text: 'Перевірте розрахунки ще раз, перегляньте правило теорії або відкрийте «💡 Підказка».',
                  });
                  ctx.onWrongAttempt(
                    ctx.blockId,
                    activeBossHintStep,
                    ctx.nearestTheoryStepIndex,
                    `${sub.fieldKey}:${ctx.inputValue}`
                  );
                }
              };
              return (
                <div className="space-y-2.5">
                  <div className="p-3 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-sm)] text-xs font-bold text-[var(--color-text)]">
                    <RichBlockText text={bossBpState.activeCalcStep.prompt} vars={ctx.resolvedVars} />
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-start gap-2">
                    <MathExpressionInput
                      value={ctx.inputValue}
                      onChange={(val) => {
                        ctx.onSetInputDraft(ctx.blockId, val);
                        ctx.onSetStepFeedback(null);
                      }}
                      onEnter={submitCalcBoss}
                      unit={bossBpState.activeCalcStep.unit || s.unit}
                      placeholder={`Введіть значення (${bossBpState.activeCalcStep.label})...`}
                    />
                    <Button
                      variant="primary"
                      onClick={submitCalcBoss}
                      className="text-xs font-bold px-6 shrink-0"
                    >
                      {bossBpState.activeCalcStepIndex < bossBpState.calcSteps.length - 1
                        ? 'Відкрити на кресленні →'
                        : ctx.isLast
                        ? 'Завершити урок 🏆'
                        : 'Перевірити відповідь'}
                    </Button>
                  </div>
                </div>
              );
            })()
          ) : (
            <Button
              variant="primary"
              onClick={ctx.onStepAdvance}
              className="w-full text-xs font-bold py-2.5"
            >
              {ctx.isLast ? 'Завершити урок 🏆' : 'Продовжити далі →'}
            </Button>
          )
        ) : (
          (() => {
            const submitBossAnswer = () => {
              if (
                bossTargetAns === undefined ||
                String(bossTargetAns).trim() === '' ||
                areMathAnswersEquivalent(ctx.inputValue, bossTargetAns, s.answerTolerance, s.unit)
              ) {
                ctx.onPlaySuccess();
                ctx.onCorrectAttempt(ctx.blockId);
                ctx.onAddResilienceXp(35);
                ctx.onAddTraitPoints('analytics', 20);
                ctx.onCompleteTask(
                  ctx.blockId,
                  s.reward || { wood: 40, stone: 20, energy: 25 },
                  s.title,
                  { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars }
                );
                ctx.onStepAdvance();
              } else {
                ctx.onPlayError();
                ctx.onSetStepFeedback({
                  stepIndex: ctx.stepIndex,
                  isError: true,
                  text: 'Перевірте розрахунки ще раз, перегляньте правило теорії або відкрийте «💡 Підказка».',
                });
                ctx.onStepWrong(String(ctx.inputValue));
              }
            };
            return (
              <div className="flex flex-col sm:flex-row sm:items-start gap-2">
                <MathExpressionInput
                  value={ctx.inputValue}
                  onChange={(val) => {
                    ctx.onSetInputDraft(ctx.blockId, val);
                    ctx.onSetStepFeedback(null);
                  }}
                  onEnter={submitBossAnswer}
                  unit={s.unit}
                  placeholder="Введіть підсумковий результат (число, дріб або вираз)..."
                />
                <Button
                  variant="primary"
                  onClick={submitBossAnswer}
                  className="text-xs font-bold px-6 shrink-0"
                >
                  {ctx.isLast ? 'Завершити урок 🏆' : 'Перевірити відповідь'}
                </Button>
              </div>
            );
          })()
        ))}
    </div>
  );
};

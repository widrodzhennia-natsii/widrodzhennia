import React from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ReadAloudBar } from '../../../components/comfort/ReadAloudBar';
import { BlueprintDiagramCard } from '../BlueprintDiagramCard';
import { TaskIllustrationCard } from '../components/TaskIllustrationCard';
import { resolveBlueprintProgression } from '../blueprintProgression';
import { ResolvedBlockContext } from './blockProps';
import { StructuredAnswerInput } from '../components/StructuredAnswerInput';
import { evaluateSafeExpressionWithTrace } from '../../../core/vars/var-engine';

interface NotebookTaskBlockProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

export const NotebookTaskBlock: React.FC<NotebookTaskBlockProps> = ({ step, ctx }) => {
  const s = step as any;
  let singleTargetAns = s.correctAnswer !== undefined && String(s.correctAnswer).trim() !== ''
    ? s.correctAnswer
    : s.expectedValue;
  if (
    (singleTargetAns === undefined || String(singleTargetAns).trim() === '') &&
    typeof s.generatorSpecs?.answerFormula === 'string' &&
    s.generatorSpecs.answerFormula.trim() !== ''
  ) {
    const rawF = s.generatorSpecs.answerFormula.trim().replace(/^=\s*/, '');
    const tr = evaluateSafeExpressionWithTrace(rawF, ctx.resolvedVars || {});
    if (tr.undefinedVars.length === 0 && tr.unknownFunctions.length === 0 && Number.isFinite(tr.value)) {
      singleTargetAns = tr.value;
    }
  }
  const bpState = resolveBlueprintProgression(s, singleTargetAns, ctx.unlockedKeysRaw, ctx.isCompleted);
  const activeHintStep = bpState.activeCalcStep?.hint
    ? ({ ...step, hint: bpState.activeCalcStep.hint } as StoryBlock)
    : step;
  const promptText = s.notebookPrompt || s.prompt || s.text || '';

  return (
    <div className="p-4 sm:p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[var(--color-primary-dark)] uppercase tracking-wide">
          📝 Практичне завдання у чернетці
        </span>
        {!ctx.previewMode && (
          <div className="flex items-center gap-2 flex-wrap min-w-0 max-w-full">
            <ReadAloudBar
              sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
              text={[
                s.title,
                promptText,
                bpState.activeCalcStep
                  ? `Поточний крок (${bpState.activeCalcStep.label}): ${bpState.activeCalcStep.prompt}`
                  : '',
                s.scaffoldTemplate ? `Шаблон запису: ${s.scaffoldTemplate}` : '',
              ]
                .filter(Boolean)
                .join('. ')}
            />
            {ctx.hasBlockVars && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={ctx.onTriggerFreshRetest}
              >
                🔄 Інший варіант чисел
              </Button>
            )}
            {ctx.nearestTheoryStepIndex !== null && (
              <Button type="button" variant="outline" size="sm" onClick={() => ctx.onStepJumpTheory()}>
                📖 Теорія (0 ₴)
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => ctx.onOpenHint(ctx.blockId, activeHintStep, ctx.nearestTheoryStepIndex)}
            >
              💡 Підказка
            </Button>
            <span className="text-xs text-[var(--color-accent)] font-extrabold">
              🏆 +{s.reward?.wood || 25} балів
            </span>
          </div>
        )}
      </div>

      <BlueprintDiagramCard
        blueprint={s.blueprint}
        geometry={s.geometry}
        maskedKeys={bpState.maskedKeys}
        unlockedKeys={bpState.unlockedKeys}
      />
      {s.illustration && (
        <TaskIllustrationCard illustration={s.illustration} vars={ctx.resolvedVars} />
      )}

      <div className="reading-focus-item p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2.5">
        <span className="text-xs font-extrabold text-[var(--primary-dark)] block">
          {s.title || 'Вправа для розрахунків у чорновику'}
        </span>
        <div className="text-[14px] font-semibold text-[var(--text)] leading-relaxed">
          <RichBlockText
            text={promptText}
            codeSnippet={s.codeSnippet}
            codeLanguage={s.codeLanguage}
            vars={ctx.resolvedVars}
            interactiveWidgets={!ctx.previewMode}
            resetSignal={ctx.resetSignal}
          />
        </div>

        {bpState.calcSteps.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[var(--border)]">
            <div className="flex flex-wrap gap-1.5">
              {bpState.calcSteps.map((cs, cIdx) => {
                const isDone = bpState.unlockedKeys.includes(cs.fieldKey);
                const isNow = cIdx === bpState.activeCalcStepIndex;
                return (
                  <div
                    key={cs.id || cs.fieldKey}
                    className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold flex items-center gap-1.5 ${
                      isDone
                        ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                        : isNow
                        ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                        : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
                    }`}
                  >
                    <span className="font-mono">{cIdx + 1}.</span>
                    <span>{cs.label}</span>
                    {isDone && <span>✓</span>}
                  </div>
                );
              })}
            </div>

            {bpState.activeCalcStep && (
              <div className="p-3 bg-[var(--surface)] border border-[var(--border-hover)] rounded-[var(--radius-sm)] text-[13px] font-bold text-[var(--text)]">
                <RichBlockText text={bpState.activeCalcStep.prompt} vars={ctx.resolvedVars} />
              </div>
            )}
          </div>
        )}

        {s.scaffoldTemplate && (
          <div className="p-2.5 bg-[var(--surface)] rounded border border-[var(--border)] font-mono text-xs text-[var(--primary-dark)] flex flex-wrap items-start gap-1.5">
            <span className="shrink-0">Шаблон запису:</span>
            <RichBlockText text={s.scaffoldTemplate} vars={ctx.resolvedVars} className="flex-prose-safe" />
          </div>
        )}
        {ctx.syntheticScaffoldTip && (
          <div className="p-2.5 bg-[var(--hl-bg)] rounded border border-[var(--hl-border)] text-xs font-semibold text-[var(--hl-text)]">
            🪜 <RichBlockText text={ctx.syntheticScaffoldTip} vars={ctx.resolvedVars} />
          </div>
        )}
        <p className="text-[11px] font-medium text-[var(--text-muted)] italic pt-1 border-t border-[var(--border)]">
          ℹ️ Виконуйте проміжні обчислення в особистому чорновику чи блокноті.
        </p>
      </div>

      {ctx.localFeedback && (
        <div className={`status-panel ${ctx.localFeedback.isError ? 'status-panel--warning' : 'status-panel--success'}`}>
          <RichBlockText text={ctx.localFeedback.text} vars={ctx.resolvedVars} />
        </div>
      )}

      {!ctx.previewMode && ctx.needsFreshRetest && ctx.hasBlockVars && !ctx.isFreshRetestActive && (
        <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[var(--hl-text)]">
            🔄 Після підказки або опори закріпіть правило на нових числах для повного балу майстерності:
          </span>
          <Button type="button" variant="outline" size="sm" onClick={ctx.onTriggerFreshRetest}>
            🔄 Закріпити на свіжих числах
          </Button>
        </div>
      )}

      {!ctx.previewMode &&
        (bpState.calcSteps.length > 0 ? (
          bpState.activeCalcStep ? (
            (() => {
              const sub = bpState.activeCalcStep!;
              return (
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
                    bpState.activeCalcStepIndex < bpState.calcSteps.length - 1
                      ? 'Відкрити на кресленні →'
                      : 'Перевірити та завершити'
                  }
                  onEvaluated={(res) => {
                    if (res.isCorrect) {
                      const nextUnlocked = Array.from(
                        new Set([...bpState.unlockedKeys, sub.fieldKey])
                      );
                      ctx.onPlaySuccess();
                      ctx.onSetInputDraft(`${ctx.blockId}__unlocked`, nextUnlocked.join(','));
                      ctx.onSetInputDraft(ctx.blockId, '');
                      if (nextUnlocked.length < bpState.calcSteps.length) {
                        ctx.onSetStepFeedback({
                          stepIndex: ctx.stepIndex,
                          isError: false,
                          text: `✅ «${sub.label}» знайдено та відкрито на кресленні! Переходьте до наступного етапу.`,
                        });
                      } else {
                        ctx.onCorrectAttempt(ctx.blockId);
                        ctx.onAddResilienceXp(25);
                        ctx.onAddTraitPoints('analytics', 18);
                        ctx.onCompleteTask(
                          ctx.blockId,
                          s.reward || { wood: 25, stone: 10, energy: 15 },
                          s.title,
                          { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
                          {
                            promptText,
                            userAnswer: String(ctx.inputValue || sub.correctAnswer || ''),
                            expectedAnswer: String(sub.correctAnswer ?? singleTargetAns ?? '—'),
                            storyContext: {
                              location: ctx.questTitle,
                              illustration: s.illustration,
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
                          'Значення для цього компонента потребує уточнення. Перевірте розміри на кресленні або натисніть «💡 Підказка».',
                      });
                      ctx.onWrongAttempt(
                        ctx.blockId,
                        activeHintStep,
                        ctx.nearestTheoryStepIndex,
                        `${sub.fieldKey}:${ctx.inputValue}`
                      );
                    }
                  }}
                />
              );
            })()
          ) : (
            <div className="space-y-2">
              <div className="status-panel status-panel--success text-xs font-bold">
                ✅ Усі приховані виміри креслення успішно обчислені та відкриті!
              </div>
              {!ctx.hideInlineNextCta && (
                <Button
                  variant="primary"
                  onClick={ctx.onStepAdvance}
                  className="w-full text-xs font-bold py-2"
                >
                  {ctx.isLast ? 'Завершити завдання 🎯' : 'Продовжити далі →'}
                </Button>
              )}
            </div>
          )
        ) : (Array.isArray(s.answerFields) && s.answerFields.length > 0) ||
          (singleTargetAns !== undefined && String(singleTargetAns).trim() !== '') ? (
          <StructuredAnswerInput
            value={ctx.inputValue}
            onChange={(val) => {
              ctx.onSetInputDraft(ctx.blockId, val);
              ctx.onSetStepFeedback(null);
            }}
            expected={singleTargetAns}
            answerFields={s.answerFields}
            answerMode={s.answerMode}
            answerFormatHint={s.answerFormatHint}
            inputPlaceholder={s.inputPlaceholder}
            unit={s.unit}
            answerUnit={s.answerUnit}
            unitPolicy={s.unitPolicy}
            answerOrder={s.answerOrder}
            answerTolerance={s.answerTolerance}
            expressionCheck={s.expressionCheck}
            submitLabel="Перевірити"
            onEvaluated={(res, rawSummary) => {
              if (res.isCorrect) {
                ctx.onPlaySuccess();
                ctx.onCorrectAttempt(ctx.blockId);
                ctx.onAddResilienceXp(20);
                ctx.onAddTraitPoints('analytics', 15);
                ctx.onCompleteTask(
                  ctx.blockId,
                  s.reward || { wood: 25, stone: 10, energy: 15 },
                  s.title,
                  { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
                  {
                    promptText,
                    userAnswer: String(rawSummary || ctx.inputValue || singleTargetAns || ''),
                    expectedAnswer: String(
                      Array.isArray(s.answerFields) && s.answerFields.length > 0
                        ? s.answerFields.map((f: any) => `${f.label || f.id}: ${f.expected}`).join(', ')
                        : singleTargetAns ?? '—'
                    ),
                    storyContext: {
                      location: ctx.questTitle,
                      illustration: s.illustration,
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
                    'Результат потребує уточнення. Перегляньте правило теорії або натисніть «💡 Підказка».',
                });
                ctx.onStepWrong(rawSummary || String(ctx.inputValue));
              }
            }}
          />
        ) : !ctx.hideInlineNextCta ? (
          <Button
            variant="primary"
            onClick={() => {
              ctx.onPlaySuccess();
              ctx.onAddResilienceXp(20);
              ctx.onAddTraitPoints('analytics', 10);
              ctx.onCompleteTask(
                ctx.blockId,
                s.reward || { wood: 25, stone: 10, energy: 15 },
                s.title,
                { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
                {
                  promptText,
                  userAnswer: 'Виконано у чернетці',
                  expectedAnswer: String(singleTargetAns ?? 'Виконано'),
                  storyContext: {
                    location: ctx.questTitle,
                    illustration: s.illustration,
                  },
                }
              );
              ctx.onStepAdvance();
            }}
            className="w-full text-xs font-bold py-2"
          >
            {ctx.isLast ? 'Завершити завдання 🎯' : 'Позначити виконаним та далі →'}
          </Button>
        ) : null)}
    </div>
  );
};

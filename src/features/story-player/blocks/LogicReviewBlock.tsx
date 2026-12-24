import React from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ReadAloudBar } from '../../../components/comfort/ReadAloudBar';
import { BlueprintDiagramCard } from '../BlueprintDiagramCard';
import { ResolvedBlockContext } from './blockProps';
import { StructuredAnswerInput } from '../components/StructuredAnswerInput';

interface LogicReviewBlockProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

const DEFAULT_VERDICT_OPTIONS = [
  {
    id: 'already_solved' as const,
    label: '✅ Дані точні — запитувана відповідь уже готова (без обчислень)',
  },
  {
    id: 'error_found' as const,
    label: '⚠️ У твердженні або записі є помилка / суперечність',
  },
  {
    id: 'missing_data' as const,
    label: '❓ Даних недостатньо — визначити значення неможливо',
  },
];

export const LogicReviewBlock: React.FC<LogicReviewBlockProps> = ({ step, ctx }) => {
  const s = step as any;
  const verdictChoices: Array<{ id: string; label: string }> =
    s.verdictOptions && s.verdictOptions.length > 0 ? s.verdictOptions : DEFAULT_VERDICT_OPTIONS;

  const verdictPassed = ctx.verdictDraft === s.expectedVerdict;
  const requiresFollowUp = s.followUpAnswer !== undefined && String(s.followUpAnswer).trim() !== '';

  return (
    <div className="p-5 bg-[var(--color-surface)] border-2 border-[var(--border-hover)] rounded-[var(--radius-md)] shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[var(--color-primary-dark)] uppercase tracking-wide">
          🧠 Логічна оцінка та перевірка даних
        </span>
        {!ctx.previewMode && (
          <div className="flex items-center gap-2 flex-wrap min-w-0 max-w-full">
            <ReadAloudBar
              sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
              text={[
                s.title,
                s.claimedValue !== undefined
                  ? `${s.claimedLabel || 'Заявлене значення'}: ${s.claimedValue}`
                  : '',
                s.scenarioPrompt,
                verdictChoices.length > 0
                  ? `Варіанти оцінки: ${verdictChoices.map((o, i) => `${i + 1}. ${o.label}`).join('. ')}`
                  : '',
                verdictPassed && requiresFollowUp ? s.followUpQuestion : '',
              ]
                .filter(Boolean)
                .join('. ')}
            />
            {ctx.nearestTheoryStepIndex !== null && (
              <Button type="button" variant="outline" size="sm" onClick={ctx.onStepJumpTheory}>
                📖 Теорія (0 ₴)
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => ctx.onStepHint()}>
              💡 Підказка
            </Button>
            <span className="text-xs text-[var(--color-accent)] font-extrabold">
              🏆 +{s.reward?.wood || 25} балів
            </span>
          </div>
        )}
      </div>

      {s.title && <h4 className="text-base font-extrabold text-[var(--color-text)]">{s.title}</h4>}

      <BlueprintDiagramCard
        blueprint={s.blueprint}
        geometry={s.geometry}
        maskedKeys={[]}
        claimedBanner={
          s.claimedValue !== undefined
            ? { label: s.claimedLabel, value: s.claimedValue }
            : undefined
        }
      />

      <div className="reading-focus-item p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[14px] font-semibold text-[var(--text)] leading-relaxed">
        <RichBlockText text={s.scenarioPrompt} vars={ctx.resolvedVars} />
      </div>

      <div className="space-y-2">
        <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
          Крок 1. Оберіть критичну оцінку ситуації:
        </div>
        <div className="grid grid-cols-1 gap-2">
          {verdictChoices.map((opt) => {
            const isSelected = ctx.verdictDraft === opt.id;
            const isRight = opt.id === s.expectedVerdict;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  ctx.onSetInputDraft(`${ctx.blockId}__verdict`, opt.id);
                  ctx.onSetStepFeedback(null);
                  if (ctx.previewMode) return;
                  if (isRight) {
                    ctx.onPlaySuccess();
                    ctx.onCorrectAttempt(ctx.blockId);
                  } else {
                    ctx.onPlayError();
                    ctx.onSetStepFeedback({
                      stepIndex: ctx.stepIndex,
                      isError: true,
                      text: 'Не поспішайте погоджуватися! Уважно звірте запис із розмірами на кресленні або натисніть «💡 Підказка».',
                    });
                    ctx.onStepWrong(`verdict:${opt.id}`);
                  }
                }}
                className={`p-3 text-left rounded-[var(--radius-sm)] text-xs font-bold border transition-all cursor-pointer ${
                  isSelected
                    ? isRight
                      ? 'bg-[var(--color-quiz-correct-bg)] border-[var(--color-quiz-correct-border)] text-[var(--color-success-text)]'
                      : 'bg-[var(--color-quiz-wrong-bg)] border-[var(--color-quiz-wrong-border)] text-[var(--color-danger-text)]'
                    : 'bg-[var(--color-bg)] hover:bg-[var(--color-surface-hover)] text-[var(--color-text)] border-[var(--color-border)]'
                }`}
              >
                <RichBlockText text={opt.label} vars={ctx.resolvedVars} />
              </button>
            );
          })}
        </div>
      </div>

      {ctx.localFeedback && (
        <div className={`status-panel ${ctx.localFeedback.isError ? 'status-panel--warning' : 'status-panel--success'}`}>
          {ctx.localFeedback.text}
        </div>
      )}

      {!ctx.previewMode && verdictPassed && (
        <div className="p-4 bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok-text)] rounded-[var(--radius-sm)] space-y-3">
          <div className="text-xs font-extrabold">
            ✅ Оцінка вірна! {requiresFollowUp ? 'Уточніть істинне значення за кресленням:' : ''}
          </div>

          {requiresFollowUp ? (
            <div className="space-y-2">
              {s.followUpQuestion && (
                <div className="text-[13px] font-bold">
                  <RichBlockText text={s.followUpQuestion} vars={ctx.resolvedVars} />
                </div>
              )}
              <StructuredAnswerInput
                value={ctx.inputValue}
                onChange={(val) => {
                  ctx.onSetInputDraft(ctx.blockId, val);
                  ctx.onSetStepFeedback(null);
                }}
                expected={s.followUpAnswer}
                answerFields={s.answerFields}
                answerMode={s.answerMode}
                answerFormatHint={s.answerFormatHint}
                inputPlaceholder={s.inputPlaceholder || 'Введіть правильне значення...'}
                unit={s.followUpUnit || s.unit}
                answerUnit={s.answerUnit}
                unitPolicy={s.unitPolicy}
                answerOrder={s.answerOrder}
                answerTolerance={s.answerTolerance}
                expressionCheck={s.expressionCheck}
                submitLabel={ctx.isLast ? 'Завершити перевірку 🎯' : 'Підтвердити висновок'}
                onEvaluated={(res, rawSummary) => {
                  if (res.isCorrect) {
                    ctx.onPlaySuccess();
                    ctx.onCorrectAttempt(ctx.blockId);
                    ctx.onAddResilienceXp(25);
                    ctx.onAddTraitPoints('criticalThinking', 18);
                    ctx.onCompleteTask(
                      ctx.blockId,
                      s.reward || { wood: 25, stone: 15, energy: 15 },
                      s.title,
                      { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
                      {
                        promptText: s.scenarioPrompt,
                        userAnswer: String(rawSummary || ctx.inputValue || s.followUpAnswer || ''),
                        expectedAnswer: String(s.followUpAnswer ?? '—'),
                        storyContext: { location: ctx.questTitle },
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
                        'Перевірте значення на кресленні ще раз або відкрийте «💡 Підказка».',
                    });
                    ctx.onStepWrong(`followup:${rawSummary || ctx.inputValue}`);
                  }
                }}
              />
            </div>
          ) : (
            <div className="space-y-2.5">
              {s.explanation && (
                <div className="text-xs leading-relaxed font-semibold">
                  <RichBlockText text={s.explanation} vars={ctx.resolvedVars} />
                </div>
              )}
              <Button
                variant="primary"
                onClick={() => {
                  ctx.onPlaySuccess();
                  ctx.onAddResilienceXp(25);
                  ctx.onAddTraitPoints('criticalThinking', 18);
                  ctx.onCompleteTask(
                    ctx.blockId,
                    s.reward || { wood: 25, stone: 15, energy: 15 },
                    s.title,
                    { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
                    {
                      promptText: s.scenarioPrompt,
                      userAnswer:
                        verdictChoices.find((v) => v.id === ctx.verdictDraft)?.label ||
                        ctx.verdictDraft,
                      expectedAnswer:
                        verdictChoices.find((v) => v.id === s.expectedVerdict)?.label ||
                        s.expectedVerdict,
                      storyContext: { location: ctx.questTitle },
                    }
                  );
                  ctx.onStepAdvance();
                }}
                className="w-full text-xs font-bold py-2.5"
              >
                {ctx.isLast ? 'Завершити урок 🎯' : 'Зафіксувати висновок та далі →'}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

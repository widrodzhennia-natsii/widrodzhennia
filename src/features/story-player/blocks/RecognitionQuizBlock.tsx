import React, { useMemo } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { buildQuizOptionsWithAntiGuessing } from '../../../core/vars/distractorGenerator';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ReadAloudBar } from '../../../components/comfort/ReadAloudBar';
import { TaskIllustrationCard } from '../components/TaskIllustrationCard';
import { BlueprintDiagramCard } from '../BlueprintDiagramCard';
import { ResolvedBlockContext } from './blockProps';

interface RecognitionQuizBlockProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

export const RecognitionQuizBlock: React.FC<RecognitionQuizBlockProps> = ({ step, ctx }) => {
  const s = step as any;
  const isMulti = Boolean(
    s.multiSelect && Array.isArray(s.correctIndices) && s.correctIndices.length > 1
  );

  const combinedDistractorSpecs = useMemo(() => {
    const base = Array.isArray(s.distractorSpecs) ? s.distractorSpecs : [];
    const fromDomain = Array.isArray(ctx.domainDistractors)
      ? ctx.domainDistractors.map((d) => ({
          labelTemplate: d.value,
          misconceptionTag: d.misconceptionTag,
          feedback: d.feedback,
        }))
      : [];
    return [...base, ...fromDomain];
  }, [s.distractorSpecs, ctx.domainDistractors]);

  const builtQuiz = useMemo(
    () =>
      buildQuizOptionsWithAntiGuessing({
        rawOptions: Array.isArray(s.options) ? s.options : [],
        correctIndex: s.correctIndex,
        correctIndices: s.correctIndices,
        multiSelect: isMulti,
        distractorSpecs: combinedDistractorSpecs,
        vars: ctx.resolvedVars,
        seed: `${ctx.questId}::${ctx.blockId}::${ctx.variantNonce}`,
        defaultTheoryRefId: s.theoryRefId,
        maxWrongOptions: ctx.maxWrongOptions,
      }),
    [
      s.options,
      s.correctIndex,
      s.correctIndices,
      combinedDistractorSpecs,
      s.theoryRefId,
      isMulti,
      ctx.resolvedVars,
      ctx.questId,
      ctx.blockId,
      ctx.variantNonce,
      ctx.maxWrongOptions,
    ]
  );

  const opts = builtQuiz.options;
  const selectedIndices = isMulti
    ? String(ctx.inputValue || '')
        .split(',')
        .filter(Boolean)
        .map(Number)
    : ctx.inputValue !== ''
    ? [Number(ctx.inputValue)]
    : [];

  const isOptionCorrect = (idx: number): boolean => Boolean(opts[idx]?.isCorrect);

  const solvedQuiz = isMulti
    ? Boolean(
        builtQuiz.correctIndices.length > 0 &&
          selectedIndices.length === builtQuiz.correctIndices.length &&
          builtQuiz.correctIndices.every((ci: number) => selectedIndices.includes(ci))
      )
    : selectedIndices.length === 1 && isOptionCorrect(selectedIndices[0]);

  const lastChosenIdx =
    selectedIndices.length > 0 ? selectedIndices[selectedIndices.length - 1] : null;
  const lastChosenObj = lastChosenIdx !== null ? opts[lastChosenIdx] || null : null;

  const questionPrompt = s.question || s.prompt || 'Оберіть правильний варіант';
  const targetTheoryRef = lastChosenObj?.theoryRefId || s.theoryRefId;

  return (
    <div className="p-5 bg-[var(--color-quiz-bg)] border border-[var(--color-quiz-border)] rounded-[var(--radius-md)] shadow-card space-y-4">
      <div className="space-y-2.5 min-w-0">
        {/* Row 1: short type label + action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <span className="text-xs font-extrabold text-[var(--color-primary-dark)] uppercase tracking-wide">
            🎯 {isMulti ? 'Тест (кілька правильних)' : 'Тест на розуміння'}
          </span>
          {!ctx.previewMode && (
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
              <ReadAloudBar
                sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
                text={[
                  questionPrompt,
                  opts.length > 0
                    ? `Варіанти відповіді: ${opts
                        .map((opt, idx) => `${String.fromCharCode(1040 + idx)}. ${opt.text}`)
                        .join('. ')}`
                    : '',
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
                  🔄 Новий варіант
                </Button>
              )}
              {(ctx.nearestTheoryStepIndex !== null || targetTheoryRef) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => ctx.onJumpToTheoryById(targetTheoryRef)}
                >
                  📖 Теорія (0 ₴)
                </Button>
              )}
              <Button type="button" variant="outline" size="sm" onClick={() => ctx.onStepHint()}>
                💡 Підказка
              </Button>
            </div>
          )}
        </div>

        {/* Row 2: full-width question prompt */}
        <h4 className="reading-focus-item w-full text-sm sm:text-[15px] font-extrabold text-[var(--color-text)] leading-relaxed p-1">
          <RichBlockText
            text={questionPrompt}
            codeSnippet={s.codeSnippet}
            codeLanguage={s.codeLanguage}
            vars={ctx.resolvedVars}
          />
        </h4>
      </div>

      {(s.blueprint || s.geometry) && (
        <BlueprintDiagramCard blueprint={s.blueprint} geometry={s.geometry} />
      )}

      {s.illustration && (
        <TaskIllustrationCard illustration={s.illustration} vars={ctx.resolvedVars} />
      )}

      <div className="combined-block-grid">
        {opts.map((opt, idx) => {
          const isSelected = selectedIndices.includes(idx);
          const isCorrect = isOptionCorrect(idx);
          const label = opt.text;
          return (
            <button
              key={`${ctx.resetSignal}_${idx}_${label}`}
              type="button"
              onClick={() => {
                if (isMulti) {
                  const nextSet = new Set(selectedIndices);
                  if (nextSet.has(idx)) nextSet.delete(idx);
                  else nextSet.add(idx);
                  const nextStr = Array.from(nextSet).join(',');
                  ctx.onSetInputDraft(ctx.blockId, nextStr);
                  if (ctx.previewMode) return;
                  if (isCorrect && nextSet.has(idx)) {
                    ctx.onPlaySuccess();
                    const allSolvedNow =
                      builtQuiz.correctIndices.length > 0 &&
                      nextSet.size === builtQuiz.correctIndices.length &&
                      builtQuiz.correctIndices.every((ci: number) => nextSet.has(ci));
                    if (allSolvedNow) {
                      ctx.onCorrectAttempt(ctx.blockId);
                    }
                  } else if (!isCorrect && nextSet.has(idx)) {
                    ctx.onPlayError();
                    ctx.onStepWrong(`quiz:${idx}`);
                  }
                } else {
                  ctx.onSetInputDraft(ctx.blockId, idx);
                  if (ctx.previewMode) return;
                  if (isCorrect) {
                    ctx.onPlaySuccess();
                    ctx.onCorrectAttempt(ctx.blockId);
                  } else {
                    ctx.onPlayError();
                    ctx.onStepWrong(`quiz:${idx}`);
                  }
                }
              }}
              className={`p-3 text-left rounded-[var(--radius-sm)] text-xs font-bold border transition-all cursor-pointer ${
                isSelected
                  ? isCorrect
                    ? 'bg-[var(--color-quiz-correct-bg)] border-[var(--color-quiz-correct-border)] text-[var(--color-success-text)]'
                    : 'bg-[var(--color-quiz-wrong-bg)] border-[var(--color-quiz-wrong-border)] text-[var(--color-danger-text)]'
                  : 'bg-[var(--color-bg)] hover:bg-[var(--color-surface-hover)] text-[var(--color-text)] border-[var(--color-border)]'
              }`}
            >
              <div className="flex items-start gap-1.5">
                <span className="font-mono text-[var(--color-muted)] shrink-0">
                  {String.fromCharCode(65 + idx)}.
                </span>
                <RichBlockText text={label} vars={ctx.resolvedVars} className="flex-1 min-w-0" />
              </div>
            </button>
          );
        })}
      </div>

      {selectedIndices.length > 0 && (
        <div className={`status-panel ${solvedQuiz ? 'status-panel--success' : 'status-panel--warning'}`}>
          {solvedQuiz ? (
            <div className="flex flex-wrap items-start gap-1.5">
              <span className="shrink-0">✅ Вірно!</span>
              <RichBlockText
                text={
                  lastChosenObj?.feedbackSuccess ||
                  s.explanation ||
                  s.feedbackSuccess ||
                  'Розрахунок точний!'
                }
                vars={ctx.resolvedVars}
                className="flex-prose-safe"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-start gap-1.5 w-full">
                <span className="shrink-0">💡</span>
                <RichBlockText
                  text={
                    lastChosenIdx !== null &&
                    !isOptionCorrect(lastChosenIdx) &&
                    (lastChosenObj?.diagnosticFeedback || lastChosenObj?.feedbackFail)
                      ? lastChosenObj.diagnosticFeedback || lastChosenObj.feedbackFail || ''
                      : ctx.localFeedback?.isError && ctx.localFeedback.text
                      ? ctx.localFeedback.text
                      : isMulti
                      ? 'Оберіть усі правильні варіанти або скористайтеся підказкою.'
                      : s.feedbackFail || 'Перевірте правило теорії або відкрийте підказку.'
                  }
                  vars={ctx.resolvedVars}
                  className="flex-1 min-w-0"
                />
              </div>
              {!ctx.previewMode && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {targetTheoryRef && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => ctx.onJumpToTheoryById(targetTheoryRef)}
                    >
                      📖 До правила
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => ctx.onStepHint('alternatives')}
                  >
                    Мені складно
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {!ctx.previewMode && ctx.needsFreshRetest && ctx.hasBlockVars && !ctx.isFreshRetestActive && (
        <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[var(--hl-text)] flex-prose-safe">
            🔄 Хочете перевірити правило на свіжому варіанті й відновити бал без підказки?
          </span>
          <Button type="button" variant="outline" size="sm" onClick={ctx.onTriggerFreshRetest}>
            🔄 Закріпити на новому варіанті
          </Button>
        </div>
      )}

      {!ctx.previewMode && !ctx.hideInlineNextCta && solvedQuiz && (
        <Button
          variant="primary"
          onClick={() => {
            ctx.onCorrectAttempt(ctx.blockId);
            ctx.onAddTraitPoints('criticalThinking', 12);
            ctx.onCompleteTask(
              ctx.blockId,
              { wood: 10, stone: 5, energy: 10 },
              s.question,
              { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars },
              {
                promptText: questionPrompt,
                userAnswer: selectedIndices.map((i) => opts[i]?.text || '').filter(Boolean).join(', ') || '—',
                expectedAnswer:
                  builtQuiz.correctIndices
                    .map((i: number) => opts[i]?.text || '')
                    .filter(Boolean)
                    .join(', ') ||
                  opts.find((o) => o.isCorrect)?.text ||
                  '—',
                storyContext: {
                  location: ctx.questTitle,
                  illustration: s.illustration,
                },
              }
            );
            ctx.onStepAdvance();
          }}
          className="w-full"
        >
          {ctx.isLast ? 'Завершити тест 🎯' : 'Продовжити далі →'}
        </Button>
      )}
    </div>
  );
};

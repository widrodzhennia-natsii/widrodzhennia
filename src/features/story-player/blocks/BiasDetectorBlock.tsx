import React, { Suspense, useState } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ReadAloudBar } from '../../../components/comfort/ReadAloudBar';
import { ResolvedBlockContext } from './blockProps';
import { LazyModalErrorBoundary, lazyWithRetry } from '../../../components/ui/LazyBoundary';
import { CalmLoader } from '../../../components/ui/CalmLoader';

const DataManipulatorXrayEngine = lazyWithRetry(() =>
  import('../../../engines/critical-literacy/DataManipulatorXrayEngine').then((m) => ({
    default: m.DataManipulatorXrayEngine,
  }))
);

interface BiasDetectorBlockProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

export const BiasDetectorBlock: React.FC<BiasDetectorBlockProps> = ({ step, ctx }) => {
  const s = step as any;
  const options: string[] = Array.isArray(s.biasOptions)
    ? s.biasOptions
    : ['Обрізана вісь Y', 'Мала вибірка', 'Підміна поняття', 'Кореляція ≠ причина'];
  const expected: string[] = Array.isArray(s.expectedBiases)
    ? s.expectedBiases
    : [options[0]];

  const [picked, setPicked] = useState<string[]>([]);
  const hasChart = Array.isArray(s.values) && s.values.length > 0;

  const completeBlock = () => {
    if (ctx.previewMode) return;
    ctx.onPlaySuccess();
    ctx.onCorrectAttempt(ctx.blockId);
    ctx.onAddResilienceXp(30);
    ctx.onAddTraitPoints('criticalThinking', 20);
    ctx.onCompleteTask(
      ctx.blockId,
      s.reward || { wood: 30, stone: 15, energy: 15 },
      s.title || s.headline,
      { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars }
    );
    ctx.onStepAdvance();
  };

  const handleCheckTags = () => {
    const expSet = new Set(expected);
    const allMatch =
      expected.every((e) => picked.includes(e)) && picked.every((p) => expSet.has(p));

    if (allMatch) {
      ctx.onSetStepFeedback({
        stepIndex: ctx.stepIndex,
        isError: false,
        text: s.explanation || '✅ Усі ознаки маніпуляції розпізнано точно!',
      });
      completeBlock();
    } else {
      ctx.onPlayError();
      ctx.onSetStepFeedback({
        stepIndex: ctx.stepIndex,
        isError: true,
        text: 'Звірте заголовок, джерело й масштаб чисел. Не всі ознаки збігаються.',
      });
      ctx.onStepWrong(`bias:${picked.join('|')}`);
    }
  };

  return (
    <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[var(--color-primary-dark)] uppercase tracking-wide">
          🔍 Детектор маніпуляцій та критичне мислення
        </span>
        {!ctx.previewMode && (
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <ReadAloudBar
              sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
              text={[
                s.title,
                s.headline,
                s.claimText,
                options.length > 0 ? `Ознаки для вибору: ${options.join(', ')}` : '',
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
          </div>
        )}
      </div>

      {hasChart ? (
        <LazyModalErrorBoundary
          mode="inline"
          fallbackTitle="Не вдалося показати рентген даних"
        >
          <Suspense fallback={<CalmLoader mode="card" label="Відкриваємо рентген даних…" />}>
            <DataManipulatorXrayEngine
            config={{
              title: s.title,
              headline: s.headline,
              claimText: s.claimText,
              seriesLabels: s.seriesLabels,
              values: s.values,
              truncatedMin: s.truncatedMin,
              honestMin: s.honestMin,
              maxVal: s.maxVal,
              unit: s.unit,
              sampleSize: s.sampleSize,
              expectedTags: expected,
              tagOptions: options,
              explanation: s.explanation,
            }}
            isReadOnly={ctx.previewMode}
            onSubmitAnswer={completeBlock}
            />
          </Suspense>
        </LazyModalErrorBoundary>
      ) : (
        <div className="space-y-3">
          {s.headline && (
            <h4 className="text-base font-extrabold text-[var(--color-text)]">{s.headline}</h4>
          )}
          {s.claimText && (
            <div className="reading-focus-item p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] text-sm font-semibold text-[var(--text)]">
              <RichBlockText text={s.claimText} vars={ctx.resolvedVars} activeLens={ctx.activeLens} />
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {options.map((opt) => {
              const active = picked.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={ctx.previewMode}
                  onClick={() => {
                    setPicked((prev) =>
                      prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]
                    );
                    ctx.onSetStepFeedback(null);
                  }}
                  className={`px-3 py-2 rounded-[var(--radius-sm)] border-2 text-xs font-bold cursor-pointer ${
                    active
                      ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                      : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
                  }`}
                >
                  {active ? '☑ ' : '☐ '}
                  {opt}
                </button>
              );
            })}
          </div>

          {ctx.localFeedback && (
            <div
              role="status"
              aria-live="polite"
              className={`status-panel ${
                ctx.localFeedback.isError ? 'status-panel--warning' : 'status-panel--success'
              }`}
            >
              {ctx.localFeedback.text}
            </div>
          )}

          {!ctx.previewMode && (
            <Button
              type="button"
              variant="primary"
              onClick={handleCheckTags}
              className="w-full text-xs font-bold py-2.5"
            >
              Перевірити аналіз →
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

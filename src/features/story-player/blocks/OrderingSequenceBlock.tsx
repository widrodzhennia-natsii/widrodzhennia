import React, { useMemo, useState } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ReadAloudBar } from '../../../components/comfort/ReadAloudBar';
import { ResolvedBlockContext } from './blockProps';

interface OrderingSequenceBlockProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

function deterministicDerange(items: string[], seedText: string): string[] {
  if (items.length < 2) return [...items];
  const arr = [...items];
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    hash = Math.imul(hash ^ (i + 13), 16777619);
    const j = Math.abs(hash) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const alreadySolved = arr.every((val, idx) => val === items[idx]);
  if (alreadySolved) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

export const OrderingSequenceBlock: React.FC<OrderingSequenceBlockProps> = ({ step, ctx }) => {
  const s = step as any;
  const canonicalItems: string[] = Array.isArray(s.items) ? s.items : [];

  const initialOrder = useMemo(
    () => deterministicDerange(canonicalItems, `${ctx.resetSignal}_${canonicalItems.join('|')}`),
    [canonicalItems, ctx.resetSignal]
  );

  const [order, setOrder] = useState<string[]>(initialOrder);
  const [checkedMask, setCheckedMask] = useState<boolean[] | null>(null);

  const moveItem = (index: number, delta: -1 | 1) => {
    if (ctx.previewMode) return;
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    setOrder((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setCheckedMask(null);
    ctx.onSetStepFeedback(null);
  };

  const handleCheck = () => {
    if (ctx.previewMode) return;
    const mask = order.map((item, idx) => item === canonicalItems[idx]);
    setCheckedMask(mask);
    const allRight = mask.length > 0 && mask.every(Boolean);

    if (allRight) {
      ctx.onPlaySuccess();
      ctx.onCorrectAttempt(ctx.blockId);
      ctx.onAddResilienceXp(25);
      ctx.onAddTraitPoints('analytics', 16);
      ctx.onCompleteTask(
        ctx.blockId,
        s.reward || { wood: 25, stone: 15, energy: 15 },
        s.title || s.prompt,
        { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars }
      );
      ctx.onSetStepFeedback({
        stepIndex: ctx.stepIndex,
        isError: false,
        text: s.explanation || '✅ Послідовність вибудувана безпомилково!',
      });
      ctx.onStepAdvance();
    } else {
      ctx.onPlayError();
      const wrongCount = mask.filter((m) => !m).length;
      ctx.onSetStepFeedback({
        stepIndex: ctx.stepIndex,
        isError: true,
        text: `Перевірте позицію ${wrongCount} ${wrongCount === 1 ? 'елемента' : 'елементів'} за допомогою кнопок ↑ / ↓ або скористайтеся «💡 Підказка».`,
      });
      ctx.onStepWrong(`ordering:${wrongCount}`);
    }
  };

  return (
    <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[var(--color-primary-dark)] uppercase tracking-wide">
          🔢 Впорядкування послідовності
        </span>
        {!ctx.previewMode && (
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <ReadAloudBar
              sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
              text={[
                s.title,
                s.prompt,
                s.directionLabel ? `Напрямок: ${s.directionLabel}` : '',
                order.length > 0
                  ? `Елементи: ${order.map((item, idx) => `${idx + 1}. ${item}`).join('. ')}`
                  : '',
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

      {s.prompt && (
        <div className="text-[13px] font-semibold text-[var(--text-muted)]">
          <RichBlockText text={s.prompt} vars={ctx.resolvedVars} activeLens={ctx.activeLens} />
        </div>
      )}

      {s.directionLabel && (
        <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--primary-dark)]">
          Напрямок: {s.directionLabel}
        </div>
      )}

      <ol className="space-y-2" aria-label="Список кроків для впорядкування">
        {order.map((item, idx) => {
          const status = checkedMask ? checkedMask[idx] : null;
          return (
            <li
              key={`ord_${idx}_${item}`}
              className={`p-3 rounded-[var(--radius-sm)] border-2 flex flex-wrap items-center gap-2.5 sm:gap-3 transition-colors ${
                status === true
                  ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                  : status === false
                  ? 'bg-[var(--color-quiz-wrong-bg)] border-[var(--color-quiz-wrong-border)] text-[var(--color-danger-text)]'
                  : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
              }`}
            >
              <span className="w-7 h-7 flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-text)] font-mono text-xs font-extrabold shrink-0">
                {idx + 1}
              </span>
              <div className="flex-prose-safe text-xs sm:text-sm font-bold">
                <RichBlockText text={item} vars={ctx.resolvedVars} />
              </div>
              {!ctx.previewMode && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label={`Підняти елемент "${item}" вище`}
                    className="px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs font-extrabold disabled:opacity-40 cursor-pointer hover:border-[var(--accent)]"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={idx === order.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label={`Опустити елемент "${item}" нижче`}
                    className="px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs font-extrabold disabled:opacity-40 cursor-pointer hover:border-[var(--accent)]"
                  >
                    ↓
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {ctx.localFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={`status-panel ${ctx.localFeedback.isError ? 'status-panel--warning' : 'status-panel--success'}`}
        >
          {ctx.localFeedback.text}
        </div>
      )}

      {!ctx.previewMode && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setOrder(initialOrder);
              setCheckedMask(null);
              ctx.onSetStepFeedback(null);
            }}
            className="text-xs font-bold"
          >
            Перемішати знову
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleCheck}
            className="flex-1 text-xs font-bold py-2.5"
          >
            {ctx.isLast ? 'Перевірити та завершити 🎯' : 'Перевірити послідовність →'}
          </Button>
        </div>
      )}
    </div>
  );
};

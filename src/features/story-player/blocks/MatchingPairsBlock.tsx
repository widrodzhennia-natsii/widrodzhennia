import React, { useMemo, useState } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ReadAloudBar } from '../../../components/comfort/ReadAloudBar';
import { ResolvedBlockContext } from './blockProps';

interface MatchingPairsBlockProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

const PAIR_MARKERS = ['●', '▲', '■', '◆', '★', '✚', '◉', '▼'];

function deterministicShuffle<T>(items: T[], seedText: string): T[] {
  const arr = [...items];
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    hash = Math.imul(hash ^ (i + 31), 16777619);
    const j = Math.abs(hash) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const MatchingPairsBlock: React.FC<MatchingPairsBlockProps> = ({ step, ctx }) => {
  const s = step as any;
  const pairs: Array<{ id?: string; left: string; right: string }> = Array.isArray(s.pairs)
    ? s.pairs
    : [];
  const distractors: string[] = Array.isArray(s.distractorRight) ? s.distractorRight : [];

  const rightOptions = useMemo(() => {
    const allRights = [
      ...pairs.map((p) => p.right),
      ...distractors.filter(Boolean),
    ];
    const unique = Array.from(new Set(allRights));
    const shuffled = deterministicShuffle(unique, `${ctx.resetSignal}_${pairs.map((p) => p.left).join('|')}`);
    // Avoid trivial 1:1 order when possible
    if (
      shuffled.length > 1 &&
      pairs.every((p, idx) => shuffled[idx] === p.right)
    ) {
      [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    }
    return shuffled;
  }, [pairs, distractors, ctx.resetSignal]);

  const [selectedLeftIdx, setSelectedLeftIdx] = useState<number | null>(0);
  const [matchedMap, setMatchedMap] = useState<Record<number, string>>({});
  const [checkedWrongIndices, setCheckedWrongIndices] = useState<number[]>([]);

  const handleSelectRight = (rightText: string) => {
    if (ctx.previewMode) return;
    const targetLeft =
      selectedLeftIdx !== null
        ? selectedLeftIdx
        : pairs.findIndex((_, idx) => !matchedMap[idx]);
    if (targetLeft === -1) return;

    setMatchedMap((prev) => {
      const next = { ...prev };
      // Release right item if already used by another left item
      for (const [k, v] of Object.entries(next)) {
        if (v === rightText) delete next[Number(k)];
      }
      next[targetLeft] = rightText;
      return next;
    });
    setCheckedWrongIndices([]);
    ctx.onSetStepFeedback(null);

    const nextUnmatched = pairs.findIndex((_, idx) => idx !== targetLeft && !matchedMap[idx]);
    if (nextUnmatched !== -1) {
      setSelectedLeftIdx(nextUnmatched);
    }
  };

  const handleCheck = () => {
    if (ctx.previewMode) return;
    const wrongIndices: number[] = [];
    pairs.forEach((p, idx) => {
      if ((matchedMap[idx] || '').trim() !== p.right.trim()) {
        wrongIndices.push(idx);
      }
    });
    setCheckedWrongIndices(wrongIndices);

    if (wrongIndices.length === 0 && pairs.length > 0) {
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
        text: s.explanation || '✅ Усі відповідності встановлено бездоганно!',
      });
      ctx.onStepAdvance();
    } else {
      ctx.onPlayError();
      ctx.onSetStepFeedback({
        stepIndex: ctx.stepIndex,
        isError: true,
        text: `Перевірте ${wrongIndices.length} ${wrongIndices.length === 1 ? 'пару' : 'пари'} (позначені попередженням) або натисніть «💡 Підказка».`,
      });
      ctx.onStepWrong(`matching:${wrongIndices.length}`);
    }
  };

  return (
    <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[var(--color-primary-dark)] uppercase tracking-wide">
          🔗 Встановлення відповідностей (2-кроковий вибір)
        </span>
        {!ctx.previewMode && (
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <ReadAloudBar
              sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
              text={[
                s.title,
                s.prompt,
                pairs.length > 0
                  ? `Ліворуч: ${pairs.map((p, i) => `${i + 1}. ${p.left}`).join('; ')}`
                  : '',
                rightOptions.length > 0
                  ? `Праворуч: ${rightOptions.join('; ')}`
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

      <div className="combined-block-grid gap-3">
        <div className="space-y-2" role="group" aria-label="Поняття або умови (ліва колонка)">
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
            1. Оберіть елемент ліворуч
          </div>
          {pairs.map((p, idx) => {
            const marker = PAIR_MARKERS[idx % PAIR_MARKERS.length];
            const isSelected = selectedLeftIdx === idx;
            const assignedRight = matchedMap[idx];
            const isWrong = checkedWrongIndices.includes(idx);

            return (
              <button
                key={p.id || `l_${idx}`}
                type="button"
                disabled={ctx.previewMode}
                onClick={() => {
                  setSelectedLeftIdx(idx);
                  setCheckedWrongIndices([]);
                }}
                aria-pressed={isSelected}
                className={`w-full p-3 text-left rounded-[var(--radius-sm)] border-2 text-xs font-bold transition-colors cursor-pointer space-y-1 ${
                  isWrong
                    ? 'bg-[var(--color-quiz-wrong-bg)] border-[var(--color-quiz-wrong-border)] text-[var(--color-danger-text)]'
                    : isSelected
                    ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                    : assignedRight
                    ? 'bg-[var(--surface-alt)] border-[var(--border-hover)] text-[var(--text)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                }`}
              >
                <div className="flex items-start gap-2">
                  <span className="font-mono text-[var(--primary-dark)] shrink-0">
                    {marker} {idx + 1}.
                  </span>
                  <div className="flex-1 min-w-0">
                    <RichBlockText text={p.left} vars={ctx.resolvedVars} />
                  </div>
                </div>
                {assignedRight && (
                  <div className="pl-6 text-[11px] font-semibold text-[var(--primary-dark)]">
                    ↔ {assignedRight}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-2" role="group" aria-label="Відповідники (права колонка)">
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
            2. З’єднайте з парою праворуч
          </div>
          {rightOptions.map((rightText, rIdx) => {
            const matchedLeftIdx = Object.entries(matchedMap).find(
              ([, val]) => val === rightText
            )?.[0];
            const pairNumber = matchedLeftIdx !== undefined ? Number(matchedLeftIdx) : null;
            const marker = pairNumber !== null ? PAIR_MARKERS[pairNumber % PAIR_MARKERS.length] : null;

            return (
              <button
                key={`r_${rIdx}_${rightText}`}
                type="button"
                disabled={ctx.previewMode}
                onClick={() => handleSelectRight(rightText)}
                className={`w-full p-3 text-left rounded-[var(--radius-sm)] border-2 text-xs font-bold transition-colors cursor-pointer flex items-start gap-2 ${
                  pairNumber !== null
                    ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                }`}
              >
                <span className="font-mono shrink-0 text-[var(--primary-dark)]">
                  {pairNumber !== null ? `${marker} #${pairNumber + 1}` : '○'}
                </span>
                <div className="flex-1 min-w-0">
                  <RichBlockText text={rightText} vars={ctx.resolvedVars} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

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
              setMatchedMap({});
              setCheckedWrongIndices([]);
              setSelectedLeftIdx(0);
              ctx.onSetStepFeedback(null);
            }}
            className="text-xs font-bold"
          >
            Скинути пари
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={Object.keys(matchedMap).length < pairs.length}
            onClick={handleCheck}
            className="flex-1 text-xs font-bold py-2.5"
          >
            {ctx.isLast ? 'Перевірити та завершити 🎯' : 'Перевірити відповідність →'}
          </Button>
        </div>
      )}
    </div>
  );
};

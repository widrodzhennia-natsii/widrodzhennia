import React, { useEffect, useMemo, useState } from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { ReadAloudBar } from '../../../components/comfort/ReadAloudBar';
import { ResolvedBlockContext } from './blockProps';
import { normalizeMathExpressionDecimals } from '../../../core/math/decimalNormalization';
import { areMathAnswersEquivalent, splitAnswerAlternatives } from '../../../core/math/mathEquivalence';

interface ClozeFillBlockProps {
  step: StoryBlock;
  ctx: ResolvedBlockContext;
}

type ClozeSegment =
  | { kind: 'text'; value: string }
  | { kind: 'gap'; gapIndex: number; expectedRaw: string };

function parseClozeTemplate(template: string): {
  segments: ClozeSegment[];
  expectedGaps: string[];
} {
  const segments: ClozeSegment[] = [];
  const expectedGaps: string[] = [];
  const regex = /\[\[gap:([^\]]+)\]\]/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(template)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ kind: 'text', value: template.slice(lastIdx, match.index) });
    }
    const rawExpected = match[1].trim();
    segments.push({ kind: 'gap', gapIndex: expectedGaps.length, expectedRaw: rawExpected });
    expectedGaps.push(rawExpected);
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < template.length) {
    segments.push({ kind: 'text', value: template.slice(lastIdx) });
  }

  return { segments, expectedGaps };
}

function deterministicShuffle(items: string[], seedText: string): string[] {
  const arr = [...items];
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    hash = Math.imul(hash ^ (i + 17), 16777619);
    const j = Math.abs(hash) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function matchesGapAnswer(actual: string, expectedRaw: string): boolean {
  const normActual = normalizeMathExpressionDecimals(actual).trim().toLowerCase();
  if (!normActual) return false;
  const alternatives = splitAnswerAlternatives(expectedRaw);
  return alternatives.some(
    (alt) =>
      normActual === normalizeMathExpressionDecimals(alt).trim().toLowerCase() ||
      areMathAnswersEquivalent(actual, alt)
  );
}

export const ClozeFillBlock: React.FC<ClozeFillBlockProps> = ({ step, ctx }) => {
  const s = step as any;
  const templateText = String(s.templateText || '');
  const { segments, expectedGaps } = useMemo(
    () => parseClozeTemplate(templateText),
    [templateText]
  );

  const [answers, setAnswers] = useState<string[]>(() => expectedGaps.map(() => ''));
  const [activeGapIdx, setActiveGapIdx] = useState<number>(0);
  const [checkedResults, setCheckedResults] = useState<boolean[] | null>(null);

  useEffect(() => {
    setAnswers(expectedGaps.map(() => ''));
    setActiveGapIdx(0);
    setCheckedResults(null);
  }, [ctx.resetSignal, expectedGaps.length]);

  const bankChips = useMemo(() => {
    if (s.inputMode === 'typing') return [];
    const expectedList = expectedGaps.map((g) => g.split('|')[0].trim()).filter(Boolean);
    const expectedNormSet = new Set(expectedList.map((w) => w.toLowerCase()));
    const maxExtra =
      typeof ctx.maxBankDistractors === 'number' ? Math.max(1, ctx.maxBankDistractors) : 4;
    const customBank: string[] = Array.isArray(s.wordBank) ? s.wordBank : [];
    const rawDistractors: string[] = Array.isArray(s.distractors) ? s.distractors : [];

    const sourceWords =
      customBank.length > 0 ? [...customBank, ...rawDistractors] : [...expectedList, ...rawDistractors];
    const extras = sourceWords
      .filter((w) => Boolean(w) && !expectedNormSet.has(String(w).trim().toLowerCase()))
      .slice(0, maxExtra);

    const unique = Array.from(new Set([...expectedList, ...extras].filter(Boolean)));
    return deterministicShuffle(unique, `${ctx.resetSignal}_${templateText}`);
  }, [
    s.inputMode,
    s.wordBank,
    s.distractors,
    expectedGaps,
    ctx.maxBankDistractors,
    ctx.resetSignal,
    templateText,
  ]);

  const handleGapChange = (idx: number, val: string) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[idx] = val;
      return next;
    });
    setCheckedResults(null);
    ctx.onSetStepFeedback(null);
  };

  const handleChipClick = (chip: string) => {
    if (ctx.previewMode || expectedGaps.length === 0) return;
    const targetIdx =
      activeGapIdx >= 0 && activeGapIdx < expectedGaps.length
        ? activeGapIdx
        : answers.findIndex((a) => !a.trim());
    const safeIdx = targetIdx === -1 ? 0 : targetIdx;
    handleGapChange(safeIdx, chip);
    // Advance focus target to next empty gap automatically
    const nextEmpty = answers.findIndex((a, idx) => idx !== safeIdx && !a.trim());
    if (nextEmpty !== -1) setActiveGapIdx(nextEmpty);
  };

  const handleCheck = () => {
    if (ctx.previewMode) return;
    const results = expectedGaps.map((exp, idx) => matchesGapAnswer(answers[idx] || '', exp));
    setCheckedResults(results);
    const allCorrect = results.length > 0 && results.every(Boolean);

    if (allCorrect) {
      ctx.onPlaySuccess();
      ctx.onCorrectAttempt(ctx.blockId);
      ctx.onAddResilienceXp(25);
      ctx.onAddTraitPoints('linguistic', 16);
      ctx.onCompleteTask(
        ctx.blockId,
        s.reward || { wood: 25, stone: 10, energy: 15 },
        s.title || s.prompt,
        { variantNonce: ctx.variantNonce, hasVars: ctx.hasBlockVars }
      );
      ctx.onSetStepFeedback({
        stepIndex: ctx.stepIndex,
        isError: false,
        text: s.explanation || '✅ Усі пропуски заповнено точно!',
      });
      ctx.onStepAdvance();
    } else {
      ctx.onPlayError();
      const wrongCount = results.filter((r) => !r).length;
      ctx.onSetStepFeedback({
        stepIndex: ctx.stepIndex,
        isError: true,
        text: `Потребує уточнення: ${wrongCount} ${wrongCount === 1 ? 'пропуск' : 'пропусків'}. Перегляньте контекст або скористайтеся «💡 Підказка».`,
      });
      ctx.onStepWrong(`cloze:${answers.join('|')}`);
    }
  };

  return (
    <div className="p-5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[var(--color-primary-dark)] uppercase tracking-wide">
          🧩 Заповнення пропусків у контексті
        </span>
        {!ctx.previewMode && (
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <ReadAloudBar
              sourceId={`${ctx.questId}_step_${ctx.stepIndex}_${ctx.blockId}`}
              text={[
                s.title,
                s.prompt,
                templateText,
                bankChips.length > 0 ? `Варіанти слів: ${bankChips.join(', ')}` : '',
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
                🔄 Інший варіант
              </Button>
            )}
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

      <div className="reading-focus-item p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[15px] leading-loose text-[var(--text)]">
        {segments.map((seg, sIdx) => {
          if (seg.kind === 'text') {
            return (
              <span key={`seg_${sIdx}`} className="whitespace-pre-wrap">
                {seg.value}
              </span>
            );
          }
          const gIdx = seg.gapIndex;
          const val = answers[gIdx] || '';
          const status = checkedResults ? checkedResults[gIdx] : null;
          const isActive = activeGapIdx === gIdx;

          if (s.inputMode === 'bank' && bankChips.length > 0) {
            return (
              <button
                key={`gap_${gIdx}`}
                type="button"
                disabled={ctx.previewMode}
                onClick={() => {
                  if (val) {
                    handleGapChange(gIdx, '');
                  }
                  setActiveGapIdx(gIdx);
                }}
                aria-label={`Пропуск ${gIdx + 1}: ${val || 'порожньо'}. Натисніть, щоб вибрати або очистити`}
                className={`inline-flex items-center justify-center min-w-[92px] px-2.5 py-0.5 mx-1 rounded-[var(--radius-sm)] border-2 text-sm font-extrabold transition-colors cursor-pointer ${
                  status === true
                    ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                    : status === false
                    ? 'bg-[var(--color-quiz-wrong-bg)] border-[var(--color-quiz-wrong-border)] text-[var(--color-danger-text)]'
                    : isActive
                    ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                    : 'bg-[var(--surface)] border-[var(--border-hover)] text-[var(--text)]'
                }`}
              >
                {val || `[ ${gIdx + 1} ]`}
              </button>
            );
          }

          return (
            <input
              key={`gap_${gIdx}`}
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={val}
              disabled={ctx.previewMode}
              onFocus={() => setActiveGapIdx(gIdx)}
              onChange={(e) => handleGapChange(gIdx, e.target.value)}
              aria-label={`Пропуск ${gIdx + 1}`}
              placeholder={`#${gIdx + 1}`}
              className={`inline-block w-32 sm:w-40 px-2.5 py-0.5 mx-1 rounded-[var(--radius-sm)] border-2 text-sm font-mono font-bold transition-colors ${
                status === true
                  ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                  : status === false
                  ? 'bg-[var(--color-quiz-wrong-bg)] border-[var(--color-quiz-wrong-border)] text-[var(--color-danger-text)]'
                  : isActive
                  ? 'bg-[var(--surface)] border-[var(--accent)] text-[var(--text)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
              }`}
            />
          );
        })}
      </div>

      {s.codeSnippet && (
        <div className="code-block-wrapper">
          <div className="code-block-header">
            <span>{s.codeLanguage ? String(s.codeLanguage).toUpperCase() : 'КОД'}</span>
          </div>
          <pre className="code-block-pre">
            <code>{s.codeSnippet}</code>
          </pre>
        </div>
      )}

      {bankChips.length > 0 && !ctx.previewMode && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
            Банк слів / виразів (оберіть для активного пропуску #{activeGapIdx + 1}):
          </div>
          <div className="flex flex-wrap gap-2">
            {bankChips.map((chip) => {
              const isUsed = answers.some((a) => a.trim().toLowerCase() === chip.toLowerCase());
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  className={`px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-extrabold transition-colors cursor-pointer ${
                    isUsed
                      ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                      : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>
      )}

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
              setAnswers(expectedGaps.map(() => ''));
              setCheckedResults(null);
              setActiveGapIdx(0);
              ctx.onSetStepFeedback(null);
            }}
            className="text-xs font-bold"
          >
            Очистити
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleCheck}
            className="flex-1 text-xs font-bold py-2.5"
          >
            {ctx.isLast ? 'Перевірити та завершити 🎯' : 'Перевірити пропуски →'}
          </Button>
        </div>
      )}
    </div>
  );
};

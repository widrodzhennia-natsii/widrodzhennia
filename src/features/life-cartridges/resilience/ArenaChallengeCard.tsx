import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import type { ArenaSubStep, LifeCaseItem } from '../../../core/contracts/developmental.schema';
import { useComfortStore } from '../../../core/state/useComfortStore';
import { ArenaEngineDrillHost } from './ArenaEngineDrillHost';
import {
  evaluateArenaNumericAnswer,
  getArenaKindLabel,
  parseArenaNumericInput,
  resolveArenaItemKind,
} from './arenaRoundPlanner';
import type {
  ArenaDifficultyTier,
  ArenaResolvedCardPalette,
  ArenaRoundOutcome,
} from './resilienceArena.types';

interface ArenaChallengeCardProps {
  caseItem: LifeCaseItem;
  palette: ArenaResolvedCardPalette;
  roundLabel?: string;
  chosenChoiceIdx?: number;
  isSolvedExternal?: boolean;
  onChoiceAnswer: (optionIdx: number) => void;
  onTrapDetected?: (hint: string) => void;
  onRoundResolved?: (outcome: ArenaRoundOutcome) => void;
  onAdvanceRound?: () => void;
  nextRoundLabel?: string;
}

export const ArenaChallengeCard: React.FC<ArenaChallengeCardProps> = ({
  caseItem,
  palette,
  roundLabel,
  chosenChoiceIdx,
  isSolvedExternal = false,
  onChoiceAnswer,
  onTrapDetected,
  onRoundResolved,
  onAdvanceRound,
  nextRoundLabel = 'Наступний раунд →',
}) => {
  const kind = resolveArenaItemKind(caseItem);
  const difficultyTier: ArenaDifficultyTier =
    caseItem.difficultyTier === 'resilience_arena' ? 'resilience_arena' : 'adaptive';

  const [numericInput, setNumericInput] = useState('');
  const [numericStatus, setNumericStatus] = useState<'idle' | 'correct' | 'trap' | 'incorrect'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [hitTrap, setHitTrap] = useState(false);

  const [activeSubStepIdx, setActiveSubStepIdx] = useState(0);
  const [subChoiceIdx, setSubChoiceIdx] = useState<number | null>(null);
  const [subNumericInput, setSubNumericInput] = useState('');
  const [subStepFeedback, setSubStepFeedback] = useState<{
    tone: 'ok' | 'trap' | 'warn';
    text: string;
  } | null>(null);
  const [multiStepDone, setMultiStepDone] = useState(false);

  const [engineSolved, setEngineSolved] = useState(false);
  const [engineHint, setEngineHint] = useState<string | null>(null);
  const [resolvedSent, setResolvedSent] = useState(false);
  const keypadMode = useComfortStore((s) => s.keypadMode);
  const [keypadExpanded, setKeypadExpanded] = useState(false);
  const showKeypadToggle = keypadMode === 'auto';
  const isKeypadVisible =
    keypadMode === 'always_internal' || (keypadMode === 'auto' && keypadExpanded);

  const renderInlineKeypad = (
    onKey: (key: string) => void,
    onBackspace: () => void,
    onSubmit: () => void
  ) => (
    <div
      role="group"
      aria-label="Екранна числова клавіатура"
      className="grid grid-cols-6 sm:grid-cols-6 gap-1.5 max-w-[320px] pt-1"
    >
      {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', ',', '-'].map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onKey(k)}
          className="px-2 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs font-mono font-bold text-[var(--text)] cursor-pointer hover:border-[var(--accent)]"
        >
          {k}
        </button>
      ))}
      <button
        type="button"
        onClick={onBackspace}
        aria-label="Стерти останній символ"
        className="col-span-2 px-2 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)] cursor-pointer"
      >
        ⌫ Стерти
      </button>
      <button
        type="button"
        onClick={onSubmit}
        className="col-span-4 px-2 py-1.5 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--hl-bg)] text-xs font-extrabold text-[var(--hl-text)] cursor-pointer"
      >
        ↵ Перевірити
      </button>
    </div>
  );

  const isChoiceRight = kind === 'choice' && chosenChoiceIdx === caseItem.correctIdx;
  const isCompleted =
    isSolvedExternal ||
    (kind === 'choice' && isChoiceRight) ||
    (kind === 'numeric_input' && numericStatus === 'correct') ||
    (kind === 'multi_step' && multiStepDone) ||
    (kind === 'engine_drill' && engineSolved);

  const emitResolvedOnce = (finalAttempts: number, didHitTrap: boolean) => {
    if (resolvedSent) return;
    setResolvedSent(true);
    onRoundResolved?.({
      caseId: caseItem.id,
      title: caseItem.title,
      kind,
      difficultyTier,
      solvedCleanly: finalAttempts <= 1 && !didHitTrap,
      hitTrap: didHitTrap,
      attempts: finalAttempts,
      paletteTone: palette.tone,
    });
  };

  const handleCheckNumeric = () => {
    const parsed = parseArenaNumericInput(numericInput);
    if (parsed === null || typeof caseItem.expectedNumber !== 'number') {
      setNumericStatus('incorrect');
      return;
    }
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    const verdict = evaluateArenaNumericAnswer({
      value: parsed,
      expected: caseItem.expectedNumber,
      tolerance: caseItem.tolerance,
      trapValues: caseItem.trapValues,
    });
    setNumericStatus(verdict);

    if (verdict === 'trap') {
      setHitTrap(true);
      onTrapDetected?.(
        caseItem.trapHint || 'Схоже на типову відповідь-пастку — перечитайте умову спокійно.'
      );
      return;
    }
    if (verdict === 'correct') {
      emitResolvedOnce(nextAttempts, hitTrap);
    }
  };

  const handleChoiceSelect = (optIdx: number) => {
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    onChoiceAnswer(optIdx);
    if (optIdx === caseItem.correctIdx) {
      emitResolvedOnce(nextAttempts, hitTrap);
    } else if (nextAttempts >= 2) {
      setHitTrap(true);
      onTrapDetected?.('Зробіть коротку паузу і ще раз перевірте, що саме питається в умові.');
    }
  };

  const steps: ArenaSubStep[] = Array.isArray(caseItem.steps) ? caseItem.steps : [];
  const activeStep = steps[activeSubStepIdx];

  const advanceSubStep = (nextAttempts: number, didHitTrap: boolean) => {
    if (activeSubStepIdx + 1 < steps.length) {
      setActiveSubStepIdx((i) => i + 1);
      setSubChoiceIdx(null);
      setSubNumericInput('');
      setSubStepFeedback({ tone: 'ok', text: '✓ Крок зараховано! Переходимо до наступного.' });
    } else {
      setMultiStepDone(true);
      setSubStepFeedback({ tone: 'ok', text: '✓ Усі кроки розібрано точно!' });
      emitResolvedOnce(nextAttempts, didHitTrap);
    }
  };

  const handleCheckSubNumeric = () => {
    if (!activeStep || typeof activeStep.expectedNumber !== 'number') return;
    const parsed = parseArenaNumericInput(subNumericInput);
    if (parsed === null) {
      setSubStepFeedback({ tone: 'warn', text: 'Введіть число (наприклад, 120 або 12,5).' });
      return;
    }
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    const verdict = evaluateArenaNumericAnswer({
      value: parsed,
      expected: activeStep.expectedNumber,
      tolerance: activeStep.tolerance,
      trapValues: activeStep.trapValues,
    });
    if (verdict === 'correct') {
      advanceSubStep(nextAttempts, hitTrap);
      return;
    }
    if (verdict === 'trap') {
      setHitTrap(true);
      const hint =
        activeStep.trapHint ||
        activeStep.tip ||
        'Увага: схоже на типову пастку. Перевірте проміжне число.';
      setSubStepFeedback({ tone: 'trap', text: hint });
      onTrapDetected?.(hint);
      return;
    }
    setSubStepFeedback({
      tone: 'warn',
      text: activeStep.tip || 'Ще не точно — спробуйте ще раз без поспіху.',
    });
  };

  const handleSelectSubChoice = (optIdx: number) => {
    if (!activeStep) return;
    setSubChoiceIdx(optIdx);
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    if (optIdx === (activeStep.correctIdx ?? 0)) {
      advanceSubStep(nextAttempts, hitTrap);
    } else {
      setSubStepFeedback({
        tone: 'warn',
        text: activeStep.tip || 'Спробуйте інший варіант, уважно перечитавши крок.',
      });
    }
  };

  return (
    <div
      className="arena-card p-3.5 rounded-[var(--radius-md)] space-y-3"
      {...palette.dataAttributes}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5 flex-prose-safe">
          {roundLabel && (
            <div className="text-[11px] font-mono font-bold text-[var(--text-muted)]">
              {roundLabel}
            </div>
          )}
          <span className="text-sm font-extrabold text-[var(--primary-dark)] block">
            {caseItem.title}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="arena-card-badge px-2 py-0.5 rounded-[var(--radius-sm)] border text-[11px] font-bold">
            {palette.shapeMarker} {palette.badgeText}
          </span>
          <span className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[10px] font-bold text-[var(--text)]">
            {getArenaKindLabel(kind)}
          </span>
          <span className="text-[11px] font-mono font-bold text-[var(--text-muted)]">
            {difficultyTier === 'resilience_arena' ? 'Рівень: Арена' : 'Рівень: Адаптивний'}
          </span>
          {palette.deemphasisToDualCoding && (
            <span className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[10px] font-bold text-[var(--text-muted)]">
              Подвійне кодування
            </span>
          )}
        </div>
      </div>

      <p className="text-xs font-semibold text-[var(--text)] leading-relaxed">
        {caseItem.prompt}
      </p>

      {kind === 'choice' && (
        <div className="grid sm:grid-cols-3 gap-2">
          {caseItem.options.map((opt, optIdx) => (
            <button
              key={optIdx}
              type="button"
              onClick={() => handleChoiceSelect(optIdx)}
              className="p-2.5 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer transition-colors"
              style={{
                borderColor:
                  chosenChoiceIdx === optIdx
                    ? optIdx === caseItem.correctIdx
                      ? 'var(--ok-border)'
                      : 'var(--err-border)'
                    : 'var(--border)',
                backgroundColor:
                  chosenChoiceIdx === optIdx
                    ? optIdx === caseItem.correctIdx
                      ? 'var(--ok-bg)'
                      : 'var(--err-bg)'
                    : 'var(--surface-alt)',
                color:
                  chosenChoiceIdx === optIdx
                    ? optIdx === caseItem.correctIdx
                      ? 'var(--ok-text)'
                      : 'var(--err-text)'
                    : 'var(--text)',
              }}
            >
              {opt}
            </button>
          ))}
        </div>
      )}

      {kind === 'numeric_input' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={numericInput}
              disabled={isCompleted}
              onChange={(e) => {
                setNumericInput(e.target.value);
                if (numericStatus !== 'idle' && numericStatus !== 'correct') {
                  setNumericStatus('idle');
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isCompleted) {
                  e.preventDefault();
                  handleCheckNumeric();
                }
              }}
              placeholder="Введіть число..."
              aria-label={`Числова відповідь для: ${caseItem.title}`}
              className="flex-1 min-w-[140px] max-w-[240px] px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-sm font-mono font-bold text-[var(--text)]"
            />
            {caseItem.unit && (
              <span className="text-xs font-bold text-[var(--text-muted)]">{caseItem.unit}</span>
            )}
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={isCompleted}
              onClick={handleCheckNumeric}
            >
              Перевірити відповідь
            </Button>
            {showKeypadToggle && !isCompleted && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-pressed={keypadExpanded}
                onClick={() => setKeypadExpanded((v) => !v)}
              >
                ⌨️ Клавіатура
              </Button>
            )}
          </div>

          {!isCompleted && isKeypadVisible &&
            renderInlineKeypad(
              (k) => {
                setNumericInput((prev) => `${prev}${k}`);
                if (numericStatus !== 'idle' && numericStatus !== 'correct') {
                  setNumericStatus('idle');
                }
              },
              () => setNumericInput((prev) => prev.slice(0, -1)),
              handleCheckNumeric
            )}

          {numericStatus === 'trap' && (
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-xs font-semibold leading-relaxed">
              ⚠️{' '}
              {caseItem.trapHint ||
                'Це типова імпульсивна відповідь-пастка. Перечитайте ключову умову задачі!'}
            </div>
          )}
          {numericStatus === 'incorrect' && (
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--err-border)] bg-[var(--err-bg)] text-[var(--err-text)] text-xs font-semibold">
              Поки що неточно. Перевірте обчислення ще раз без поспіху.
            </div>
          )}
        </div>
      )}

      {kind === 'multi_step' && steps.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Прогрес кроків задачі">
            {steps.map((_, idx) => {
              const done = multiStepDone || idx < activeSubStepIdx;
              const active = !multiStepDone && idx === activeSubStepIdx;
              return (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-[var(--radius-sm)] border text-[11px] font-mono font-bold"
                  style={{
                    borderColor: done
                      ? 'var(--ok-border)'
                      : active
                      ? 'var(--accent)'
                      : 'var(--border)',
                    backgroundColor: done
                      ? 'var(--ok-bg)'
                      : active
                      ? 'var(--hl-bg)'
                      : 'var(--surface)',
                    color: done
                      ? 'var(--ok-text)'
                      : active
                      ? 'var(--hl-text)'
                      : 'var(--text-muted)',
                  }}
                >
                  {done ? `✓ ${idx + 1}` : `${idx + 1}`}
                </span>
              );
            })}
            <span className="text-[11px] font-bold text-[var(--text-muted)]">
              Крок {multiStepDone ? steps.length : activeSubStepIdx + 1} із {steps.length}
            </span>
          </div>

          {!multiStepDone && activeStep && (
            <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
              <p className="text-xs font-bold text-[var(--text)] leading-relaxed">
                {activeStep.prompt}
              </p>

              {activeStep.kind === 'numeric' ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={subNumericInput}
                      onChange={(e) => setSubNumericInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCheckSubNumeric();
                        }
                      }}
                      placeholder="Число..."
                      aria-label={activeStep.prompt}
                      className="flex-1 min-w-[120px] max-w-[200px] px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-mono font-bold text-[var(--text)]"
                    />
                    {activeStep.unit && (
                      <span className="text-xs font-bold text-[var(--text-muted)]">
                        {activeStep.unit}
                      </span>
                    )}
                    <Button type="button" size="sm" variant="primary" onClick={handleCheckSubNumeric}>
                      Перевірити крок
                    </Button>
                    {showKeypadToggle && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-pressed={keypadExpanded}
                        onClick={() => setKeypadExpanded((v) => !v)}
                      >
                        ⌨️ Клавіатура
                      </Button>
                    )}
                  </div>
                  {isKeypadVisible &&
                    renderInlineKeypad(
                      (k) => setSubNumericInput((prev) => `${prev}${k}`),
                      () => setSubNumericInput((prev) => prev.slice(0, -1)),
                      handleCheckSubNumeric
                    )}
                </div>
              ) : (
                <div className="grid sm:grid-cols-3 gap-2">
                  {(activeStep.options || []).map((opt, optIdx) => (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleSelectSubChoice(optIdx)}
                      className="p-2 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer transition-colors"
                      style={{
                        borderColor:
                          subChoiceIdx === optIdx ? 'var(--accent)' : 'var(--border)',
                        backgroundColor:
                          subChoiceIdx === optIdx ? 'var(--hl-bg)' : 'var(--surface-alt)',
                        color: 'var(--text)',
                      }}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {subStepFeedback && (
            <div
              className="p-2.5 rounded-[var(--radius-sm)] border text-xs font-medium leading-relaxed"
              style={{
                borderColor:
                  subStepFeedback.tone === 'ok'
                    ? 'var(--ok-border)'
                    : subStepFeedback.tone === 'trap'
                    ? 'var(--hl-border)'
                    : 'var(--err-border)',
                backgroundColor:
                  subStepFeedback.tone === 'ok'
                    ? 'var(--ok-bg)'
                    : subStepFeedback.tone === 'trap'
                    ? 'var(--hl-bg)'
                    : 'var(--err-bg)',
                color:
                  subStepFeedback.tone === 'ok'
                    ? 'var(--ok-text)'
                    : subStepFeedback.tone === 'trap'
                    ? 'var(--hl-text)'
                    : 'var(--err-text)',
              }}
            >
              {subStepFeedback.text}
            </div>
          )}
        </div>
      )}

      {kind === 'engine_drill' && caseItem.engineId && (
        <div className="space-y-2">
          <ArenaEngineDrillHost
            engineId={caseItem.engineId}
            engineConfig={caseItem.engineConfig}
            instruction={caseItem.instruction}
            onSolved={() => {
              const nextAttempts = Math.max(1, attempts + (engineSolved ? 0 : 1));
              setAttempts(nextAttempts);
              setEngineSolved(true);
              setEngineHint(null);
              emitResolvedOnce(nextAttempts, hitTrap);
            }}
            onWrongAttempt={(hint) => {
              const nextAttempts = attempts + 1;
              setAttempts(nextAttempts);
              const msg = hint || 'Перевірте параметри в інтерактивному модулі ще раз.';
              setEngineHint(msg);
              if (nextAttempts >= 2) {
                setHitTrap(true);
                onTrapDetected?.(msg);
              }
            }}
          />
          {engineHint && !engineSolved && (
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-xs font-medium">
              {engineHint}
            </div>
          )}
        </div>
      )}

      {(isCompleted || (kind === 'choice' && chosenChoiceIdx !== undefined)) && (
        <div
          className={`p-2.5 rounded-[var(--radius-sm)] border text-xs font-medium leading-relaxed ${
            isCompleted
              ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
              : 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
          }`}
        >
          {caseItem.explanation}
        </div>
      )}

      {isCompleted && onAdvanceRound && (
        <div className="flex justify-end pt-1">
          <Button type="button" size="sm" variant="primary" onClick={onAdvanceRound}>
            {nextRoundLabel}
          </Button>
        </div>
      )}
    </div>
  );
};

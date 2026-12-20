import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { RichBlockText } from '../../../components/ui/RichBlockText';
import { MathExpressionInput } from '../../../components/learning/MathExpressionInput';
import { looksLikeNumericOrMathAnswer } from '../../../components/learning/mathKeypadLogic';
import {
  MicroFeedCheckAttemptDetails,
  MicroFrame,
  MicroRecordedAction,
} from '../../../core/contracts/microFeed.contract';
import { useSessionStore } from '../../../core/state/useSessionStore';
import { normalizeMathExpressionDecimals } from '../../../core/math/decimalNormalization';
import { areMathAnswersEquivalent } from '../../../core/math/mathEquivalence';
import { TouchMicroFrameBody } from './TouchMicroFrameBody';

interface InteractiveTaskFrameBodyProps {
  frame: MicroFrame;
  onInteract: () => void;
  onCheckResult: (
    frame: MicroFrame,
    passed: boolean,
    firstTry: boolean,
    details?: MicroFeedCheckAttemptDetails
  ) => void;
  onRecordAction?: (
    frame: MicroFrame,
    action: Omit<MicroRecordedAction, 'offsetMs'>
  ) => void;
  onRegenerateFrame?: (frame: MicroFrame) => void;
  onJumpToLesson: (frame: MicroFrame) => void;
}

function normalizeTextAnswer(val: string): string {
  return normalizeMathExpressionDecimals(val)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function isClozeAnswerCorrect(actual: string, expected: string): boolean {
  const normA = normalizeTextAnswer(actual);
  const normB = normalizeTextAnswer(expected);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  return areMathAnswersEquivalent(actual, expected);
}

export const InteractiveTaskFrameBody: React.FC<InteractiveTaskFrameBodyProps> = ({
  frame,
  onInteract,
  onCheckResult,
  onRecordAction,
  onRegenerateFrame,
  onJumpToLesson,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [clozeInput, setClozeInput] = useState('');
  const [clozeSubmitted, setClozeSubmitted] = useState(false);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const openSimulatorLab = useSessionStore((s) => s.openSimulatorLab);

  if (frame.interaction.kind === 'quick_check') {
    const qc = frame.interaction;
    const isAnswered = selectedIdx !== null;
    const isCorrect = selectedIdx === qc.correctIndex;
    const trap =
      isAnswered && !isCorrect
        ? qc.diagnosticTraps?.find((t) => t.optionIndex === selectedIdx)
        : undefined;

    return (
      <div className="space-y-2 sm:space-y-2.5 min-w-0 max-w-full">
        <div className="text-[15px] sm:text-base font-bold leading-snug sm:leading-relaxed text-[var(--text)]">
          <RichBlockText text={qc.question} interactiveWidgets={true} />
        </div>

        <div className="flex flex-col gap-1.5 sm:gap-2 min-w-0 max-w-full">
          {qc.options.map((opt, idx) => {
            const isPicked = selectedIdx === idx;
            const variant = isPicked
              ? idx === qc.correctIndex
                ? 'primary'
                : 'accent'
              : 'outline';
            return (
              <Button
                key={idx}
                type="button"
                variant={variant}
                onClick={() => {
                  onInteract();
                  const nextAttempts = attemptsCount + 1;
                  setAttemptsCount(nextAttempts);
                  setSelectedIdx(idx);
                  const passed = idx === qc.correctIndex;
                  onCheckResult(frame, passed, nextAttempts === 1, {
                    selectedOptionIndex: idx,
                    submittedRaw: opt,
                    expectedAnswer: qc.options[qc.correctIndex],
                  });
                  onRecordAction?.(frame, {
                    actionType: 'quiz_pick',
                    label: `Обрано варіант ${idx + 1}: ${opt.slice(0, 36)}`,
                    value: idx,
                    passed,
                  });
                }}
                className="min-h-[40px] sm:min-h-[44px] items-start justify-start text-left text-[15px] leading-snug px-3 py-2"
              >
                <span className="font-extrabold mr-2 shrink-0">{idx + 1}.</span>
                <RichBlockText
                  text={opt}
                  className="flex-1 min-w-0 !space-y-0 [&>div]:!space-y-0"
                />
              </Button>
            );
          })}
        </div>

        {isAnswered && (
          <div
            role="status"
            aria-live="polite"
            className={`status-panel text-[15px] leading-snug ${
              isCorrect ? 'status-panel--success' : 'status-panel--warning'
            }`}
          >
            <div className="font-extrabold mb-1">
              {isCorrect ? '✓ Правильно!' : '◐ Перевірмо логіку:'}
            </div>
            <RichBlockText text={trap?.feedback || qc.explanation} interactiveWidgets={true} />
          </div>
        )}

        {qc.hasVarRegen && onRegenerateFrame && (
          <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedIdx(null);
                setAttemptsCount(0);
                onRegenerateFrame(frame);
              }}
            >
              🔄 Свіжі числа
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (frame.interaction.kind === 'micro_cloze_input') {
    const cloze = frame.interaction;
    const isCorrect = clozeSubmitted && isClozeAnswerCorrect(clozeInput, cloze.expectedAnswer);

    return (
      <div className="space-y-2 sm:space-y-2.5 min-w-0 max-w-full">
        <div className="text-[15px] sm:text-base font-bold leading-snug sm:leading-relaxed text-[var(--text)]">
          <RichBlockText text={cloze.templateText} interactiveWidgets={true} />
        </div>

        {cloze.chips.length > 0 && (
          <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
            {cloze.chips.map((chip) => (
              <Button
                key={chip}
                type="button"
                variant={
                  normalizeTextAnswer(clozeInput) === normalizeTextAnswer(chip)
                    ? 'primary'
                    : 'outline'
                }
                onClick={() => {
                  onInteract();
                  const nextAttempts = attemptsCount + 1;
                  setAttemptsCount(nextAttempts);
                  setClozeInput(chip);
                  setClozeSubmitted(true);
                  const ok = isClozeAnswerCorrect(chip, cloze.expectedAnswer);
                  onCheckResult(frame, ok, nextAttempts === 1, {
                    submittedRaw: chip,
                    expectedAnswer: cloze.expectedAnswer,
                  });
                  onRecordAction?.(frame, {
                    actionType: 'cloze_submit',
                    label: `Вставлено: ${chip}`,
                    value: chip,
                    passed: ok,
                  });
                }}
                className="min-h-[44px] text-[15px] font-bold"
              >
                {chip}
              </Button>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-start gap-2 min-w-0 max-w-full">
          <MathExpressionInput
            value={clozeInput}
            onChange={(next) => {
              onInteract();
              setClozeInput(next);
              setClozeSubmitted(false);
            }}
            onEnter={() => {
              onInteract();
              const nextAttempts = attemptsCount + 1;
              setAttemptsCount(nextAttempts);
              setClozeSubmitted(true);
              const ok = isClozeAnswerCorrect(clozeInput, cloze.expectedAnswer);
              onCheckResult(frame, ok, nextAttempts === 1, {
                submittedRaw: clozeInput,
                expectedAnswer: cloze.expectedAnswer,
              });
              onRecordAction?.(frame, {
                actionType: 'cloze_submit',
                label: `Введено: ${clozeInput}`,
                value: clozeInput,
                passed: ok,
              });
            }}
            autoOpenOnTouchFocus={looksLikeNumericOrMathAnswer(cloze.expectedAnswer)}
            placeholder="Впиши відповідь…"
            ariaLabel={cloze.prompt}
          />
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              onInteract();
              const nextAttempts = attemptsCount + 1;
              setAttemptsCount(nextAttempts);
              setClozeSubmitted(true);
              const ok = isClozeAnswerCorrect(clozeInput, cloze.expectedAnswer);
              onCheckResult(frame, ok, nextAttempts === 1, {
                submittedRaw: clozeInput,
                expectedAnswer: cloze.expectedAnswer,
              });
              onRecordAction?.(frame, {
                actionType: 'cloze_submit',
                label: `Введено: ${clozeInput}`,
                value: clozeInput,
                passed: ok,
              });
            }}
            className="min-h-[44px] shrink-0"
          >
            Перевірити
          </Button>
        </div>

        {clozeSubmitted && (
          <div
            role="status"
            aria-live="polite"
            className={`status-panel text-[15px] leading-relaxed ${
              isCorrect ? 'status-panel--success' : 'status-panel--warning'
            }`}
          >
            <div className="flex items-start gap-1.5 min-w-0">
              <span className="font-extrabold shrink-0">{isCorrect ? '✓' : '◐'}</span>
              <RichBlockText
                text={isCorrect ? cloze.explanation : `Підказка: ${cloze.explanation}`}
                interactiveWidgets={true}
                className="flex-1 min-w-0 !space-y-0 [&>div]:!space-y-0"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (frame.interaction.kind === 'touch_micro') {
    return (
      <TouchMicroFrameBody
        frame={frame}
        touch={frame.interaction}
        onInteract={onInteract}
        onCheckResult={onCheckResult}
        onRecordAction={onRecordAction}
      />
    );
  }

  // micro_sandbox frame
  const sandbox = frame.interaction.kind === 'micro_sandbox' ? frame.interaction : null;
  return (
    <div className="space-y-3 min-w-0 max-w-full">
      <div className="text-[15px] sm:text-base leading-relaxed text-[var(--text)]">
        <RichBlockText text={sandbox?.instruction || frame.bodyText} interactiveWidgets={true} />
      </div>
      <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
        <Button
          type="button"
          variant="primary"
          onClick={() => {
            onInteract();
            onJumpToLesson(frame);
          }}
          className="min-h-[44px]"
        >
          🔬 Відкрити у повному уроці
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            onInteract();
            openSimulatorLab('doors');
          }}
          className="min-h-[44px]"
        >
          🧪 Лабораторія симуляторів
        </Button>
      </div>
    </div>
  );
};

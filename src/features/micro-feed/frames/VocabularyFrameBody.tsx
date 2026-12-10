import React, { useMemo, useState } from 'react';
import { RotateCcw, Volume2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import {
  MicroFeedCheckAttemptDetails,
  MicroFrame,
  MicroRecordedAction,
  MicroVocabularyPayload,
} from '../../../core/contracts/microFeed.contract';
import { systemSpeechService } from '../../../core/audio/systemSpeechService';
import { resolveMicroSpeechLangTag } from '../../../core/audio/speechTextBuilder';

export const resolveSpeechLangTag = resolveMicroSpeechLangTag;

interface VocabularyFrameBodyProps {
  frame: MicroFrame;
  vocab: MicroVocabularyPayload;
  isMuted?: boolean;
  onInteract: () => void;
  onRevealOrComplete: () => void;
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
}

function splitWordChunks(word: string, explicitParts?: string[]): string[] {
  if (explicitParts && explicitParts.length >= 2) {
    return explicitParts;
  }
  const clean = word.trim();
  if (clean.includes(' ')) {
    return clean.split(/\s+/).filter(Boolean);
  }
  if (clean.length <= 3) return [clean];
  const step = clean.length > 8 ? 3 : 2;
  const parts: string[] = [];
  for (let i = 0; i < clean.length; i += step) {
    parts.push(clean.slice(i, i + step));
  }
  return parts;
}

export const VocabularyFrameBody: React.FC<VocabularyFrameBodyProps> = ({
  frame,
  vocab,
  isMuted = false,
  onInteract,
  onRevealOrComplete,
  onCheckResult,
  onRecordAction,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [attemptsCount, setAttemptsCount] = useState(0);

  const sourceParts = useMemo(
    () => splitWordChunks(vocab.word, vocab.syllablesOrParts),
    [vocab.word, vocab.syllablesOrParts]
  );

  // Deterministic rotation for assemble chips so it doesn't appear already solved
  const scrambledParts = useMemo(() => {
    const tagged = sourceParts.map((text, idx) => ({ text, idx }));
    if (tagged.length <= 1) return tagged;
    const rotated = [...tagged.slice(1), tagged[0]];
    if (rotated.length >= 3) {
      [rotated[0], rotated[rotated.length - 1]] = [rotated[rotated.length - 1], rotated[0]];
    }
    return rotated;
  }, [sourceParts]);

  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [assembleStatus, setAssembleStatus] = useState<'idle' | 'ok' | 'wrong'>('idle');

  const speakWord = () => {
    onInteract();
    if (isMuted || !systemSpeechService.isSupported()) return;
    void systemSpeechService.speak(vocab.word, {
      sourceId: `vocab_word_${frame.id}`,
      lang: resolveSpeechLangTag(vocab.langCode),
      rate: 0.92,
    });
  };

  const langBadge = (vocab.langCode || 'uk').toUpperCase();
  const assembledWord = pickedIndices.map((idx) => sourceParts[idx] || '').join(
    vocab.word.includes(' ') ? ' ' : ''
  );

  return (
    <div className="space-y-2.5 min-w-0 max-w-full">
      {/* Primary Word Card Stage */}
      <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-[var(--text-muted)]">
            {langBadge} · Словникова картка
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={speakWord}
            aria-label={`Озвучити слово ${vocab.word}`}
            className="!min-h-[36px] !py-1 !px-2.5 text-xs font-bold"
          >
            <Volume2 className="w-3.5 h-3.5 mr-1" /> Вимова ({langBadge})
          </Button>
        </div>

        <div className="text-xl sm:text-2xl font-extrabold text-[var(--primary-dark)] tracking-tight leading-snug">
          {vocab.practiceMode === 'assemble_word' && assembleStatus !== 'ok'
            ? assembledWord || 'Збери слово зі складів нижче'
            : vocab.word}
        </div>

        {vocab.transcriptionOrStress && vocab.practiceMode !== 'assemble_word' && (
          <div className="text-sm font-mono text-[var(--accent)] font-bold">
            {vocab.transcriptionOrStress}
          </div>
        )}
      </div>

      {/* Mode A: Flip / Tap to reveal meaning & context */}
      {vocab.practiceMode === 'flip_reveal' && (
        <div className="space-y-2">
          <Button
            type="button"
            variant={isFlipped ? 'accent' : 'primary'}
            onClick={() => {
              onInteract();
              const next = !isFlipped;
              setIsFlipped(next);
              if (next) {
                onRevealOrComplete();
                onRecordAction?.(frame, {
                  actionType: 'vocab_flip',
                  label: `Відкрито значення: ${vocab.meaning.slice(0, 42)}`,
                  value: vocab.word,
                  passed: true,
                });
              }
            }}
            className="min-h-[44px] w-full sm:w-auto font-bold"
          >
            {isFlipped ? 'Сховати переклад і приклад' : 'Показати значення та приклад'}
          </Button>

          {isFlipped && (
            <div className="status-panel status-panel--success space-y-1.5 text-[15px] leading-snug">
              <div className="font-extrabold text-[var(--primary-dark)]">{vocab.meaning}</div>
              {vocab.usageExample && (
                <div className="text-sm text-[var(--text)]">«{vocab.usageExample}»</div>
              )}
              {vocab.synonymsOrNotes && (
                <div className="text-xs text-[var(--text-muted)]">{vocab.synonymsOrNotes}</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mode B: 4-choice quick translation / meaning quiz */}
      {vocab.practiceMode === 'choice_meaning' &&
        vocab.choiceOptions &&
        vocab.choiceOptions.length >= 2 && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-[var(--text-muted)]">
              Обери правильне значення слова:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {vocab.choiceOptions.map((opt, idx) => {
                const correctIdx = vocab.correctChoiceIndex ?? 0;
                const isPicked = selectedChoice === idx;
                const variant = isPicked
                  ? idx === correctIdx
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
                      setSelectedChoice(idx);
                      const passed = idx === correctIdx;
                      if (passed) onRevealOrComplete();
                      onCheckResult(frame, passed, nextAttempts === 1, {
                        selectedOptionIndex: idx,
                        submittedRaw: opt,
                        expectedAnswer: vocab.choiceOptions?.[correctIdx],
                      });
                      onRecordAction?.(frame, {
                        actionType: 'vocab_choice',
                        label: `Обрано: ${opt.slice(0, 38)}`,
                        value: idx,
                        passed,
                      });
                    }}
                    className="min-h-[42px] justify-start text-left text-sm px-3 py-2"
                  >
                    <span className="font-extrabold mr-1.5">{idx + 1}.</span>
                    <span>{opt}</span>
                  </Button>
                );
              })}
            </div>
            {selectedChoice !== null && (
              <div
                role="status"
                aria-live="polite"
                className={`status-panel text-sm ${
                  selectedChoice === (vocab.correctChoiceIndex ?? 0)
                    ? 'status-panel--success'
                    : 'status-panel--warning'
                }`}
              >
                <div className="font-extrabold">
                  {selectedChoice === (vocab.correctChoiceIndex ?? 0)
                    ? `✓ Точно: ${vocab.word} — ${vocab.meaning}`
                    : `◐ Правильне значення: ${vocab.meaning}`}
                </div>
                {vocab.usageExample && (
                  <div className="text-xs mt-1">Приклад: «{vocab.usageExample}»</div>
                )}
              </div>
            )}
          </div>
        )}

      {/* Mode C: Assemble word by tapping syllables / chunks */}
      {vocab.practiceMode === 'assemble_word' && (
        <div className="space-y-2">
          <div className="text-sm font-semibold text-[var(--text-muted)]">
            Значення: <strong className="text-[var(--text)]">{vocab.meaning}</strong>
          </div>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {scrambledParts.map((part) => {
              const used = pickedIndices.includes(part.idx);
              return (
                <Button
                  key={part.idx}
                  type="button"
                  variant={used ? 'primary' : 'outline'}
                  size="sm"
                  disabled={used}
                  onClick={() => {
                    onInteract();
                    const nextPicked = [...pickedIndices, part.idx];
                    setPickedIndices(nextPicked);
                    setAssembleStatus('idle');
                    if (nextPicked.length === sourceParts.length) {
                      const nextWord = nextPicked
                        .map((i) => sourceParts[i])
                        .join(vocab.word.includes(' ') ? ' ' : '');
                      const passed =
                        nextWord.trim().toLowerCase() === vocab.word.trim().toLowerCase();
                      const nextAttempts = attemptsCount + 1;
                      setAttemptsCount(nextAttempts);
                      setAssembleStatus(passed ? 'ok' : 'wrong');
                      if (passed) onRevealOrComplete();
                      onCheckResult(frame, passed, nextAttempts === 1, {
                        submittedRaw: nextWord,
                        expectedAnswer: vocab.word,
                      });
                      onRecordAction?.(frame, {
                        actionType: 'vocab_assemble',
                        label: `Складено: ${nextWord}`,
                        value: nextWord,
                        passed,
                      });
                    }
                  }}
                  className="min-h-[42px] px-3 text-base font-bold"
                >
                  {part.text}
                </Button>
              );
            })}
            {pickedIndices.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setPickedIndices([]);
                  setAssembleStatus('idle');
                }}
                aria-label="Скинути складене слово"
                className="min-h-[42px]"
              >
                <RotateCcw className="w-4 h-4 mr-1" /> Скинути
              </Button>
            )}
          </div>
          {assembleStatus !== 'idle' && (
            <div
              role="status"
              aria-live="polite"
              className={`status-panel text-sm ${
                assembleStatus === 'ok' ? 'status-panel--success' : 'status-panel--warning'
              }`}
            >
              {assembleStatus === 'ok'
                ? `✓ Вірно складено: ${vocab.word}`
                : `◐ Має бути «${vocab.word}». Спробуй ще раз!`}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

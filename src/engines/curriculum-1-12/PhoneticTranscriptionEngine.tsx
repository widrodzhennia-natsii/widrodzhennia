import React, { useEffect, useMemo, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import {
  COMBINING_ACUTE,
  PHONETIC_MODIFIERS,
  UK_PHONETIC_CONSONANTS,
  UK_PHONETIC_VOWELS,
  compareTranscriptions,
  computeSyllableRanges,
  extractExtraTaskSymbols,
  isVowelLetter,
  isVowelToken,
  stripStressFromToken,
  toggleStressOnToken,
  tokenHasStress,
  type PhoneticModifierMeta,
} from './ukrainianPhonetics';

export interface PhoneticTranscriptionConfig {
  word?: string;
  targetSyllables?: string; // e.g. 'у-кра-ї-на' or 'міс-то'
  targetStressedIndex?: number; // 0-based char index in clean word
  targetTranscription?: string; // e.g. "[м'і́сто]" or '[місто]'
  phonemeBank?: string[];
  instruction?: string;
  /** Hides helper explanations for symbols (e.g. arena drills or hard independent tasks). */
  hideHelperNotes?: boolean;
  difficulty?: string;
  difficultyTier?: string;
  depthMode?: string;
  mode?: string;
}

export const PhoneticTranscriptionEngine: React.FC<EngineProps<PhoneticTranscriptionConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const word = config.word || 'місто';
  const letters = useMemo(() => word.split(''), [word]);

  const shouldHideNotes =
    Boolean(config.hideHelperNotes) ||
    config.mode === 'arena' ||
    config.difficulty === 'arena' ||
    config.difficulty === 'boss' ||
    config.difficultyTier === 'boss' ||
    config.depthMode === 'challenge';

  const extraSymbols = useMemo(
    () => extractExtraTaskSymbols(config.targetTranscription, config.phonemeBank),
    [config.targetTranscription, config.phonemeBank]
  );

  // breaks[i] = true means a syllable break after letter i
  const [breaks, setBreaks] = useState<boolean[]>(() =>
    Array(Math.max(0, letters.length - 1)).fill(false)
  );
  const [stressedIdx, setStressedIdx] = useState<number | null>(null);
  const [stressNotice, setStressNotice] = useState<string | null>(null);

  const [transcriptionTokens, setTranscriptionTokens] = useState<string[]>([]);
  const [cursorPos, setCursorPos] = useState<number>(0);
  const [pendingStress, setPendingStress] = useState<boolean>(false);
  const [showSymbolLegend, setShowSymbolLegend] = useState<boolean>(!shouldHideNotes);

  const [wrongCount, setWrongCount] = useState<number>(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    setBreaks(Array(Math.max(0, word.length - 1)).fill(false));
    setStressedIdx(null);
    setStressNotice(null);
    setTranscriptionTokens([]);
    setCursorPos(0);
    setPendingStress(false);
    setWrongCount(0);
    setFeedback(null);
    setIsDone(false);
  }, [word]);

  useEffect(() => {
    setShowSymbolLegend(!shouldHideNotes);
  }, [shouldHideNotes]);

  const syllableRanges = useMemo(
    () => computeSyllableRanges(letters.length, breaks),
    [letters.length, breaks]
  );

  const stressedRange = useMemo(() => {
    if (stressedIdx === null) return null;
    return syllableRanges.find((r) => stressedIdx >= r.start && stressedIdx <= r.end) || null;
  }, [syllableRanges, stressedIdx]);

  const syllabified = letters
    .map((ch, idx) => (idx < breaks.length && breaks[idx] ? `${ch}-` : ch))
    .join('')
    .toLowerCase();

  const transcriptionText = `[${transcriptionTokens.join('')}]`;

  useEffect(() => {
    onStateChange?.({ syllabified, stressedIdx, transcriptionText });
  }, [syllabified, stressedIdx, transcriptionText, onStateChange]);

  const toggleBreak = (idx: number) => {
    if (isReadOnly) return;
    setBreaks((prev) => prev.map((v, i) => (i === idx ? !v : v)));
    setFeedback(null);
    setIsDone(false);
  };

  const handleSelectWordLetterForStress = (idx: number, ch: string) => {
    if (isReadOnly) return;
    if (!isVowelLetter(ch)) {
      setStressNotice(
        `«${ch}» — приголосний звук. Наголос ставиться лише на голосну літеру (а, е, є, и, і, ї, о, у, ю, я).`
      );
      return;
    }
    setStressNotice(null);
    setStressedIdx((prev) => (prev === idx ? null : idx));
    setFeedback(null);
    setIsDone(false);
  };

  const insertSoundAtCursor = (sound: string) => {
    if (isReadOnly) return;
    const isVowel = isVowelToken(sound);
    const tokenToInsert = isVowel && pendingStress ? `${sound}${COMBINING_ACUTE}` : sound;

    setTranscriptionTokens((prev) => {
      const safePos = Math.max(0, Math.min(cursorPos, prev.length));
      return [...prev.slice(0, safePos), tokenToInsert, ...prev.slice(safePos)];
    });
    setCursorPos((prev) => Math.max(0, prev) + 1);
    if (isVowel && pendingStress) {
      setPendingStress(false);
    }
    setStressNotice(null);
    setFeedback(null);
    setIsDone(false);
  };

  const handleModifierClick = (mod: PhoneticModifierMeta) => {
    if (isReadOnly) return;
    setFeedback(null);
    setIsDone(false);

    if (mod.id === 'stress') {
      const safePos = Math.max(0, Math.min(cursorPos, transcriptionTokens.length));
      const prevTok = safePos > 0 ? transcriptionTokens[safePos - 1] : null;
      const nextTok = safePos < transcriptionTokens.length ? transcriptionTokens[safePos] : null;

      if (prevTok && isVowelToken(prevTok)) {
        setTranscriptionTokens((prev) =>
          prev.map((tok, i) => (i === safePos - 1 ? toggleStressOnToken(tok) : tok))
        );
        setPendingStress(false);
        setStressNotice(null);
        return;
      }
      if (nextTok && isVowelToken(nextTok)) {
        setTranscriptionTokens((prev) =>
          prev.map((tok, i) => (i === safePos ? toggleStressOnToken(tok) : tok))
        );
        setPendingStress(false);
        setStressNotice(null);
        return;
      }

      // Toggle pending stress so the next vowel inserted receives the accent automatically
      setPendingStress((prev) => {
        const next = !prev;
        setStressNotice(
          next
            ? 'Наголос увімкнено: оберіть голосний звук (а, е, и, і, о, у), і наголос стане над ним.'
            : null
        );
        return next;
      });
      return;
    }

    // Insert softness / half-softness / length / syllable divider sequentially at cursor
    setTranscriptionTokens((prev) => {
      const safePos = Math.max(0, Math.min(cursorPos, prev.length));
      return [...prev.slice(0, safePos), mod.symbol, ...prev.slice(safePos)];
    });
    setCursorPos((prev) => Math.max(0, prev) + 1);
    setStressNotice(null);
  };

  const handleBackspace = () => {
    if (isReadOnly) return;
    if (transcriptionTokens.length === 0 || cursorPos <= 0) return;
    const removeIdx = Math.min(cursorPos - 1, transcriptionTokens.length - 1);
    setTranscriptionTokens((prev) => prev.filter((_, i) => i !== removeIdx));
    setCursorPos(removeIdx);
    setFeedback(null);
    setIsDone(false);
  };

  const handleClear = () => {
    if (isReadOnly) return;
    setTranscriptionTokens([]);
    setCursorPos(0);
    setPendingStress(false);
    setStressNotice(null);
    setFeedback(null);
    setIsDone(false);
  };

  const handleCheck = () => {
    const targetSyl = (config.targetSyllables || 'міс-то').toLowerCase();
    const targetStress = config.targetStressedIndex ?? 1;
    const targetTr = config.targetTranscription || '[місто]';

    const sylOk = syllabified === targetSyl;
    const stressOk = stressedIdx === targetStress;
    const trCmp = compareTranscriptions(transcriptionText, targetTr);
    const trOk = trCmp.exactMatch;

    if (sylOk && stressOk && trOk) {
      setIsDone(true);
      setWrongCount(0);
      setFeedback(
        `✅ Бездоганний фонетичний розбір: ${syllabified}, наголос на «${letters[targetStress]}», ${transcriptionText}!`
      );
      onSubmitAnswer?.({ syllabified, stressedIdx, transcriptionText });
      return;
    }

    const nextWrong = wrongCount + 1;
    setWrongCount(nextWrong);
    setIsDone(false);

    const issues: string[] = [];
    if (!sylOk) {
      issues.push(
        nextWrong >= 2
          ? `поділ на склади (перевірте: ${targetSyl})`
          : 'поділ на склади (скільки голосних — стільки й складів)'
      );
    }
    if (!stressOk) {
      issues.push('наголошена голосна (натисніть на голосну у сильному складі)');
    }
    if (!trOk) {
      if (trCmp.stressMissingOrWrong) {
        issues.push('знак наголосу в транскрипції (поставте наголос на голосний звук)');
      } else if (trCmp.softnessOrLengthMismatch) {
        issues.push("позначки м’якості ('), напівпом’якшення (’) або подовження (:) у [...]");
      } else if (nextWrong >= 2) {
        issues.push(`транскрипція у [...] (орієнтир: ${targetTr})`);
      } else {
        issues.push('послідовність звуків у [...]');
      }
    }

    const msg = `📖 Перевірте: ${issues.join('; ')}.`;
    setFeedback(msg);
    onWrongAttempt?.({
      signature: `phonetic_${word}_${nextWrong}`,
      expected: { targetSyllables: targetSyl, targetStressedIndex: targetStress, targetTranscription: targetTr },
      actual: { syllabified, stressedIdx, transcriptionText },
      misconceptionHint: msg,
    });
  };

  const renderAccentGlyph = (text: string) => {
    const base = stripStressFromToken(text);
    const stressed = tokenHasStress(text);
    return (
      <span className="relative inline-block leading-none">
        {base}
        {stressed && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 text-xs font-black text-[var(--accent)] leading-none"
          >
            ´
          </span>
        )}
      </span>
    );
  };

  const stressedSyllableText = stressedRange
    ? letters.slice(stressedRange.start, stressedRange.end + 1).join('')
    : '';

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)] leading-relaxed break-words">
        {config.instruction ||
          `🔤 Виконайте фонетичний розбір слова «${word}»: розставте складоподіли (-), позначте наголошений склад і голосну (´) та зберіть транскрипцію у [...].`}
      </div>

      {/* 1. Syllable & Stress selector */}
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2.5">
        <div className="text-[11px] font-extrabold text-[var(--primary-dark)] uppercase leading-snug">
          1. Складоподіл і наголос (натисніть голосну для наголосу або «·» між літерами)
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1 py-2">
          {letters.map((ch, idx) => {
            const isVowel = isVowelLetter(ch);
            const isStressedVowel = stressedIdx === idx;
            const inStressedSyllable =
              stressedRange !== null && idx >= stressedRange.start && idx <= stressedRange.end;

            return (
              <React.Fragment key={`${ch}_${idx}`}>
                <button
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => handleSelectWordLetterForStress(idx, ch)}
                  aria-label={
                    isVowel
                      ? `Голосна ${ch}${isStressedVowel ? ' (наголошена)' : ''}`
                      : `Приголосна ${ch} (не буває наголошеною)`
                  }
                  className={`w-10 h-11 rounded-[var(--radius-sm)] border-2 text-lg font-black cursor-pointer transition-colors relative flex items-center justify-center ${
                    isVowel ? 'hover:border-[var(--accent)]' : 'opacity-90'
                  }`}
                  style={{
                    borderColor: isStressedVowel
                      ? 'var(--accent)'
                      : inStressedSyllable
                      ? 'var(--hl-border)'
                      : 'var(--border)',
                    backgroundColor: isStressedVowel || inStressedSyllable
                      ? 'var(--hl-bg)'
                      : isVowel
                      ? 'var(--surface)'
                      : 'var(--surface-alt)',
                    color: isStressedVowel || inStressedSyllable ? 'var(--hl-text)' : 'var(--text)',
                  }}
                >
                  <span className="relative inline-block leading-none">
                    {ch}
                    {isStressedVowel && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 text-sm font-black text-[var(--accent)] leading-none"
                      >
                        ´
                      </span>
                    )}
                  </span>
                  {isVowel && !isStressedVowel && !shouldHideNotes && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[var(--accent)] opacity-45"
                    />
                  )}
                </button>

                {idx < breaks.length && (
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => toggleBreak(idx)}
                    title="Розділити склад"
                    className="w-6 h-11 rounded border text-xs font-black cursor-pointer"
                    style={{
                      borderColor: breaks[idx] ? 'var(--accent)' : 'var(--border)',
                      backgroundColor: breaks[idx] ? 'var(--accent)' : 'transparent',
                      color: breaks[idx] ? 'var(--accent-text)' : 'var(--text-muted)',
                    }}
                  >
                    {breaks[idx] ? '-' : '·'}
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs font-mono font-bold text-[var(--text-muted)]">
          <span>
            Склади: <strong className="text-[var(--text)]">{syllabified}</strong>
          </span>
          {stressedIdx !== null && stressedRange && (
            <span>
              Наголошений склад:{' '}
              <strong className="text-[var(--hl-text)]">«{stressedSyllableText}»</strong> (голосна «
              {letters[stressedIdx]}»)
            </span>
          )}
        </div>
      </div>

      {/* 2. Phonetic transcription builder */}
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold text-[var(--primary-dark)] uppercase">
            2. Звукова транскрипція
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {!shouldHideNotes && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowSymbolLegend((v) => !v)}
              >
                {showSymbolLegend ? 'Сховати пояснення' : 'Пояснення знаків'}
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isReadOnly || cursorPos <= 0 || transcriptionTokens.length === 0}
              onClick={handleBackspace}
              title="Видалити символ перед курсором"
            >
              ⌫
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isReadOnly || transcriptionTokens.length === 0}
              onClick={handleClear}
            >
              Очистити
            </Button>
          </div>
        </div>

        {/* Interactive token field with movable cursor before/after any letter */}
        <div
          className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] font-mono text-base font-black text-[var(--primary-dark)] min-h-[3.25rem] flex flex-wrap items-center justify-center gap-0.5"
          role="group"
          aria-label="Поле транскрипції з курсором"
        >
          <span className="text-[var(--text-muted)] mr-0.5">[</span>
          <button
            type="button"
            disabled={isReadOnly}
            onClick={() => setCursorPos(0)}
            aria-label="Поставити курсор на початок"
            className={`w-2 h-7 rounded cursor-pointer transition-colors ${
              cursorPos === 0 ? 'bg-[var(--accent)]' : 'bg-transparent hover:bg-[var(--border)]'
            }`}
          />
          {transcriptionTokens.map((tok, idx) => {
            const isVowel = isVowelToken(tok);
            const hasStress = tokenHasStress(tok);
            return (
              <React.Fragment key={`${tok}_${idx}`}>
                <button
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => {
                    if (isVowel) {
                      setTranscriptionTokens((prev) =>
                        prev.map((item, i) => (i === idx ? toggleStressOnToken(item) : item))
                      );
                      setPendingStress(false);
                      setStressNotice(null);
                    }
                    setCursorPos(idx + 1);
                  }}
                  title={
                    isVowel
                      ? 'Натисніть, щоб поставити або зняти наголос'
                      : 'Натисніть, щоб поставити курсор після цього символу'
                  }
                  className={`min-w-[1.5rem] h-8 px-1 pt-1 rounded border text-base font-black cursor-pointer transition-colors flex items-center justify-center ${
                    hasStress
                      ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                      : isVowel
                      ? 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--accent)] text-[var(--primary-dark)]'
                      : 'bg-[var(--surface)] border-transparent hover:border-[var(--border-hover)] text-[var(--text)]'
                  }`}
                >
                  {renderAccentGlyph(tok)}
                </button>
                <button
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => setCursorPos(idx + 1)}
                  aria-label={`Поставити курсор після ${stripStressFromToken(tok)}`}
                  className={`w-2 h-7 rounded cursor-pointer transition-colors ${
                    cursorPos === idx + 1 ? 'bg-[var(--accent)]' : 'bg-transparent hover:bg-[var(--border)]'
                  }`}
                />
              </React.Fragment>
            );
          })}
          {pendingStress && (
            <span
              className="px-1.5 py-0.5 rounded bg-[var(--hl-bg)] border border-dashed border-[var(--accent)] text-xs font-extrabold text-[var(--hl-text)]"
              title="Наголос буде додано до наступного голосного"
            >
              ´?
            </span>
          )}
          <span className="text-[var(--text-muted)] ml-0.5">]</span>
        </div>

        {stressNotice && (
          <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-xs font-semibold text-[var(--hl-text)] break-words leading-snug">
            ℹ️ {stressNotice}
          </div>
        )}

        {/* Group 1: Vowels */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-1 text-[11px]">
            <span className="font-extrabold text-[var(--primary-dark)]">Голосні звуки</span>
            {!shouldHideNotes && showSymbolLegend && (
              <span className="text-[var(--text-muted)] leading-snug">
                Творять склад; лише на них ставиться наголос
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {UK_PHONETIC_VOWELS.map((v) => (
              <Button
                key={v}
                type="button"
                size="sm"
                variant={pendingStress ? 'accent' : 'outline'}
                disabled={isReadOnly}
                onClick={() => insertSoundAtCursor(v)}
                className="font-mono text-sm font-black min-w-[2.4rem]"
              >
                {pendingStress ? renderAccentGlyph(`${v}${COMBINING_ACUTE}`) : v}
              </Button>
            ))}
          </div>
        </div>

        {/* Group 2: Consonants */}
        <div className="space-y-1.5 pt-1 border-t border-[var(--border)]">
          <div className="flex flex-wrap items-baseline justify-between gap-1 text-[11px]">
            <span className="font-extrabold text-[var(--primary-dark)]">Приголосні звуки</span>
            {!shouldHideNotes && showSymbolLegend && (
              <span className="text-[var(--text-muted)] leading-snug">
                Не бувають наголошеними; для м’якості чи подовження додай знак нижче
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {UK_PHONETIC_CONSONANTS.map((c) => (
              <Button
                key={c}
                type="button"
                size="sm"
                variant="outline"
                disabled={isReadOnly}
                onClick={() => insertSoundAtCursor(c)}
                className="font-mono text-xs font-extrabold min-w-[2.3rem]"
              >
                {c}
              </Button>
            ))}
          </div>
        </div>

        {/* Group 3: Modifiers (Stress, Softness, Half-softness, Length, Syllable break) */}
        <div className="space-y-2 pt-1 border-t border-[var(--border)]">
          <div className="flex flex-wrap items-baseline justify-between gap-1 text-[11px]">
            <span className="font-extrabold text-[var(--primary-dark)]">
              Знаки транскрипції та наголосу
            </span>
            {!shouldHideNotes && showSymbolLegend && (
              <span className="text-[var(--text-muted)] leading-snug">
                Став до чи після потрібної літери (курсор можна переносити кліком)
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PHONETIC_MODIFIERS.map((mod) => {
              const isActive = mod.id === 'stress' && pendingStress;
              return (
                <Button
                  key={mod.id}
                  type="button"
                  size="sm"
                  variant={isActive ? 'primary' : 'outline'}
                  disabled={isReadOnly}
                  onClick={() => handleModifierClick(mod)}
                  title={!shouldHideNotes ? `${mod.shortRole}: ${mod.explanation}` : mod.shortRole}
                  className="h-auto py-1.5 px-2.5 whitespace-normal break-words leading-snug gap-1.5"
                >
                  <span className="font-mono text-sm font-black">{mod.buttonLabel}</span>
                  <span className="text-[11px] font-bold">{mod.shortRole}</span>
                </Button>
              );
            })}
          </div>

          {!shouldHideNotes && showSymbolLegend && (
            <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-[var(--text-muted)] leading-snug">
              {PHONETIC_MODIFIERS.map((mod) => (
                <div key={mod.id} className="break-words">
                  <strong className="font-mono text-[var(--text)] mr-1">{mod.buttonLabel}</strong>
                  <strong className="text-[var(--text)]">{mod.shortRole}:</strong> {mod.explanation}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Optional extra symbols only if a specific task requires non-standard characters */}
        {extraSymbols.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-[var(--border)]">
            <span className="text-[11px] font-extrabold text-[var(--primary-dark)] block">
              Додаткові символи цього завдання
            </span>
            <div className="flex flex-wrap gap-1.5">
              {extraSymbols.map((sym) => (
                <Button
                  key={sym}
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isReadOnly}
                  onClick={() => insertSoundAtCursor(sym)}
                  className="font-mono text-xs font-extrabold min-w-[2.25rem]"
                >
                  {sym}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <Button type="button" variant="accent" size="md" disabled={isReadOnly} onClick={handleCheck}>
          ✓ Перевірити фонетичний розбір
        </Button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-[var(--radius-md)] border text-xs font-bold leading-relaxed break-words ${
            isDone
              ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
              : 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
          }`}
        >
          {feedback}
        </div>
      )}
    </div>
  );
};

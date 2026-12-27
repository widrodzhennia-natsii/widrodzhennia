import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { findPrimaryVowelIndex } from '../curriculum-1-12/ukrainianPhonetics';
import { stableConfigSignature } from '../shared/errorProgressPolicy';
import {
  createRoundLogAccumulator,
  type RoundLogAccumulator,
} from '../shared/roundLogBuilder';

export type OrthoPunctMode = 'orthogram' | 'stress' | 'punctuation';

export interface OrthoWordSpec {
  id: string;
  prefix: string;
  suffix: string;
  options: string[];
  correctLetter: string;
  ruleHint: string;
}

export interface StressWordSpec {
  id: string;
  syllables: string[];
  stressedIndex: number;
  note: string;
}

export interface PunctuationSlotSpec {
  id: string;
  segments: string[];
  options: string[];
  correctMarks: string[];
  ruleHint: string;
}

export interface OrthoPunctuationConfig {
  mode?: OrthoPunctMode | 'all';
  orthoItems?: OrthoWordSpec[];
  stressItems?: StressWordSpec[];
  punctuationItem?: PunctuationSlotSpec;
  instruction?: string;
}

const DEFAULT_ORTHO_ITEMS: OrthoWordSpec[] = [
  {
    id: 'o1',
    prefix: 'з',
    suffix: 'мля',
    options: ['е', 'и'],
    correctLetter: 'е',
    ruleHint: 'Перевіряємо наголосом: зе́млі.',
  },
  {
    id: 'o2',
    prefix: '',
    suffix: 'питати',
    options: ['з', 'с'],
    correctLetter: 'с',
    ruleHint: 'Перед буквами «к, п, т, ф, х» (кафе «Птах») пишемо префікс с-.',
  },
  {
    id: 'o3',
    prefix: 'подвір',
    suffix: 'я',
    options: ['’', 'ь', 'без знака'],
    correctLetter: '’',
    ruleHint: 'Апостроф ставимо після «р» у кінці кореня перед я, ю, є, ї.',
  },
];

const DEFAULT_STRESS_ITEMS: StressWordSpec[] = [
  { id: 'st1', syllables: ['ви', 'мо', 'ва'], stressedIndex: 1, note: 'Правильний наголос: вимо́ва.' },
  { id: 'st2', syllables: ['чи', 'тан', 'ня'], stressedIndex: 1, note: 'Правильний наголос: чита́ння.' },
  { id: 'st3', syllables: ['зав', 'дан', 'ня'], stressedIndex: 1, note: 'Правильний наголос: завда́ння.' },
];

const DEFAULT_PUNCT_ITEM: PunctuationSlotSpec = {
  id: 'p1',
  segments: [
    'Діти',
    'збирайте в мандрівку компас',
    'ліхтарик',
    'і блокнот.',
  ],
  options: [',', '—', ':', '∅'],
  correctMarks: [',', ',', '∅'],
  ruleHint: 'Звертання «Діти» виділяємо комою; між однорідними без сполучника ставимо кому, а перед одиничним «і» — кому не ставимо (∅).',
};

export const OrthoPunctuationLabEngine: React.FC<EngineProps<OrthoPunctuationConfig>> = ({
  config,
  topicPayload,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const configSignature = useMemo(
    () =>
      stableConfigSignature({
        mode: config.mode,
        orthoItems: config.orthoItems,
        stressItems: config.stressItems,
        punctuationItem: config.punctuationItem,
        instruction: config.instruction,
        chapterId: topicPayload?.chapterId,
      }),
    [config.mode, config.orthoItems, config.stressItems, config.punctuationItem, config.instruction, topicPayload?.chapterId]
  );

  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;
  const [activeMode, setActiveMode] = useState<OrthoPunctMode>(lockedMode || 'orthogram');

  const orthoItems = useMemo(
    () => (Array.isArray(config.orthoItems) && config.orthoItems.length > 0 ? config.orthoItems : DEFAULT_ORTHO_ITEMS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configSignature]
  );
  const stressItems = useMemo(
    () => (Array.isArray(config.stressItems) && config.stressItems.length > 0 ? config.stressItems : DEFAULT_STRESS_ITEMS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configSignature]
  );
  const punctItem = useMemo(
    () => config.punctuationItem || DEFAULT_PUNCT_ITEM,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configSignature]
  );

  const [orthoChoices, setOrthoChoices] = useState<Record<string, string>>({});
  const [stressChoices, setStressChoices] = useState<Record<string, number>>({});
  const [punctChoices, setPunctChoices] = useState<string[]>(() =>
    Array.from({ length: Math.max(0, punctItem.segments.length - 1) }, () => '∅')
  );

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const attemptHistoryRef = useRef<RoundLogAccumulator>(createRoundLogAccumulator());

  useEffect(() => {
    attemptHistoryRef.current = createRoundLogAccumulator();
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    setOrthoChoices({});
    setStressChoices({});
    setPunctChoices(Array.from({ length: Math.max(0, punctItem.segments.length - 1) }, () => '∅'));
    setFeedback(null);
    setIsSuccess(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configSignature]);

  useEffect(() => {
    onStateChange?.({
      activeMode,
      orthoChoices,
      stressChoices,
      punctChoices,
    });
  }, [activeMode, orthoChoices, stressChoices, punctChoices, onStateChange]);

  const handleVerify = () => {
    if (activeMode === 'orthogram') {
      const unanswered = orthoItems.filter((it) => !orthoChoices[it.id]);
      if (unanswered.length > 0) {
        setIsSuccess(false);
        setFeedback(`✏️ Оберіть пропущену букву або знак для всіх слів (залишилось: ${unanswered.length}).`);
        return;
      }
      const wrong = orthoItems.filter((it) => orthoChoices[it.id] !== it.correctLetter);
      if (wrong.length === 0) {
        orthoItems.forEach((it, idx) => {
          attemptHistoryRef.current.recordCorrect({
            roundId: it.id,
            roundIndex: idx,
            promptText: `${it.prefix}..${it.suffix}`,
            expectedAnswer: it.correctLetter,
            chosenAnswer: orthoChoices[it.id],
          });
        });
        const roundsLog = attemptHistoryRef.current.buildRoundsLog(
          orthoItems.map((it, idx) => ({
            roundId: it.id,
            roundIndex: idx,
            promptText: `${it.prefix}..${it.suffix}`,
            expectedAnswer: it.correctLetter,
            fallbackUserAnswer: orthoChoices[it.id],
          }))
        );
        setIsSuccess(true);
        setFeedback(`✅ Усі орфограми (${orthoItems.length}) вставлено бездоганно!`);
        onSubmitAnswer?.({ mode: 'orthogram', orthoChoices, roundsLog });
      } else {
        wrong.forEach((w) => {
          const idx = orthoItems.findIndex((it) => it.id === w.id);
          attemptHistoryRef.current.recordWrong({
            roundId: w.id,
            roundIndex: Math.max(0, idx),
            promptText: `${w.prefix}..${w.suffix}`,
            expectedAnswer: w.correctLetter,
            wrongAnswer: orthoChoices[w.id],
          });
        });
        setIsSuccess(false);
        const firstWrong = wrong[0];
        const hint = `${firstWrong.prefix}..${firstWrong.suffix}: ${firstWrong.ruleHint}`;
        setFeedback(`🔎 Перевірте орфограму: ${hint}`);
        onWrongAttempt?.({
          signature: `ortho_${firstWrong.id}_${orthoChoices[firstWrong.id]}`,
          expected: firstWrong.correctLetter,
          actual: orthoChoices[firstWrong.id],
          misconceptionHint: hint,
        });
      }
      return;
    }

    if (activeMode === 'stress') {
      const unanswered = stressItems.filter((it) => stressChoices[it.id] === undefined);
      if (unanswered.length > 0) {
        setIsSuccess(false);
        setFeedback(`🗣️ Позначте наголошений склад у всіх словах (залишилось: ${unanswered.length}).`);
        return;
      }
      const wrong = stressItems.filter((it) => stressChoices[it.id] !== it.stressedIndex);
      if (wrong.length === 0) {
        stressItems.forEach((it, idx) => {
          attemptHistoryRef.current.recordCorrect({
            roundId: it.id,
            roundIndex: idx,
            promptText: it.syllables.join('-'),
            expectedAnswer: it.syllables[it.stressedIndex] || String(it.stressedIndex + 1),
            chosenAnswer: it.syllables[stressChoices[it.id]] || String(stressChoices[it.id] + 1),
          });
        });
        const roundsLog = attemptHistoryRef.current.buildRoundsLog(
          stressItems.map((it, idx) => ({
            roundId: it.id,
            roundIndex: idx,
            promptText: it.syllables.join('-'),
            expectedAnswer: it.syllables[it.stressedIndex] || String(it.stressedIndex + 1),
            fallbackUserAnswer: it.syllables[stressChoices[it.id]] || String(stressChoices[it.id] + 1),
          }))
        );
        setIsSuccess(true);
        setFeedback('✅ Наголоси у всіх словах визначено безпомилково!');
        onSubmitAnswer?.({ mode: 'stress', stressChoices, roundsLog });
      } else {
        wrong.forEach((w) => {
          const idx = stressItems.findIndex((it) => it.id === w.id);
          attemptHistoryRef.current.recordWrong({
            roundId: w.id,
            roundIndex: Math.max(0, idx),
            promptText: w.syllables.join('-'),
            expectedAnswer: w.syllables[w.stressedIndex] || String(w.stressedIndex + 1),
            wrongAnswer: w.syllables[stressChoices[w.id]] || String(stressChoices[w.id] + 1),
          });
        });
        setIsSuccess(false);
        const first = wrong[0];
        setFeedback(`🔊 Перевірте слово «${first.syllables.join('')}». ${first.note}`);
        onWrongAttempt?.({
          signature: `stress_${first.id}_idx_${stressChoices[first.id]}`,
          expected: first.stressedIndex,
          actual: stressChoices[first.id],
          misconceptionHint: first.note,
        });
      }
      return;
    }

    const wrongIndices = punctItem.correctMarks
      .map((exp, idx) => (punctChoices[idx] !== exp ? idx : -1))
      .filter((i) => i !== -1);

    if (wrongIndices.length === 0) {
      setIsSuccess(true);
      setFeedback(`✅ Пунктуацію розставлено точно! ${punctItem.ruleHint}`);
      onSubmitAnswer?.({ mode: 'punctuation', punctChoices });
    } else {
      setIsSuccess(false);
      setFeedback(`⚠️ Помилка у позиції №${wrongIndices[0] + 1}. Підказка: ${punctItem.ruleHint}`);
      onWrongAttempt?.({
        signature: `punct_pos_${wrongIndices[0]}_${punctChoices[wrongIndices[0]]}`,
        expected: punctItem.correctMarks,
        actual: punctChoices,
        misconceptionHint: punctItem.ruleHint,
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="border-l-2 border-[var(--accent)] pl-2.5 py-0.5 text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          (activeMode === 'orthogram'
            ? '✍️ Оберіть правильну букву або апостроф на місці орфограми.'
            : activeMode === 'stress'
            ? '🗣️ Натисніть на наголошений склад у кожному слові.'
            : '📌 Розставте розділові знаки в реченні (натискайте на слоти між словами).')}
      </div>

      {!lockedMode && (
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'orthogram' ? 'accent' : 'outline'}
            disabled={isReadOnly}
            onClick={() => {
              setActiveMode('orthogram');
              setFeedback(null);
              setIsSuccess(false);
            }}
          >
            ✍️ Орфограми
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'stress' ? 'accent' : 'outline'}
            disabled={isReadOnly}
            onClick={() => {
              setActiveMode('stress');
              setFeedback(null);
              setIsSuccess(false);
            }}
          >
            🗣️ Наголоси
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'punctuation' ? 'accent' : 'outline'}
            disabled={isReadOnly}
            onClick={() => {
              setActiveMode('punctuation');
              setFeedback(null);
              setIsSuccess(false);
            }}
          >
            📌 Пунктуація
          </Button>
        </div>
      )}

      {activeMode === 'orthogram' && (
        <div className="space-y-2">
          {orthoItems.map((item) => {
            const picked = orthoChoices[item.id];
            const renderedGap = picked === 'без знака' ? '' : picked || '..';
            return (
              <div
                key={item.id}
                className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2"
              >
                <div className="text-base font-extrabold text-[var(--primary-dark)] font-mono">
                  {item.prefix}
                  <span className="px-1.5 py-0.5 mx-0.5 rounded bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)]">
                    {renderedGap}
                  </span>
                  {item.suffix}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.options.map((opt) => (
                    <Button
                      key={opt}
                      type="button"
                      size="sm"
                      disabled={isReadOnly}
                      variant={picked === opt ? 'accent' : 'outline'}
                      onClick={() => {
                        setOrthoChoices((prev) => ({ ...prev, [item.id]: opt }));
                        setFeedback(null);
                        setIsSuccess(false);
                      }}
                    >
                      {opt}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeMode === 'stress' && (
        <div className="space-y-2">
          {stressItems.map((word) => {
            const chosen = stressChoices[word.id];
            return (
              <div
                key={word.id}
                className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-xs font-bold text-[var(--text-muted)]">Слово:</span>
                <div className="flex flex-wrap gap-1.5">
                  {word.syllables.map((syl, idx) => {
                    const active = chosen === idx;
                    const vowelIdx = findPrimaryVowelIndex(syl);
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => {
                          setStressChoices((prev) => ({ ...prev, [word.id]: idx }));
                          setFeedback(null);
                          setIsSuccess(false);
                        }}
                        className={`px-3 py-2 pt-2.5 rounded-[var(--radius-sm)] border-2 text-sm font-extrabold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                            : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {active && vowelIdx >= 0 ? (
                          <span>
                            {syl.slice(0, vowelIdx)}
                            <span className="relative inline-block leading-none">
                              {syl[vowelIdx]}
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 text-xs font-black text-[var(--accent)] leading-none"
                              >
                                ´
                              </span>
                            </span>
                            {syl.slice(vowelIdx + 1)}
                          </span>
                        ) : (
                          syl
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeMode === 'punctuation' && (
        <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-sm sm:text-base font-bold leading-relaxed">
            {punctItem.segments.map((seg, idx) => (
              <React.Fragment key={idx}>
                <span>{seg}</span>
                {idx < punctItem.segments.length - 1 && (
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => {
                      const opts = punctItem.options;
                      const current = punctChoices[idx] || '∅';
                      const nextOpt = opts[(opts.indexOf(current) + 1) % opts.length];
                      setPunctChoices((prev) => prev.map((v, i) => (i === idx ? nextOpt : v)));
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                    className="px-2 py-0.5 rounded-[var(--radius-sm)] border-2 border-[var(--accent)] bg-[var(--hl-bg)] text-[var(--hl-text)] font-mono text-sm font-black cursor-pointer min-w-[30px]"
                    title={`Натисніть, щоб змінити розділовий знак (слот ${idx + 1})`}
                  >
                    {punctChoices[idx] || '∅'}
                  </button>
                )}
              </React.Fragment>
            ))}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Торкніться підсвіченої кнопки, щоб перемкнути знак ({punctItem.options.join(' / ')}). Знак «∅» означає пропуск без знака.
          </p>
        </div>
      )}

      {!isReadOnly && (
        <div className="flex justify-end">
          <Button type="button" variant="accent" size="md" onClick={handleVerify}>
            ✓ Перевірити грамотність
          </Button>
        </div>
      )}

      {feedback && (
        <div className={`status-panel ${isSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
          {feedback}
        </div>
      )}
    </div>
  );
};

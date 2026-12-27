import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { CanvasStageShell } from '../../components/canvas/CanvasStageShell';
import { Button } from '../../components/ui/Button';
import { drawDualCodedMarker, LiveThemePalette } from '../../utils/themeColors';
import { stableConfigSignature } from '../shared/errorProgressPolicy';
import {
  createRoundLogAccumulator,
  type RoundLogAccumulator,
} from '../shared/roundLogBuilder';

export type HistoricalSourcesMode = 'sources_classify' | 'fact_vs_judgment' | 'century_timeline';
export type HistoricalSourceKind = 'material' | 'written' | 'oral' | 'visual';

export interface HistoricalSourceItem {
  id: string;
  title: string;
  hint?: string;
  expectedKind: HistoricalSourceKind;
}

export interface FactJudgmentItem {
  id: string;
  statement: string;
  expectedType: 'fact' | 'judgment';
  reason?: string;
}

export interface CenturyPromptItem {
  id: string;
  year: number;
  era: 'ad' | 'bc';
  eventLabel: string;
  expectedCentury: number;
  expectedMillennium: number;
}

export interface HistoricalSourcesConfig {
  mode?: HistoricalSourcesMode | 'all';
  sources?: HistoricalSourceItem[];
  statements?: FactJudgmentItem[];
  yearChallenge?: CenturyPromptItem;
  instruction?: string;
}

const SOURCE_KINDS: Array<{ id: HistoricalSourceKind; label: string; glyph: string }> = [
  { id: 'material', label: 'Речове', glyph: '🏺' },
  { id: 'written', label: 'Писемне', glyph: '📜' },
  { id: 'oral', label: 'Усне', glyph: '🗣️' },
  { id: 'visual', label: 'Візуальне', glyph: '🖼️' },
];

const DEFAULT_SOURCES: HistoricalSourceItem[] = [
  {
    id: 'src_coin',
    title: 'Срібник князя Володимира (монета X–XI ст.)',
    hint: 'Матеріальний предмет минулого, знайдений археологами.',
    expectedKind: 'material',
  },
  {
    id: 'src_chronicle',
    title: 'Уривок з «Повісті минулих літ»',
    hint: 'Текст, зафіксований літописцем на пергаменті.',
    expectedKind: 'written',
  },
  {
    id: 'src_duma',
    title: 'Народна історична дума про козака Голоту',
    hint: 'Передавалась усно кобзарями з покоління в покоління.',
    expectedKind: 'oral',
  },
  {
    id: 'src_fresco',
    title: 'Фреска Софійського собору та давня мініатюра',
    hint: 'Зображальне свідчення побуту й одягу.',
    expectedKind: 'visual',
  },
];

const DEFAULT_STATEMENTS: FactJudgmentItem[] = [
  {
    id: 'fj_1',
    statement: 'У 988 році князь Володимир запровадив християнство на Русі.',
    expectedType: 'fact',
    reason: 'Подія й дата підтверджені незалежними літописними свідченнями.',
  },
  {
    id: 'fj_2',
    statement: 'Лицарство доби Середньовіччя було найсправедливішим суспільством усіх часів.',
    expectedType: 'judgment',
    reason: 'Слово «найсправедливішим» виражає суб’єктивну оцінку, а не перевірюваний факт.',
  },
  {
    id: 'fj_3',
    statement: 'У 1710 році було укладено Конституцію Пилипа Орлика.',
    expectedType: 'fact',
    reason: 'Існує збережений текст документа та конкретна дата ухвалення.',
  },
  {
    id: 'fj_4',
    statement: 'Подорож козаків чайками завжди була легкою і приємною пригодою.',
    expectedType: 'judgment',
    reason: 'Оцінне узагальнення («завжди легкою й приємною»).',
  },
];

const DEFAULT_YEAR_CHALLENGES: CenturyPromptItem[] = [
  { id: 'yc_988', year: 988, era: 'ad', eventLabel: '988 р. н. е. — Хрещення Русі', expectedCentury: 10, expectedMillennium: 1 },
  { id: 'yc_1648', year: 1648, era: 'ad', eventLabel: '1648 р. н. е. — Початок Визвольної війни', expectedCentury: 17, expectedMillennium: 2 },
  { id: 'yc_450bc', year: 450, era: 'bc', eventLabel: '450 р. до н. е. — Свідчення Геродота про скіфів', expectedCentury: 5, expectedMillennium: 1 },
  { id: 'yc_1991', year: 1991, era: 'ad', eventLabel: '1991 р. н. е. — Відновлення незалежності України', expectedCentury: 20, expectedMillennium: 2 },
];

const ROMAN_NUMERALS = [
  '',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
  'XIII',
  'XIV',
  'XV',
  'XVI',
  'XVII',
  'XVIII',
  'XIX',
  'XX',
  'XXI',
];

function toRoman(num: number): string {
  return ROMAN_NUMERALS[num] || String(num);
}

export const HistoricalSourcesLabEngine: React.FC<EngineProps<HistoricalSourcesConfig>> = ({
  config,
  topicPayload,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  onHintRequest,
  isReadOnly = false,
}) => {
  const configSignature = useMemo(
    () =>
      stableConfigSignature({
        mode: config.mode,
        sources: config.sources,
        statements: config.statements,
        yearChallenge: config.yearChallenge,
        instruction: config.instruction,
        chapterId: topicPayload?.chapterId,
      }),
    [config.mode, config.sources, config.statements, config.yearChallenge, config.instruction, topicPayload?.chapterId]
  );

  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;
  const [activeMode, setActiveMode] = useState<HistoricalSourcesMode>(lockedMode || 'sources_classify');

  const sources = useMemo(
    () => (Array.isArray(config.sources) && config.sources.length > 0 ? config.sources : DEFAULT_SOURCES),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configSignature]
  );
  const statements = useMemo(
    () => (Array.isArray(config.statements) && config.statements.length > 0 ? config.statements : DEFAULT_STATEMENTS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configSignature]
  );

  const [challengeIdx, setChallengeIdx] = useState(0);
  const yearChallenge = useMemo(
    () => config.yearChallenge || DEFAULT_YEAR_CHALLENGES[challengeIdx % DEFAULT_YEAR_CHALLENGES.length],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configSignature, challengeIdx]
  );

  const [sourceChoices, setSourceChoices] = useState<Record<string, HistoricalSourceKind>>({});
  const [fjChoices, setFjChoices] = useState<Record<string, 'fact' | 'judgment'>>({});
  const [selectedCentury, setSelectedCentury] = useState<number>(10);
  const [selectedMillennium, setSelectedMillennium] = useState<number>(1);
  const [selectedEra, setSelectedEra] = useState<'ad' | 'bc'>('ad');

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const attemptHistoryRef = useRef<RoundLogAccumulator>(createRoundLogAccumulator());

  useEffect(() => {
    attemptHistoryRef.current = createRoundLogAccumulator();
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    setSourceChoices({});
    setFjChoices({});
    setSelectedCentury(10);
    setSelectedMillennium(1);
    setSelectedEra('ad');
    setFeedback(null);
    setIsSuccess(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configSignature]);

  useEffect(() => {
    onStateChange?.({
      activeMode,
      sourceChoices,
      fjChoices,
      selectedCentury,
      selectedMillennium,
      selectedEra,
      yearChallengeId: yearChallenge.id,
    });
  }, [activeMode, sourceChoices, fjChoices, selectedCentury, selectedMillennium, selectedEra, yearChallenge.id, onStateChange]);

  const drawTimeline = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, palette: LiveThemePalette) => {
      ctx.fillStyle = palette.surface;
      ctx.fillRect(0, 0, w, h);

      const midY = h * 0.56;
      const zeroX = w * 0.34;
      const padX = 28;

      // Era shaded strips
      ctx.fillStyle = palette.surfaceAlt;
      ctx.fillRect(padX, 26, zeroX - padX, h - 54);
      ctx.fillStyle = palette.hlBg;
      ctx.fillRect(zeroX, 26, w - padX - zeroX, h - 54);

      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(padX, 26, w - padX * 2, h - 54);

      // Axis line
      ctx.strokeStyle = palette.primaryDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(padX + 6, midY);
      ctx.lineTo(w - padX - 6, midY);
      ctx.stroke();

      // Divider (between 1 BC and 1 AD — no year zero!)
      ctx.strokeStyle = palette.errBorder;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(zeroX, 24);
      ctx.lineTo(zeroX, h - 24);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = palette.textMuted;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('до н. е.', (padX + zeroX) / 2, 42);
      ctx.fillText('Межа ер (0 року немає)', zeroX, 19);
      ctx.fillText('н. е. (нова ера)', (zeroX + w - padX) / 2, 42);

      // Century ticks for AD (I, V, X, XV, XX, XXI)
      [1, 5, 10, 15, 20, 21].forEach((c) => {
        const tx = zeroX + ((c - 0.5) / 21) * (w - padX - zeroX - 16);
        ctx.strokeStyle = palette.borderHover;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tx, midY - 6);
        ctx.lineTo(tx, midY + 6);
        ctx.stroke();
        ctx.fillStyle = palette.textMuted;
        ctx.font = '10px sans-serif';
        ctx.fillText(`${toRoman(c)}`, tx, midY + 20);
      });

      // BC ticks (X, V, I)
      [10, 5, 1].forEach((c) => {
        const tx = zeroX - ((c - 0.5) / 11) * (zeroX - padX - 14);
        ctx.strokeStyle = palette.borderHover;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tx, midY - 6);
        ctx.lineTo(tx, midY + 6);
        ctx.stroke();
        ctx.fillStyle = palette.textMuted;
        ctx.font = '10px sans-serif';
        ctx.fillText(`${toRoman(c)}`, tx, midY + 20);
      });

      // Target year marker (from challenge) & user selected century marker
      const userX =
        selectedEra === 'bc'
          ? zeroX - ((Math.min(10, selectedCentury) - 0.5) / 11) * (zeroX - padX - 14)
          : zeroX + ((selectedCentury - 0.5) / 21) * (w - padX - zeroX - 16);

      drawDualCodedMarker(ctx, 'target', userX, midY, 8, palette.accent, palette.surface, 2);

      ctx.fillStyle = palette.primaryDark;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Ваш вибір: ${toRoman(selectedCentury)} ст. ${selectedEra === 'bc' ? 'до н. е.' : 'н. е.'} (${selectedMillennium} тис.)`,
        w / 2,
        h - 8
      );
    },
    [selectedCentury, selectedMillennium, selectedEra]
  );

  const handleReset = () => {
    if (isReadOnly) return;
    setSourceChoices({});
    setFjChoices({});
    setSelectedCentury(10);
    setSelectedMillennium(1);
    setSelectedEra('ad');
    setFeedback(null);
    setIsSuccess(false);
  };

  const handleVerify = () => {
    if (activeMode === 'sources_classify') {
      const missing = sources.filter((s) => !sourceChoices[s.id]);
      if (missing.length > 0) {
        setIsSuccess(false);
        setFeedback(`📜 Класифікуйте всі джерела (залишилося: ${missing.length}).`);
        onWrongAttempt?.({
          signature: 'sources_incomplete',
          expected: sources.length,
          actual: sources.length - missing.length,
          misconceptionHint: 'Оберіть вид історичного джерела (речове, писемне, усне чи візуальне) для кожної картки.',
        });
        return;
      }

      const wrong = sources.filter((s) => sourceChoices[s.id] !== s.expectedKind);
      if (wrong.length === 0) {
        const labelKind = (k: HistoricalSourceKind) =>
          SOURCE_KINDS.find((sk) => sk.id === k)?.label || k;
        sources.forEach((s, idx) => {
          attemptHistoryRef.current.recordCorrect({
            roundId: s.id,
            roundIndex: idx,
            promptText: s.title,
            expectedAnswer: labelKind(s.expectedKind),
            chosenAnswer: labelKind(sourceChoices[s.id]),
          });
        });
        const roundsLog = attemptHistoryRef.current.buildRoundsLog(
          sources.map((s, idx) => ({
            roundId: s.id,
            roundIndex: idx,
            promptText: s.title,
            expectedAnswer: labelKind(s.expectedKind),
            fallbackUserAnswer: labelKind(sourceChoices[s.id]),
          }))
        );
        setIsSuccess(true);
        setFeedback('✅ Усі історичні джерела класифіковано безпомилково!');
        onSubmitAnswer?.({ mode: activeMode, sourceChoices, roundsLog });
      } else {
        const labelKind = (k: HistoricalSourceKind) =>
          SOURCE_KINDS.find((sk) => sk.id === k)?.label || k;
        wrong.forEach((w) => {
          const idx = sources.findIndex((s) => s.id === w.id);
          attemptHistoryRef.current.recordWrong({
            roundId: w.id,
            roundIndex: Math.max(0, idx),
            promptText: w.title,
            expectedAnswer: labelKind(w.expectedKind),
            wrongAnswer: labelKind(sourceChoices[w.id]),
          });
        });
        setIsSuccess(false);
        const firstWrong = wrong[0];
        setFeedback(`🔍 Перевірте «${firstWrong.title}»: ${firstWrong.hint || 'зверніть увагу на спосіб фіксації інформації'}.`);
        onWrongAttempt?.({
          signature: `source_kind_${firstWrong.id}`,
          expected: firstWrong.expectedKind,
          actual: sourceChoices[firstWrong.id],
          misconceptionHint: firstWrong.hint || 'Речові джерела — це артефакти; писемні — тексти; усні — пісні/перекази.',
        });
      }
      return;
    }

    if (activeMode === 'fact_vs_judgment') {
      const missing = statements.filter((s) => !fjChoices[s.id]);
      if (missing.length > 0) {
        setIsSuccess(false);
        setFeedback(`⚖️ Позначте «Факт» або «Судження» для кожного твердження (залишилося: ${missing.length}).`);
        onWrongAttempt?.({
          signature: 'fact_judgment_incomplete',
          expected: statements.length,
          actual: statements.length - missing.length,
          misconceptionHint: 'Факт можна перевірити за датами й джерелами, а судження містить особисту оцінку.',
        });
        return;
      }

      const labelFj = (t: 'fact' | 'judgment') => (t === 'fact' ? 'Факт' : 'Судження');
      const wrong = statements.filter((s) => fjChoices[s.id] !== s.expectedType);
      if (wrong.length === 0) {
        statements.forEach((s, idx) => {
          attemptHistoryRef.current.recordCorrect({
            roundId: s.id,
            roundIndex: idx,
            promptText: s.statement,
            expectedAnswer: labelFj(s.expectedType),
            chosenAnswer: labelFj(fjChoices[s.id]),
          });
        });
        const roundsLog = attemptHistoryRef.current.buildRoundsLog(
          statements.map((s, idx) => ({
            roundId: s.id,
            roundIndex: idx,
            promptText: s.statement,
            expectedAnswer: labelFj(s.expectedType),
            fallbackUserAnswer: labelFj(fjChoices[s.id]),
          }))
        );
        setIsSuccess(true);
        setFeedback('✅ Ви впевнено відрізняєте історичні факти від оцінкових суджень!');
        onSubmitAnswer?.({ mode: activeMode, fjChoices, roundsLog });
      } else {
        wrong.forEach((w) => {
          const idx = statements.findIndex((s) => s.id === w.id);
          attemptHistoryRef.current.recordWrong({
            roundId: w.id,
            roundIndex: Math.max(0, idx),
            promptText: w.statement,
            expectedAnswer: labelFj(w.expectedType),
            wrongAnswer: labelFj(fjChoices[w.id]),
          });
        });
        setIsSuccess(false);
        const first = wrong[0];
        setFeedback(`🔎 Уточніть твердження «${first.statement.slice(0, 48)}…»: ${first.reason || ''}`);
        onWrongAttempt?.({
          signature: `fact_vs_judgment_${first.id}`,
          expected: first.expectedType,
          actual: fjChoices[first.id],
          misconceptionHint: first.reason || 'Шукайте оцінні слова («найкращий», «завжди») vs перевірювані дати.',
        });
      }
      return;
    }

    // century_timeline mode
    const okEra = selectedEra === yearChallenge.era;
    const okCentury = selectedCentury === yearChallenge.expectedCentury;
    const okMillennium = selectedMillennium === yearChallenge.expectedMillennium;

    if (okEra && okCentury && okMillennium) {
      setIsSuccess(true);
      setFeedback(
        `✅ Точно! ${yearChallenge.year} р. ${yearChallenge.era === 'bc' ? 'до н. е.' : 'н. е.'} — це ${toRoman(yearChallenge.expectedCentury)} століття, ${yearChallenge.expectedMillennium} тисячоліття.`
      );
      onSubmitAnswer?.({
        mode: activeMode,
        yearChallengeId: yearChallenge.id,
        selectedCentury,
        selectedMillennium,
        selectedEra,
      });
    } else {
      setIsSuccess(false);
      const hintText = `Щоб визначити століття, відкиньте дві останні цифри року та додайте 1 (якщо рік не закінчується на 00).`;
      setFeedback(
        `🕰️ Не зовсім: ${yearChallenge.eventLabel} — це не ${toRoman(selectedCentury)} ст. ${selectedEra === 'bc' ? 'до н. е.' : 'н. е.'}. ${hintText}`
      );
      onWrongAttempt?.({
        signature: `century_mismatch_${yearChallenge.year}`,
        expected: { century: yearChallenge.expectedCentury, millennium: yearChallenge.expectedMillennium, era: yearChallenge.era },
        actual: { century: selectedCentury, millennium: selectedMillennium, era: selectedEra },
        misconceptionHint: hintText,
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        <span>
          {config.instruction ||
            (activeMode === 'sources_classify'
              ? '🏺 Класифікуйте історичні джерела за способом збереження свідчень.'
              : activeMode === 'fact_vs_judgment'
              ? '⚖️ Відрізніть перевірюваний історичний факт від оцінкового судження.'
              : `🕰️ Визначте еру, століття та тисячоліття для події: ${yearChallenge.eventLabel}`)}
        </span>
        {onHintRequest && (
          <Button type="button" size="sm" variant="outline" onClick={onHintRequest}>
            💡 Підказка
          </Button>
        )}
      </div>

      {!lockedMode && (
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'sources_classify' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('sources_classify');
              setFeedback(null);
            }}
          >
            🏺 Види джерел
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'fact_vs_judgment' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('fact_vs_judgment');
              setFeedback(null);
            }}
          >
            ⚖️ Факт vs Судження
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'century_timeline' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('century_timeline');
              setFeedback(null);
            }}
          >
            🕰️ Століття і шкала часу
          </Button>
        </div>
      )}

      {activeMode === 'sources_classify' && (
        <div className="space-y-2.5">
          {sources.map((src) => {
            const picked = sourceChoices[src.id];
            return (
              <div
                key={src.id}
                className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2"
              >
                <div className="text-sm font-bold text-[var(--primary-dark)]">{src.title}</div>
                <div className="flex flex-wrap gap-1.5">
                  {SOURCE_KINDS.map((k) => (
                    <Button
                      key={k.id}
                      type="button"
                      size="sm"
                      disabled={isReadOnly}
                      variant={picked === k.id ? 'accent' : 'outline'}
                      onClick={() => {
                        setSourceChoices((prev) => ({ ...prev, [src.id]: k.id }));
                        setFeedback(null);
                        setIsSuccess(false);
                      }}
                    >
                      {k.glyph} {k.label}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
          {!isReadOnly && (
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={handleReset}>
                ↺ Скинути
              </Button>
              <Button type="button" size="md" variant="accent" onClick={handleVerify}>
                ✓ Перевірити джерела
              </Button>
            </div>
          )}
        </div>
      )}

      {activeMode === 'fact_vs_judgment' && (
        <div className="space-y-2.5">
          {statements.map((st) => {
            const picked = fjChoices[st.id];
            return (
              <div
                key={st.id}
                className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2"
              >
                <div className="text-sm font-semibold text-[var(--text)]">{st.statement}</div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={isReadOnly}
                    variant={picked === 'fact' ? 'accent' : 'outline'}
                    onClick={() => {
                      setFjChoices((prev) => ({ ...prev, [st.id]: 'fact' }));
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                  >
                    ● Факт (перевірюваний)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isReadOnly}
                    variant={picked === 'judgment' ? 'accent' : 'outline'}
                    onClick={() => {
                      setFjChoices((prev) => ({ ...prev, [st.id]: 'judgment' }));
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                  >
                    ▲ Оцінкове судження
                  </Button>
                </div>
              </div>
            );
          })}
          {!isReadOnly && (
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={handleReset}>
                ↺ Скинути
              </Button>
              <Button type="button" size="md" variant="accent" onClick={handleVerify}>
                ✓ Перевірити аналіз
              </Button>
            </div>
          )}
        </div>
      )}

      {activeMode === 'century_timeline' && (
        <div className="space-y-3">
          {!config.yearChallenge && !isReadOnly && (
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_YEAR_CHALLENGES.map((yc, idx) => (
                <Button
                  key={yc.id}
                  type="button"
                  size="sm"
                  variant={challengeIdx === idx ? 'accent' : 'outline'}
                  onClick={() => {
                    setChallengeIdx(idx);
                    setFeedback(null);
                    setIsSuccess(false);
                  }}
                >
                  {yc.year} {yc.era === 'bc' ? 'до н. е.' : 'н. е.'}
                </Button>
              ))}
            </div>
          )}

          <CanvasStageShell
            logicalWidth={540}
            logicalHeight={185}
            portraitLogicalHeight={250}
            onDraw={drawTimeline}
            mobileHint={yearChallenge.eventLabel}
            liveDescription={`Лінія часу: обрано ${toRoman(selectedCentury)} століття, ${selectedMillennium} тисячоліття.`}
            onReset={handleReset}
            onVerify={handleVerify}
            verifyLabel="✓ Перевірити століття"
            isReadOnly={isReadOnly}
            footerLeft={<span>Подія: {yearChallenge.eventLabel}</span>}
          />

          {!isReadOnly && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-1.5">
                <div className="text-xs font-bold text-[var(--primary-dark)]">1. Ера</div>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={selectedEra === 'bc' ? 'accent' : 'outline'}
                    onClick={() => setSelectedEra('bc')}
                  >
                    до н. е.
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={selectedEra === 'ad' ? 'accent' : 'outline'}
                    onClick={() => setSelectedEra('ad')}
                  >
                    н. е.
                  </Button>
                </div>
              </div>

              <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-1.5">
                <div className="text-xs font-bold text-[var(--primary-dark)]">2. Століття (римськими)</div>
                <div className="flex flex-wrap gap-1">
                  {[1, 5, 10, 11, 17, 20, 21].map((c) => (
                    <Button
                      key={c}
                      type="button"
                      size="sm"
                      variant={selectedCentury === c ? 'accent' : 'outline'}
                      onClick={() => setSelectedCentury(c)}
                    >
                      {toRoman(c)}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-1.5">
                <div className="text-xs font-bold text-[var(--primary-dark)]">3. Тисячоліття</div>
                <div className="flex gap-1.5">
                  {[1, 2, 3].map((m) => (
                    <Button
                      key={m}
                      type="button"
                      size="sm"
                      variant={selectedMillennium === m ? 'accent' : 'outline'}
                      onClick={() => setSelectedMillennium(m)}
                    >
                      {m} тис.
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          )}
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

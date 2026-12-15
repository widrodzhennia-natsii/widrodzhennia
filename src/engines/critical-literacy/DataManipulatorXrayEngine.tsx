import React, { useEffect, useMemo, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';

export interface XrayCaseSpec {
  id: string;
  audience: 'kid' | 'adult';
  label: string;
  headline: string;
  claimText: string;
  seriesLabels: string[];
  values: number[];
  truncatedMin: number;
  honestMin: number;
  maxVal: number;
  unit: string;
  sampleSize: number;
  expectedTags: string[];
  tagOptions: string[];
  explanation: string;
}

const DEFAULT_CASES: XrayCaseSpec[] = [
  {
    id: 'truncated_sales',
    audience: 'adult',
    label: 'Графік (обрізана вісь Y)',
    headline: '«Стрімкий стрибок результатів компанії за квартал!»',
    claimText:
      'Автор реклами показує графік від 96 до 104, де стовпчик IV кв. виглядає у 5 разів вищим за I кв.',
    seriesLabels: ['I кв.', 'II кв.', 'III кв.', 'IV кв.'],
    values: [97, 98, 99, 102],
    truncatedMin: 96,
    honestMin: 0,
    maxVal: 110,
    unit: 'од.',
    sampleSize: 1200,
    expectedTags: ['Обрізана вісь Y', 'Штучне перебільшення масштабу'],
    tagOptions: [
      'Обрізана вісь Y',
      'Штучне перебільшення масштабу',
      'Мала вибірка (n < 30)',
      'Помилка вижилого',
    ],
    explanation:
      'Насправді зростання становить лише +5% (з 97 до 102). Обрізка осі Y нижче нуля візуально спотворює пропорції.',
  },
  {
    id: 'small_sample_kid',
    audience: 'kid',
    label: 'Детектив реклами (вибірка)',
    headline: '«9 із 10 гравців обрали супер-напій!»',
    claimText:
      'Дрібним шрифтом зазначено, що опитали лише 5 друзів автора реклами, а шкала починається з 80%.',
    seriesLabels: ['Супер-напій', 'Вода', 'Сік'],
    values: [89, 86, 85],
    truncatedMin: 82,
    honestMin: 0,
    maxVal: 100,
    unit: '%',
    sampleSize: 5,
    expectedTags: ['Мала вибірка (n < 30)', 'Обрізана вісь Y'],
    tagOptions: [
      'Мала вибірка (n < 30)',
      'Обрізана вісь Y',
      'Кореляція ≠ причина',
      'Доведена наукова норма',
    ],
    explanation:
      'Опитування 5 людей не є репрезентативним (n = 5), а обрізана шкала від 82% штучно робить різницю величезною.',
  },
  {
    id: 'survivorship_finance',
    audience: 'adult',
    label: 'Фінансова пастка (вижилий)',
    headline: '«100% учасників нашого клубу заробили на курсах!»',
    claimText:
      'Опитування провели лише серед 12 фіналістів, які залишилися до кінця, не врахувавши 240 тих, хто втратив кошти й пішов.',
    seriesLabels: ['Залишились (успіх)', 'Вибули (втрати)'],
    values: [12, 240],
    truncatedMin: 0,
    honestMin: 0,
    maxVal: 260,
    unit: 'осіб',
    sampleSize: 12,
    expectedTags: ['Помилка вижилого', 'Прихована база порівняння'],
    tagOptions: [
      'Помилка вижилого',
      'Прихована база порівняння',
      'Обрізана вісь Y',
      'Незалежний аудит',
    ],
    explanation:
      'Коли рахують лише тих, хто «вижив» і залишився на виду, створюється ілюзія 100% успіху без урахування 240 невдач.',
  },
];

export const DataManipulatorXrayEngine: React.FC<EngineProps> = ({
  config,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const hasCustom = Boolean(config?.headline && Array.isArray(config?.values));
  const [caseIdx, setCaseIdx] = useState(0);

  const activeCase = useMemo<XrayCaseSpec>(() => {
    if (hasCustom) {
      return {
        id: 'custom',
        audience: config.audience === 'kid' ? 'kid' : 'adult',
        label: config.title || 'Рентген даних',
        headline: String(config.headline),
        claimText: String(config.claimText || config.instruction || ''),
        seriesLabels: Array.isArray(config.seriesLabels)
          ? config.seriesLabels.map(String)
          : (config.values as any[]).map((_, i) => `Пункт ${i + 1}`),
        values: (config.values as any[]).map(Number),
        truncatedMin: Number(config.truncatedMin ?? 0),
        honestMin: Number(config.honestMin ?? 0),
        maxVal: Number(config.maxVal ?? 100),
        unit: String(config.unit || ''),
        sampleSize: Number(config.sampleSize ?? 10),
        expectedTags: Array.isArray(config.expectedTags)
          ? config.expectedTags.map(String)
          : ['Обрізана вісь Y'],
        tagOptions: Array.isArray(config.tagOptions)
          ? config.tagOptions.map(String)
          : ['Обрізана вісь Y', 'Мала вибірка (n < 30)', 'Помилка вижилого', 'Кореляція ≠ причина'],
        explanation: String(
          config.explanation || 'Чесна шкала від нуля та перевірка вибірки повертають реальні пропорції.'
        ),
      };
    }
    return DEFAULT_CASES[caseIdx] || DEFAULT_CASES[0];
  }, [hasCustom, config, caseIdx]);

  const [yBase, setYBase] = useState<number>(activeCase.truncatedMin);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPortraitStage, setIsPortraitStage] = useState(false);

  useEffect(() => {
    setYBase(activeCase.truncatedMin);
    setSelectedTags([]);
    setFeedback(null);
  }, [activeCase.id, activeCase.truncatedMin, config]);

  const switchCase = (idx: number) => {
    const next = DEFAULT_CASES[idx] || DEFAULT_CASES[0];
    setCaseIdx(idx);
    setYBase(next.truncatedMin);
    setSelectedTags([]);
    setFeedback(null);
  };

  const toggleTag = (tag: string) => {
    if (isReadOnly) return;
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
    setFeedback(null);
  };

  const isAxisHonest =
    activeCase.truncatedMin === activeCase.honestMin || yBase <= activeCase.honestMin + 2;

  const handleVerify = () => {
    if (!isAxisHonest && activeCase.truncatedMin > activeCase.honestMin) {
      const hint = 'Спочатку вирівняйте вісь Y до чесного нуля (0) за допомогою повзунка або кнопки рентгену!';
      setFeedback({
        ok: false,
        text: hint,
      });
      onWrongAttempt?.({ signature: 'xray_axis_still_truncated', expected: activeCase.honestMin, actual: yBase, misconceptionHint: hint });
      return;
    }

    const expectedSet = new Set(activeCase.expectedTags);
    const chosenSet = new Set(selectedTags);
    const allExpectedPicked = activeCase.expectedTags.every((t) => chosenSet.has(t));
    const noExtraWrong = selectedTags.every((t) => expectedSet.has(t));

    if (allExpectedPicked && noExtraWrong) {
      setFeedback({
        ok: true,
        text: `✅ Маніпуляцію викрито! ${activeCase.explanation}`,
      });
      onSubmitAnswer?.({ caseId: activeCase.id, selectedTags, yBase });
    } else {
      const hint = 'Перевірте вибрані ознаки маніпуляції: зіставте значення стовпчиків, початок осі Y та розмір вибірки n.';
      setFeedback({
        ok: false,
        text: hint,
      });
      onWrongAttempt?.({ signature: 'xray_tags_mismatch', expected: activeCase.expectedTags, actual: selectedTags, misconceptionHint: hint });
    }
  };

  const span = Math.max(1, activeCase.maxVal - yBase);

  return (
    <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-extrabold text-[var(--primary-dark)]">
            🔍 Рентген даних та медіаграмотність
          </h4>
          <p className="text-xs font-bold text-[var(--text)] mt-0.5">{activeCase.headline}</p>
        </div>
        {!hasCustom && (
          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_CASES.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => switchCase(idx)}
                className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                  caseIdx === idx
                    ? 'bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)]'
                    : 'bg-[var(--surface-alt)] text-[var(--text)] border-[var(--border)]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {activeCase.claimText && (
        <div className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] text-xs font-semibold text-[var(--text)] leading-relaxed">
          {activeCase.claimText}
        </div>
      )}

      {/* Interactive SVG Chart X-Ray */}
      <div className="p-3 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-extrabold text-[var(--primary-dark)]">
            Початок осі Y: {yBase} {activeCase.unit}{' '}
            {yBase > activeCase.honestMin ? '⚠️ (Обрізано!)' : '✅ (Чесний нуль)'}
          </span>
          <span
            className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[11px] font-extrabold ${
              activeCase.sampleSize < 30
                ? 'bg-[var(--sem-warn-bg)] border-[var(--sem-warn-border)] text-[var(--sem-warn-text)]'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
            }`}
          >
            Вибірка: n = {activeCase.sampleSize}{' '}
            {activeCase.sampleSize < 30 ? '(замала!)' : '(достатня)'}
          </span>
        </div>

        <SafeCanvasStage
          onNarrowChange={setIsPortraitStage}
          expandTitle={activeCase.label}
          mobileHint="Порівняйте висоту стовпчиків після відновлення чесного нуля"
          liveDescription={`Початок осі Y: ${yBase} ${activeCase.unit}, вибірка n = ${activeCase.sampleSize}`}
        >
          {(() => {
            const chartH = isPortraitStage ? 235 : 175;
            const axisBottom = chartH - 34;
            const maxBarH = axisBottom - 26;
            return (
              <svg
                viewBox={`0 0 420 ${chartH}`}
                className="w-full h-auto bg-[var(--surface)] block"
                role="img"
                aria-label={`Стовпчикова діаграма з початком осі Y на рівні ${yBase}`}
              >
                <line x1="52" y1="18" x2="52" y2={axisBottom} stroke="var(--text-muted)" strokeWidth="1.5" />
                <line x1="52" y1={axisBottom} x2="404" y2={axisBottom} stroke="var(--text-muted)" strokeWidth="1.5" />
                <text x="6" y="26" fontSize="12" fill="var(--text-muted)" fontWeight="bold">
                  {activeCase.maxVal}
                </text>
                <text x="6" y={axisBottom} fontSize="12" fill="var(--text-muted)" fontWeight="bold">
                  {yBase}
                </text>

                {activeCase.values.map((val, idx) => {
                  const count = activeCase.values.length;
                  const slotW = 330 / Math.max(1, count);
                  const barW = Math.min(54, slotW * 0.56);
                  const cx = 66 + slotW * idx + slotW / 2;
                  const ratio = Math.max(0.03, Math.min(1, (val - yBase) / span));
                  const barH = Math.round(ratio * maxBarH);
                  const yPos = axisBottom - barH;
                  return (
                    <g key={idx}>
                      <rect
                        x={cx - barW / 2}
                        y={yPos}
                        width={barW}
                        height={barH}
                        rx="4"
                        fill={idx === 0 ? 'var(--accent)' : 'var(--primary)'}
                        opacity={idx === 0 ? 0.95 : 0.72}
                      />
                      <text
                        x={cx}
                        y={Math.max(14, yPos - 5)}
                        textAnchor="middle"
                        fontSize="12"
                        fontWeight="bold"
                        fill="var(--text)"
                      >
                        {val} {activeCase.unit}
                      </text>
                      <text
                        x={cx}
                        y={chartH - 12}
                        textAnchor="middle"
                        fontSize="12"
                        fontWeight="bold"
                        fill="var(--text-muted)"
                      >
                        {activeCase.seriesLabels[idx] || `#${idx + 1}`}
                      </text>
                    </g>
                  );
                })}
              </svg>
            );
          })()}
        </SafeCanvasStage>

        {activeCase.truncatedMin > activeCase.honestMin && (
          <div className="flex flex-wrap items-end gap-3 pt-1 min-w-0 max-w-full">
            <div className="flex-1 min-w-[min(220px,100%)]">
              <PrecisionRangeControl
                label="Масштаб осі Y (початок шкали)"
                value={yBase}
                min={activeCase.honestMin}
                max={activeCase.truncatedMin}
                step={activeCase.maxVal <= 20 ? 0.5 : 1}
                fineStep={activeCase.maxVal <= 20 ? 0.5 : 1}
                allowDecimals={activeCase.maxVal <= 20}
                unit={activeCase.unit}
                disabled={isReadOnly}
                onChange={(val) => {
                  setYBase(val);
                  setFeedback(null);
                }}
                compact
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isReadOnly}
              onClick={() => setYBase(yBase === activeCase.honestMin ? activeCase.truncatedMin : activeCase.honestMin)}
            >
              {yBase === activeCase.honestMin ? 'Повернути маніпуляцію' : '🎯 Показати чесну вісь (0)'}
            </Button>
          </div>
        )}
      </div>

      {/* Manipulation / Fallacy Tags */}
      <div className="space-y-2">
        <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
          Позначте виявлені прийоми маніпуляції або когнітивні хиби:
        </div>
        <div className="flex flex-wrap gap-2">
          {activeCase.tagOptions.map((tag) => {
            const active = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                disabled={isReadOnly}
                onClick={() => toggleTag(tag)}
                aria-pressed={active}
                className={`px-3 py-1.5 rounded-[var(--radius-sm)] border-2 text-xs font-extrabold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                }`}
              >
                {active ? '☑ ' : '☐ '}
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`status-panel text-xs ${
            feedback.ok ? 'status-panel--success' : 'status-panel--warning'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {!isReadOnly && (
        <div className="flex justify-end">
          <Button type="button" variant="primary" size="sm" onClick={handleVerify}>
            Зафіксувати розбір →
          </Button>
        </div>
      )}
    </div>
  );
};

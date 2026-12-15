import React, { useEffect, useMemo, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';

export type PercentRatioMode = 'percent_bar' | 'average';

export interface PercentRatioConfig {
  mode?: PercentRatioMode | 'all';
  wholeValue?: number;
  initialPercent?: number;
  targetPercent?: number;
  initialValues?: number[];
  targetAverage?: number;
  instruction?: string;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export const PercentRatioBalanceEngine: React.FC<EngineProps<PercentRatioConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;
  const [activeMode, setActiveMode] = useState<PercentRatioMode>(lockedMode || 'percent_bar');

  const wholeValue = config.wholeValue ?? 200;
  const targetPercent = config.targetPercent ?? 25;
  const [percent, setPercent] = useState<number>(config.initialPercent ?? 10);

  const [values, setValues] = useState<number[]>(
    Array.isArray(config.initialValues) && config.initialValues.length > 0
      ? config.initialValues
      : [10, 14, 18, 10]
  );
  const targetAverage = config.targetAverage ?? 15;

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  useEffect(() => {
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    setPercent(config.initialPercent ?? 10);
    setValues(
      Array.isArray(config.initialValues) && config.initialValues.length > 0
        ? config.initialValues
        : [10, 14, 18, 10]
    );
    setFeedback(null);
    setIsSuccess(false);
  }, [config]);

  const partValue = Number(((wholeValue * percent) / 100).toFixed(2));
  const decimalRatio = Number((percent / 100).toFixed(2));
  const g = gcd(percent, 100);
  const reducedNum = percent / g;
  const reducedDen = 100 / g;

  const avgSum = values.reduce((a, b) => a + b, 0);
  const currentAvg = values.length > 0 ? Number((avgSum / values.length).toFixed(2)) : 0;

  useEffect(() => {
    onStateChange?.({
      mode: activeMode,
      percent,
      partValue,
      decimalRatio,
      values,
      currentAvg,
    });
  }, [activeMode, percent, partValue, decimalRatio, values, currentAvg, onStateChange]);

  const handleVerify = () => {
    if (activeMode === 'percent_bar') {
      if (percent === targetPercent) {
        setIsSuccess(true);
        setFeedback(
          `✅ Точно! ${percent}% = ${decimalRatio} = ${reducedNum}/${reducedDen}, а від ${wholeValue} це становить ${partValue}.`
        );
        onSubmitAnswer?.({ mode: 'percent_bar', percent, partValue, decimalRatio });
      } else {
        setIsSuccess(false);
        const hint = `Зараз ${percent}% (${partValue} з ${wholeValue}). Підберіть на сітці рівно ${targetPercent}% — пам’ятайте, 1% це 1/100 цілого.`;
        setFeedback(`📊 ${hint}`);
        onWrongAttempt?.({
          signature: `percent_got_${percent}_exp_${targetPercent}`,
          expected: targetPercent,
          actual: percent,
          misconceptionHint: hint,
        });
      }
      return;
    }

    if (Math.abs(currentAvg - targetAverage) <= 0.05) {
      setIsSuccess(true);
      setFeedback(
        `✅ Баланс знайдено! Середнє арифметичне (${values.join(' + ')}) / ${values.length} = ${currentAvg}.`
      );
      onSubmitAnswer?.({ mode: 'average', values, average: currentAvg });
    } else {
      setIsSuccess(false);
      const hint = `Зараз середнє = ${currentAvg} (сума ${avgSum} / ${values.length}). Потрібно, щоб середнє дорівнювало ${targetAverage} (сума ${
        targetAverage * values.length
      }).`;
      setFeedback(`⚖️ ${hint}`);
      onWrongAttempt?.({
        signature: `avg_got_${currentAvg}_exp_${targetAverage}`,
        expected: targetAverage,
        actual: currentAvg,
        misconceptionHint: hint,
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          (activeMode === 'percent_bar'
            ? `💯 Встановіть ${targetPercent}% на сітці сотих та простежте зв’язок: відсотки ↔ дріб ↔ частина від ${wholeValue}.`
            : `⚖️ Змініть значення стовпчиків так, щоб середнє арифметичне (рівень вирівнювання) дорівнювало ${targetAverage}.`)}
      </div>

      {!lockedMode && (
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'percent_bar' ? 'accent' : 'outline'}
            disabled={isReadOnly}
            onClick={() => {
              setActiveMode('percent_bar');
              setFeedback(null);
              setIsSuccess(false);
            }}
          >
            💯 Відсотки й частки (10×10)
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'average' ? 'accent' : 'outline'}
            disabled={isReadOnly}
            onClick={() => {
              setActiveMode('average');
              setFeedback(null);
              setIsSuccess(false);
            }}
          >
            📊 Середнє арифметичне
          </Button>
        </div>
      )}

      {activeMode === 'percent_bar' ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] items-center">
          <div className="md:col-span-6 flex flex-col items-center gap-2 min-w-0">
            <div
              className="grid grid-cols-10 gap-0.5 sm:gap-1 p-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] w-full max-w-[290px]"
              role="img"
              aria-label={`Сітка 10 на 10: зафарбовано ${percent} із 100 клітинок`}
            >
              {Array.from({ length: 100 }, (_, idx) => {
                const filled = idx < percent;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => {
                      setPercent(idx + 1);
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                    title={`${idx + 1}%`}
                    aria-label={`${idx + 1}%`}
                    className={`w-full aspect-square min-h-[22px] rounded-[2px] border transition-colors cursor-pointer touch-manipulation ${
                      filled
                        ? 'bg-[var(--accent)] border-[var(--primary-dark)]'
                        : 'bg-[var(--surface-alt)] border-[var(--border)] hover:border-[var(--accent)]'
                    }`}
                  />
                );
              })}
            </div>
            <span className="text-[11px] font-semibold text-[var(--text-muted)] text-center">
              Натисніть на клітинку або тягніть повзунок
            </span>
          </div>

          <div className="md:col-span-6 space-y-2.5">
            <PrecisionRangeControl
              label="Частка у відсотках"
              value={percent}
              min={0}
              max={100}
              step={5}
              fineStep={1}
              allowDecimals={false}
              unit="%"
              disabled={isReadOnly}
              onChange={(v) => {
                setPercent(v);
                setFeedback(null);
                setIsSuccess(false);
              }}
            />

            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
                <div className="text-[10px] text-[var(--text-muted)]">Десятковий дріб</div>
                <div className="font-mono text-sm text-[var(--primary-dark)]">{decimalRatio}</div>
              </div>
              <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
                <div className="text-[10px] text-[var(--text-muted)]">Звичайний дріб</div>
                <div className="font-mono text-sm text-[var(--primary-dark)]">
                  {percent === 0 ? '0' : `${reducedNum}/${reducedDen}`}
                </div>
              </div>
              <div className="col-span-2 p-2 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)]">
                {percent}% від {wholeValue} = <strong className="font-mono">{partValue}</strong>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span>
              Сума: <strong className="font-mono">{avgSum}</strong> · Кількість: <strong className="font-mono">{values.length}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] font-mono">
              Середнє = {currentAvg} (ціль: {targetAverage})
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {values.map((val, idx) => (
              <div
                key={idx}
                className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1.5"
              >
                <div className="h-20 flex items-end justify-center bg-[var(--bg)] rounded p-1 border border-[var(--border)] relative">
                  <div
                    className="w-8 rounded-t bg-[var(--accent)] transition-all"
                    style={{ height: `${Math.min(100, Math.max(8, (val / 30) * 100))}%` }}
                  />
                  <div
                    className="absolute left-0 right-0 border-t-2 border-dashed border-[var(--ok-border)]"
                    style={{ bottom: `${Math.min(95, Math.max(5, (targetAverage / 30) * 100))}%` }}
                    title={`Цільовий рівень: ${targetAverage}`}
                  />
                </div>
                <PrecisionRangeControl
                  label={`Число #${idx + 1}`}
                  value={val}
                  min={0}
                  max={30}
                  step={1}
                  fineStep={1}
                  disabled={isReadOnly}
                  onChange={(nextVal) => {
                    setValues((prev) => prev.map((x, i) => (i === idx ? nextVal : x)));
                    setFeedback(null);
                    setIsSuccess(false);
                  }}
                  compact
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="accent" size="md" onClick={handleVerify}>
            ✓ Перевірити розрахунок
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

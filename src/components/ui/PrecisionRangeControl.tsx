import React, { useEffect, useId, useState } from 'react';
import {
  clampAndRoundPrecision,
  getStepDecimals,
  parsePrecisionDraft,
  roundPrecisionValue,
  stepPrecisionValue,
} from './precisionRangeUtils';

export interface PrecisionRangeControlProps {
  label?: React.ReactNode;
  value: number;
  min: number;
  max: number;
  /** Visual/drag step for the range slider. Defaults to 1. Never blocks typed values within [min, max]. */
  step?: number;
  /** Fine step for − / + adjustment buttons. Defaults to step (or 1). */
  fineStep?: number;
  /** Allow fractional input (uses decimals up to `decimals`). Defaults to true if step/fineStep < 1. */
  allowDecimals?: boolean;
  /** Maximum decimal places kept after rounding. Defaults to max(2, step decimals). */
  decimals?: number;
  unit?: string;
  disabled?: boolean;
  onChange: (next: number) => void;
  showStepButtons?: boolean;
  compact?: boolean;
  ariaLabel?: string;
  readoutSuffix?: React.ReactNode;
  className?: string;
}

export const PrecisionRangeControl: React.FC<PrecisionRangeControlProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  fineStep,
  allowDecimals,
  decimals,
  unit,
  disabled = false,
  onChange,
  showStepButtons = true,
  compact = false,
  ariaLabel,
  readoutSuffix,
  className = '',
}) => {
  const inputId = useId();
  const effectiveFineStep = fineStep ?? Math.min(step, 1);
  const effectiveDecimals =
    decimals ??
    Math.max(
      allowDecimals === false ? 0 : 2,
      getStepDecimals(step),
      getStepDecimals(effectiveFineStep)
    );
  const canUseDecimals =
    allowDecimals ?? (step < 1 || effectiveFineStep < 1 || !Number.isInteger(value));

  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState<string>(() =>
    String(roundPrecisionValue(value, effectiveDecimals))
  );

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(roundPrecisionValue(value, effectiveDecimals)));
    }
  }, [value, isFocused, effectiveDecimals]);

  const commitDraft = (raw: string) => {
    const parsed = parsePrecisionDraft(raw, canUseDecimals);
    if (parsed === null) {
      // If decimals disallowed but user typed e.g. "12.7", allow rounding to integer on commit
      if (!canUseDecimals) {
        const relaxed = parsePrecisionDraft(raw, true);
        if (relaxed !== null) {
          const roundedInt = clampAndRoundPrecision(Math.round(relaxed), min, max, 0);
          onChange(roundedInt);
          setDraft(String(roundedInt));
          return;
        }
      }
      setDraft(String(roundPrecisionValue(value, effectiveDecimals)));
      return;
    }
    const committed = clampAndRoundPrecision(
      parsed,
      min,
      max,
      canUseDecimals ? effectiveDecimals : 0
    );
    onChange(committed);
    setDraft(String(committed));
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextRaw = e.target.value;
    setDraft(nextRaw);
    const parsed = parsePrecisionDraft(nextRaw, canUseDecimals);
    if (parsed !== null && parsed >= min && parsed <= max) {
      const nextVal = roundPrecisionValue(parsed, canUseDecimals ? effectiveDecimals : 0);
      if (nextVal !== value) {
        onChange(nextVal);
      }
    }
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = clampAndRoundPrecision(
      Number(e.target.value),
      min,
      max,
      canUseDecimals ? effectiveDecimals : 0
    );
    onChange(nextVal);
  };

  const isAlignedToStep =
    step > 0 && Math.abs((value - min) / step - Math.round((value - min) / step)) < 1e-4;
  const clampedSliderValue = Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
  const resolvedAriaLabel =
    ariaLabel || (typeof label === 'string' ? label : 'Точне налаштування значення');

  return (
    <div className={`space-y-1.5 min-w-0 max-w-full ${className}`}>
      {(label || readoutSuffix) && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold min-w-0">
          {label && <label htmlFor={inputId} className="text-[var(--text)] min-w-0">{label}</label>}
          {readoutSuffix && (
            <span className="font-mono text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
              {readoutSuffix}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
        {showStepButtons && (
          <button
            type="button"
            disabled={disabled || value <= min}
            onClick={() =>
              onChange(
                stepPrecisionValue(
                  value,
                  -effectiveFineStep,
                  min,
                  max,
                  canUseDecimals ? effectiveDecimals : 0
                )
              )
            }
            aria-label={`Зменшити (${resolvedAriaLabel}) на ${effectiveFineStep}${unit ? ` ${unit}` : ''}`}
            title={`−${effectiveFineStep}${unit ? ` ${unit}` : ''}`}
            className={`btn btn-outline p-0 text-xs font-black tabular-nums cursor-pointer disabled:opacity-40 ${
              compact ? 'w-6 h-7' : 'w-7 h-7'
            }`}
          >
            −
          </button>
        )}

        <input
          type="range"
          min={min}
          max={max}
          step={isAlignedToStep ? step : 'any'}
          disabled={disabled}
          value={clampedSliderValue}
          onChange={handleSliderChange}
          aria-label={resolvedAriaLabel}
          className="settings-range flex-1 min-w-[84px]"
        />

        {showStepButtons && (
          <button
            type="button"
            disabled={disabled || value >= max}
            onClick={() =>
              onChange(
                stepPrecisionValue(
                  value,
                  effectiveFineStep,
                  min,
                  max,
                  canUseDecimals ? effectiveDecimals : 0
                )
              )
            }
            aria-label={`Збільшити (${resolvedAriaLabel}) на ${effectiveFineStep}${unit ? ` ${unit}` : ''}`}
            title={`+${effectiveFineStep}${unit ? ` ${unit}` : ''}`}
            className={`btn btn-outline p-0 text-xs font-black tabular-nums cursor-pointer disabled:opacity-40 ${
              compact ? 'w-6 h-7' : 'w-7 h-7'
            }`}
          >
            +
          </button>
        )}

        <div className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 py-0.5 focus-within:border-[var(--accent)] min-w-0">
          <input
            id={inputId}
            type="text"
            inputMode={canUseDecimals ? 'decimal' : 'numeric'}
            disabled={disabled}
            value={draft}
            onFocus={(e) => {
              setIsFocused(true);
              e.currentTarget.select();
            }}
            onChange={handleTextChange}
            onBlur={() => {
              setIsFocused(false);
              commitDraft(draft);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitDraft(draft);
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setDraft(String(roundPrecisionValue(value, effectiveDecimals)));
                e.currentTarget.blur();
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                const next = stepPrecisionValue(
                  value,
                  effectiveFineStep,
                  min,
                  max,
                  canUseDecimals ? effectiveDecimals : 0
                );
                onChange(next);
                setDraft(String(next));
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                const next = stepPrecisionValue(
                  value,
                  -effectiveFineStep,
                  min,
                  max,
                  canUseDecimals ? effectiveDecimals : 0
                );
                onChange(next);
                setDraft(String(next));
              }
            }}
            aria-label={`Точне значення: ${resolvedAriaLabel}`}
            title={`Введіть точне число (${min}…${max})`}
            className={`bg-transparent font-mono font-extrabold text-[var(--primary-dark)] text-right tabular-nums outline-none disabled:opacity-60 ${
              compact ? 'w-12 text-xs' : 'w-14 text-xs sm:text-sm'
            }`}
          />
          {unit && (
            <span className="text-[11px] font-bold text-[var(--text-muted)] select-none whitespace-nowrap">
              {unit}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

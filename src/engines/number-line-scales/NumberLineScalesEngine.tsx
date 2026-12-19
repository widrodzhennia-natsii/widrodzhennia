import React, { useEffect, useMemo, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import {
  buildScaleTicks,
  clampScaleNumeric,
  normalizeHour,
  normalizeMinute,
  NumberLineScalesConfig,
  pad2,
  roundPrecision,
  SCALE_TITLE_BY_TYPE,
} from './scaleMath';
import { ScaleInstrumentSvg } from './ScaleInstrumentSvg';

export type { NumberLineScalesConfig };

export const NumberLineScalesEngine: React.FC<EngineProps<NumberLineScalesConfig>> = ({
  config,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const scaleType = config.scaleType || 'thermometer';
  const isClock = scaleType === 'clock';

  const toFinite = (val: unknown, fallback: number): number => {
    const n = Number(val);
    return val !== undefined && val !== null && val !== '' && Number.isFinite(n) ? n : fallback;
  };

  const min = toFinite(config.min, scaleType === 'thermometer' ? -20 : 0);
  const max = toFinite(
    config.max,
    scaleType === 'thermometer' ? 40 : scaleType === 'beaker' ? 200 : 15
  );
  const safeMax = max <= min ? min + 10 : max;
  const step = Math.max(
    0.1,
    toFinite(config.step, scaleType === 'beaker' ? 10 : scaleType === 'ruler' ? 0.5 : 1)
  );
  const unit = config.unit ?? (scaleType === 'thermometer' ? '°C' : scaleType === 'beaker' ? 'мл' : 'см');

  const initialNumeric = useMemo(() => {
    const fallback = min <= 0 && safeMax >= 0 ? 0 : min;
    const raw = toFinite(config.initialValue, fallback);
    return roundPrecision(Math.max(min, Math.min(safeMax, raw)));
  }, [config.initialValue, min, safeMax]);

  const targetNumeric = useMemo(() => {
    const raw = toFinite(config.targetValue, roundPrecision(min + (safeMax - min) * 0.6));
    return roundPrecision(Math.max(min, Math.min(safeMax, raw)));
  }, [config.targetValue, min, safeMax]);

  const numericTolerance = toFinite(config.tolerance, step * 0.05);

  const initH = normalizeHour(config.initialHour ?? 12);
  const initM = normalizeMinute(config.initialMinute ?? 0);
  const targetH = normalizeHour(config.targetHour ?? 3);
  const targetM = normalizeMinute(config.targetMinute ?? 30);

  const [value, setValue] = useState<number>(initialNumeric);
  const [hour, setHour] = useState<number>(initH);
  const [minute, setMinute] = useState<number>(initM);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccessState, setIsSuccessState] = useState(false);
  const [isPortraitStage, setIsPortraitStage] = useState(false);

  useEffect(() => {
    setValue(initialNumeric);
    setHour(initH);
    setMinute(initM);
    setFeedback(null);
    setIsSuccessState(false);
  }, [initialNumeric, initH, initM, config.scaleType, config.targetValue, config.targetHour, config.targetMinute]);

  const handleSetValue = (next: number) => {
    if (isReadOnly) return;
    setValue(clampScaleNumeric(next, min, safeMax, step));
    setFeedback(null);
    setIsSuccessState(false);
  };

  const handleExactValue = (next: number) => {
    if (isReadOnly) return;
    setValue(roundPrecision(Math.max(min, Math.min(safeMax, next))));
    setFeedback(null);
    setIsSuccessState(false);
  };

  const adjustClockMinutes = (deltaMinutes: number) => {
    if (isReadOnly) return;
    const total = (hour % 12) * 60 + minute + deltaMinutes;
    const wrapped = ((total % 720) + 720) % 720;
    setHour(normalizeHour(Math.floor(wrapped / 60)));
    setMinute(wrapped % 60);
    setFeedback(null);
    setIsSuccessState(false);
  };

  const handleReset = () => {
    if (isReadOnly) return;
    setValue(initialNumeric);
    setHour(initH);
    setMinute(initM);
    setFeedback(null);
    setIsSuccessState(false);
  };

  const handleConfirm = () => {
    if (isClock) {
      const hourMatch = hour % 12 === targetH % 12;
      const minMatch = Math.abs(minute - targetM) <= (config.tolerance ?? 0);
      if (hourMatch && minMatch) {
        setIsSuccessState(true);
        setFeedback(`🎯 Чудово! На годиннику рівно ${pad2(hour)}:${pad2(minute)}.`);
        onSubmitAnswer?.({ hour, minute });
      } else {
        setIsSuccessState(false);
        setFeedback(
          config.hideDigital
            ? `💡 Положення стрілок не збігається із завданням (${targetH}:${pad2(targetM)}). Перевірте коротку годинну й довгу хвилинну стрілки!`
            : `💡 Зараз виставлено ${hour}:${pad2(minute)}, а потрібно ${targetH}:${pad2(targetM)}. Відкоригуйте стрілки.`
        );
      }
      return;
    }

    const matched = Math.abs(value - targetNumeric) <= numericTolerance;
    if (matched) {
      setIsSuccessState(true);
      setFeedback(`🎯 Точно! Прилад показує ${value} ${unit}.`);
      onSubmitAnswer?.(value);
    } else {
      setIsSuccessState(false);
      const dirHint = value < targetNumeric ? 'Додайте' : 'Зменште';
      setFeedback(
        `💡 Зараз на шкалі ${value} ${unit}, а ціль — ${targetNumeric} ${unit}. ${dirHint} показання (ціна поділки: ${step} ${unit}).`
      );
    }
  };

  const ticks = useMemo(() => buildScaleTicks(min, safeMax, step), [min, safeMax, step]);
  const fillRatio = Math.max(0, Math.min(1, (value - min) / (safeMax - min)));

  return (
    <div className="p-2.5 sm:p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-2.5 sm:space-y-3 min-w-0 overflow-hidden">
      <div className="text-center space-y-0.5">
        <h4 className="text-sm font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
          {SCALE_TITLE_BY_TYPE[scaleType] || 'Шкала приладу'}
        </h4>
        <p className="text-xs text-[var(--text-muted)] font-medium">
          {config.instruction ||
            (isClock
              ? `Установіть на годиннику час ${targetH}:${pad2(targetM)}`
              : `Виставте показання ${targetNumeric} ${unit} на шкалі приладу`)}
          {!isReadOnly && (
            <span className="font-semibold text-[var(--primary-dark)]">
              {isClock
                ? ' · ✋ обертайте стрілку по циферблату'
                : ' · ✋ проведіть пальцем по шкалі'}
            </span>
          )}
        </p>
      </div>

      <SafeCanvasStage
        onNarrowChange={setIsPortraitStage}
        expandTitle={SCALE_TITLE_BY_TYPE[scaleType] || 'Шкала приладу'}
        mobileHint={isClock ? 'Обертайте стрілку або налаштуйте час нижче' : 'Проведіть пальцем по шкалі приладу'}
        liveDescription={
          isClock
            ? `Поточний час ${pad2(hour)}:${pad2(minute)}`
            : `Поточне показання ${value} ${unit}`
        }
        reserveOverlaySpace
        overlaySlot={
          feedback ? (
            <div className={`status-panel ${isSuccessState ? 'status-panel--success' : 'status-panel--warning'}`}>
              {feedback}
            </div>
          ) : undefined
        }
      >
        <div className="p-2 bg-[var(--surface)]">
          <ScaleInstrumentSvg
            scaleType={scaleType}
            value={value}
            unit={unit}
            fillRatio={fillRatio}
            ticks={ticks}
            hour={hour}
            minute={minute}
            isReadOnly={isReadOnly}
            isPortraitStage={isPortraitStage}
            onDragRatio={(ratio) => {
              const raw = min + ratio * (safeMax - min);
              handleSetValue(raw);
            }}
            onDragClockMinute={(nextMin) => {
              if (isReadOnly) return;
              if (minute > 45 && nextMin < 15) {
                setHour((h) => normalizeHour(h + 1));
              } else if (minute < 15 && nextMin > 45) {
                setHour((h) => normalizeHour(h - 1));
              }
              setMinute(normalizeMinute(nextMin));
              setFeedback(null);
              setIsSuccessState(false);
            }}
          />
        </div>
      </SafeCanvasStage>

      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)] text-xs font-bold tabular-nums min-h-[2.25rem]">
        {isClock ? (
          <>
            <span className="text-[var(--text-muted)]">
              Поділки: <strong className="text-[var(--text)]">12 год · 60 хв</strong>
            </span>
            <span className="font-mono text-sm font-extrabold text-[var(--primary-dark)]">
              {config.hideDigital ? 'Час: стрілки' : `${pad2(hour)}:${pad2(minute)}`}
            </span>
          </>
        ) : (
          <>
            <span className="text-[var(--text-muted)]">
              Ціна поділки: <strong className="text-[var(--text)]">{step} {unit}</strong>
            </span>
            <span className="font-mono text-sm font-extrabold text-[var(--primary-dark)]">
              Показання: {value} {unit}
            </span>
          </>
        )}
      </div>

      {!isReadOnly && (
        <div className="space-y-3">
          {!isClock ? (
            <>
              <PrecisionRangeControl
                ariaLabel="Значення шкали приладу"
                value={value}
                min={min}
                max={safeMax}
                step={step}
                fineStep={step >= 1 ? 1 : step}
                allowDecimals
                unit={unit}
                disabled={isReadOnly}
                onChange={handleExactValue}
              />
              <div className="flex flex-wrap items-center justify-center gap-1.5 min-w-0 max-w-full">
                <Button type="button" variant="outline" size="sm" disabled={value <= min} onClick={() => handleSetValue(value - step * 5)}>
                  −{roundPrecision(step * 5)}
                </Button>
                <Button type="button" variant="outline" size="sm" disabled={value <= min} onClick={() => handleSetValue(value - step)}>
                  −{step}
                </Button>
                <Button type="button" variant="outline" size="sm" disabled={value >= safeMax} onClick={() => handleSetValue(value + step)}>
                  +{step}
                </Button>
                <Button type="button" variant="outline" size="sm" disabled={value >= safeMax} onClick={() => handleSetValue(value + step * 5)}>
                  +{roundPrecision(step * 5)}
                </Button>
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              {!config.hideDigital && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <PrecisionRangeControl
                    label="Години"
                    value={hour}
                    min={1}
                    max={12}
                    step={1}
                    fineStep={1}
                    allowDecimals={false}
                    unit="год"
                    disabled={isReadOnly}
                    onChange={(nextH) => {
                      setHour(normalizeHour(nextH));
                      setFeedback(null);
                      setIsSuccessState(false);
                    }}
                    compact
                  />
                  <PrecisionRangeControl
                    label="Хвилини"
                    value={minute}
                    min={0}
                    max={59}
                    step={5}
                    fineStep={1}
                    allowDecimals={false}
                    unit="хв"
                    disabled={isReadOnly}
                    onChange={(nextM) => {
                      setMinute(normalizeMinute(nextM));
                      setFeedback(null);
                      setIsSuccessState(false);
                    }}
                    compact
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-1.5 min-w-0 max-w-full">
                <Button type="button" variant="outline" size="sm" onClick={() => adjustClockMinutes(-60)}>−1 год</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => adjustClockMinutes(60)}>+1 год</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => adjustClockMinutes(-5)}>−5 хв</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => adjustClockMinutes(5)}>+5 хв</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => adjustClockMinutes(-1)}>−1 хв</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => adjustClockMinutes(1)}>+1 хв</Button>
              </div>
            </div>
          )}
        </div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleReset}>↺ Скинути</Button>
          <Button type="button" variant="primary" onClick={handleConfirm} className="flex-1 min-w-[min(200px,100%)]">
            {isClock
              ? config.hideDigital ? 'Перевірити положення стрілок' : `Підтвердити час (${pad2(hour)}:${pad2(minute)})`
              : `Підтвердити (${value} ${unit})`}
          </Button>
        </div>
      )}
    </div>
  );
};

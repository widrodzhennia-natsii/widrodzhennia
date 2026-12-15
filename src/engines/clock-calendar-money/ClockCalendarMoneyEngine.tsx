import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { createCanvasHatchPattern, drawDualCodedMarker, readThemeColors } from '../../utils/themeColors';

export type ClockCalendarMoneyMode = 'clock_duration' | 'calendar' | 'money_change';

export interface ClockCalendarMoneyConfig {
  mode?: ClockCalendarMoneyMode | 'all';
  // Clock / duration
  startHour?: number;
  startMinute?: number;
  initialHour?: number;
  initialMinute?: number;
  targetHour?: number;
  targetMinute?: number;
  targetDurationMinutes?: number;
  // Calendar
  year?: number;
  month?: number; // 1..12
  startDay?: number;
  initialEndDay?: number;
  targetDay?: number;
  targetDaysDelta?: number;
  // Money (UAH / kop)
  itemName?: string;
  priceUah?: number;
  paidUah?: number;
  taskKind?: 'change' | 'pay';
  targetAmountUah?: number;
  instruction?: string;
}

const MONTH_NAMES_UA = [
  'Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
  'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень',
];

const WEEKDAYS_SHORT_UA = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const WEEKDAYS_FULL_UA = ['понеділок', 'вівторок', 'середа', 'четвер', 'п’ятниця', 'субота', 'неділя'];

const DENOMINATIONS_KOP: Array<{ kop: number; label: string; kind: 'note' | 'coin' }> = [
  { kop: 5000, label: '50 грн', kind: 'note' },
  { kop: 2000, label: '20 грн', kind: 'note' },
  { kop: 1000, label: '10 грн', kind: 'note' },
  { kop: 500, label: '5 грн', kind: 'coin' },
  { kop: 200, label: '2 грн', kind: 'coin' },
  { kop: 100, label: '1 грн', kind: 'coin' },
  { kop: 50, label: '50 коп', kind: 'coin' },
  { kop: 10, label: '10 коп', kind: 'coin' },
];

const formatTime24 = (totalMinutes: number) => {
  const norm = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const formatKop = (kop: number) => {
  const safe = Math.max(0, Math.round(kop));
  const uah = Math.floor(safe / 100);
  const remKop = safe % 100;
  if (remKop === 0) return `${uah} грн`;
  if (uah === 0) return `${remKop} коп`;
  return `${uah} грн ${String(remKop).padStart(2, '0')} коп`;
};

const getDaysInMonth = (year: number, month1Based: number) => {
  return new Date(year, month1Based, 0).getDate();
};

// Returns 0 = Monday .. 6 = Sunday
const getMondayFirstWeekday = (year: number, month1Based: number, day: number) => {
  const jsDay = new Date(year, month1Based - 1, day).getDay();
  return (jsDay + 6) % 7;
};

export const ClockCalendarMoneyEngine: React.FC<EngineProps<ClockCalendarMoneyConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const visualThemeKey = useVisualThemeKey();
  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;

  const [activeMode, setActiveMode] = useState<ClockCalendarMoneyMode>(
    lockedMode || 'clock_duration'
  );

  // Clock state (in minutes from 00:00)
  const startTotalMin = ((config.startHour ?? 9) * 60 + (config.startMinute ?? 15) + 1440) % 1440;
  const [currentMin, setCurrentMin] = useState<number>(
    config.initialHour !== undefined || config.initialMinute !== undefined
      ? ((config.initialHour ?? (config.startHour ?? 9)) * 60 + (config.initialMinute ?? (config.startMinute ?? 15)) + 1440) % 1440
      : startTotalMin
  );

  // Calendar state
  const year = Math.max(2000, Math.min(2099, Math.round(config.year ?? 2026)));
  const [month, setMonth] = useState<number>(() => Math.max(1, Math.min(12, Math.round(config.month ?? 9))));
  const maxDay = getDaysInMonth(year, month);
  const startDay = Math.max(1, Math.min(maxDay, Math.round(config.startDay ?? 3)));
  const [selectedDay, setSelectedDay] = useState<number>(() =>
    Math.max(1, Math.min(maxDay, Math.round(config.initialEndDay ?? startDay)))
  );

  // Money state (in kopecks)
  const itemName = config.itemName || 'Набір для креслення та зошит';
  const priceKop = Math.max(10, Math.round((config.priceUah ?? 37.5) * 100));
  const paidKop = Math.max(priceKop, Math.round((config.paidUah ?? 50) * 100));
  const taskKind = config.taskKind || 'change';
  const expectedKop =
    config.targetAmountUah !== undefined
      ? Math.round(config.targetAmountUah * 100)
      : taskKind === 'change'
      ? Math.max(0, paidKop - priceKop)
      : priceKop;

  const [pickedCoinsKop, setPickedCoinsKop] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    const sMin = ((config.startHour ?? 9) * 60 + (config.startMinute ?? 15) + 1440) % 1440;
    const initMin =
      config.initialHour !== undefined || config.initialMinute !== undefined
        ? ((config.initialHour ?? (config.startHour ?? 9)) * 60 + (config.initialMinute ?? (config.startMinute ?? 15)) + 1440) % 1440
        : sMin;
    setCurrentMin(initMin);

    const nextMonth = Math.max(1, Math.min(12, Math.round(config.month ?? 9)));
    const nextMax = getDaysInMonth(year, nextMonth);
    setMonth(nextMonth);
    setSelectedDay(Math.max(1, Math.min(nextMax, Math.round(config.initialEndDay ?? config.startDay ?? 3))));
    setPickedCoinsKop([]);
    setFeedback(null);
    setIsSuccess(false);
  }, [config, year]);

  const elapsedMinutes = (currentMin - startTotalMin + 1440) % 1440;
  const elapsedHoursPart = Math.floor(elapsedMinutes / 60);
  const elapsedMinsPart = elapsedMinutes % 60;
  const curHour24 = Math.floor(currentMin / 60);
  const curMinute = currentMin % 60;

  const daysDelta = selectedDay - startDay;
  const pickedTotalKop = pickedCoinsKop.reduce((acc, v) => acc + v, 0);

  useEffect(() => {
    onStateChange?.({
      activeMode,
      clock: { hour: curHour24, minute: curMinute, elapsedMinutes },
      calendar: { year, month, startDay, selectedDay, daysDelta },
      money: { priceKop, paidKop, pickedTotalKop, pickedCount: pickedCoinsKop.length },
    });
  }, [
    activeMode,
    curHour24,
    curMinute,
    elapsedMinutes,
    year,
    month,
    startDay,
    selectedDay,
    daysDelta,
    priceKop,
    paidKop,
    pickedTotalKop,
    pickedCoinsKop.length,
    onStateChange,
  ]);

  // Draw Clock Canvas when in clock_duration mode
  useEffect(() => {
    if (activeMode !== 'clock_duration') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = readThemeColors();
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, 0, w, h);

    // Left: Analog Clock
    const cx = 136;
    const cy = h / 2;
    const r = 98;

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = palette.surfaceAlt;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = palette.accent;
    ctx.stroke();

    // Elapsed arc on dial (start -> current, up to 12h)
    if (elapsedMinutes > 0 && elapsedMinutes < 720) {
      const aStart = ((startTotalMin % 720) / 720) * Math.PI * 2 - Math.PI / 2;
      const aEnd = aStart + (elapsedMinutes / 720) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r - 10, aStart, aEnd, false);
      ctx.closePath();
      ctx.fillStyle = palette.useDualCoding
        ? createCanvasHatchPattern(ctx, palette.accent, palette.hlBg, 8, 1.3)
        : palette.hlBg;
      ctx.fill();
    }

    // Hour & minute ticks
    for (let i = 0; i < 60; i++) {
      const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isHour = i % 5 === 0;
      const rIn = isHour ? r - 14 : r - 7;
      ctx.beginPath();
      ctx.moveTo(cx + rIn * Math.cos(ang), cy + rIn * Math.sin(ang));
      ctx.lineTo(cx + (r - 2) * Math.cos(ang), cy + (r - 2) * Math.sin(ang));
      ctx.strokeStyle = isHour ? palette.primaryDark : palette.borderHover;
      ctx.lineWidth = isHour ? 2.4 : 1.1;
      ctx.stroke();
    }

    // Numerals 1..12
    ctx.fillStyle = palette.text;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let hr = 1; hr <= 12; hr++) {
      const ang = (hr / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(String(hr), cx + (r - 27) * Math.cos(ang), cy + (r - 27) * Math.sin(ang));
    }

    // Start marker on outer rim
    const startMinAng = ((startTotalMin % 60) / 60) * Math.PI * 2 - Math.PI / 2;
    drawDualCodedMarker(
      ctx,
      'target',
      cx + (r + 8) * Math.cos(startMinAng),
      cy + (r + 8) * Math.sin(startMinAng),
      5,
      palette.okBorder,
      palette.surface,
      1.6
    );

    // Hour hand
    const hrAng = (((curHour24 % 12) + curMinute / 60) / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 50 * Math.cos(hrAng), cy + 50 * Math.sin(hrAng));
    ctx.strokeStyle = palette.primaryDark;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Minute hand
    const minAng = (curMinute / 60) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 76 * Math.cos(minAng), cy + 76 * Math.sin(minAng));
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = palette.accent;
    ctx.fill();

    // Right panel: Digital Readout + Duration Box
    const rx = 266;
    ctx.fillStyle = palette.surfaceAlt;
    ctx.strokeStyle = palette.borderHover;
    ctx.lineWidth = 1.6;
    ctx.fillRect(rx, 28, 194, 214);
    ctx.strokeRect(rx, 28, 194, 214);

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.textMuted;
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('ПОЧАТОК ПОДІЇ', rx + 97, 54);

    ctx.fillStyle = palette.text;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(formatTime24(startTotalMin), rx + 97, 78);

    ctx.fillStyle = palette.textMuted;
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('ПОТОЧНИЙ ЧАС', rx + 97, 114);

    ctx.fillStyle = palette.primaryDark;
    ctx.font = 'bold 30px monospace';
    ctx.fillText(formatTime24(currentMin), rx + 97, 146);

    ctx.strokeStyle = palette.border;
    ctx.beginPath();
    ctx.moveTo(rx + 18, 174);
    ctx.lineTo(rx + 176, 174);
    ctx.stroke();

    ctx.fillStyle = palette.textMuted;
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('ТРИВАЛІСТЬ', rx + 97, 196);

    ctx.fillStyle = palette.accent;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`${elapsedHoursPart} год ${elapsedMinsPart} хв (${elapsedMinutes} хв)`, rx + 97, 220);
  }, [activeMode, currentMin, startTotalMin, curHour24, curMinute, elapsedMinutes, elapsedHoursPart, elapsedMinsPart, visualThemeKey]);

  const handleClockCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isReadOnly || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    const px = (e.clientX - rect.left) * scaleX;
    const py = (e.clientY - rect.top) * scaleY;

    const cx = 136;
    const cy = canvasRef.current.height / 2;
    const dx = px - cx;
    const dy = py - cy;
    if (Math.hypot(dx, dy) > 120) return;

    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    const snappedMinute = (Math.round(deg / 30) * 5) % 60;
    setCurrentMin(curHour24 * 60 + snappedMinute);
    setFeedback(null);
    setIsSuccess(false);
  };

  // Calendar grid computation
  const calendarCells = useMemo(() => {
    const firstWeekday = getMondayFirstWeekday(year, month, 1);
    const totalDays = getDaysInMonth(year, month);
    const cells: Array<{ day: number | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null });
    for (let d = 1; d <= totalDays; d++) cells.push({ day: d });
    return cells;
  }, [year, month]);

  const handleVerify = () => {
    if (activeMode === 'clock_duration') {
      const okDur =
        config.targetDurationMinutes === undefined || elapsedMinutes === config.targetDurationMinutes;
      const okHour = config.targetHour === undefined || curHour24 === config.targetHour;
      const okMin = config.targetMinute === undefined || curMinute === config.targetMinute;

      if (okDur && okHour && okMin) {
        setIsSuccess(true);
        setFeedback(
          `✅ Точний час ${formatTime24(currentMin)}! Тривалість від ${formatTime24(startTotalMin)} становить ${elapsedHoursPart} год ${elapsedMinsPart} хв.`
        );
        onSubmitAnswer?.({ hour: curHour24, minute: curMinute, elapsedMinutes });
      } else {
        setIsSuccess(false);
        setFeedback(
          `🕒 Зараз ${formatTime24(currentMin)} (минуло ${elapsedMinutes} хв). Підправте стрілки годинника за умовою задачі.`
        );
      }
      return;
    }

    if (activeMode === 'calendar') {
      const okDay = config.targetDay === undefined || selectedDay === config.targetDay;
      const okDelta = config.targetDaysDelta === undefined || daysDelta === config.targetDaysDelta;
      if (okDay && okDelta) {
        setIsSuccess(true);
        setFeedback(
          `✅ Вірно! ${selectedDay} ${MONTH_NAMES_UA[month - 1].toLowerCase()} (${
            WEEKDAYS_FULL_UA[getMondayFirstWeekday(year, month, selectedDay)]
          }) — різниця ${daysDelta} дн.`
        );
        onSubmitAnswer?.({ year, month, startDay, selectedDay, daysDelta });
      } else {
        setIsSuccess(false);
        setFeedback(`📅 Обрано ${selectedDay} число (різниця від ${startDay}-го: ${daysDelta} дн.). Перевірте умову задачі.`);
      }
      return;
    }

    // Money mode
    if (pickedTotalKop === expectedKop) {
      setIsSuccess(true);
      setFeedback(`✅ Точно! Зібрано ${formatKop(pickedTotalKop)}.`);
      onSubmitAnswer?.({ pickedTotalKop, coins: pickedCoinsKop });
    } else {
      setIsSuccess(false);
      const diff = expectedKop - pickedTotalKop;
      setFeedback(
        diff > 0
          ? `🪙 Зараз зібрано ${formatKop(pickedTotalKop)}. Не вистачає ще ${formatKop(diff)}.`
          : `🪙 Зараз зібрано ${formatKop(pickedTotalKop)}. Перебір на ${formatKop(Math.abs(diff))} — приберіть зайве.`
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          (activeMode === 'clock_duration'
            ? '🕒 Встановіть потрібний час на стрілковому годиннику або перевірте тривалість події.'
            : activeMode === 'calendar'
            ? `📅 Від ${startDay} ${MONTH_NAMES_UA[month - 1].toLowerCase()} відрахуйте потрібну кількість днів і натисніть на дату в календарі.`
            : `🛒 Товар «${itemName}» коштує ${formatKop(priceKop)}. Оплата: ${formatKop(paidKop)}. Зберіть ${
                taskKind === 'change' ? 'правильну решту' : 'потрібну суму'
              } монетами й купюрами.`)}
      </div>

      {!lockedMode && (
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'clock_duration' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('clock_duration');
              setFeedback(null);
            }}
          >
            🕒 Годинник і час
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'calendar' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('calendar');
              setFeedback(null);
            }}
          >
            📅 Календар
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'money_change' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('money_change');
              setFeedback(null);
            }}
          >
            🪙 Побутові розрахунки (грн)
          </Button>
        </div>
      )}

      {/* 1. CLOCK & DURATION */}
      {activeMode === 'clock_duration' && (
        <div className="space-y-3">
          <SafeCanvasStage
            mobileHint={`${formatTime24(startTotalMin)} → ${formatTime24(currentMin)} (тривалість ${elapsedHoursPart} год ${elapsedMinsPart} хв)`}
            liveDescription={`Годинник: початковий час ${formatTime24(startTotalMin)}, встановлений час ${formatTime24(currentMin)}, тривалість інтервалу ${elapsedHoursPart} годин ${elapsedMinsPart} хвилин.`}
            mobileFullHelp="Натискайте на циферблат, щоб встановити хвилинну стрілку (з кроком 5 хвилин), або додавайте години та хвилини кнопками нижче."
          >
            <canvas
              ref={canvasRef}
              width={480}
              height={270}
              onClick={handleClockCanvasClick}
              className="w-full max-w-full h-auto block cursor-pointer bg-[var(--surface)]"
              aria-label="Стрілковий та електронний годинник"
            />
          </SafeCanvasStage>

          {!isReadOnly && (
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
              <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                <Button type="button" size="sm" variant="outline" onClick={() => setCurrentMin((m) => (m - 60 + 1440) % 1440)}>−1 год</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setCurrentMin((m) => (m - 15 + 1440) % 1440)}>−15 хв</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setCurrentMin((m) => (m - 5 + 1440) % 1440)}>−5 хв</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setCurrentMin((m) => (m + 5) % 1440)}>+5 хв</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setCurrentMin((m) => (m + 15) % 1440)}>+15 хв</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setCurrentMin((m) => (m + 60) % 1440)}>+1 год</Button>
              </div>
              <Button type="button" size="md" variant="accent" onClick={handleVerify}>
                ✓ Перевірити час
              </Button>
            </div>
          )}
        </div>
      )}

      {/* 2. CALENDAR */}
      {activeMode === 'calendar' && (
        <div className="space-y-2.5">
          <div className="p-2 sm:p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <span className="text-sm font-extrabold text-[var(--primary-dark)]">
                📅 {MONTH_NAMES_UA[month - 1]} {year}
              </span>
              {!isReadOnly && (
                <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const nextM = month === 1 ? 12 : month - 1;
                      setMonth(nextM);
                      setSelectedDay((d) => Math.min(d, getDaysInMonth(year, nextM)));
                    }}
                  >
                    ◀ Попередній
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const nextM = month === 12 ? 1 : month + 1;
                      setMonth(nextM);
                      setSelectedDay((d) => Math.min(d, getDaysInMonth(year, nextM)));
                    }}
                  >
                    Наступний ▶
                  </Button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-extrabold text-[var(--text-muted)]">
              {WEEKDAYS_SHORT_UA.map((wd) => (
                <div key={wd} className="py-1">{wd}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 min-w-0">
              {calendarCells.map((cell, idx) => {
                if (cell.day === null) {
                  return <div key={`empty_${idx}`} className="min-h-[42px]" />;
                }
                const d = cell.day;
                const isStart = d === startDay;
                const isEnd = d === selectedDay;
                const minRange = Math.min(startDay, selectedDay);
                const maxRange = Math.max(startDay, selectedDay);
                const inSpan = d > minRange && d < maxRange;

                return (
                  <button
                    key={d}
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => {
                      setSelectedDay(d);
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                    className={`min-h-[42px] py-0.5 rounded-[var(--radius-sm)] border text-xs font-extrabold cursor-pointer transition-colors flex flex-col items-center justify-center ${
                      isEnd
                        ? 'bg-[var(--accent)] text-[var(--accent-text)] border-[var(--primary-dark)] ring-2 ring-[var(--accent)]'
                        : isStart
                        ? 'bg-[var(--ok-bg)] text-[var(--ok-text)] border-[var(--ok-border)]'
                        : inSpan
                        ? 'bg-[var(--hl-bg)] text-[var(--hl-text)] border-[var(--hl-border)] border-dashed'
                        : 'bg-[var(--surface-alt)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)]'
                    }`}
                    title={`${d} ${MONTH_NAMES_UA[month - 1]}`}
                  >
                    <span>{d}</span>
                    {(isStart || isEnd) && (
                      <span className="text-[10px] leading-none">
                        {isStart && isEnd ? '●◆' : isStart ? '● старт' : '◆ фініш'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-bold">
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
              Початок (●): <span className="font-mono text-[var(--primary-dark)]">{startDay} {MONTH_NAMES_UA[month - 1].slice(0, 3)}.</span>
            </div>
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
              Кінець (◆): <span className="font-mono text-[var(--primary-dark)]">{selectedDay} ({WEEKDAYS_FULL_UA[getMondayFirstWeekday(year, month, selectedDay)]})</span>
            </div>
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
              Інтервал: <span className="font-mono text-[var(--primary-dark)]">
                {daysDelta} дн. ({Math.floor(Math.abs(daysDelta) / 7)} тиж. {Math.abs(daysDelta) % 7} дн.)
              </span>
            </div>
          </div>

          {!isReadOnly && (
            <div className="flex justify-end">
              <Button type="button" size="md" variant="accent" onClick={handleVerify}>
                ✓ Перевірити дату
              </Button>
            </div>
          )}
        </div>
      )}

      {/* 3. HOUSEHOLD MONEY & CHANGE */}
      {activeMode === 'money_change' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-bold">
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
              Вартість покупки: <div className="font-mono text-sm text-[var(--primary-dark)]">{formatKop(priceKop)}</div>
            </div>
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
              Оплачено покупцем: <div className="font-mono text-sm text-[var(--primary-dark)]">{formatKop(paidKop)}</div>
            </div>
            <div className="p-2.5 rounded-[var(--radius-sm)] border-2 border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)]">
              Зібрано вами: <div className="font-mono text-sm font-extrabold">{formatKop(pickedTotalKop)}</div>
            </div>
          </div>

          {!isReadOnly && (
            <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                Натискайте на купюри (▭) та монети (◯), щоб набрати суму:
              </div>
              <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                {DENOMINATIONS_KOP.map((d) => (
                  <Button
                    key={d.kop}
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setPickedCoinsKop((prev) => [...prev, d.kop]);
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                  >
                    <span className="font-mono">{d.kind === 'note' ? '▭' : '◯'}</span>
                    <span>+{d.label}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {pickedCoinsKop.length > 0 && (
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
              <span className="text-xs font-bold text-[var(--text-muted)]">У кошику:</span>
              {pickedCoinsKop.map((kop, idx) => (
                <span
                  key={`${kop}_${idx}`}
                  className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border-hover)] bg-[var(--surface)] text-xs font-mono font-bold"
                >
                  {formatKop(kop)}
                </span>
              ))}
            </div>
          )}

          {!isReadOnly && (
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
              <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pickedCoinsKop.length === 0}
                  onClick={() => {
                    setPickedCoinsKop((prev) => prev.slice(0, -1));
                    setFeedback(null);
                  }}
                >
                  ↩ Прибрати останнє
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pickedCoinsKop.length === 0}
                  onClick={() => {
                    setPickedCoinsKop([]);
                    setFeedback(null);
                  }}
                >
                  🗑 Очистити
                </Button>
              </div>
              <Button type="button" size="md" variant="accent" onClick={handleVerify}>
                ✓ Перевірити суму
              </Button>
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

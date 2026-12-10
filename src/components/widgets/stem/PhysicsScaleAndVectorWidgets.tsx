import React from 'react';
import { SvgHatchDefs, useWidgetHatchIds } from '../SvgHatchDefs';
import { WidgetDefinition, numArg, strArg } from '../widget.types';
import { useSurfacePointerDrag } from '../../../hooks/useSurfacePointerDrag';

export const VectorsSvg: React.FC<{ f1: number; f2: number; opposite: boolean }> = ({ f1, f2, opposite }) => {
  const res = opposite ? f1 - f2 : f1 + f2;
  const cx = 140;
  const s1 = Math.min(95, Math.max(18, Math.abs(f1) * 4.5));
  const s2 = Math.min(95, Math.max(18, Math.abs(f2) * 4.5));

  return (
    <svg viewBox="0 0 300 96" className="w-full max-w-[390px] h-auto" role="img" aria-label="Вектори сил">
      <circle cx={cx} cy="40" r="7" fill="var(--primary-dark)" />
      {/* Vector F1 -> right */}
      <line x1={cx} y1="36" x2={cx + s1} y2="36" stroke="var(--accent)" strokeWidth="3" />
      <polygon points={`${cx + s1 + 7},36 ${cx + s1 - 1},31 ${cx + s1 - 1},41`} fill="var(--accent)" />
      <text x={cx + s1 / 2} y="25" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--accent)">
        F₁={f1}
      </text>

      {/* Vector F2 -> opposite (left) or same (right lower) */}
      {opposite ? (
        <>
          <line x1={cx} y1="44" x2={cx - s2} y2="44" stroke="var(--text)" strokeWidth="3" strokeDasharray="4 2" />
          <polygon points={`${cx - s2 - 7},44 ${cx - s2 + 1},39 ${cx - s2 + 1},49`} fill="var(--text)" />
          <text x={cx - s2 / 2} y="62" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--text)">
            F₂={f2}
          </text>
        </>
      ) : (
        <>
          <line x1={cx} y1="48" x2={cx + s2} y2="48" stroke="var(--ok-border)" strokeWidth="3" strokeDasharray="4 2" />
          <polygon points={`${cx + s2 + 7},48 ${cx + s2 - 1},43 ${cx + s2 - 1},53`} fill="var(--ok-border)" />
          <text x={cx + s2 / 2} y="64" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--ok-text)">
            F₂={f2}
          </text>
        </>
      )}

      <text x="150" y="86" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        Рівнодійна R = {Math.abs(res)} ({res >= 0 ? '→ вправо' : '← вліво'})
      </text>
    </svg>
  );
};

export const ScaleGaugeSvg: React.FC<{
  type: 'thermometer' | 'beaker';
  min: number;
  max: number;
  value: number;
  step: number;
  unit: string;
  interactive?: boolean;
  onChangeValue?: (nextVal: number) => void;
}> = ({ type, min, max, value, step, unit, interactive = false, onChangeValue }) => {
  const ids = useWidgetHatchIds();
  const safeMax = max <= min ? min + 10 : max;
  const clamped = Math.max(min, Math.min(safeMax, value));
  const fillRatio = (clamped - min) / (safeMax - min);
  const safeStep = Math.max(0.1, step);
  const totalTicks = Math.max(2, Math.min(24, Math.round((safeMax - min) / safeStep)));
  const majorStride = totalTicks <= 10 ? 2 : 5;

  const canDrag = interactive && Boolean(onChangeValue);
  const topY = type === 'beaker' ? 16 : 14;
  const botY = type === 'beaker' ? 104 : 96;
  const scaleH = botY - topY;

  const { surfaceRef, bindPointerDrag } = useSurfacePointerDrag<SVGSVGElement>({
    viewWidth: 240,
    viewHeight: 124,
    disabled: !canDrag,
    onPoint: ({ y }) => {
      const ratio = Math.max(0, Math.min(1, (botY - y) / scaleH));
      const raw = min + ratio * (safeMax - min);
      const snapped = Math.round(raw / safeStep) * safeStep;
      const rounded = Math.round(Math.max(min, Math.min(safeMax, snapped)) * 10) / 10;
      onChangeValue?.(rounded);
    },
  });

  if (type === 'beaker') {
    const liqY = botY - fillRatio * scaleH;
    return (
      <svg
        ref={surfaceRef}
        viewBox="0 0 240 124"
        className={`block mx-auto w-full max-w-[320px] h-auto select-none ${
          canDrag ? 'cursor-ns-resize touch-none' : ''
        }`}
        role="img"
        aria-label={`Мензурка: ${clamped} ${unit}`}
        {...bindPointerDrag}
      >
        <SvgHatchDefs ids={ids} />
        <path
          d="M 54 14 L 62 20 L 62 106 Q 62 112 68 112 L 136 112 Q 142 112 142 106 L 142 16 L 150 14"
          fill="var(--surface-alt)"
          stroke="var(--text)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {fillRatio > 0 && (
          <>
            <rect
              x="64"
              y={liqY}
              width="76"
              height={Math.max(4, 110 - liqY)}
              rx="3"
              fill={`url(#${ids.diagA})`}
            />
            <line x1="64" y1={liqY} x2="140" y2={liqY} stroke="var(--accent)" strokeWidth="2.2" />
          </>
        )}
        {Array.from({ length: totalTicks + 1 }).map((_, idx) => {
          const r = idx / totalTicks;
          const y = botY - r * scaleH;
          const v = Math.round((min + r * (safeMax - min)) * 10) / 10;
          const isMaj = idx % majorStride === 0 || idx === totalTicks;
          return (
            <g key={idx}>
              <line x1={isMaj ? 118 : 128} y1={y} x2="141" y2={y} stroke="var(--text)" strokeWidth={isMaj ? 1.5 : 0.9} />
              {isMaj && (
                <text x="147" y={y + 3} fontSize="9.5" fontWeight="700" fill="var(--text)" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {v}
                </text>
              )}
            </g>
          );
        })}
        <text x="196" y="54" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {clamped} {unit}
        </text>
        <text x="196" y="72" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-muted)">
          Поділка: {safeStep}
        </text>
      </svg>
    );
  }

  // Thermometer inline mini-gauge
  const colY = botY - fillRatio * scaleH;

  return (
    <svg
      ref={surfaceRef}
      viewBox="0 0 240 124"
      className={`block mx-auto w-full max-w-[320px] h-auto select-none ${
        canDrag ? 'cursor-ns-resize touch-none' : ''
      }`}
      role="img"
      aria-label={`Термометр: ${clamped} ${unit}`}
      {...bindPointerDrag}
    >
      <SvgHatchDefs ids={ids} />
      <rect x="64" y="10" width="12" height="90" rx="6" fill="var(--surface)" stroke="var(--text)" strokeWidth="1.8" />
      <rect x="66" y={colY} width="8" height={Math.max(6, 100 - colY)} rx="4" fill={`url(#${ids.diagA})`} stroke="var(--accent)" strokeWidth="1.2" />
      <circle cx="70" cy="106" r="10" fill={`url(#${ids.diagA})`} stroke="var(--accent)" strokeWidth="2" />
      <circle cx="70" cy="106" r="4" fill="var(--accent)" />
      {Array.from({ length: totalTicks + 1 }).map((_, idx) => {
        const r = idx / totalTicks;
        const y = botY - r * scaleH;
        const v = Math.round((min + r * (safeMax - min)) * 10) / 10;
        const isMaj = idx % majorStride === 0 || idx === totalTicks;
        return (
          <g key={idx}>
            <line x1="78" y1={y} x2={isMaj ? 90 : 85} y2={y} stroke="var(--text)" strokeWidth={isMaj ? 1.5 : 0.9} />
            {isMaj && (
              <text x="94" y={y + 3} fontSize="9.5" fontWeight="700" fill="var(--text)" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {v}{unit}
              </text>
            )}
          </g>
        );
      })}
      <rect x="148" y="42" width="76" height="38" rx="7" fill="var(--surface-alt)" stroke="var(--accent)" strokeWidth="1.5" />
      <text x="186" y="59" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {clamped} {unit}
      </text>
      <text x="186" y="73" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text-muted)">
        Крок: {safeStep} {unit}
      </text>
    </svg>
  );
};

export const PHYSICS_SCALE_AND_VECTOR_WIDGETS: Record<string, WidgetDefinition> = {
  vectors: {
    type: 'vectors',
    label: 'Вектори сил і швидкостей',
    category: 'stem',
    render: (args, ov) => (
      <VectorsSvg
        f1={numArg(args, ov, ['f1', 'v1'], 12, 0)}
        f2={numArg(args, ov, ['f2', 'v2'], 7, 1)}
        opposite={strArg(args, ['dir'], 'opposite') !== 'same'}
      />
    ),
    getSliders: (args) => [
      { key: 'f1', label: 'Сила F₁', unit: 'Н', min: 1, max: 25, step: 1, defaultValue: numArg(args, {}, ['f1', 'v1'], 12, 0) },
      { key: 'f2', label: 'Сила F₂', unit: 'Н', min: 0, max: 25, step: 1, defaultValue: numArg(args, {}, ['f2', 'v2'], 7, 1) },
    ],
    getLiveSummary: (args, ov) => {
      const f1 = numArg(args, ov, ['f1', 'v1'], 12, 0);
      const f2 = numArg(args, ov, ['f2', 'v2'], 7, 1);
      const opposite = strArg(args, ['dir'], 'opposite') !== 'same';
      return opposite
        ? `Сили протилежні: рівнодійна R = |${f1} − ${f2}| = ${Math.abs(f1 - f2)} Н`
        : `Сили співнапрямлені: рівнодійна R = ${f1} + ${f2} = ${f1 + f2} Н`;
    },
  },
  scale_gauge: {
    type: 'scale_gauge',
    label: 'Шкала приладу (термометр / мензурка)',
    category: 'stem',
    render: (args, ov, opts) => {
      const kind = strArg(args, ['type', 'kind'], 'thermometer') === 'beaker' ? 'beaker' : 'thermometer';
      const min = numArg(args, {}, ['min'], kind === 'thermometer' ? -10 : 0);
      const max = numArg(args, {}, ['max'], kind === 'thermometer' ? 40 : 100);
      const step = Math.max(0.5, numArg(args, {}, ['step'], kind === 'beaker' ? 10 : 2));
      const unit = strArg(args, ['unit'], kind === 'beaker' ? 'мл' : '°C');
      const value = numArg(args, ov, ['value', 'val', 'v'], kind === 'beaker' ? 60 : 22, 0);
      return (
        <ScaleGaugeSvg
          type={kind}
          min={min}
          max={max}
          value={value}
          step={step}
          unit={unit}
          interactive={Boolean(opts?.interactive && opts?.onToggleOverride)}
          onChangeValue={(val) => opts?.onToggleOverride?.('value', val)}
        />
      );
    },
    getSliders: (args) => {
      const kind = strArg(args, ['type', 'kind'], 'thermometer') === 'beaker' ? 'beaker' : 'thermometer';
      const min = numArg(args, {}, ['min'], kind === 'thermometer' ? -10 : 0);
      const max = numArg(args, {}, ['max'], kind === 'thermometer' ? 40 : 100);
      const step = Math.max(0.5, numArg(args, {}, ['step'], kind === 'beaker' ? 10 : 2));
      const unit = strArg(args, ['unit'], kind === 'beaker' ? 'мл' : '°C');
      return [
        {
          key: 'value',
          label: 'Показання',
          unit,
          min,
          max,
          step,
          defaultValue: numArg(args, {}, ['value', 'val', 'v'], kind === 'beaker' ? 60 : 22, 0),
        },
      ];
    },
    getLiveSummary: (args, ov) => {
      const kind = strArg(args, ['type', 'kind'], 'thermometer') === 'beaker' ? 'beaker' : 'thermometer';
      const step = Math.max(0.5, numArg(args, {}, ['step'], kind === 'beaker' ? 10 : 2));
      const unit = strArg(args, ['unit'], kind === 'beaker' ? 'мл' : '°C');
      const value = numArg(args, ov, ['value', 'val', 'v'], kind === 'beaker' ? 60 : 22, 0);
      return `Показання приладу: ${value} ${unit} (ціна однієї поділки = ${step} ${unit})`;
    },
  },
};

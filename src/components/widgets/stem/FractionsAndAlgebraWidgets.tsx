import React from 'react';
import {
  looksLikeLatexFormula,
  MathFormulaRenderer,
} from '../../ui/richtext/MathFormulaRenderer';
import {
  formatLatexToPlainText,
  normalizeEscapedNewlines,
  splitFormulaSegments,
} from '../../../core/utils/formatMathAndNewlines';
import { SvgHatchDefs, useWidgetHatchIds } from '../SvgHatchDefs';
import { WidgetDefinition, numArg, strArg } from '../widget.types';

export const FractionSvg: React.FC<{
  num: number;
  den: number;
  mode: 'pie' | 'bar';
  interactive?: boolean;
  onChangeNum?: (nextNum: number) => void;
}> = ({ num, den, mode, interactive = false, onChangeNum }) => {
  const ids = useWidgetHatchIds();
  const safeDen = Math.max(1, Math.min(12, Math.round(den)));
  const safeNum = Math.max(0, Math.min(safeDen, Math.round(num)));

  const handleSegmentTap = (idx: number) => {
    if (!interactive || !onChangeNum) return;
    const nextNum = idx + 1 === safeNum ? idx : idx + 1;
    onChangeNum(nextNum);
  };

  if (mode === 'bar') {
    const segW = 240 / safeDen;
    return (
      <svg
        viewBox="0 0 320 72"
        className="w-full max-w-[400px] h-auto select-none"
        role="img"
        aria-label={`Дріб ${safeNum}/${safeDen}`}
        onPointerDown={(e) => {
          if (interactive) e.stopPropagation();
        }}
      >
        <SvgHatchDefs ids={ids} />
        {Array.from({ length: safeDen }).map((_, idx) => (
          <rect
            key={idx}
            x={16 + idx * segW}
            y={18}
            width={segW}
            height={34}
            fill={idx < safeNum ? `url(#${ids.diagA})` : 'var(--surface-alt)'}
            stroke="var(--accent)"
            strokeWidth="1.5"
            className={interactive ? 'cursor-pointer' : undefined}
            onClick={() => handleSegmentTap(idx)}
          />
        ))}
        <text x="272" y="40" fontSize="15" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {safeNum}/{safeDen}
        </text>
      </svg>
    );
  }

  const cx = 64;
  const cy = 54;
  const r = 42;

  return (
    <svg
      viewBox="0 0 260 108"
      className="block mx-auto w-full max-w-[340px] h-auto select-none"
      role="img"
      aria-label={`Сектор дробу ${safeNum}/${safeDen}`}
      onPointerDown={(e) => {
        if (interactive) e.stopPropagation();
      }}
    >
      <SvgHatchDefs ids={ids} />
      {safeDen === 1 ? (
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill={safeNum >= 1 ? `url(#${ids.diagA})` : 'var(--surface-alt)'}
          stroke="var(--accent)"
          strokeWidth="2"
          className={interactive ? 'cursor-pointer' : undefined}
          onClick={() => handleSegmentTap(0)}
        />
      ) : (
        Array.from({ length: safeDen }).map((_, idx) => {
          const a1 = (idx / safeDen) * Math.PI * 2 - Math.PI / 2;
          const a2 = ((idx + 1) / safeDen) * Math.PI * 2 - Math.PI / 2;
          const x1 = cx + r * Math.cos(a1);
          const y1 = cy + r * Math.sin(a1);
          const x2 = cx + r * Math.cos(a2);
          const y2 = cy + r * Math.sin(a2);
          const largeArc = a2 - a1 > Math.PI ? 1 : 0;
          const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
          return (
            <path
              key={idx}
              d={d}
              fill={idx < safeNum ? `url(#${ids.diagA})` : 'var(--surface-alt)'}
              stroke="var(--accent)"
              strokeWidth="1.5"
              className={interactive ? 'cursor-pointer' : undefined}
              onClick={() => handleSegmentTap(idx)}
            />
          );
        })
      )}

      <text x="132" y="48" fontSize="18" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {safeNum}/{safeDen}
      </text>
      <text x="132" y="68" fontSize="11" fontWeight="700" fill="var(--text-muted)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {Math.round((safeNum / safeDen) * 100)}% від цілого
      </text>
    </svg>
  );
};

export const AxisSvg: React.FC<{ min: number; max: number; start: number; jump: number }> = ({
  min,
  max,
  start,
  jump,
}) => {
  const safeMax = max <= min ? min + 10 : max;
  const span = safeMax - min;
  const toX = (val: number) => 22 + ((Math.max(min, Math.min(safeMax, val)) - min) / span) * 276;
  const end = Math.max(min, Math.min(safeMax, start + jump));
  const sx = toX(start);
  const ex = toX(end);
  const midX = (sx + ex) / 2;
  const ticks = Math.min(10, Math.max(2, Math.round(span)));

  return (
    <svg viewBox="0 0 320 90" className="w-full max-w-[340px] h-auto" role="img" aria-label="Числова вісь">
      <line x1="16" y1="54" x2="306" y2="54" stroke="var(--text)" strokeWidth="2" />
      <polygon points="306,54 298,49 298,59" fill="var(--text)" />
      {Array.from({ length: ticks + 1 }).map((_, idx) => {
        const v = min + (idx * span) / ticks;
        const x = toX(v);
        return (
          <g key={idx}>
            <line x1={x} y1="49" x2={x} y2="59" stroke="var(--text-muted)" strokeWidth="1.4" />
            <text x={x} y="74" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-muted)">
              {Number(v.toFixed(1))}
            </text>
          </g>
        );
      })}
      {jump !== 0 && (
        <path
          d={`M ${sx} 48 Q ${midX} 16 ${ex} 48`}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.2"
          strokeDasharray="4 2"
        />
      )}
      <text x={midX} y="24" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--accent)">
        {jump >= 0 ? `+${jump}` : jump}
      </text>
      <circle cx={sx} cy="54" r="4.5" fill="var(--surface)" stroke="var(--text)" strokeWidth="2" />
      <circle cx={ex} cy="54" r="5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="1.5" />
    </svg>
  );
};

export const BalanceSvg: React.FC<{ leftVal: number; rightVal: number; leftExpr: string; rightExpr: string }> = ({
  leftVal,
  rightVal,
  leftExpr,
  rightExpr,
}) => {
  const diff = Math.max(-15, Math.min(15, rightVal - leftVal));
  const balanced = Math.abs(leftVal - rightVal) < 0.01;
  const tilt = diff * 1.1;

  return (
    <svg viewBox="0 0 300 120" className="w-full max-w-[320px] h-auto" role="img" aria-label="Важільні терези">
      <polygon points="150,48 134,104 166,104" fill="var(--surface-alt)" stroke="var(--border-hover)" strokeWidth="2" />
      <rect x="115" y="104" width="70" height="8" rx="4" fill="var(--border-hover)" />
      <g transform={`rotate(${tilt} 150 48)`}>
        <line x1="58" y1="48" x2="242" y2="48" stroke="var(--text)" strokeWidth="3" strokeLinecap="round" />
        <rect x="28" y="54" width="64" height="28" rx="6" fill="var(--hl-bg)" stroke="var(--accent)" strokeWidth="1.8" />
        <text x="60" y="72" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--hl-text)">
          {leftExpr || leftVal}
        </text>
        <rect x="208" y="54" width="64" height="28" rx="6" fill={balanced ? 'var(--ok-bg)' : 'var(--surface-alt)'} stroke={balanced ? 'var(--ok-border)' : 'var(--border-hover)'} strokeWidth="1.8" />
        <text x="240" y="72" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--text)">
          {rightExpr || rightVal}
        </text>
      </g>
      <circle cx="150" cy="48" r="5" fill={balanced ? 'var(--ok-border)' : 'var(--accent)'} />
      <text x="150" y="20" textAnchor="middle" fontSize="11" fontWeight="800" fill={balanced ? 'var(--ok-text)' : 'var(--text-muted)'}>
        {balanced ? '⚖️ Рівновага (=)' : leftVal > rightVal ? 'Ліва шалька важча' : 'Права шалька важча'}
      </text>
    </svg>
  );
};

export const FormulaCard: React.FC<{ expr: string; legend: string }> = ({ expr, legend }) => {
  const exprSegments = splitFormulaSegments(expr);
  const legendItems = normalizeEscapedNewlines(legend || '')
    .split(/[;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);

  return (
    <div className="inline-block surface-subtle rounded-[var(--radius-sm)] px-3.5 py-2.5 my-1 space-y-1.5 border border-[var(--border)]">
      <div className="flex flex-col gap-1 font-mono text-sm sm:text-base font-extrabold text-[var(--primary-dark)]">
        {exprSegments.map((seg, idx) =>
          looksLikeLatexFormula(seg) ? (
            <MathFormulaRenderer key={idx} latex={seg} displayMode={false} />
          ) : (
            <span key={idx}>{formatLatexToPlainText(seg) || seg}</span>
          )
        )}
      </div>
      {legendItems.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {legendItems.map((item, idx) => (
            <span key={idx} className="code-inline">
              {formatLatexToPlainText(item) || item}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export const FRACTIONS_AND_ALGEBRA_WIDGETS: Record<string, WidgetDefinition> = {
  fraction: {
    type: 'fraction',
    label: 'Модель дробу',
    category: 'stem',
    render: (args, ov, opts) => {
      const slash = args.positional[0]?.includes('/') ? args.positional[0].split('/') : null;
      const den = Math.max(1, numArg(args, ov, ['den', 'd'], slash ? Number(slash[1]) || 4 : 4, 1));
      const num = Math.min(den, numArg(args, ov, ['num', 'n'], slash ? Number(slash[0]) || 1 : 3, 0));
      const mode = strArg(args, ['mode'], 'pie') === 'bar' ? 'bar' : 'pie';
      return (
        <FractionSvg
          num={num}
          den={den}
          mode={mode}
          interactive={Boolean(opts?.interactive && opts?.onToggleOverride)}
          onChangeNum={(nextNum) => opts?.onToggleOverride?.('num', nextNum)}
        />
      );
    },
    getSliders: (args) => {
      const slash = args.positional[0]?.includes('/') ? args.positional[0].split('/') : null;
      const den = Math.max(1, Math.min(12, numArg(args, {}, ['den', 'd'], slash ? Number(slash[1]) || 4 : 4, 1)));
      const num = Math.min(den, numArg(args, {}, ['num', 'n'], slash ? Number(slash[0]) || 1 : 3, 0));
      return [
        { key: 'num', label: 'Чисельник', min: 0, max: 12, step: 1, defaultValue: num },
        { key: 'den', label: 'Знаменник', min: 1, max: 12, step: 1, defaultValue: den },
      ];
    },
    getLiveSummary: (args, ov) => {
      const slash = args.positional[0]?.includes('/') ? args.positional[0].split('/') : null;
      const den = Math.max(1, numArg(args, ov, ['den', 'd'], slash ? Number(slash[1]) || 4 : 4, 1));
      const num = Math.min(den, numArg(args, ov, ['num', 'n'], slash ? Number(slash[0]) || 1 : 3, 0));
      return `Дріб ${num}/${den} становить ${Math.round((num / den) * 100)}% від усього цілого`;
    },
  },
  axis: {
    type: 'axis',
    label: 'Числова вісь',
    category: 'stem',
    render: (args, ov) => (
      <AxisSvg
        min={numArg(args, ov, ['min'], 0)}
        max={numArg(args, ov, ['max'], 10)}
        start={numArg(args, ov, ['start', 'a'], 2, 0)}
        jump={numArg(args, ov, ['jump', 'step'], 4, 1)}
      />
    ),
    getSliders: (args) => {
      const min = numArg(args, {}, ['min'], 0);
      const max = numArg(args, {}, ['max'], 10);
      return [
        { key: 'start', label: 'Початок', min, max, step: 1, defaultValue: numArg(args, {}, ['start', 'a'], 2, 0) },
        { key: 'jump', label: 'Стрибок', min: -Math.max(4, max - min), max: Math.max(4, max - min), step: 1, defaultValue: numArg(args, {}, ['jump', 'step'], 4, 1) },
      ];
    },
    getLiveSummary: (args, ov) => {
      const start = numArg(args, ov, ['start', 'a'], 2, 0);
      const jump = numArg(args, ov, ['jump', 'step'], 4, 1);
      return `Старт у точці ${start}, стрибок ${jump >= 0 ? `+${jump}` : jump} → результат ${start + jump}`;
    },
  },
  balance: {
    type: 'balance',
    label: 'Важільні терези',
    category: 'stem',
    render: (args, ov) => {
      const leftVal = numArg(args, ov, ['leftVal', 'l', 'left'], 10, 0);
      const rightVal = numArg(args, ov, ['rightVal', 'r', 'right'], 10, 1);
      return (
        <BalanceSvg
          leftVal={leftVal}
          rightVal={rightVal}
          leftExpr={ov.leftVal !== undefined ? String(leftVal) : strArg(args, ['leftExpr'], String(leftVal))}
          rightExpr={ov.rightVal !== undefined ? String(rightVal) : strArg(args, ['rightExpr'], String(rightVal))}
        />
      );
    },
    getSliders: (args) => [
      { key: 'leftVal', label: 'Ліва шалька', min: 1, max: 30, step: 1, defaultValue: numArg(args, {}, ['leftVal', 'l', 'left'], 10, 0) },
      { key: 'rightVal', label: 'Права шалька', min: 1, max: 30, step: 1, defaultValue: numArg(args, {}, ['rightVal', 'r', 'right'], 10, 1) },
    ],
    getLiveSummary: (args, ov) => {
      const l = numArg(args, ov, ['leftVal', 'l', 'left'], 10, 0);
      const r = numArg(args, ov, ['rightVal', 'r', 'right'], 10, 1);
      return l === r ? `Терези в рівновазі: ${l} = ${r}` : `Різниця мас: |${l} − ${r}| = ${Math.abs(l - r)}`;
    },
  },
  formula: {
    type: 'formula',
    label: 'Картка формули',
    category: 'stem',
    render: (args) => (
      <FormulaCard
        expr={strArg(args, ['expr', 'f'], 'S = v · t', 0)}
        legend={strArg(args, ['vars', 'legend'], '', 1)}
      />
    ),
  },
};

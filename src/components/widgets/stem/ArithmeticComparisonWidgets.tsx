import React from 'react';
import { SvgHatchDefs, useWidgetHatchIds } from '../SvgHatchDefs';
import { WidgetDefinition, numArg, strArg } from '../widget.types';
import { evaluateSafeExpression } from '../../../core/vars/var-engine';

export const CompareSvg: React.FC<{ a: number; b: number; labelA: string; labelB: string }> = ({
  a,
  b,
  labelA,
  labelB,
}) => {
  const ids = useWidgetHatchIds();
  const maxVal = Math.max(1, a, b);
  const wA = Math.max(12, Math.round((a / maxVal) * 210));
  const wB = Math.max(12, Math.round((b / maxVal) * 210));

  return (
    <svg viewBox="0 0 320 96" className="w-full max-w-[340px] h-auto" role="img" aria-label={`Порівняння ${a} і ${b}`}>
      <SvgHatchDefs ids={ids} />
      <text x="8" y="25" fontSize="11" fontWeight="700" fill="var(--text)">
        {labelA}
      </text>
      <rect x="8" y="31" width={wA} height="18" rx="4" fill={`url(#${ids.diagA})`} stroke="var(--accent)" strokeWidth="1.5" />
      <text x={wA + 16} y="44" fontSize="12" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {a}
      </text>

      <text x="8" y="65" fontSize="11" fontWeight="700" fill="var(--text)">
        {labelB}
      </text>
      <rect x="8" y="71" width={wB} height="18" rx="4" fill={`url(#${ids.dots})`} stroke="var(--border-hover)" strokeWidth="1.5" />
      <text x={wB + 16} y="84" fontSize="12" fontWeight="800" fill="var(--text)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {b}
      </text>
    </svg>
  );
};

export const SplitSvg: React.FC<{ total: number; left: number }> = ({ total, left }) => {
  const ids = useWidgetHatchIds();
  const safeLeft = Math.max(0, Math.min(total, left));
  const right = Math.max(0, total - safeLeft);

  return (
    <svg viewBox="0 0 280 120" className="block mx-auto w-full max-w-[300px] h-auto" role="img" aria-label={`Декомпозиція числа ${total}`}>
      <SvgHatchDefs ids={ids} />
      <line x1="140" y1="42" x2="72" y2="74" stroke="var(--border-hover)" strokeWidth="2" />
      <line x1="140" y1="42" x2="208" y2="74" stroke="var(--border-hover)" strokeWidth="2" />

      <rect x="102" y="10" width="76" height="34" rx="10" fill="var(--hl-bg)" stroke="var(--accent)" strokeWidth="2" />
      <text x="140" y="32" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--hl-text)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {total}
      </text>

      <rect x="34" y="74" width="76" height="34" rx="10" fill={`url(#${ids.diagA})`} stroke="var(--accent)" strokeWidth="1.8" />
      <rect x="50" y="80" width="44" height="22" rx="5" fill="var(--surface)" fillOpacity="0.92" />
      <text x="72" y="96" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--text)" className="svg-hatch-label" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {safeLeft}
      </text>

      <rect x="170" y="74" width="76" height="34" rx="10" fill={`url(#${ids.diagB})`} stroke="var(--ok-border)" strokeWidth="1.8" />
      <rect x="186" y="80" width="44" height="22" rx="5" fill="var(--surface)" fillOpacity="0.92" />
      <text x="208" y="96" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--ok-text)" className="svg-hatch-label" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {right}
      </text>
    </svg>
  );
};

export const TapeSvg: React.FC<{ parts: number[]; labels: string[]; wholeLabel?: string }> = ({
  parts,
  labels,
  wholeLabel,
}) => {
  const ids = useWidgetHatchIds();
  const total = Math.max(1, parts.reduce((acc, n) => acc + Math.max(1, n), 0));
  const totalWidth = 280;
  let curX = 20;

  return (
    <svg viewBox="0 0 320 94" className="block mx-auto w-full max-w-[340px] h-auto" role="img" aria-label="Стрічкова модель">
      <SvgHatchDefs ids={ids} />
      <path d="M 20 26 Q 160 10 300 26" fill="none" stroke="var(--text-muted)" strokeWidth="1.5" />
      <text x="160" y="15" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--primary-dark)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {wholeLabel || `Усього: ${total}`}
      </text>

      {parts.map((val, idx) => {
        const segW = Math.max(24, (Math.max(1, val) / total) * totalWidth);
        const x = curX;
        curX += segW;
        const fillPat = idx % 2 === 0 ? ids.diagA : ids.diagB;
        const lbl = labels[idx] || String(val);
        const badgeW = Math.min(segW - 6, Math.max(20, lbl.length * 6.5 + 10));
        return (
          <g key={idx}>
            <rect x={x} y="34" width={segW} height="34" fill={`url(#${fillPat})`} stroke="var(--accent)" strokeWidth="1.6" />
            <rect
              x={x + segW / 2 - badgeW / 2}
              y="42"
              width={badgeW}
              height="18"
              rx="4"
              fill="var(--surface)"
              fillOpacity="0.92"
            />
            <text
              x={x + segW / 2}
              y="55"
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill="var(--text)"
              className="svg-hatch-label"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {lbl}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const MachineSvg: React.FC<{ input: number; factor: number; add: number; opLabel?: string }> = ({
  input,
  factor,
  add,
  opLabel,
}) => {
  const out = opLabel && opLabel.includes('x')
    ? evaluateSafeExpression(opLabel, { x: input, in: input })
    : input * factor + add;
  const formulaLabel = opLabel || `× ${factor} ${add >= 0 ? `+ ${add}` : `- ${Math.abs(add)}`}`;

  return (
    <svg viewBox="0 0 320 82" className="block mx-auto w-full max-w-[340px] h-auto" role="img" aria-label="Функціональна машина">
      <rect x="10" y="22" width="66" height="38" rx="8" fill="var(--surface-alt)" stroke="var(--border-hover)" strokeWidth="1.8" />
      <text x="43" y="45" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--text)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {input}
      </text>
      <line x1="76" y1="41" x2="104" y2="41" stroke="var(--text-muted)" strokeWidth="2" />
      <polygon points="108,41 100,36 100,46" fill="var(--text-muted)" />

      <rect x="110" y="16" width="102" height="50" rx="10" fill="var(--hl-bg)" stroke="var(--accent)" strokeWidth="2" />
      <text x="161" y="46" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--hl-text)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {formulaLabel}
      </text>

      <line x1="212" y1="41" x2="240" y2="41" stroke="var(--text-muted)" strokeWidth="2" />
      <polygon points="244,41 236,36 236,46" fill="var(--text-muted)" />

      <rect x="246" y="22" width="64" height="38" rx="8" fill="var(--ok-bg)" stroke="var(--ok-border)" strokeWidth="1.8" />
      <text x="278" y="45" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--ok-text)" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {out}
      </text>
    </svg>
  );
};

export const ARITHMETIC_COMPARISON_WIDGETS: Record<string, WidgetDefinition> = {
  compare: {
    type: 'compare',
    label: 'Порівняння величин',
    category: 'stem',
    render: (args, ov) => (
      <CompareSvg
        a={numArg(args, ov, ['a', 'v1'], 12, 0)}
        b={numArg(args, ov, ['b', 'v2'], 8, 1)}
        labelA={strArg(args, ['labelA', 'la'], 'A')}
        labelB={strArg(args, ['labelB', 'lb'], 'B')}
      />
    ),
  },
  split: {
    type: 'split',
    label: 'Декомпозиція числа',
    category: 'stem',
    render: (args, ov) => (
      <SplitSvg
        total={numArg(args, ov, ['total', 'whole', 'sum'], 15, 0)}
        left={numArg(args, ov, ['left', 'a', 'part1'], 10, 1)}
      />
    ),
    getSliders: (args) => {
      const total = numArg(args, {}, ['total', 'whole', 'sum'], 15, 0);
      const left = Math.min(total, numArg(args, {}, ['left', 'a', 'part1'], Math.floor(total / 2), 1));
      return [
        { key: 'total', label: 'Ціле', min: 2, max: 100, step: 1, defaultValue: total },
        { key: 'left', label: 'Перша частина', min: 1, max: Math.max(1, total - 1), step: 1, defaultValue: left },
      ];
    },
    getLiveSummary: (args, ov) => {
      const total = numArg(args, ov, ['total', 'whole', 'sum'], 15, 0);
      const left = Math.min(total, numArg(args, ov, ['left', 'a', 'part1'], 10, 1));
      return `Розклад: ${total} = ${left} + ${Math.max(0, total - left)}`;
    },
  },
  tape: {
    type: 'tape',
    label: 'Стрічкова модель задачі',
    category: 'stem',
    render: (args) => {
      const partsRaw = strArg(args, ['parts'], '10|14', 0);
      const parts = partsRaw.split('|').map((v) => Math.max(1, Number(v) || 1));
      const labelsRaw = strArg(args, ['labels'], '', 1);
      const labels = labelsRaw ? labelsRaw.split('|') : [];
      return <TapeSvg parts={parts} labels={labels} wholeLabel={args.params.whole} />;
    },
  },
  machine: {
    type: 'machine',
    label: 'Машина «Вхід → Вихід»',
    category: 'stem',
    render: (args, ov) => (
      <MachineSvg
        input={numArg(args, ov, ['in', 'x', 'input'], 5, 0)}
        factor={numArg(args, ov, ['factor', 'k'], 3)}
        add={numArg(args, ov, ['add', 'b'], 2)}
        opLabel={args.params.op}
      />
    ),
    getSliders: (args) => [
      { key: 'in', label: 'Вхідне число', min: 0, max: 20, step: 1, defaultValue: numArg(args, {}, ['in', 'x', 'input'], 5, 0) },
      { key: 'factor', label: 'Множник', min: 1, max: 6, step: 1, defaultValue: numArg(args, {}, ['factor', 'k'], 3) },
    ],
    getLiveSummary: (args, ov) => {
      const x = numArg(args, ov, ['in', 'x', 'input'], 5, 0);
      const k = numArg(args, ov, ['factor', 'k'], 3);
      const b = numArg(args, ov, ['add', 'b'], 2);
      const op = args.params.op;
      const out = op && op.includes('x') ? evaluateSafeExpression(op, { x, in: x }) : x * k + b;
      return `При вході ${x} машина обчислює вихід ${out}`;
    },
  },
};

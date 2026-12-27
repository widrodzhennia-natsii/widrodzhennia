import React from 'react';
import { SvgHatchDefs, useWidgetHatchIds } from '../SvgHatchDefs';
import { WidgetDefinition, numArg, strArg } from '../widget.types';
import { wrapDiagramText } from '../../../core/diagrams/indentedDiagramParser';
import { stripInlineMarkup } from '../../../core/utils/stripInlineMarkup';

export const CircuitSvg: React.FC<{ voltage: number; resistance: number; closed: boolean }> = ({
  voltage,
  resistance,
  closed,
}) => {
  const ids = useWidgetHatchIds();
  const current = closed && resistance > 0 ? Number((voltage / resistance).toFixed(2)) : 0;

  return (
    <svg viewBox="0 0 320 122" className="block mx-auto w-full max-w-[340px] h-auto" role="img" aria-label="Схема електричного кола">
      <SvgHatchDefs ids={ids} />
      <path d="M 48 34 L 130 34" fill="none" stroke="var(--text)" strokeWidth="2.2" />
      <path d="M 180 34 L 272 34 L 272 90 L 192 90" fill="none" stroke="var(--text)" strokeWidth="2.2" />
      <path d="M 128 90 L 48 90 L 48 68" fill="none" stroke="var(--text)" strokeWidth="2.2" />
      <path d="M 48 52 L 48 34" fill="none" stroke="var(--text)" strokeWidth="2.2" />

      <line x1="36" y1="52" x2="60" y2="52" stroke="var(--accent)" strokeWidth="3" />
      <line x1="41" y1="68" x2="55" y2="68" stroke="var(--text)" strokeWidth="2.4" />
      <text
        x="30"
        y="64"
        textAnchor="end"
        fontSize="10.5"
        fontWeight="800"
        fill="var(--primary-dark)"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {voltage}В
      </text>

      <circle cx="130" cy="34" r="3.5" fill="var(--accent)" />
      <circle cx="180" cy="34" r="3.5" fill="var(--accent)" />
      <line
        x1="130"
        y1="34"
        x2={closed ? 180 : 172}
        y2={closed ? 34 : 16}
        stroke="var(--accent)"
        strokeWidth="2.6"
      />
      <text x="155" y="17" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-muted)">
        {closed ? 'Ключ замкнуто' : 'Ключ розімкнуто'}
      </text>

      <rect
        x="128"
        y="76"
        width="64"
        height="28"
        rx="6"
        fill={closed ? `url(#${ids.diagA})` : 'var(--surface-alt)'}
        stroke={closed ? 'var(--accent)' : 'var(--border-hover)'}
        strokeWidth="2"
      />
      <rect
        x="135"
        y="81"
        width="50"
        height="18"
        rx="4"
        fill="var(--surface)"
        fillOpacity="0.94"
      />
      <text
        x="160"
        y="94"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="800"
        fill="var(--text)"
        className="svg-hatch-label"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {resistance} Ом
      </text>

      <text
        x="272"
        y="22"
        textAnchor="end"
        fontSize="11"
        fontWeight="800"
        fill={closed ? 'var(--ok-text)' : 'var(--text-muted)'}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        I = {current} А
      </text>
    </svg>
  );
};

export const CycleDiagramSvg: React.FC<{ nodes: string[]; title?: string }> = ({ nodes, title }) => {
  const safeNodes = nodes.map((n) => stripInlineMarkup(n.trim())).filter(Boolean);
  const cleanTitle = title ? stripInlineMarkup(title) : '';
  const count = Math.max(1, safeNodes.length);
  const wrapped = safeNodes.map((n) => wrapDiagramText(n, 16));
  const maxLines = Math.max(1, ...wrapped.map((l) => l.length));
  const lineH = 12.5;
  const pillW = Math.max(
    98,
    Math.min(136, Math.max(...wrapped.flat().map((l) => l.length), 6) * 6.8 + 20)
  );
  const pillH = Math.max(28, maxLines * lineH + 14);

  const rx = count <= 4 ? 116 : Math.min(182, 98 + count * 13);
  const ry = count <= 4 ? 54 : Math.min(92, 46 + count * 7);
  const width = Math.round(rx * 2 + pillW + 24);
  const height = Math.round(ry * 2 + pillH + 24);
  const cx0 = width / 2;
  const cy0 = height / 2;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto block mx-auto"
      style={{ maxWidth: `${Math.max(width, 460)}px` }}
      role="img"
      aria-label={cleanTitle || 'Природний цикл'}
    >
      <ellipse
        cx={cx0}
        cy={cy0}
        rx={rx}
        ry={ry}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        strokeDasharray="5 3"
      />
      {safeNodes.map((n, idx) => {
        const angle = -Math.PI / 2 + (idx / count) * Math.PI * 2;
        const x = cx0 + rx * Math.cos(angle);
        const y = cy0 + ry * Math.sin(angle);
        const lines = wrapped[idx] || [n];
        return (
          <g key={idx}>
            <rect
              x={x - pillW / 2}
              y={y - pillH / 2}
              width={pillW}
              height={pillH}
              rx={Math.min(14, pillH / 2)}
              fill="var(--surface)"
              stroke="var(--accent)"
              strokeWidth="1.6"
            />
            {lines.map((line, lIdx) => (
              <text
                key={lIdx}
                x={x}
                y={y - (lines.length * lineH) / 2 + 9.5 + lIdx * lineH}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="800"
                fill="var(--text)"
              >
                {line}
              </text>
            ))}
          </g>
        );
      })}
      {cleanTitle && (
        <text x={cx0} y={cy0 + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--text-muted)">
          {cleanTitle}
        </text>
      )}
    </svg>
  );
};

export const AtomShellSvg: React.FC<{ element: string; protons: number; shells: number[] }> = ({
  element,
  protons,
  shells,
}) => {
  const cleanElement = stripInlineMarkup(element);
  return (
  <svg viewBox="0 0 220 132" className="w-full max-w-[230px] h-auto" role="img" aria-label={`Модель атома ${cleanElement}`}>
    <circle cx="80" cy="66" r="14" fill="var(--hl-bg)" stroke="var(--accent)" strokeWidth="2" />
    <text x="80" y="70" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--hl-text)">
      +{protons}
    </text>
    {shells.slice(0, 3).map((eCount, idx) => {
      const r = 28 + idx * 16;
      return (
        <g key={idx}>
          <circle cx="80" cy="66" r={r} fill="none" stroke="var(--border-hover)" strokeWidth="1.3" strokeDasharray="3 2" />
          {Array.from({ length: Math.min(8, eCount) }).map((__, ei) => {
            const ang = (ei / Math.min(8, eCount)) * Math.PI * 2;
            return (
              <circle
                key={ei}
                cx={80 + r * Math.cos(ang)}
                cy={66 + r * Math.sin(ang)}
                r="3.2"
                fill="var(--accent)"
              />
            );
          })}
        </g>
      );
    })}
    <text x="152" y="60" fontSize="13" fontWeight="800" fill="var(--primary-dark)">
      {cleanElement}
    </text>
    <text x="152" y="78" fontSize="10" fontWeight="700" fill="var(--text-muted)">
      e⁻: {shells.join(' | ')}
    </text>
  </svg>
  );
};

export const SCIENCE_INLINE_WIDGETS: Record<string, WidgetDefinition> = {
  circuit: {
    type: 'circuit',
    label: 'Електричне коло',
    category: 'subject',
    render: (args, ov) => (
      <CircuitSvg
        voltage={numArg(args, ov, ['voltage', 'u', 'v'], 6, 0)}
        resistance={Math.max(1, numArg(args, ov, ['resistance', 'r'], 3, 1))}
        closed={numArg(args, ov, ['closed'], 1, 2) !== 0}
      />
    ),
    getSliders: (args) => [
      { key: 'voltage', label: 'Напруга (U)', unit: 'В', min: 1, max: 24, step: 1, defaultValue: numArg(args, {}, ['voltage', 'u', 'v'], 6, 0) },
      { key: 'resistance', label: 'Опір (R)', unit: 'Ом', min: 1, max: 20, step: 1, defaultValue: Math.max(1, numArg(args, {}, ['resistance', 'r'], 3, 1)) },
      { key: 'closed', label: 'Ключ (0=викл, 1=увімк)', min: 0, max: 1, step: 1, defaultValue: numArg(args, {}, ['closed'], 1, 2) !== 0 ? 1 : 0 },
    ],
    getLiveSummary: (args, ov) => {
      const u = numArg(args, ov, ['voltage', 'u', 'v'], 6, 0);
      const r = Math.max(1, numArg(args, ov, ['resistance', 'r'], 3, 1));
      const closed = numArg(args, ov, ['closed'], 1, 2) !== 0;
      return closed
        ? `За законом Ома I = U / R = ${u} / ${r} = ${(u / r).toFixed(2)} А`
        : 'Коло розімкнуте: струм відсутній (I = 0 А)';
    },
  },
  cycle_diagram: {
    type: 'cycle_diagram',
    label: 'Замкнутий цикл',
    category: 'subject',
    render: (args) => (
      <CycleDiagramSvg
        nodes={strArg(args, ['nodes', 'items'], 'Випаровування|Конденсація|Опади|Стік', 0).split('|')}
        title={args.params.title}
      />
    ),
  },
  atom_shell: {
    type: 'atom_shell',
    label: 'Модель атома',
    category: 'subject',
    render: (args, ov) => (
      <AtomShellSvg
        element={strArg(args, ['element', 'el'], 'Карбон (C)', 0)}
        protons={numArg(args, ov, ['protons', 'p'], 6, 1)}
        shells={strArg(args, ['electrons', 'shells'], '2|4').split('|').map((n) => Math.max(1, Number(n) || 1))}
      />
    ),
  },
};

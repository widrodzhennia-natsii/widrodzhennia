import React, { useId, useState } from 'react';
import { WidgetDefinition, strArg } from '../widget.types';
import { wrapDiagramText } from '../../../core/diagrams/indentedDiagramParser';
import { stripInlineMarkup } from '../../../core/utils/stripInlineMarkup';

export const TimelineSvg: React.FC<{ eventsRaw: string }> = ({ eventsRaw }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const events = eventsRaw
    .split('|')
    .map((e) => e.trim())
    .filter(Boolean)
    .map((entry) => {
      const colonIdx = entry.indexOf(':');
      if (colonIdx > 0) {
        return {
          date: stripInlineMarkup(entry.slice(0, colonIdx).trim()),
          label: stripInlineMarkup(entry.slice(colonIdx + 1).trim()),
        };
      }
      return { date: '', label: stripInlineMarkup(entry) };
    });

  const count = Math.max(1, events.length);
  const stepX = count <= 1 ? 0 : count <= 4 ? 116 : 104;
  const padX = count === 1 ? 220 : 80;
  const width = count === 1 ? 440 : Math.max(440, padX * 2 + (count - 1) * stepX);
  const wrappedLabels = events.map((ev) => wrapDiagramText(ev.label, 17));
  const maxTopLines = Math.max(1, ...wrappedLabels.filter((_, i) => i % 2 === 0).map((l) => l.length));
  const maxBotLines = Math.max(1, ...wrappedLabels.filter((_, i) => i % 2 === 1).map((l) => l.length));
  const lineH = 12.5;
  const axisY = 26 + 16 + maxTopLines * lineH + 14;
  const height = axisY + 20 + maxBotLines * lineH + 28;
  const minW = width > 560 ? Math.round(width * 0.78) : undefined;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        id={`timeline_svg_${uid}`}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block mx-auto"
        style={{
          maxWidth: `${Math.max(width, 520)}px`,
          ...(minW ? { minWidth: `${minW}px` } : {}),
        }}
        role="img"
        aria-label="Хронологічна стрічка"
      >
        <line
          id={`timeline_axis_${uid}`}
          x1="14"
          y1={axisY}
          x2={width - 18}
          y2={axisY}
          stroke="var(--border-hover)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <polygon
          points={`${width - 10},${axisY} ${width - 20},${axisY - 5} ${width - 20},${axisY + 5}`}
          fill="var(--accent)"
        />
        {events.map((ev, idx) => {
          const cx = count === 1 ? width / 2 : padX + idx * stepX;
          const topLabel = idx % 2 === 0;
          const lines = wrappedLabels[idx] || [];
          const textAnchor =
            count > 2 && idx === 0
              ? 'start'
              : count > 2 && idx === count - 1
              ? 'end'
              : 'middle';
          const textX =
            textAnchor === 'start'
              ? Math.max(12, cx - 32)
              : textAnchor === 'end'
              ? Math.min(width - 16, cx + 32)
              : cx;

          const firstLineY = topLabel
            ? axisY - 16 - (lines.length - 1) * lineH
            : axisY + 22;
          const dateY = topLabel
            ? firstLineY - 14
            : firstLineY + lines.length * lineH + 4;

          return (
            <g key={`tl_ev_${uid}_${idx}`} id={`timeline_ev_${uid}_${idx}`}>
              <circle cx={cx} cy={axisY} r="6" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
              {ev.date && (
                <text
                  x={textX}
                  y={dateY}
                  textAnchor={textAnchor}
                  fontSize="11"
                  fontWeight="800"
                  fill="var(--primary-dark)"
                >
                  {ev.date}
                </text>
              )}
              {lines.map((line, lIdx) => (
                <text
                  key={lIdx}
                  x={textX}
                  y={firstLineY + lIdx * lineH}
                  textAnchor={textAnchor}
                  fontSize="10"
                  fontWeight="600"
                  fill="var(--text)"
                >
                  {line}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const TreeSvg: React.FC<{ root: string; children: string[] }> = ({ root, children }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanRoot = stripInlineMarkup(root) || 'Поняття';
  const cleanChildren = children.map((c) => stripInlineMarkup(c.trim())).filter(Boolean);
  const items = cleanChildren.length > 0 ? cleanChildren : ['—'];
  const count = items.length;

  // Use 2 balanced rows for 5+ children so boxes stay big and readable in narrow frames
  const cols = count <= 4 ? count : Math.ceil(count / 2);
  const rows = Math.ceil(count / cols);

  const rootLines = wrapDiagramText(cleanRoot, 26);
  const childLinesList = items.map((c) => wrapDiagramText(c, 15));
  const maxChildLines = Math.max(1, ...childLinesList.map((l) => l.length));

  const lineH = 13.5;
  const childW = Math.max(
    96,
    Math.min(138, Math.max(...childLinesList.flat().map((l) => l.length), 6) * 7.2 + 18)
  );
  const childH = Math.max(36, maxChildLines * lineH + 16);
  const gapX = 12;
  const gapY = 22;
  const padX = 14;

  const width = Math.max(380, padX * 2 + cols * childW + (cols - 1) * gapX);
  const rootW = Math.min(width - 28, Math.max(176, Math.max(...rootLines.map((l) => l.length), 8) * 7.8 + 28));
  const rootH = Math.max(32, rootLines.length * 14.5 + 14);
  const rootX = (width - rootW) / 2;
  const rootY = 10;
  const rootBottomY = rootY + rootH;
  const trunkMidY = rootBottomY + 14;
  const firstRowY = rootBottomY + 32;
  const height = firstRowY + rows * childH + (rows - 1) * gapY + 12;

  return (
    <svg
      id={`tree_svg_${uid}`}
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto block mx-auto"
      style={{ maxWidth: `${Math.max(width, 480)}px` }}
      role="img"
      aria-label={`Дерево: ${cleanRoot}`}
    >
      <rect
        x={rootX}
        y={rootY}
        width={rootW}
        height={rootH}
        rx="8"
        fill="var(--hl-bg)"
        stroke="var(--accent)"
        strokeWidth="2"
      />
      {rootLines.map((line, lIdx) => (
        <text
          key={`root_${lIdx}`}
          x={width / 2}
          y={rootY + (rootH - rootLines.length * 14.5) / 2 + 11.5 + lIdx * 14.5}
          textAnchor="middle"
          fontSize="12"
          fontWeight="800"
          fill="var(--hl-text)"
        >
          {line}
        </text>
      ))}

      {rows === 1 ? (
        items.map((_, idx) => {
          const totalRowW = count * childW + (count - 1) * gapX;
          const startX = (width - totalRowW) / 2;
          const cx = startX + idx * (childW + gapX) + childW / 2;
          return (
            <line
              key={`edge_${idx}`}
              x1={width / 2}
              y1={rootBottomY}
              x2={cx}
              y2={firstRowY}
              stroke="var(--border-hover)"
              strokeWidth="1.8"
            />
          );
        })
      ) : (
        <line
          x1={width / 2}
          y1={rootBottomY}
          x2={width / 2}
          y2={trunkMidY}
          stroke="var(--border-hover)"
          strokeWidth="1.8"
        />
      )}

      {Array.from({ length: rows }).map((_, rowIdx) => {
        const startIdx = rowIdx * cols;
        const rowItems = items.slice(startIdx, startIdx + cols);
        const rowCount = rowItems.length;
        const totalRowW = rowCount * childW + (rowCount - 1) * gapX;
        const startX = (width - totalRowW) / 2;
        const boxY = firstRowY + rowIdx * (childH + gapY);
        const busY = rowIdx === 0 ? trunkMidY : boxY - 11;

        return (
          <g key={`tree_row_${rowIdx}`}>
            {rows > 1 && rowCount > 0 && (
              <>
                {rowIdx > 0 && (
                  <line
                    x1={width / 2}
                    y1={firstRowY + (rowIdx - 1) * (childH + gapY) + childH}
                    x2={width / 2}
                    y2={busY}
                    stroke="var(--border-hover)"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                )}
                <line
                  x1={startX + childW / 2}
                  y1={busY}
                  x2={startX + (rowCount - 1) * (childW + gapX) + childW / 2}
                  y2={busY}
                  stroke="var(--border-hover)"
                  strokeWidth="1.6"
                />
              </>
            )}

            {rowItems.map((child, colIdx) => {
              const idx = startIdx + colIdx;
              const cx = startX + colIdx * (childW + gapX) + childW / 2;
              const lines = childLinesList[idx] || [child];
              return (
                <g key={`tree_nd_${uid}_${idx}`} id={`tree_node_${uid}_${idx}`}>
                  {rows > 1 && (
                    <line
                      x1={cx}
                      y1={busY}
                      x2={cx}
                      y2={boxY}
                      stroke="var(--border-hover)"
                      strokeWidth="1.6"
                    />
                  )}
                  <rect
                    x={cx - childW / 2}
                    y={boxY}
                    width={childW}
                    height={childH}
                    rx="7"
                    fill="var(--surface-alt)"
                    stroke="var(--border-hover)"
                    strokeWidth="1.5"
                  />
                  {lines.map((line, lIdx) => (
                    <text
                      key={lIdx}
                      x={cx}
                      y={boxY + (childH - lines.length * lineH) / 2 + 10.5 + lIdx * lineH}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="var(--text)"
                    >
                      {line}
                    </text>
                  ))}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
};

export const FlowChain: React.FC<{ steps: string[] }> = ({ steps }) => (
  <div className="flex flex-wrap items-center gap-1.5 my-1.5">
    {steps.map((step, idx) => (
      <React.Fragment key={idx}>
        <span className="surface-subtle px-2.5 py-1 rounded-[var(--radius-sm)] text-xs font-bold border border-[var(--border)]">
          {stripInlineMarkup(step)}
        </span>
        {idx < steps.length - 1 && (
          <span className="text-xs font-extrabold text-[var(--accent)]" aria-hidden="true">
            →
          </span>
        )}
      </React.Fragment>
    ))}
  </div>
);

export const DeepDiveCard: React.FC<{
  title: string;
  body: string;
  renderRichText?: (t: string) => React.ReactNode;
}> = ({ title, body, renderRichText }) => {
  const [open, setOpen] = useState(false);
  const cleanTitle = stripInlineMarkup(title);
  return (
    <div className="surface-subtle rounded-[var(--radius-sm)] border border-[var(--border)] my-1.5 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-extrabold text-[var(--primary-dark)] cursor-pointer hover:bg-[var(--surface-hover)]"
      >
        <span>🔍 Для допитливих: {cleanTitle}</span>
        <span aria-hidden="true">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1 border-t border-[var(--border)] text-xs font-medium text-[var(--text)] leading-relaxed">
          {renderRichText ? renderRichText(body) : stripInlineMarkup(body)}
        </div>
      )}
    </div>
  );
};

export const HISTORY_AND_LOGIC_WIDGETS: Record<string, WidgetDefinition> = {
  timeline: {
    type: 'timeline',
    label: 'Хронологічна стрічка',
    category: 'humanities',
    render: (args) => (
      <TimelineSvg eventsRaw={strArg(args, ['events', 'items'], '1556:Січ|1648:Гетьманщина|1991:Незалежність', 0)} />
    ),
  },
  tree: {
    type: 'tree',
    label: 'Ієрархічне дерево',
    category: 'humanities',
    render: (args) => (
      <TreeSvg
        root={strArg(args, ['root'], 'Поняття', 0)}
        children={strArg(args, ['children', 'nodes'], 'Гілка 1|Гілка 2|Гілка 3', 1).split('|')}
      />
    ),
  },
  flow: {
    type: 'flow',
    label: 'Причинно-наслідковий ланцюг',
    category: 'humanities',
    render: (args) => (
      <FlowChain steps={strArg(args, ['steps', 'items'], 'Причина|Дія|Наслідок', 0).split(/->|\|/)} />
    ),
  },
  deep_dive: {
    type: 'deep_dive',
    label: 'Блок поглиблення',
    category: 'humanities',
    render: (args, _ov, opts) => (
      <DeepDiveCard
        title={strArg(args, ['title', 't'], 'Детальніше про поняття', 0)}
        body={strArg(args, ['body', 'text'], '', 1)}
        renderRichText={opts?.renderRichText}
      />
    ),
  },
};

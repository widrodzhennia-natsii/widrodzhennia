import React, { useId, useMemo, useState } from 'react';
import { parseIndentedDiagram } from './indentedDiagramParser';

interface IndentedDiagramSvgProps {
  sourceText: string;
  title?: string;
  ariaSummary?: string;
}

export const IndentedDiagramSvg: React.FC<IndentedDiagramSvgProps> = ({
  sourceText,
  title,
  ariaSummary,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const markerId = `diagArrow_${uid}`;
  const graph = useMemo(() => parseIndentedDiagram(sourceText), [sourceText]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (graph.nodes.length === 0) {
    return (
      <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs text-[var(--text-muted)] text-center">
        Введіть рядки з відступами або стрілками <code>-&gt;</code>, щоб побудувати SVG-діаграму.
      </div>
    );
  }

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const selectedNode = graph.nodes.find((n) => n.id === selectedId) || graph.nodes.find((n) => n.note);

  const resolvedAriaSummary =
    ariaSummary ||
    `${title || 'Структурна схема'}. Вузли: ${graph.nodes
      .map((n) => (n.note ? `${n.label} (${n.note})` : n.label))
      .join(' → ')}`;

  // Keep SVG text legible: allow scrolling only when a branching graph is genuinely very wide
  const readableMinWidth = graph.width > 620 ? Math.round(graph.width * 0.78) : Math.min(graph.width, 300);

  return (
    <div className="w-full space-y-2">
      <span className="sr-only-summary">{resolvedAriaSummary}</span>
      {title && (
        <div className="text-xs font-extrabold text-[var(--primary-dark)] text-center">{title}</div>
      )}

      <div className="w-full overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] p-2">
        <svg
          viewBox={`0 0 ${graph.width} ${graph.height}`}
          className="w-full h-auto block mx-auto"
          style={{
            minWidth: `${readableMinWidth}px`,
            maxWidth: `${Math.max(graph.width, 520)}px`,
          }}
          role="img"
          aria-label={title || 'Структурна схема'}
        >
          <desc>{resolvedAriaSummary}</desc>
          <defs>
            <marker
              id={markerId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--primary-dark)" />
            </marker>
          </defs>

          {graph.edges.map((edge) => {
            const from = nodeMap.get(edge.from);
            const to = nodeMap.get(edge.to);
            if (!from || !to) return null;

            let d: string;
            const sameRow = Math.abs(from.y - to.y) < 16;
            const sameCol = Math.abs(from.x - to.x) < 16;

            if (sameRow && to.x > from.x) {
              const startX = from.x + from.boxW / 2;
              const endX = to.x - to.boxW / 2 - 4;
              d = `M ${startX} ${from.y} L ${endX} ${to.y}`;
            } else if (sameRow && to.x < from.x) {
              const startX = from.x - from.boxW / 2;
              const endX = to.x + to.boxW / 2 + 4;
              d = `M ${startX} ${from.y} L ${endX} ${to.y}`;
            } else if (sameCol && to.y > from.y) {
              d = `M ${from.x} ${from.y + from.boxH / 2} L ${to.x} ${to.y - to.boxH / 2 - 4}`;
            } else if (to.x > from.x) {
              const startX = from.x + from.boxW / 2;
              const endX = to.x - to.boxW / 2 - 4;
              const midX = (startX + endX) / 2;
              d = `M ${startX} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${endX} ${to.y}`;
            } else {
              d = `M ${from.x} ${from.y + from.boxH / 2} L ${to.x} ${to.y - to.boxH / 2 - 4}`;
            }

            return (
              <path
                key={edge.id}
                d={d}
                fill="none"
                stroke="var(--primary-dark)"
                strokeWidth="2"
                markerEnd={`url(#${markerId})`}
              />
            );
          })}

          {graph.nodes.map((node) => {
            const isSelected = selectedNode?.id === node.id;
            const isRoot = node.depth === 0;
            const labelLines = node.labelLines.length > 0 ? node.labelLines : [node.label];
            const noteLines = node.noteLines;
            const labelLineH = 14.5;
            const noteLineH = 12;
            const totalContentH =
              labelLines.length * labelLineH +
              (noteLines.length > 0 ? 4 + noteLines.length * noteLineH : 0);
            const firstBaselineY = node.y - totalContentH / 2 + 11.5;

            return (
              <g
                key={node.id}
                tabIndex={0}
                role="button"
                aria-pressed={isSelected}
                aria-label={node.note ? `${node.label}: ${node.note}` : node.label}
                onClick={() => setSelectedId(node.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(node.id);
                  }
                }}
                className="cursor-pointer"
              >
                <rect
                  x={node.x - node.boxW / 2}
                  y={node.y - node.boxH / 2}
                  width={node.boxW}
                  height={node.boxH}
                  rx="8"
                  fill={isSelected ? 'var(--hl-bg)' : isRoot ? 'var(--accent)' : 'var(--surface)'}
                  stroke={isSelected ? 'var(--accent)' : 'var(--border)'}
                  strokeWidth={isSelected ? '2.5' : '1.5'}
                />
                {labelLines.map((line, lIdx) => (
                  <text
                    key={`lbl_${lIdx}`}
                    x={node.x}
                    y={firstBaselineY + lIdx * labelLineH}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="800"
                    fill={
                      isSelected
                        ? 'var(--hl-text)'
                        : isRoot
                        ? 'var(--accent-text)'
                        : 'var(--text)'
                    }
                  >
                    {line}
                  </text>
                ))}
                {noteLines.map((line, nIdx) => (
                  <text
                    key={`note_${nIdx}`}
                    x={node.x}
                    y={firstBaselineY + labelLines.length * labelLineH + 3 + nIdx * noteLineH}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill={
                      isSelected
                        ? 'var(--hl-text)'
                        : isRoot
                        ? 'var(--accent-text)'
                        : 'var(--text-muted)'
                    }
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      {selectedNode && (
        <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs">
          <span className="font-extrabold text-[var(--primary-dark)]">{selectedNode.label}</span>
          {selectedNode.note && (
            <span className="text-[var(--text-muted)]"> — {selectedNode.note}</span>
          )}
        </div>
      )}
    </div>
  );
};

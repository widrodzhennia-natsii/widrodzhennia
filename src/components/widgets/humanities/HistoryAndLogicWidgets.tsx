import React, { useId, useState } from 'react';
import { WidgetDefinition, strArg } from '../widget.types';

export const TimelineSvg: React.FC<{ eventsRaw: string }> = ({ eventsRaw }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const events = eventsRaw
    .split('|')
    .map((e) => e.trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((entry) => {
      const colonIdx = entry.indexOf(':');
      if (colonIdx > 0) {
        return { date: entry.slice(0, colonIdx).trim(), label: entry.slice(colonIdx + 1).trim() };
      }
      return { date: '', label: entry };
    });

  const width = 420;
  const count = Math.max(1, events.length);
  const padX = count === 1 ? 210 : 78;
  const stepX = count > 1 ? (width - padX * 2) / (count - 1) : 0;

  return (
    <svg
      id={`timeline_svg_${uid}`}
      viewBox="0 0 420 122"
      className="w-full max-w-[440px] h-auto"
      role="img"
      aria-label="Хронологічна стрічка"
    >
      <line
        id={`timeline_axis_${uid}`}
        x1="14"
        y1="60"
        x2="402"
        y2="60"
        stroke="var(--border-hover)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <polygon points="410,60 400,55 400,65" fill="var(--accent)" />
      {events.map((ev, idx) => {
        const cx = count === 1 ? 210 : padX + idx * stepX;
        const topLabel = idx % 2 === 0;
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
            ? Math.min(404, cx + 32)
            : cx;

        return (
          <g key={`tl_ev_${uid}_${idx}`} id={`timeline_ev_${uid}_${idx}`}>
            <circle cx={cx} cy="60" r="6" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
            {ev.date && (
              <text
                x={textX}
                y={topLabel ? 30 : 94}
                textAnchor={textAnchor}
                fontSize="10.5"
                fontWeight="800"
                fill="var(--primary-dark)"
              >
                {ev.date}
              </text>
            )}
            <text
              x={textX}
              y={topLabel ? 44 : 80}
              textAnchor={textAnchor}
              fontSize="9.5"
              fontWeight="600"
              fill="var(--text)"
            >
              {ev.label.slice(0, 22)}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const TreeSvg: React.FC<{ root: string; children: string[] }> = ({ root, children }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const count = Math.max(1, Math.min(4, children.length));
  const spacing = 340 / count;
  return (
    <svg
      id={`tree_svg_${uid}`}
      viewBox="0 0 360 122"
      className="w-full max-w-[380px] h-auto"
      role="img"
      aria-label={`Дерево: ${root}`}
    >
      <rect x="96" y="10" width="168" height="30" rx="8" fill="var(--hl-bg)" stroke="var(--accent)" strokeWidth="2" />
      <text x="180" y="29" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="var(--hl-text)">
        {root.slice(0, 24)}
      </text>
      {children.slice(0, 4).map((child, idx) => {
        const cx = 10 + spacing * idx + spacing / 2;
        const bw = Math.min(98, spacing - 8);
        return (
          <g key={`tree_nd_${uid}_${idx}`} id={`tree_node_${uid}_${idx}`}>
            <line x1="180" y1="40" x2={cx} y2="76" stroke="var(--border-hover)" strokeWidth="1.8" />
            <rect
              x={cx - bw / 2}
              y="76"
              width={bw}
              height="32"
              rx="7"
              fill="var(--surface-alt)"
              stroke="var(--border-hover)"
              strokeWidth="1.5"
            />
            <text x={cx} y="96" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text)">
              {child.slice(0, 16)}
            </text>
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
          {step}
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
  return (
    <div className="surface-subtle rounded-[var(--radius-sm)] border border-[var(--border)] my-1.5 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-extrabold text-[var(--primary-dark)] cursor-pointer hover:bg-[var(--surface-hover)]"
      >
        <span>🔍 Для допитливих: {title}</span>
        <span aria-hidden="true">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1 border-t border-[var(--border)] text-xs font-medium text-[var(--text)] leading-relaxed">
          {renderRichText ? renderRichText(body) : body}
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

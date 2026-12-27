import React from 'react';
import { WidgetDefinition, numArg, strArg } from '../widget.types';
import { stripInlineMarkup } from '../../../core/utils/stripInlineMarkup';

export const AlgorithmTraceTable: React.FC<{ stepsRaw: string; initVars: string }> = ({ stepsRaw, initVars }) => {
  const rows = stepsRaw
    .split('|')
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => {
      const idx = r.indexOf(':');
      return idx > 0
        ? {
            op: stripInlineMarkup(r.slice(0, idx).trim()),
            state: stripInlineMarkup(r.slice(idx + 1).trim()),
          }
        : { op: stripInlineMarkup(r), state: '' };
    });

  return (
    <div className="surface-subtle rounded-[var(--radius-sm)] border border-[var(--border)] overflow-x-auto my-1.5">
      <div className="px-3 py-1.5 border-b border-[var(--border)] text-[11px] font-extrabold text-[var(--primary-dark)]">
        💻 Трасування алгоритму {initVars ? `· Старт: ${stripInlineMarkup(initVars)}` : ''}
      </div>
      <table className="w-full text-xs font-mono">
        <thead>
          <tr className="border-b border-[var(--border)] text-[var(--text-muted)] text-left">
            <th className="px-2.5 py-1">#</th>
            <th className="px-2.5 py-1">Команда</th>
            <th className="px-2.5 py-1">Змінні</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-[var(--border)] last:border-b-0">
              <td className="px-2.5 py-1 text-[var(--text-muted)]">{i + 1}</td>
              <td className="px-2.5 py-1 font-bold text-[var(--text)]">{r.op}</td>
              <td className="px-2.5 py-1 text-[var(--primary-dark)]">{r.state}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const BinaryBitsWidget: React.FC<{
  initialValue: number;
  interactive?: boolean;
  overrideValue?: number;
  onChangeValue?: (val: number) => void;
}> = ({ initialValue, interactive, overrideValue, onChangeValue }) => {
  const value = Math.max(0, Math.min(255, Math.round(overrideValue ?? initialValue)));
  const bits = Array.from({ length: 8 }).map((_, idx) => {
    const power = 7 - idx;
    return (value >> power) & 1;
  });

  const handleToggleBit = (bitIndexFromLeft: number) => {
    if (!interactive || !onChangeValue) return;
    const power = 7 - bitIndexFromLeft;
    const next = value ^ (1 << power);
    onChangeValue(next);
  };

  return (
    <div className="surface-subtle rounded-[var(--radius-sm)] border border-[var(--border)] p-3 my-1.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <span>🔢 8-бітне подання</span>
        <span className="font-mono font-extrabold text-[var(--primary-dark)] tabular-nums">
          {value}₁₀ = {bits.join('')}₂
        </span>
      </div>
      <div className="grid grid-cols-8 gap-1">
        {bits.map((b, idx) => {
          const weight = 1 << (7 - idx);
          return (
            <button
              key={idx}
              type="button"
              disabled={!interactive}
              onClick={() => handleToggleBit(idx)}
              className={`rounded border py-1 text-center font-mono text-xs font-extrabold transition-colors ${
                b === 1
                  ? 'bg-[var(--hl-bg)] border-[var(--accent)] text-[var(--hl-text)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
              } ${interactive ? 'cursor-pointer hover:border-[var(--accent)]' : 'cursor-default'}`}
              title={`Розряд ${weight}`}
            >
              <div>{b}</div>
              <div className="text-[9px] font-normal">{weight}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const ProtocolStepsCard: React.FC<{ title: string; stepsRaw: string }> = ({ title, stepsRaw }) => {
  const steps = stepsRaw
    .split('|')
    .map((s) => stripInlineMarkup(s.trim()))
    .filter(Boolean);
  const cleanTitle = stripInlineMarkup(title);

  return (
    <div className="surface-subtle rounded-[var(--radius-sm)] border border-[var(--border)] p-3 my-1.5 space-y-2 w-full">
      <div className="text-xs font-extrabold text-[var(--primary-dark)] flex items-center gap-1.5">
        <span aria-hidden="true">🛡️</span>
        <span>{cleanTitle}</span>
      </div>
      <ol className="space-y-1.5">
        {steps.map((step, idx) => (
          <li
            key={idx}
            className="flex items-start gap-2 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text)]"
          >
            <span className="w-5 h-5 rounded-full bg-[var(--hl-bg)] border border-[var(--accent)] text-[var(--hl-text)] font-mono text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums">
              {idx + 1}
            </span>
            <span className="min-w-0 break-words leading-snug">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};

export const INFORMATICS_AND_PROTOCOL_WIDGETS: Record<string, WidgetDefinition> = {
  protocol_steps: {
    type: 'protocol_steps',
    label: 'Протокол дій (безпека / алгоритм)',
    category: 'subject',
    render: (args) => (
      <ProtocolStepsCard
        title={strArg(args, ['title', 't'], 'Порядок дій у ситуації', 0)}
        stepsRaw={strArg(args, ['steps', 'items'], 'Зупинитись і перевірити|Зберегти докази|Повідомити дорослих', 1)}
      />
    ),
  },
  algorithm_trace: {
    type: 'algorithm_trace',
    label: 'Трасування алгоритму',
    category: 'subject',
    render: (args) => (
      <AlgorithmTraceTable
        initVars={strArg(args, ['vars', 'init'], '')}
        stepsRaw={strArg(args, ['steps'], 'x = x + 2:x = 3|y = x * 2:y = 6', 0)}
      />
    ),
  },
  binary_bits: {
    type: 'binary_bits',
    label: 'Двійковий 8-бітний регістр',
    category: 'subject',
    render: (args, ov, opts) => {
      const bitsStr = args.params.bits;
      const initial = bitsStr ? parseInt(bitsStr, 2) || 0 : numArg(args, {}, ['value', 'val', 'n'], 10, 0);
      return (
        <BinaryBitsWidget
          initialValue={initial}
          interactive={opts?.interactive}
          overrideValue={ov.value}
          onChangeValue={(v) => opts?.onToggleOverride?.('value', v)}
        />
      );
    },
    getSliders: (args) => {
      const bitsStr = args.params.bits;
      const initial = bitsStr ? parseInt(bitsStr, 2) || 0 : numArg(args, {}, ['value', 'val', 'n'], 10, 0);
      return [{ key: 'value', label: 'Десяткове значення', min: 0, max: 255, step: 1, defaultValue: initial }];
    },
  },
};

import React from 'react';
import { Button } from '../../../components/ui/Button';
import type { WidgetParamField } from '../presets/inlineWidgetParamSchemas';

interface InlineWidgetFieldsFormProps {
  fields: WidgetParamField[];
  values: Record<string, string>;
  onChange: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}

export const InlineWidgetFieldsForm: React.FC<InlineWidgetFieldsFormProps> = ({
  fields,
  values,
  onChange,
}) => (
  <div className="space-y-2.5">
    {fields.map((field) => {
      const val = values[field.key] ?? String(field.defaultValue);
      if (field.type === 'boolean_num') {
        const checked = Number(val) !== 0;
        return (
          <label
            key={field.key}
            className="flex items-center gap-2 p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] cursor-pointer font-bold"
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  [field.key]: e.target.checked ? '1' : '0',
                }))
              }
            />
            <span>{field.label}</span>
          </label>
        );
      }

      if (field.type === 'select' && field.options) {
        return (
          <div key={field.key}>
            <label className="block font-bold mb-1">{field.label}</label>
            <select
              value={val}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, [field.key]: e.target.value }))
              }
              className="input-field py-1.5 text-xs w-full font-bold"
            >
              {field.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        );
      }

      if (field.type === 'number') {
        const num = Number(val);
        return (
          <div key={field.key} className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label className="font-bold">
                {field.label}
                {field.unit ? ` (${field.unit})` : ''}
              </label>
              <input
                type="number"
                min={field.min}
                max={field.max}
                step={field.step ?? 1}
                value={val}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, [field.key]: e.target.value }))
                }
                className="input-field py-1 text-xs w-24 font-mono text-right"
              />
            </div>
            {field.min !== undefined && field.max !== undefined && field.max - field.min <= 300 && (
              <input
                type="range"
                min={field.min}
                max={field.max}
                step={field.step ?? 1}
                value={Number.isFinite(num) ? num : Number(field.defaultValue)}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, [field.key]: e.target.value }))
                }
                className="w-full"
              />
            )}
          </div>
        );
      }

      if (field.type === 'pipe_list') {
        const items = val ? val.split('|') : [];
        return (
          <div
            key={field.key}
            className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[var(--primary-dark)]">{field.label}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    [field.key]: [...items, `Елемент ${items.length + 1}`].join('|'),
                  }))
                }
              >
                + Додати
              </Button>
            </div>
            {field.hint && <p className="text-[11px] text-[var(--text-muted)]">{field.hint}</p>}
            {items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={item}
                  onChange={(e) => {
                    const next = items.map((it, i) => (i === idx ? e.target.value : it));
                    onChange((prev) => ({ ...prev, [field.key]: next.join('|') }));
                  }}
                  className="input-field py-1 text-xs flex-1 min-w-0"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const next = items.filter((_, i) => i !== idx);
                    onChange((prev) => ({ ...prev, [field.key]: next.join('|') }));
                  }}
                >
                  🗑️
                </Button>
              </div>
            ))}
          </div>
        );
      }

      if (field.type === 'textarea') {
        return (
          <div key={field.key}>
            <label className="block font-bold mb-1">{field.label}</label>
            <textarea
              rows={3}
              value={val}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, [field.key]: e.target.value }))
              }
              className="input-field text-xs w-full"
            />
          </div>
        );
      }

      return (
        <div key={field.key}>
          <label className="block font-bold mb-1">{field.label}</label>
          <input
            type="text"
            value={val}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, [field.key]: e.target.value }))
            }
            className="input-field py-1 text-xs w-full"
          />
          {field.hint && (
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{field.hint}</p>
          )}
        </div>
      );
    })}
  </div>
);

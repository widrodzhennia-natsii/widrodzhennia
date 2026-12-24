import React from 'react';
import { Button } from '../../../components/ui/Button';
import { EngineParamSchema } from '../presets/engineParameterSchemas';

interface ListEditorProps {
  param: EngineParamSchema;
  value: unknown;
  onChange: (nextVal: unknown) => void;
}

export const DynamicEngineComplexField: React.FC<ListEditorProps> = ({
  param,
  value,
  onChange,
}) => {
  if (param.controlType === 'point') {
    const pt =
      value && typeof value === 'object' && !Array.isArray(value)
        ? (value as { x?: number; y?: number })
        : ((param.defaultValue as { x?: number; y?: number } | undefined) || { x: 0, y: 0 });
    return (
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-[11px] font-bold">
          <span className="text-[var(--text-muted)]">X:</span>
          <input
            type="number"
            value={Number(pt.x ?? 0)}
            onChange={(e) => onChange({ ...pt, x: Number(e.target.value) })}
            className="input-field py-1 text-xs w-full mt-0.5 tabular-nums"
          />
        </label>
        <label className="block text-[11px] font-bold">
          <span className="text-[var(--text-muted)]">Y:</span>
          <input
            type="number"
            value={Number(pt.y ?? 0)}
            onChange={(e) => onChange({ ...pt, y: Number(e.target.value) })}
            className="input-field py-1 text-xs w-full mt-0.5 tabular-nums"
          />
        </label>
      </div>
    );
  }

  if (param.controlType === 'number_array') {
    const arr = Array.isArray(value) ? value : Array.isArray(param.defaultValue) ? param.defaultValue : [];
    return (
      <input
        type="text"
        value={arr.join(', ')}
        onChange={(e) => {
          const parsed = e.target.value
            .split(',')
            .map((s) => Number(s.trim()))
            .filter((n) => Number.isFinite(n));
          onChange(parsed);
        }}
        placeholder="Наприклад: 10, 20, 30"
        className="input-field py-1 text-xs w-full tabular-nums"
      />
    );
  }

  if (param.controlType === 'string_array') {
    const arr = Array.isArray(value) ? value : Array.isArray(param.defaultValue) ? param.defaultValue : [];
    return (
      <input
        type="text"
        value={arr.join(', ')}
        onChange={(e) => {
          const parsed = e.target.value
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          onChange(parsed);
        }}
        placeholder="Значення через кому"
        className="input-field py-1 text-xs w-full"
      />
    );
  }

  if (param.controlType === 'pair_list') {
    const rows: Array<Record<string, unknown>> = Array.isArray(value)
      ? (value as Array<Record<string, unknown>>)
      : [];
    const lKey = param.itemLeftKey || 'left';
    const rKey = param.itemRightKey || 'right';
    return (
      <div className="space-y-1.5">
        {rows.map((row, idx) => (
          <div key={String(row.id || idx)} className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-1.5 items-center">
            <input
              type="text"
              value={String(row[lKey] ?? '')}
              placeholder={param.itemLeftLabel || 'Ключ'}
              onChange={(e) => {
                const next = rows.map((r, i) => (i === idx ? { ...r, [lKey]: e.target.value } : r));
                onChange(next);
              }}
              className="input-field py-1 text-xs w-full"
            />
            <input
              type="text"
              value={String(row[rKey] ?? '')}
              placeholder={param.itemRightLabel || 'Значення'}
              onChange={(e) => {
                const next = rows.map((r, i) => (i === idx ? { ...r, [rKey]: e.target.value } : r));
                onChange(next);
              }}
              className="input-field py-1 text-xs w-full"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onChange(rows.filter((_, i) => i !== idx))}
              title="Видалити рядок"
            >
              ✕
            </Button>
          </div>
        ))}
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            onChange([...rows, { id: `row_${Date.now()}_${rows.length + 1}`, [lKey]: '', [rKey]: '' }])
          }
        >
          + Додати елемент
        </Button>
      </div>
    );
  }

  if (param.controlType === 'step_list') {
    const steps: Array<{ id?: string; text: string }> = Array.isArray(value) ? value : [];
    return (
      <div className="space-y-1.5">
        {steps.map((st, idx) => {
          const textVal = typeof st === 'string' ? st : st?.text || '';
          return (
            <div key={(typeof st === 'object' && st?.id) || idx} className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-[var(--text-muted)] w-5 tabular-nums">{idx + 1}.</span>
              <input
                type="text"
                value={textVal}
                placeholder={`Крок ${idx + 1}`}
                onChange={(e) => {
                  const next = steps.map((item, i) =>
                    i === idx
                      ? {
                          id: (typeof item === 'object' && item !== null ? item.id : undefined) || `st_${idx + 1}`,
                          text: e.target.value,
                        }
                      : item
                  );
                  onChange(next);
                }}
                className="input-field py-1 text-xs flex-1"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onChange(steps.filter((_, i) => i !== idx))}
                title="Видалити крок"
              >
                ✕
              </Button>
            </div>
          );
        })}
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            onChange([...steps, { id: `st_${Date.now()}_${steps.length + 1}`, text: '' }])
          }
        >
          + Додати крок
        </Button>
      </div>
    );
  }

  if (param.controlType === 'grid_cells') {
    const cellMap: Record<string, string> =
      value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, string>)
        : ((param.defaultValue as Record<string, string> | undefined) || {});
    const entries = Object.entries(cellMap);
    return (
      <div className="space-y-1.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {entries.map(([cellId, cellVal]) => (
            <div key={cellId} className="flex items-center gap-1">
              <span className="font-mono text-[11px] font-bold px-1.5 py-1 rounded border border-[var(--border)] bg-[var(--surface-alt)] w-10 text-center">
                {cellId}
              </span>
              <input
                type="text"
                value={String(cellVal ?? '')}
                onChange={(e) => onChange({ ...cellMap, [cellId]: e.target.value })}
                className="input-field py-1 text-xs flex-1"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const next = { ...cellMap };
                  delete next[cellId];
                  onChange(next);
                }}
                title="Прибрати клітинку"
              >
                ✕
              </Button>
            </div>
          ))}
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            const nextKey = `C${entries.length + 1}`;
            onChange({ ...cellMap, [nextKey]: '' });
          }}
        >
          + Додати клітинку
        </Button>
      </div>
    );
  }

  return null;
};

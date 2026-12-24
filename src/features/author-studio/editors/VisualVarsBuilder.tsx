import React from 'react';
import { Button } from '../../../components/ui/Button';
import type { VarDefinition } from '../../../core/vars/var-engine';

interface VisualVarsBuilderProps {
  vars?: Record<string, VarDefinition>;
  resolvedPreviewVars: Record<string, unknown>;
  onUpdateVars: (nextVars: Record<string, VarDefinition> | undefined) => void;
  onRegenerateVars: () => void;
  onInsertVarToken?: (token: string) => void;
  onNotify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;
}

type VarKind = 'range' | 'formula' | 'pick' | 'fixed';

interface ParsedVarEntry {
  kind: VarKind;
  min: number;
  max: number;
  step: number;
  expr: string;
  pickText: string;
  fixedVal: string;
}

interface VarObjectShape {
  range?: unknown[];
  pick?: unknown[];
  expr?: unknown;
  formula?: unknown;
  value?: unknown;
}

function parseVarDefinition(raw: unknown): ParsedVarEntry {
  const base: ParsedVarEntry = {
    kind: 'fixed',
    min: 2,
    max: 10,
    step: 1,
    expr: 'a + b',
    pickText: '4, 8, 12',
    fixedVal: '',
  };

  if (Array.isArray(raw)) {
    return { ...base, kind: 'range', min: Number(raw[0] ?? 1), max: Number(raw[1] ?? 10), step: Number(raw[2] ?? 1) };
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as VarObjectShape;
    if (Array.isArray(obj.range)) {
      return {
        ...base,
        kind: 'range',
        min: Number(obj.range[0] ?? 1),
        max: Number(obj.range[1] ?? 10),
        step: Number(obj.range[2] ?? 1),
      };
    }
    if (Array.isArray(obj.pick)) {
      return { ...base, kind: 'pick', pickText: obj.pick.join(', ') };
    }
    if (typeof obj.expr === 'string' || typeof obj.formula === 'string') {
      return { ...base, kind: 'formula', expr: String(obj.expr || obj.formula) };
    }
    if (obj.value !== undefined) {
      return { ...base, kind: 'fixed', fixedVal: String(obj.value) };
    }
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    const randMatch = /^=?\s*randInt\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)$/i.exec(trimmed);
    if (randMatch) {
      return { ...base, kind: 'range', min: Number(randMatch[1]), max: Number(randMatch[2]), step: 1 };
    }
    if (/[+\-*/%^()]/.test(trimmed) || trimmed.startsWith('=')) {
      return { ...base, kind: 'formula', expr: trimmed.startsWith('=') ? trimmed.slice(1).trim() : trimmed };
    }
    return { ...base, kind: 'fixed', fixedVal: raw };
  }
  if (typeof raw === 'number' || typeof raw === 'boolean') {
    return { ...base, kind: 'fixed', fixedVal: String(raw) };
  }
  return base;
}

function serializeVarEntry(entry: ParsedVarEntry): VarDefinition {
  if (entry.kind === 'range') {
    const lo = Number.isFinite(entry.min) ? entry.min : 1;
    const hi = Number.isFinite(entry.max) ? Math.max(lo, entry.max) : lo + 5;
    const st = Number.isFinite(entry.step) && entry.step > 0 ? entry.step : 1;
    if (st === 1 && Number.isInteger(lo) && Number.isInteger(hi)) {
      return `randInt(${lo}, ${hi})`;
    }
    return [lo, hi, st];
  }
  if (entry.kind === 'formula') {
    return entry.expr.trim() || '0';
  }
  if (entry.kind === 'pick') {
    const items = entry.pickText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => {
        const num = Number(s);
        return s !== '' && Number.isFinite(num) ? num : s;
      });
    return { pick: items.length > 0 ? items : [1, 2, 3] };
  }
  const num = Number(entry.fixedVal);
  return entry.fixedVal.trim() !== '' && Number.isFinite(num) ? num : entry.fixedVal;
}

const DEFAULT_VAR_NAMES = ['a', 'b', 'c', 'd', 'n', 'k', 'x', 'y'];

export const VisualVarsBuilder: React.FC<VisualVarsBuilderProps> = ({
  vars,
  resolvedPreviewVars,
  onUpdateVars,
  onRegenerateVars,
  onInsertVarToken,
  onNotify,
}) => {
  const safeVars = vars && typeof vars === 'object' ? vars : {};
  const entries = Object.entries(safeVars);
  const resolvedEntries = Object.entries(resolvedPreviewVars || {});

  const nextFreeName = (prefix?: string) => {
    if (prefix && !Object.prototype.hasOwnProperty.call(safeVars, prefix)) return prefix;
    for (const candidate of DEFAULT_VAR_NAMES) {
      if (!Object.prototype.hasOwnProperty.call(safeVars, candidate)) return candidate;
    }
    return `v${entries.length + 1}`;
  };

  const setVar = (name: string, nextRaw: VarDefinition) => {
    onUpdateVars({ ...safeVars, [name]: nextRaw });
  };

  const renameVar = (oldName: string, rawNew: string) => {
    const cleaned = rawNew.replace(/[^a-zA-Z0-9_]/g, '');
    if (!cleaned || cleaned === oldName || Object.prototype.hasOwnProperty.call(safeVars, cleaned)) return;
    const next: Record<string, VarDefinition> = {};
    for (const [k, v] of entries) {
      next[k === oldName ? cleaned : k] = v;
    }
    onUpdateVars(next);
  };

  const removeVar = (name: string) => {
    const next = { ...safeVars };
    delete next[name];
    onUpdateVars(Object.keys(next).length > 0 ? next : undefined);
  };

  const addRangeVar = () => {
    const name = nextFreeName();
    setVar(name, 'randInt(3, 12)');
  };

  const addFormulaVar = () => {
    const name = nextFreeName('ans');
    const firstTwo = entries.slice(0, 2).map(([k]) => k);
    const defaultExpr = firstTwo.length >= 2 ? `${firstTwo[0]} * ${firstTwo[1]}` : firstTwo.length === 1 ? `${firstTwo[0]} * 2` : '2 + 2';
    setVar(name, defaultExpr);
  };

  return (
    <div className="pt-2.5 border-t border-[var(--border)] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-bold text-[var(--primary-dark)]">
            🎲 Змінні числа для нових варіантів задачі
          </span>
          <p className="text-[11px] text-[var(--text-muted)]">
            Додайте випадкові числа та формули — підставляйте {'{{назва}}'} у текст умови або відповіді.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={addRangeVar}>
            + Випадкове число
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={addFormulaVar}>
            + Формула-відповідь
          </Button>
          {entries.length > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={onRegenerateVars}>
              🔄 Нові числа
            </Button>
          )}
        </div>
      </div>

      {entries.length > 0 && (
        <div className="space-y-2">
          {entries.map(([name, rawVal]) => {
            const parsed = parseVarDefinition(rawVal);
            return (
              <div
                key={name}
                className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-1.5"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    defaultValue={name}
                    onBlur={(e) => renameVar(name, e.target.value)}
                    title="Ім’я змінної (латиницею)"
                    className="input-field py-1 px-2 text-xs font-mono font-bold w-20"
                  />
                  <select
                    value={parsed.kind}
                    onChange={(e) =>
                      setVar(name, serializeVarEntry({ ...parsed, kind: e.target.value as VarKind }))
                    }
                    className="input-field py-1 text-xs flex-1 min-w-[150px]"
                  >
                    <option value="range">🎲 Випадкове від … до …</option>
                    <option value="formula">🧮 Обчислення (формула)</option>
                    <option value="pick">📋 Випадковий вибір зі списку</option>
                    <option value="fixed">📌 Фіксоване значення</option>
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const token = `{{${name}}}`;
                      if (onInsertVarToken) {
                        onInsertVarToken(token);
                      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                        navigator.clipboard.writeText(token).catch(() => undefined);
                        onNotify(`Скопійовано ${token}`, 'info');
                      }
                    }}
                    title="Вставити змінну в активне поле тексту"
                  >
                    📥 {`{{${name}}}`}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => removeVar(name)} title="Видалити змінну">
                    🗑️
                  </Button>
                </div>

                {parsed.kind === 'range' && (
                  <div className="grid grid-cols-3 gap-2">
                    <label className="text-[11px] font-bold">
                      <span className="text-[var(--text-muted)]">Від:</span>
                      <input
                        type="number"
                        step="any"
                        value={parsed.min}
                        onChange={(e) => setVar(name, serializeVarEntry({ ...parsed, min: Number(e.target.value) }))}
                        className="input-field py-1 text-xs w-full mt-0.5 tabular-nums"
                      />
                    </label>
                    <label className="text-[11px] font-bold">
                      <span className="text-[var(--text-muted)]">До:</span>
                      <input
                        type="number"
                        step="any"
                        value={parsed.max}
                        onChange={(e) => setVar(name, serializeVarEntry({ ...parsed, max: Number(e.target.value) }))}
                        className="input-field py-1 text-xs w-full mt-0.5 tabular-nums"
                      />
                    </label>
                    <label className="text-[11px] font-bold">
                      <span className="text-[var(--text-muted)]">Крок:</span>
                      <input
                        type="number"
                        min={0.1}
                        step="any"
                        value={parsed.step}
                        onChange={(e) => setVar(name, serializeVarEntry({ ...parsed, step: Number(e.target.value) || 1 }))}
                        className="input-field py-1 text-xs w-full mt-0.5 tabular-nums"
                      />
                    </label>
                  </div>
                )}

                {parsed.kind === 'formula' && (
                  <div className="space-y-1">
                    <input
                      type="text"
                      value={parsed.expr}
                      onChange={(e) => setVar(name, serializeVarEntry({ ...parsed, expr: e.target.value }))}
                      placeholder="Наприклад: a * b або 2 * (a + b)"
                      className="input-field py-1 text-xs w-full font-mono"
                    />
                    <div className="flex flex-wrap gap-1">
                      {entries
                        .filter(([k]) => k !== name)
                        .map(([k]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() =>
                              setVar(name, serializeVarEntry({ ...parsed, expr: `${parsed.expr} ${k}`.trim() }))
                            }
                            className="px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--surface-alt)] text-[10px] font-mono font-bold text-[var(--primary-dark)] cursor-pointer"
                          >
                            +{k}
                          </button>
                        ))}
                      {['+', '-', '*', '/', '(', ')'].map((op) => (
                        <button
                          key={op}
                          type="button"
                          onClick={() =>
                            setVar(name, serializeVarEntry({ ...parsed, expr: `${parsed.expr} ${op}`.trim() }))
                          }
                          className="px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--surface-alt)] text-[10px] font-mono font-bold text-[var(--text)] cursor-pointer"
                        >
                          {op}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {parsed.kind === 'pick' && (
                  <input
                    type="text"
                    value={parsed.pickText}
                    onChange={(e) => setVar(name, serializeVarEntry({ ...parsed, pickText: e.target.value }))}
                    placeholder="Варіанти через кому: 8, 12, 16, 20"
                    className="input-field py-1 text-xs w-full"
                  />
                )}

                {parsed.kind === 'fixed' && (
                  <input
                    type="text"
                    value={parsed.fixedVal}
                    onChange={(e) => setVar(name, serializeVarEntry({ ...parsed, fixedVal: e.target.value }))}
                    placeholder="Значення"
                    className="input-field py-1 text-xs w-full"
                  />
                )}
              </div>
            );
          })}

          {resolvedEntries.length > 0 && (
            <div className="flex flex-wrap gap-2 p-2 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[11px] tabular-nums">
              <span className="font-bold text-[var(--text-muted)]">Зараз підставлено:</span>
              {resolvedEntries.map(([k, v]) => (
                <span key={k} className="font-mono font-bold text-[var(--primary-dark)]">
                  {k} = {String(v)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

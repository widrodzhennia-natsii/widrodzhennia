import React, { useMemo, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import {
  CellMap,
  evaluateAllCells,
  getSpreadsheetCols,
  getSpreadsheetRows,
} from './spreadsheetEvaluator';

interface SpreadsheetPreset {
  id: string;
  label: string;
  taskDescription: string;
  targetCell: string;
  expectedValue: number | string;
  requireFormula?: boolean;
  lockedCells?: string[];
  cells: CellMap;
}

const DEFAULT_PRESETS: SpreadsheetPreset[] = [
  {
    id: 'budget',
    label: 'Сімейний бюджет (=SUM)',
    taskDescription: 'У клітинці B6 обчисліть загальні витрати за тиждень формулою =SUM(B2:B5).',
    targetCell: 'B6',
    expectedValue: 1850,
    requireFormula: true,
    lockedCells: ['A1', 'B1', 'A2', 'B2', 'A3', 'B3', 'A4', 'B4', 'A5', 'B5', 'A6'],
    cells: {
      A1: 'Категорія',
      B1: 'Сума, грн',
      A2: 'Продукти',
      B2: '950',
      A3: 'Транспорт',
      B3: '250',
      A4: 'Книги',
      B4: '400',
      A5: 'Комунальні',
      B5: '250',
      A6: 'Разом',
      B6: '',
    },
  },
  {
    id: 'if_discount',
    label: 'Умова знижки (=IF)',
    taskDescription:
      'У клітинці C2 запишіть формулу =IF(B2>1000, "Знижка 10%", "Без знижки") та перевірте результат.',
    targetCell: 'C2',
    expectedValue: 'Знижка 10%',
    requireFormula: true,
    lockedCells: ['A1', 'B1', 'C1', 'A2', 'B2', 'A3', 'B3'],
    cells: {
      A1: 'Замовлення',
      B1: 'Сума, грн',
      C1: 'Статус',
      A2: 'Набір №1',
      B2: '1450',
      C2: '',
      A3: 'Набір №2',
      B3: '720',
      C3: '=IF(B3>1000, "Знижка 10%", "Без знижки")',
    },
  },
  {
    id: 'average',
    label: 'Середній бал (=AVERAGE)',
    taskDescription: 'У клітинці B5 знайдіть середній результат трьох тестів через =AVERAGE(B2:B4).',
    targetCell: 'B5',
    expectedValue: 10,
    requireFormula: true,
    lockedCells: ['A1', 'B1', 'A2', 'B2', 'A3', 'B3', 'A4', 'B4', 'A5'],
    cells: {
      A1: 'Тест',
      B1: 'Бал',
      A2: 'Спроба 1',
      B2: '9',
      A3: 'Спроба 2',
      B3: '10',
      A4: 'Спроба 3',
      B4: '11',
      A5: 'Середнє',
      B5: '',
    },
  },
];

export const SpreadsheetFormulaLabEngine: React.FC<EngineProps> = ({
  config,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const cols = getSpreadsheetCols();
  const rows = getSpreadsheetRows();

  const hasCustomConfig = Boolean(config?.initialCells && config?.targetCell);
  const [presetIdx, setPresetIdx] = useState(0);

  const activeSpec = useMemo<SpreadsheetPreset>(() => {
    if (hasCustomConfig) {
      const normalizedCells: CellMap = {};
      for (const [k, v] of Object.entries(config.initialCells || {})) {
        normalizedCells[k.toUpperCase()] = String(v);
      }
      return {
        id: 'custom',
        label: config.title || 'Табличне завдання',
        taskDescription:
          config.instruction ||
          `Введіть значення або формулу в клітинку ${String(config.targetCell).toUpperCase()}.`,
        targetCell: String(config.targetCell).toUpperCase(),
        expectedValue: config.expectedValue ?? '',
        requireFormula: config.requireFormula !== false,
        lockedCells: Array.isArray(config.lockedCells)
          ? config.lockedCells.map((c: string) => c.toUpperCase())
          : [],
        cells: normalizedCells,
      };
    }
    return DEFAULT_PRESETS[presetIdx] || DEFAULT_PRESETS[0];
  }, [hasCustomConfig, config, presetIdx]);

  const [cells, setCells] = useState<CellMap>(activeSpec.cells);
  const [selectedCoord, setSelectedCoord] = useState<string>(activeSpec.targetCell || 'B6');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const evaluated = useMemo(() => evaluateAllCells(cells), [cells]);
  const lockedSet = useMemo(
    () => new Set(activeSpec.lockedCells || []),
    [activeSpec.lockedCells]
  );

  const handleSelectPreset = (nextIdx: number) => {
    const target = DEFAULT_PRESETS[nextIdx] || DEFAULT_PRESETS[0];
    setPresetIdx(nextIdx);
    setCells(target.cells);
    setSelectedCoord(target.targetCell);
    setFeedback(null);
  };

  const updateCell = (coord: string, rawVal: string) => {
    if (isReadOnly || lockedSet.has(coord)) return;
    setCells((prev) => ({ ...prev, [coord]: rawVal }));
    setFeedback(null);
  };

  const insertFormulaStarter = (snippet: string) => {
    if (isReadOnly || lockedSet.has(selectedCoord)) return;
    updateCell(selectedCoord, snippet);
  };

  const handleVerify = () => {
    const target = activeSpec.targetCell.toUpperCase();
    const rawFormula = (cells[target] || '').trim();
    const cellState = evaluated[target];

    if (activeSpec.requireFormula && !rawFormula.startsWith('=')) {
      setFeedback({
        ok: false,
        msg: `У клітинці ${target} має бути формула (починається зі знаку =), а не готове число.`,
      });
      return;
    }

    if (!cellState || cellState.error || cellState.rawValue === null || cellState.rawValue === '') {
      setFeedback({
        ok: false,
        msg: cellState?.error
          ? `Помилка у формулі ${target}: ${cellState.error}`
          : `Клітинка ${target} ще порожня.`,
      });
      return;
    }

    const expected = activeSpec.expectedValue;
    const actualVal = cellState.rawValue;
    const expectedNum = Number(expected);
    const actualNum = Number(actualVal);

    const matched =
      Number.isFinite(expectedNum) && typeof actualVal === 'number'
        ? Math.abs(actualNum - expectedNum) < 0.01
        : String(actualVal).trim().toLowerCase() === String(expected).trim().toLowerCase();

    if (matched) {
      setFeedback({
        ok: true,
        msg: `✅ Точно! Клітинка ${target} обчислила результат: ${cellState.display}.`,
      });
      onSubmitAnswer?.({ cell: target, value: actualVal, formula: rawFormula });
    } else {
      setFeedback({
        ok: false,
        msg: `Отримано «${cellState.display}», але очікується інший результат у клітинці ${target}. Перевірте діапазон або аргументи формули.`,
      });
    }
  };

  return (
    <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-extrabold text-[var(--primary-dark)]">
            📊 Офлайн-тренажер електронних таблиць
          </h4>
          <p className="text-xs font-semibold text-[var(--text)] mt-0.5">
            {activeSpec.taskDescription}
          </p>
        </div>
        {!hasCustomConfig && (
          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_PRESETS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(idx)}
                className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                  presetIdx === idx
                    ? 'bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)]'
                    : 'bg-[var(--surface-alt)] text-[var(--text)] border-[var(--border)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Formula Bar */}
      <div className="flex flex-wrap items-center gap-2 p-2.5 bg-[var(--surface-alt)] border border-[var(--border)] rounded-[var(--radius-sm)]">
        <span className="px-2 py-1 rounded bg-[var(--surface)] border border-[var(--border)] font-mono text-xs font-extrabold text-[var(--primary-dark)] shrink-0">
          {selectedCoord}
        </span>
        <input
          type="text"
          value={cells[selectedCoord] ?? ''}
          disabled={isReadOnly || lockedSet.has(selectedCoord)}
          onChange={(e) => updateCell(selectedCoord, e.target.value)}
          placeholder={
            lockedSet.has(selectedCoord)
              ? 'Клітинка заблокована умовою'
              : 'Введіть число, текст або формулу (=SUM(B2:B5))...'
          }
          aria-label={`Рядок формул для клітинки ${selectedCoord}`}
          className="input-field py-1.5 text-xs font-mono flex-1 min-w-[min(180px,100%)]"
        />
        <div className="flex flex-wrap gap-1">
          {['=SUM(B2:B5)', '=AVERAGE(B2:B4)', '=IF(B2>1000, "Так", "Ні")'].map((fn) => (
            <button
              key={fn}
              type="button"
              disabled={isReadOnly || lockedSet.has(selectedCoord)}
              onClick={() => insertFormulaStarter(fn)}
              className="px-2 py-1 text-[11px] font-mono font-bold rounded border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] disabled:opacity-40 cursor-pointer"
            >
              {fn.split('(')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* A1:E6 Grid */}
      <div className="sm:hidden text-[11px] font-semibold text-[var(--text-muted)]">
        ↔ Гортайте таблицю ліворуч/праворуч, якщо не всі стовпці помістились
      </div>
      <div className="overflow-x-auto max-w-full border border-[var(--border)] rounded-[var(--radius-sm)]">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-[var(--surface-alt)] text-[var(--text-muted)]">
              <th className="w-9 p-1.5 border border-[var(--border)] font-mono">#</th>
              {cols.map((c) => (
                <th key={c} className="p-1.5 border border-[var(--border)] font-mono font-extrabold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r}>
                <td className="p-1.5 border border-[var(--border)] bg-[var(--surface-alt)] text-center font-mono font-bold text-[var(--text-muted)]">
                  {r}
                </td>
                {cols.map((c) => {
                  const coord = `${c}${r}`;
                  const isTarget = coord === activeSpec.targetCell;
                  const isSelected = coord === selectedCoord;
                  const isLocked = lockedSet.has(coord);
                  const state = evaluated[coord];
                  return (
                    <td
                      key={coord}
                      onClick={() => setSelectedCoord(coord)}
                      className={`p-0 border border-[var(--border)] min-w-[88px] cursor-pointer transition-colors ${
                        isSelected
                          ? 'ring-2 ring-inset ring-[var(--accent)] bg-[var(--hl-bg)]'
                          : isTarget
                          ? 'bg-[var(--ok-bg)]'
                          : isLocked
                          ? 'bg-[var(--surface-alt)]'
                          : 'bg-[var(--surface)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedCoord(coord)}
                        aria-label={`Клітинка ${coord}: ${state?.display || 'порожня'}${
                          isTarget ? ' (цільова)' : ''
                        }`}
                        className="w-full px-2 py-1.5 text-left font-mono text-xs truncate min-h-[30px] text-[var(--text)]"
                      >
                        {state?.display || (isTarget ? '❓' : '')}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`status-panel text-xs ${
            feedback.ok ? 'status-panel--success' : 'status-panel--warning'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setCells(activeSpec.cells);
              setSelectedCoord(activeSpec.targetCell);
              setFeedback(null);
            }}
          >
            ↺ Скинути таблицю
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={handleVerify}>
            Перевірити таблицю →
          </Button>
        </div>
      )}
    </div>
  );
};

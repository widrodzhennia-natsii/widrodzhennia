import React, { useEffect, useState } from 'react';
import { useComfortStore } from '../../core/state/useComfortStore';
import {
  MAX_COMFORT_PRESETS,
  getPresetPageSize,
} from '../../core/state/comfortPresets';

interface ComfortQuickPresetsBarProps {
  onOpenManager?: () => void;
}

export const ComfortQuickPresetsBar: React.FC<ComfortQuickPresetsBarProps> = ({
  onOpenManager,
}) => {
  const {
    comfortPresetActive,
    presets,
    activePresetId,
    presetDisplayMode,
    applyQuickPreset,
    saveNewPreset,
  } = useComfortStore();

  const [pageIndex, setPageIndex] = useState(0);
  const pageSize = getPresetPageSize(presetDisplayMode);
  const totalPages = Math.max(1, Math.ceil(presets.length / pageSize));

  useEffect(() => {
    if (pageIndex >= totalPages) {
      setPageIndex(Math.max(0, totalPages - 1));
    }
  }, [pageIndex, totalPages]);

  // Панель пресетів активна і видима лише коли увімкнено «Особливий комфорт читання»
  if (!comfortPresetActive) return null;

  const safePage = Math.min(pageIndex, totalPages - 1);
  const startIdx = safePage * pageSize;
  const visiblePresets = presets.slice(startIdx, startIdx + pageSize);

  const handleQuickSave = () => {
    const newId = saveNewPreset();
    if (newId) {
      const nextTotal = Math.max(1, Math.ceil((presets.length + 1) / pageSize));
      setPageIndex(nextTotal - 1);
    }
  };

  return (
    <div className="comfort-preset-bar" aria-label="Швидкі набори комфорту читання">
      <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
        <span className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--primary-dark)]">
          ⚡ Швидкі набори ({presets.length}/{MAX_COMFORT_PRESETS})
        </span>

        <div className="flex flex-wrap items-center gap-1 min-w-0 max-w-full">
          {totalPages > 1 && (
            <>
              <button
                type="button"
                onClick={() => setPageIndex((p) => (p - 1 + totalPages) % totalPages)}
                className="px-1.5 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[11px] font-extrabold cursor-pointer hover:border-[var(--accent)]"
                aria-label="Попередня група наборів"
                title="Попередні набори"
              >
                ‹
              </button>
              <span className="text-[10px] font-mono font-bold text-[var(--text-muted)] tabular-nums px-0.5">
                {safePage + 1}/{totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPageIndex((p) => (p + 1) % totalPages)}
                className="px-1.5 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[11px] font-extrabold cursor-pointer hover:border-[var(--accent)]"
                aria-label="Наступна група наборів"
                title="Наступні набори"
              >
                ›
              </button>
            </>
          )}

          {presets.length < MAX_COMFORT_PRESETS && (
            <button
              type="button"
              onClick={handleQuickSave}
              className="px-1.5 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[10px] font-extrabold cursor-pointer hover:border-[var(--accent)]"
              title="Зберегти поточну тему і налаштування у новий швидкий слот"
              aria-label="Зберегти поточну конфігурацію як новий набір"
            >
              + Слот
            </button>
          )}

          {onOpenManager && (
            <button
              type="button"
              onClick={onOpenManager}
              className="px-1.5 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[10px] font-extrabold cursor-pointer hover:border-[var(--accent)]"
              title="Редагувати швидкі набори"
              aria-label="Редагувати швидкі набори"
            >
              ✎
            </button>
          )}
        </div>
      </div>

      <div
        className={`grid gap-1.5 min-w-0 max-w-full ${
          presetDisplayMode === 'numbered_5' ? 'grid-cols-5' : 'grid-cols-3'
        }`}
      >
        {visiblePresets.map((preset, localIdx) => {
          const globalNum = startIdx + localIdx + 1;
          const isSelected = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyQuickPreset(preset.id)}
              className={`comfort-preset-chip ${
                isSelected ? 'comfort-preset-chip--active' : ''
              }`}
              title={`${preset.name} (${preset.fontScale}×)`}
              aria-pressed={isSelected}
              aria-label={`Застосувати швидкий набір ${globalNum}: ${preset.name}`}
            >
              <span aria-hidden="true" className="shrink-0">
                {preset.icon}
              </span>
              {presetDisplayMode === 'numbered_5' ? (
                <span className="font-mono tabular-nums">{globalNum}</span>
              ) : (
                <span className="truncate">{preset.name}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

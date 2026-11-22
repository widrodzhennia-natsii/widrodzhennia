import React, { useState } from 'react';
import { Button } from '../ui/Button';
import { useComfortStore } from '../../core/state/useComfortStore';
import { MAX_COMFORT_PRESETS } from '../../core/state/comfortPresets';
import { THEME_OPTIONS } from '../../core/state/useThemeStore';

export const ComfortPresetsManager: React.FC = () => {
  const {
    presets,
    activePresetId,
    presetDisplayMode,
    autoSwitchComfortTheme,
    linkedComfortTheme,
    comfortToggleStyle,
    applyQuickPreset,
    saveNewPreset,
    updatePresetFromCurrent,
    deleteCustomPreset,
    resetBuiltInPresets,
    setPresetDisplayMode,
    setAutoSwitchComfortTheme,
    setLinkedComfortTheme,
    setComfortToggleStyle,
  } = useComfortStore();

  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (presets.length >= MAX_COMFORT_PRESETS) return;
    const createdId = saveNewPreset(newName);
    if (createdId) {
      setNewName('');
    }
  };

  const themeLabelMap = new Map(THEME_OPTIONS.map((t) => [t.id, t.label]));

  return (
    <div className="space-y-3 min-w-0 max-w-full">
      {/* 1. Поведінка кнопки та автоактивації теми комфорту */}
      <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-2.5 min-w-0 max-w-full">
        <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
          🎛️ Поведінка перемикача та автотеми
        </div>

        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            variant={comfortToggleStyle === 'switch' ? 'accent' : 'outline'}
            size="sm"
            onClick={() => setComfortToggleStyle('switch')}
          >
            Тумблер (Вкл / Викл)
          </Button>
          <Button
            type="button"
            variant={comfortToggleStyle === 'button' ? 'accent' : 'outline'}
            size="sm"
            onClick={() => setComfortToggleStyle('button')}
          >
            Кнопка-перемикач
          </Button>
        </div>

        <label className="flex items-start gap-2 text-xs font-bold cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={autoSwitchComfortTheme}
            onChange={(e) => setAutoSwitchComfortTheme(e.target.checked)}
            className="accent-[var(--accent)] w-4 h-4 mt-0.5 shrink-0 cursor-pointer"
          />
          <span className="leading-snug">
            Автоматично активувати спеціальну тему при увімкненні «Особливого комфорту читання» (інакше режим накладається поверх поточної теми)
          </span>
        </label>

        {autoSwitchComfortTheme && (
          <div className="flex flex-wrap items-center gap-1.5 pl-6 min-w-0 max-w-full">
            <Button
              type="button"
              variant={linkedComfortTheme === 'comfort-light' ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setLinkedComfortTheme('comfort-light')}
            >
              🪶 Комфорт Світла
            </Button>
            <Button
              type="button"
              variant={linkedComfortTheme === 'comfort-dark' ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setLinkedComfortTheme('comfort-dark')}
            >
              🦉 Комфорт Темна
            </Button>
          </div>
        )}
      </div>

      {/* 2. Менеджер швидких наборів (до 10 динамічних слотів + формат 3 / 5) */}
      <div className="surface-subtle p-3.5 rounded-[var(--radius-sm)] space-y-3 min-w-0 max-w-full">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <div>
            <div className="text-xs font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
              ⚡ Швидкі набори комфорту ({presets.length} з {MAX_COMFORT_PRESETS})
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-snug">
              Кожен набір поєднує тему, шрифт, інтервали, масштаб і фокус. Видимі під кнопкою лише коли режим активний.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={resetBuiltInPresets}
          >
            ↺ Стартові 4
          </Button>
        </div>

        {/* Формат показу на панелі під кнопкою: по 3 з назвою або по 5 нумерованих */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <span className="text-[11px] font-bold text-[var(--text-muted)] mr-1">
            Показ у меню:
          </span>
          <Button
            type="button"
            variant={presetDisplayMode === 'named_3' ? 'accent' : 'outline'}
            size="sm"
            onClick={() => setPresetDisplayMode('named_3')}
          >
            По 3 (з назвами)
          </Button>
          <Button
            type="button"
            variant={presetDisplayMode === 'numbered_5' ? 'accent' : 'outline'}
            size="sm"
            onClick={() => setPresetDisplayMode('numbered_5')}
          >
            По 5 (нумеровані 1..5)
          </Button>
        </div>

        {/* Список наявних слотів */}
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5 min-w-0">
          {presets.map((preset, idx) => {
            const isSelected = activePresetId === preset.id;
            const isEditing = editingId === preset.id;
            return (
              <div
                key={preset.id}
                className={`p-2 rounded-[var(--radius-sm)] border flex flex-wrap items-center justify-between gap-2 min-w-0 ${
                  isSelected
                    ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  {isEditing ? (
                    <div className="flex flex-wrap gap-1 min-w-0">
                      <input
                        type="text"
                        value={editName}
                        maxLength={22}
                        onChange={(e) => setEditName(e.target.value)}
                        className="input-field py-1 px-2 text-xs flex-1 min-w-[110px]"
                        aria-label="Назва набору"
                      />
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          updatePresetFromCurrent(preset.id, editName);
                          setEditingId(null);
                        }}
                      >
                        Ок
                      </Button>
                    </div>
                  ) : (
                    <div className="text-xs font-extrabold truncate">
                      {idx + 1}. {preset.icon} {preset.name}
                    </div>
                  )}
                  <div className="text-[10px] opacity-80 truncate">
                    {themeLabelMap.get(preset.theme) || preset.theme} · {preset.fontScale}× ·{' '}
                    {preset.easyReadingFont ? 'Andika' : 'Noto'} ·{' '}
                    {preset.audioMuted ? 'Тиша' : 'Зі звуком'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1 min-w-0 max-w-full">
                  <Button
                    type="button"
                    variant={isSelected ? 'accent' : 'outline'}
                    size="sm"
                    onClick={() => applyQuickPreset(preset.id)}
                  >
                    {isSelected ? '✓ Активний' : 'Обрати'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (isEditing) {
                        setEditingId(null);
                      } else {
                        setEditingId(preset.id);
                        setEditName(preset.name);
                      }
                    }}
                    title="Оновити цей набір поточними налаштуваннями та назвою"
                  >
                    ✎ Оновити
                  </Button>
                  {presets.length > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => deleteCustomPreset(preset.id)}
                      aria-label={`Видалити набір ${preset.name}`}
                      title="Видалити слот"
                    >
                      ✕
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Форма додавання нового слоту (до 10 максимум) */}
        <form
          onSubmit={handleAddSlot}
          className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-[var(--border)] min-w-0 max-w-full"
        >
          <input
            type="text"
            value={newName}
            maxLength={22}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={
              presets.length >= MAX_COMFORT_PRESETS
                ? 'Досягнуто ліміт 10 наборів'
                : 'Назва нового набору (напр. Урок вечір)...'
            }
            disabled={presets.length >= MAX_COMFORT_PRESETS}
            className="input-field py-1.5 px-2.5 text-xs flex-1 min-w-[160px]"
            aria-label="Назва нового швидкого набору"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={presets.length >= MAX_COMFORT_PRESETS}
          >
            + Зберегти поточні ({presets.length}/{MAX_COMFORT_PRESETS})
          </Button>
        </form>
      </div>
    </div>
  );
};

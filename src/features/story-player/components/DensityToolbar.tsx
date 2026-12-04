import React from 'react';
import { DensityPreference, ResolvedDensityMode } from '../../../core/state/useLayoutPrefsStore';
import { TextLensSwitch, TextLensMode } from '../TextLensSwitch';
import { StoryBlock } from '../../../core/contracts/campaign.contract';

interface DensityToolbarProps {
  densityMode: DensityPreference;
  effectiveDensity: ResolvedDensityMode;
  setDensityMode: (mode: DensityPreference) => void;
  bookPageMode: boolean;
  toggleBookPageMode: () => void;
  autoPlayDialoguesInDoc: boolean;
  toggleAutoPlayDialoguesInDoc: () => void;
  hasContext: boolean;
  showContextPanel: boolean;
  onToggleContextPanel?: () => void;
  isDocumentExpanded: boolean;
  toggleDocumentExpanded: () => void;
  activeTextLens: TextLensMode;
  setActiveTextLens: (lens: TextLensMode) => void;
  lessonScopeChanged: boolean;
  resetLessonScope: () => void;
  activeStepType?: StoryBlock['type'];
  onOpenNotebook?: () => void;
  onOpenAudiobook?: () => void;
  onOpenExport?: () => void;
}

const DENSITY_OPTIONS: Array<{ id: DensityPreference; label: string }> = [
  { id: 'auto', label: 'Авто' },
  { id: 'slides', label: 'Слайди' },
  { id: 'cascade', label: 'Каскад' },
  { id: 'document', label: 'Конспект' },
];

export const DensityToolbar: React.FC<DensityToolbarProps> = ({
  densityMode,
  effectiveDensity,
  setDensityMode,
  bookPageMode,
  toggleBookPageMode,
  autoPlayDialoguesInDoc,
  toggleAutoPlayDialoguesInDoc,
  hasContext,
  showContextPanel,
  onToggleContextPanel,
  isDocumentExpanded,
  toggleDocumentExpanded,
  activeTextLens,
  setActiveTextLens,
  lessonScopeChanged,
  resetLessonScope,
  activeStepType,
  onOpenNotebook,
  onOpenAudiobook,
  onOpenExport,
}) => {
  const showMobileLensRow =
    effectiveDensity === 'document' ||
    activeStepType === 'block_anchor_fact' ||
    activeStepType === 'block_theory_rule';

  return (
    <>
      {/* Desktop Unified Toolbar (hidden on mobile where BottomDock takes over) */}
      <div className="density-toolbar comfort-no-print" role="region" aria-label="Панель режимів та контексту уроку">
        <div className="density-seg-group">
          {DENSITY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDensityMode(opt.id)}
              className={`density-seg-btn ${densityMode === opt.id ? 'density-seg-btn--active' : ''}`}
              aria-pressed={densityMode === opt.id}
            >
              {opt.label}
              {opt.id === 'auto'
                ? ` (${effectiveDensity === 'slides' ? 'сл.' : effectiveDensity === 'cascade' ? 'каск.' : 'консп.'})`
                : ''}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap min-w-0 max-w-full">
          <button
            type="button"
            onClick={toggleBookPageMode}
            className={`density-seg-btn ${bookPageMode ? 'density-seg-btn--active' : ''}`}
            aria-pressed={bookPageMode}
            title="Суцільне читання тексту як сторінки підручника із закладками та маркерами"
          >
            📖 Сторінка книги
          </button>

          {onOpenExport && (
            <button
              type="button"
              onClick={onOpenExport}
              className={`density-seg-btn ${bookPageMode ? 'density-seg-btn--active' : ''}`}
              title="Експортувати поточний урок або всю книгу предмета у PDF, HTML чи Markdown"
            >
              📥 Експорт (Урок / Книга)
            </button>
          )}

          {effectiveDensity === 'document' && (
            <button
              type="button"
              onClick={toggleAutoPlayDialoguesInDoc}
              className={`density-seg-btn ${autoPlayDialoguesInDoc ? 'density-seg-btn--active' : ''}`}
              title={
                autoPlayDialoguesInDoc
                  ? 'Діалоги друкуються поступово. Натисніть, щоб показувати одразу.'
                  : 'Діалоги розгорнуті одразу без анімації друку.'
              }
              aria-pressed={autoPlayDialoguesInDoc}
            >
              {autoPlayDialoguesInDoc ? '💬 Друк: Авто' : '💬 Друк: Одразу'}
            </button>
          )}

          {hasContext && onToggleContextPanel && (
            <button
              type="button"
              onClick={onToggleContextPanel}
              className={`density-seg-btn ${showContextPanel ? 'density-seg-btn--active' : ''}`}
              aria-pressed={showContextPanel}
              title={showContextPanel ? 'Сховати контекст уроку' : 'Показати контекст та деталі уроку'}
            >
              {showContextPanel ? '🙈 Сховати контекст' : '📖 Контекст'}
            </button>
          )}

          <button
            type="button"
            onClick={toggleDocumentExpanded}
            className={`density-seg-btn ${isDocumentExpanded ? 'density-seg-btn--active' : ''}`}
            title="Розширити область читання"
            aria-pressed={isDocumentExpanded}
          >
            {isDocumentExpanded ? '⤡ Стандарт' : '⤢ Ширше'}
          </button>
        </div>

        <div className="w-full pt-1.5 mt-1 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <TextLensSwitch activeLens={activeTextLens} onChangeLens={setActiveTextLens} />
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            {onOpenNotebook && (
              <button
                type="button"
                onClick={onOpenNotebook}
                className="density-seg-btn"
                title="Відкрити записничок учня для думок та усної практики"
              >
                📓 Записник
              </button>
            )}
            {onOpenAudiobook && (
              <button
                type="button"
                onClick={onOpenAudiobook}
                className="density-seg-btn"
                title="Офлайн-аудіохрестоматія для читання з голосом та диктантів"
              >
                🎧 Аудіохрестоматія
              </button>
            )}
            {lessonScopeChanged && (
              <button
                type="button"
                onClick={resetLessonScope}
                className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-[11px] font-extrabold cursor-pointer hover:opacity-90"
                title="Повернути числа та формули до початкового зразка"
              >
                ↺ Скинути до прикладу
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Text Lens + Scope Reset Row (when reading facts/theory/doc on mobile) */}
      {showMobileLensRow && (
        <div className="md:hidden p-2 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-1.5 comfort-no-print min-w-0 max-w-full">
          <TextLensSwitch activeLens={activeTextLens} onChangeLens={setActiveTextLens} compact={true} />
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {onOpenNotebook && (
              <button
                type="button"
                onClick={onOpenNotebook}
                className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] text-[10px] font-extrabold cursor-pointer"
              >
                📓 Записник
              </button>
            )}
            {onOpenExport && (
              <button
                type="button"
                onClick={onOpenExport}
                className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] text-[10px] font-extrabold cursor-pointer"
              >
                📥 Експорт
              </button>
            )}
            {lessonScopeChanged && (
              <button
                type="button"
                onClick={resetLessonScope}
                className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-[10px] font-extrabold cursor-pointer"
              >
                ↺ Скинути до прикладу
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
};

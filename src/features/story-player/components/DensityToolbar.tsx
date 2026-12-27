import React, { useState } from 'react';
import { DensityPreference, ResolvedDensityMode } from '../../../core/state/useLayoutPrefsStore';
import type { DepthMode } from '../../../core/state/comfort/comfortTypes';
import { DEPTH_MODE_OPTIONS } from '../../../core/pedagogy/depthModeHelper';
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
  depthMode?: DepthMode;
  onChangeDepthMode?: (mode: DepthMode) => void;
  onBackToSubject?: () => void;
  breadcrumbPath?: string;
  topicMapSlot?: React.ReactNode;
  careIndicatorSlot?: React.ReactNode;
  onOpenNotebook?: () => void;
  onOpenSolutionLog?: () => void;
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
  depthMode = 'standard',
  onChangeDepthMode,
  onBackToSubject,
  breadcrumbPath,
  topicMapSlot,
  careIndicatorSlot,
  onOpenNotebook,
  onOpenSolutionLog,
  onOpenAudiobook,
  onOpenExport,
}) => {
  const [toolsOpen, setToolsOpen] = useState(false);

  const hasActiveSecondaryTool =
    activeTextLens !== 'all' || bookPageMode || isDocumentExpanded || depthMode !== 'standard';

  return (
    <>
      {/* Compact Single-Row Toolbar (Back + Density + Topic Map Chip + Tools) */}
      <div
        className="density-toolbar comfort-no-print"
        role="region"
        aria-label="Панель режимів та контексту уроку"
      >
        <div className="flex items-center gap-1.5 flex-wrap min-w-0 max-w-full">
          {onBackToSubject && (
            <button
              type="button"
              onClick={onBackToSubject}
              className="hidden md:inline-flex items-center gap-1 density-seg-btn font-extrabold text-[var(--primary-dark)]"
              title={breadcrumbPath ? `Повернутися до тем предмета (${breadcrumbPath})` : 'Повернутися до тем предмета'}
            >
              ← Теми
            </button>
          )}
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
        </div>

        <div className="flex items-center gap-1.5 flex-wrap min-w-0 max-w-full">
          {topicMapSlot}

          {hasContext && onToggleContextPanel && (
            <button
              type="button"
              onClick={onToggleContextPanel}
              className={`density-seg-btn ${showContextPanel ? 'density-seg-btn--active' : ''}`}
              aria-pressed={showContextPanel}
              title={showContextPanel ? 'Сховати контекст уроку' : 'Показати контекст та деталі уроку'}
            >
              {showContextPanel ? '🙈 Контекст' : '📖 Контекст'}
            </button>
          )}

          {lessonScopeChanged && (
            <button
              type="button"
              onClick={resetLessonScope}
              className="px-2 py-1 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-[11px] font-extrabold cursor-pointer hover:opacity-90"
              title="Повернути числа та формули до початкового зразка"
            >
              ↺ Скинути
            </button>
          )}

          {careIndicatorSlot}

          <button
            type="button"
            onClick={() => setToolsOpen((v) => !v)}
            aria-expanded={toolsOpen}
            className={`density-seg-btn ${toolsOpen || hasActiveSecondaryTool ? 'density-seg-btn--active' : ''}`}
            title="Лінзи тексту, Сторінка книги, Експорт, Записник, Аудіо та Ширина"
          >
            ⚙ Інструменти{hasActiveSecondaryTool ? ' •' : ''} {toolsOpen ? '▴' : '▾'}
          </button>
        </div>

        {toolsOpen && (
          <div className="w-full pt-1.5 mt-1 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
            <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
              <TextLensSwitch activeLens={activeTextLens} onChangeLens={setActiveTextLens} />
              {onChangeDepthMode && (
                <div
                  className="density-seg-group"
                  role="group"
                  aria-label="Темп і глибина завдань"
                >
                  {DEPTH_MODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => onChangeDepthMode(opt.mode)}
                      className={`density-seg-btn ${depthMode === opt.mode ? 'density-seg-btn--active' : ''}`}
                      aria-pressed={depthMode === opt.mode}
                      title={`${opt.label}: ${opt.description}`}
                    >
                      <span aria-hidden="true">{opt.icon}</span> {opt.shortLabel}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
              <button
                type="button"
                onClick={toggleBookPageMode}
                className={`density-seg-btn ${bookPageMode ? 'density-seg-btn--active' : ''}`}
                aria-pressed={bookPageMode}
                title="Суцільне читання тексту як сторінки підручника із закладками та маркерами"
              >
                📖 Сторінка книги
              </button>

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

              <button
                type="button"
                onClick={toggleDocumentExpanded}
                className={`density-seg-btn ${isDocumentExpanded ? 'density-seg-btn--active' : ''}`}
                title="Розширити область читання"
                aria-pressed={isDocumentExpanded}
              >
                {isDocumentExpanded ? '⤡ Стандарт' : '⤢ Ширше'}
              </button>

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
              {onOpenSolutionLog && (
                <button
                  type="button"
                  onClick={onOpenSolutionLog}
                  className="density-seg-btn"
                  title="Відкрити журнал вправ, спроб і міні-ігор теми"
                >
                  📜 Журнал вправ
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
              {onOpenExport && (
                <button
                  type="button"
                  onClick={onOpenExport}
                  className="density-seg-btn"
                  title="Експортувати поточний урок або всю книгу предмета у PDF, HTML чи Markdown"
                >
                  📥 Експорт
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

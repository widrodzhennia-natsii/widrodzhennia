import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  BookText,
  ChevronDown,
  ChevronUp,
  Download,
  EyeOff,
  FileText,
  Headphones,
  Layers,
  ListTree,
  Maximize2,
  MessageSquare,
  Minimize2,
  NotebookPen,
  RotateCcw,
  ScrollText,
  SlidersHorizontal,
} from 'lucide-react';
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
              <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
              <span>Теми</span>
            </button>
          )}
          <div className="density-seg-group">
            {DENSITY_OPTIONS.map((opt) => {
              const OptIcon =
                opt.id === 'slides'
                  ? Layers
                  : opt.id === 'cascade'
                  ? ListTree
                  : opt.id === 'document'
                  ? FileText
                  : null;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDensityMode(opt.id)}
                  className={`density-seg-btn inline-flex items-center gap-1 ${densityMode === opt.id ? 'density-seg-btn--active' : ''}`}
                  aria-pressed={densityMode === opt.id}
                >
                  {OptIcon && <OptIcon size={14} strokeWidth={2} aria-hidden="true" className="shrink-0" />}
                  <span>
                    {opt.label}
                    {opt.id === 'auto'
                      ? ` (${effectiveDensity === 'slides' ? 'сл.' : effectiveDensity === 'cascade' ? 'каск.' : 'консп.'})`
                      : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap min-w-0 max-w-full">
          {topicMapSlot}

          {hasContext && onToggleContextPanel && (
            <button
              type="button"
              onClick={onToggleContextPanel}
              className={`density-seg-btn inline-flex items-center gap-1 ${showContextPanel ? 'density-seg-btn--active' : ''}`}
              aria-pressed={showContextPanel}
              title={showContextPanel ? 'Сховати контекст уроку' : 'Показати контекст та деталі уроку'}
            >
              {showContextPanel ? (
                <EyeOff size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
              ) : (
                <BookOpen size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
              )}
              <span>Контекст</span>
            </button>
          )}

          {lessonScopeChanged && (
            <button
              type="button"
              onClick={resetLessonScope}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-[11px] font-extrabold cursor-pointer hover:opacity-90"
              title="Повернути числа та формули до початкового зразка"
            >
              <RotateCcw size={14} strokeWidth={2} aria-hidden="true" className="shrink-0" />
              <span>Скинути</span>
            </button>
          )}

          {careIndicatorSlot}

          <button
            type="button"
            onClick={() => setToolsOpen((v) => !v)}
            aria-expanded={toolsOpen}
            className={`density-seg-btn inline-flex items-center gap-1 ${toolsOpen || hasActiveSecondaryTool ? 'density-seg-btn--active' : ''}`}
            title="Лінзи тексту, Сторінка книги, Експорт, Записник, Аудіо та Ширина"
          >
            <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            <span>Інструменти{hasActiveSecondaryTool ? ' •' : ''}</span>
            {toolsOpen ? (
              <ChevronUp size={14} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            ) : (
              <ChevronDown size={14} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            )}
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
                className={`density-seg-btn inline-flex items-center gap-1 ${bookPageMode ? 'density-seg-btn--active' : ''}`}
                aria-pressed={bookPageMode}
                title="Суцільне читання тексту як сторінки підручника із закладками та маркерами"
              >
                <BookText size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                <span>Сторінка книги</span>
              </button>

              {effectiveDensity === 'document' && (
                <button
                  type="button"
                  onClick={toggleAutoPlayDialoguesInDoc}
                  className={`density-seg-btn inline-flex items-center gap-1 ${autoPlayDialoguesInDoc ? 'density-seg-btn--active' : ''}`}
                  title={
                    autoPlayDialoguesInDoc
                      ? 'Діалоги друкуються поступово. Натисніть, щоб показувати одразу.'
                      : 'Діалоги розгорнуті одразу без анімації друку.'
                  }
                  aria-pressed={autoPlayDialoguesInDoc}
                >
                  <MessageSquare size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                  <span>{autoPlayDialoguesInDoc ? 'Друк: Авто' : 'Друк: Одразу'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleDocumentExpanded}
                className={`density-seg-btn inline-flex items-center gap-1 ${isDocumentExpanded ? 'density-seg-btn--active' : ''}`}
                title="Розширити область читання"
                aria-pressed={isDocumentExpanded}
              >
                {isDocumentExpanded ? (
                  <Minimize2 size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                ) : (
                  <Maximize2 size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                )}
                <span>{isDocumentExpanded ? 'Стандарт' : 'Ширше'}</span>
              </button>

              {onOpenNotebook && (
                <button
                  type="button"
                  onClick={onOpenNotebook}
                  className="density-seg-btn inline-flex items-center gap-1"
                  title="Відкрити записничок учня для думок та усної практики"
                >
                  <NotebookPen size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                  <span>Записник</span>
                </button>
              )}
              {onOpenSolutionLog && (
                <button
                  type="button"
                  onClick={onOpenSolutionLog}
                  className="density-seg-btn inline-flex items-center gap-1"
                  title="Відкрити журнал вправ, спроб і міні-ігор теми"
                >
                  <ScrollText size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                  <span>Журнал вправ</span>
                </button>
              )}
              {onOpenAudiobook && (
                <button
                  type="button"
                  onClick={onOpenAudiobook}
                  className="density-seg-btn inline-flex items-center gap-1"
                  title="Офлайн-аудіохрестоматія для читання з голосом та диктантів"
                >
                  <Headphones size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                  <span>Аудіохрестоматія</span>
                </button>
              )}
              {onOpenExport && (
                <button
                  type="button"
                  onClick={onOpenExport}
                  className="density-seg-btn inline-flex items-center gap-1"
                  title="Експортувати поточний урок або всю книгу предмета у PDF, HTML чи Markdown"
                >
                  <Download size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                  <span>Експорт</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

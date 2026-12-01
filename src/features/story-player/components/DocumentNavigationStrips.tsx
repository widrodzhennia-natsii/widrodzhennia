import React from 'react';
import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { ResolvedDensityMode } from '../../../core/state/useLayoutPrefsStore';
import { Button } from '../../../components/ui/Button';
import { extractStepLabel } from '../blocks/blockCapabilities';
import {
  exportBookMarksAsMarkdown,
  useBookReaderStore,
} from '../../notebook/useBookReaderStore';
import { useFeedbackStore } from '../../../core/state/useFeedbackStore';

interface DocumentNavigationStripsProps {
  questId: string;
  questTitle?: string;
  effectiveDensity: ResolvedDensityMode;
  bookPageMode: boolean;
  toggleBookPageMode: () => void;
  activePipelineSteps: StoryBlock[];
  totalSteps: number;
  safeIndex: number;
  docScrollPercent: number;
  docActiveStepIndex: number;
  autoPlayDialoguesInDoc: boolean;
  toggleAutoPlayDialoguesInDoc: () => void;
  goToStep: (idx: number) => void;
  isInteractiveTaskStep: boolean;
  microAnchorLabel: string;
  activeNearestTheoryIndex: number | null;
  onJumpToTheory: (fromIndex: number) => void;
  returnFromTheoryStep: number | null;
  onReturnFromTheory: () => void;
  isPracticeModeOnly: boolean;
  onExitPracticeMode: () => void;
}

export const DocumentNavigationStrips: React.FC<DocumentNavigationStripsProps> = ({
  questId,
  questTitle,
  effectiveDensity,
  bookPageMode,
  toggleBookPageMode,
  activePipelineSteps,
  totalSteps,
  safeIndex,
  docScrollPercent,
  docActiveStepIndex,
  autoPlayDialoguesInDoc,
  toggleAutoPlayDialoguesInDoc,
  goToStep,
  isInteractiveTaskStep,
  microAnchorLabel,
  activeNearestTheoryIndex,
  onJumpToTheory,
  returnFromTheoryStep,
  onReturnFromTheory,
  isPracticeModeOnly,
  onExitPracticeMode,
}) => {
  const marksByLesson = useBookReaderStore((s) => s.marksByLesson);
  const { notify } = useFeedbackStore();
  const lessonMarks = marksByLesson[questId] || [];
  const bookmarks = lessonMarks.filter((m) => m.kind === 'bookmark');

  const handleExportBookMarks = () => {
    const md = exportBookMarksAsMarkdown(questTitle || questId, lessonMarks);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `konspekt_${questId}.md`;
    a.click();
    URL.revokeObjectURL(url);
    notify('⬇️ Конспект із закладками та маркерами збережено у .md', 'success');
  };

  return (
    <>
      {/* Document Mode: Compact Sequential Jump Strip synchronized with live scroll */}
      {effectiveDensity === 'document' && totalSteps > 1 && (
        <div className="p-2.5 sm:p-3 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-2 comfort-no-print">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-[var(--primary-dark)] uppercase tracking-wide">
            <span>{bookPageMode ? '📖 Сторінка книги' : '📑 Послідовний конспект уроку'}</span>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
              <button
                type="button"
                onClick={toggleBookPageMode}
                aria-pressed={bookPageMode}
                className={`md:hidden px-2 py-0.5 rounded-[var(--radius-sm)] border font-bold normal-case cursor-pointer ${
                  bookPageMode
                    ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                    : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
                }`}
              >
                📖 Книга
              </button>
              <button
                type="button"
                onClick={toggleAutoPlayDialoguesInDoc}
                className="md:hidden px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text)] font-bold normal-case cursor-pointer"
              >
                {autoPlayDialoguesInDoc ? '💬 Друк: Авто' : '💬 Діалоги одразу'}
              </button>
              {bookPageMode && (
                <>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text)] font-bold normal-case cursor-pointer"
                  >
                    🖨️ Друк
                  </button>
                  <button
                    type="button"
                    onClick={handleExportBookMarks}
                    className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text)] font-bold normal-case cursor-pointer"
                  >
                    ⬇️ Конспект (.md)
                  </button>
                </>
              )}
              <span className="tabular-nums font-mono text-[var(--text-muted)]">
                {docScrollPercent}% · {Math.min(docActiveStepIndex + 1, totalSteps)} / {totalSteps}
              </span>
            </div>
          </div>

          {bookmarks.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-bold text-[var(--text-muted)]">Закладки:</span>
              {bookmarks.map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => {
                    goToStep(bm.stepIndex);
                    const el = document.getElementById(`lesson-step-${bm.stepIndex}`);
                    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] font-bold cursor-pointer"
                >
                  🔖 Крок {bm.stepIndex + 1}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {activePipelineSteps.map((st, idx) => {
              const isCurrentSection = idx === Math.min(docActiveStepIndex, totalSteps - 1);
              const title = extractStepLabel(st) || `Крок ${idx + 1}`;
              return (
                <button
                  key={st.id || idx}
                  type="button"
                  onClick={() => {
                    goToStep(idx);
                    const el = document.getElementById(`lesson-step-${idx}`);
                    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={`text-left px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] transition-all cursor-pointer max-w-[200px] truncate ${
                    isCurrentSection
                      ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)] font-extrabold'
                      : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)] font-semibold'
                  }`}
                  title={title}
                >
                  <span className="font-mono opacity-75 mr-1">{idx + 1}.</span>
                  <span>{title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile Micro-Anchor (~74px max height) only during active interactive tasks in slides/cascade */}
      {isInteractiveTaskStep && effectiveDensity !== 'document' && (
        <div className="mobile-micro-anchor comfort-no-print" aria-label="Закріплений орієнтир завдання">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-extrabold uppercase tracking-wide opacity-80">
              📌 Орієнтир · Крок {safeIndex + 1}
            </div>
            <div className="text-xs font-extrabold truncate">{microAnchorLabel}</div>
          </div>
          {activeNearestTheoryIndex !== null && (
            <Button type="button" variant="outline" size="sm" onClick={() => onJumpToTheory(safeIndex)}>
              📖 Теорія
            </Button>
          )}
        </div>
      )}

      {returnFromTheoryStep !== null && (
        <div className="status-panel status-panel--success flex flex-wrap items-center justify-between gap-2 text-xs comfort-no-print">
          <span>
            📖 Ви переглядаєте правило теорії — ваша чернетка до попереднього завдання збережена.
          </span>
          <Button type="button" variant="primary" size="sm" onClick={onReturnFromTheory}>
            ↩️ Повернутися до завдання
          </Button>
        </div>
      )}

      {isPracticeModeOnly && (
        <div className="status-panel status-panel--warning flex flex-wrap items-center justify-between gap-2 text-xs font-bold comfort-no-print">
          <span className="flex items-center gap-1.5">
            <span>🎯</span> Режим тренувальних завдань (тільки вправи та розрахунки)
          </span>
          <Button type="button" variant="accent" size="sm" onClick={onExitPracticeMode}>
            📖 Відкрити теорію та сюжет
          </Button>
        </div>
      )}
    </>
  );
};

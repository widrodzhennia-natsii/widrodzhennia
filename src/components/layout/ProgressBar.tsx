import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronUp, List } from 'lucide-react';
import { ResolvedDensityMode } from '../../core/state/useLayoutPrefsStore';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';

interface ProgressStepMeta {
  id?: string;
  title?: string;
  headline?: string;
  type?: string;
}

interface ProgressBarProps {
  currentStep: number;
  totalSteps: number;
  chapterTitle: string;
  steps?: ProgressStepMeta[];
  completedBlockIds?: string[];
  deferredBlockIds?: string[];
  onSelectStep?: (index: number) => void;
  effectiveDensity?: ResolvedDensityMode;
  cascadeStart?: number;
  cascadeEnd?: number;
  docScrollPercent?: number;
  docActiveStepIndex?: number;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  currentStep,
  totalSteps,
  chapterTitle,
  steps = [],
  completedBlockIds = [],
  deferredBlockIds = [],
  onSelectStep,
  effectiveDensity = 'slides',
  cascadeStart = 0,
  cascadeEnd = 0,
  docScrollPercent = 0,
  docActiveStepIndex = 0,
}) => {
  const [showAllStepsDrawer, setShowAllStepsDrawer] = useState(false);

  const safeTotal = Math.max(1, totalSteps);
  const safeCurrent = Math.min(Math.max(1, currentStep), safeTotal);
  const activeIdx =
    effectiveDensity === 'document'
      ? Math.min(Math.max(0, docActiveStepIndex), safeTotal - 1)
      : safeCurrent - 1;

  const stepPercent = Math.min(100, Math.round((safeCurrent / safeTotal) * 100));
  const completedCount = steps.reduce((acc, meta, idx) => {
    const id = meta?.id || `step_${idx}`;
    return completedBlockIds.includes(id) ? acc + 1 : acc;
  }, 0);
  const deferredCount = steps.reduce((acc, meta, idx) => {
    const id = meta?.id || `step_${idx}`;
    return !completedBlockIds.includes(id) && deferredBlockIds.includes(id) ? acc + 1 : acc;
  }, 0);

  const maxDots = 12;
  let start = 0;
  let end = safeTotal;
  if (safeTotal > maxDots) {
    const half = Math.floor(maxDots / 2);
    start = Math.max(0, Math.min(activeIdx - half, safeTotal - maxDots));
    end = start + maxDots;
  }

  const visibleCount = end - start;
  const visibleActiveOffset = activeIdx - start;

  const lineFillPercent =
    effectiveDensity === 'document'
      ? Math.min(100, Math.max(0, docScrollPercent))
      : visibleCount > 1
      ? Math.min(100, Math.max(0, (visibleActiveOffset / (visibleCount - 1)) * 100))
      : 100;

  // Cascade visual span bracket across visible dots
  const clampedWinStart = Math.max(start, Math.min(cascadeStart, end - 1));
  const clampedWinEnd = Math.max(clampedWinStart, Math.min(cascadeEnd, end - 1));
  const showWindowBand =
    effectiveDensity === 'cascade' && visibleCount > 1 && clampedWinEnd > clampedWinStart;
  const bandStartRatio = visibleCount > 1 ? (clampedWinStart - start) / (visibleCount - 1) : 0;
  const bandSpanRatio =
    visibleCount > 1 ? (clampedWinEnd - clampedWinStart) / (visibleCount - 1) : 1;

  const isMultiCascade = effectiveDensity === 'cascade' && cascadeEnd > cascadeStart;
  const deferredSuffix = deferredCount > 0 ? ` · ⏳ ${deferredCount}` : '';

  const desktopStatusText =
    effectiveDensity === 'document'
      ? `Конспект · ${docScrollPercent}% · Розділ ${activeIdx + 1}/${safeTotal}${
          completedCount > 0 ? ` (✓ ${completedCount})` : ''
        }${deferredSuffix}`
      : isMultiCascade
      ? `Каскад ${cascadeStart + 1}–${cascadeEnd + 1} з ${safeTotal} · Крок ${safeCurrent} (${stepPercent}%)${deferredSuffix}`
      : `Етап ${safeCurrent} з ${safeTotal} (${stepPercent}%)${deferredSuffix}`;

  const mobileStatusText =
    effectiveDensity === 'document'
      ? `Конспект · ${docScrollPercent}%${deferredSuffix}`
      : isMultiCascade
      ? `${cascadeStart + 1}–${cascadeEnd + 1}/${safeTotal} · ${stepPercent}%${deferredSuffix}`
      : `${safeCurrent}/${safeTotal} · ${stepPercent}%${deferredSuffix}`;

  return (
    <div className="lesson-progress-strip" aria-label="Прогрес уроку">
      <div className="lesson-progress-inner">
        <div className="flex items-center justify-between gap-2 sm:max-w-[34%] sm:shrink-0 min-w-0">
          <span className="truncate text-[11px] sm:text-xs font-extrabold text-[var(--text)]">
            {chapterTitle}
          </span>
          <span className="sm:hidden text-[11px] font-extrabold text-[var(--text-muted)] tabular-nums shrink-0">
            {mobileStatusText}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          {start > 0 && onSelectStep && (
            <button
              type="button"
              onClick={() => onSelectStep(0)}
              className="text-[10px] font-mono font-bold text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer px-0.5 shrink-0"
              title="На початок (Етап 1)"
            >
              1…
            </button>
          )}

          <div className="progress-track">
            <div className="progress-track-rail" />

            {showWindowBand && (
              <div
                className="progress-window-band"
                style={{
                  left: `calc(1px + (100% - 12px) * ${bandStartRatio})`,
                  width: `calc(10px + (100% - 12px) * ${bandSpanRatio})`,
                }}
              />
            )}

            <div
              className="progress-track-fill"
              style={{ width: `calc((100% - 12px) * ${lineFillPercent / 100})` }}
            />

            {Array.from({ length: visibleCount }).map((_, offsetIdx) => {
              const idx = start + offsetIdx;
              const meta = steps[idx];
              const stepId = meta?.id || `step_${idx}`;
              const isCompleted = completedBlockIds.includes(stepId);
              const isDeferred = !isCompleted && deferredBlockIds.includes(stepId);
              const isCurrent = idx === activeIdx;
              const isInCascadeWindow =
                effectiveDensity === 'cascade' && idx >= cascadeStart && idx <= cascadeEnd;
              const stepLabel = meta?.title || meta?.headline;
              const statusNote = isCompleted
                ? 'пройдено'
                : isDeferred
                ? 'відкладено ⏳'
                : isCurrent
                ? 'поточний'
                : 'ще не пройдено';
              const tooltip = stepLabel
                ? `Етап ${idx + 1}: ${stripInlineMarkup(stepLabel)} (${statusNote})`
                : `Етап ${idx + 1} (${statusNote})`;

              const dotClass = isCurrent
                ? `progress-dot progress-dot--current ${isDeferred ? 'ring-2 ring-[var(--warn-border)]' : ''}`
                : isDeferred
                ? `progress-dot bg-[var(--warn-bg)] border-[var(--warn-border)] ${isInCascadeWindow ? 'progress-dot--in-window' : ''}`
                : isCompleted || (effectiveDensity !== 'document' && idx < activeIdx)
                ? `progress-dot progress-dot--done ${isInCascadeWindow ? 'progress-dot--in-window' : ''}`
                : isInCascadeWindow
                ? 'progress-dot progress-dot--in-window'
                : 'progress-dot';

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!onSelectStep}
                  onClick={() => onSelectStep?.(idx)}
                  title={tooltip}
                  aria-label={tooltip}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`${dotClass} ${onSelectStep ? 'cursor-pointer' : 'cursor-default'}`}
                />
              );
            })}
          </div>

          {end < safeTotal && onSelectStep && (
            <button
              type="button"
              onClick={() => onSelectStep(safeTotal - 1)}
              className="text-[10px] font-mono font-bold text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer px-0.5 shrink-0"
              title={`До кінця (Етап ${safeTotal})`}
            >
              …{safeTotal}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          {safeTotal > maxDots && onSelectStep && (
            <button
              type="button"
              onClick={() => setShowAllStepsDrawer((v) => !v)}
              aria-expanded={showAllStepsDrawer}
              aria-label={`Показати всі кроки уроку (${safeTotal})`}
              title="Показати всі кроки уроку"
              className="inline-flex items-center justify-center gap-1 min-h-[36px] min-w-[36px] sm:min-h-[26px] sm:min-w-[26px] px-2 py-1 sm:px-1.5 sm:py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text)] hover:border-[var(--accent)] text-[11px] sm:text-[10px] font-bold cursor-pointer leading-none"
            >
              {showAllStepsDrawer ? (
                <ChevronUp size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
              ) : (
                <>
                  <List size={14} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                  <span className="tabular-nums">{safeTotal}</span>
                </>
              )}
            </button>
          )}

          {onSelectStep && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={activeIdx <= 0}
                onClick={() => onSelectStep(Math.max(0, activeIdx - 1))}
                aria-label="Попередній етап"
                title="Попередній етап"
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] sm:min-h-[26px] sm:min-w-[26px] px-2 py-1 sm:px-1.5 sm:py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text)] hover:border-[var(--accent)] disabled:opacity-35 disabled:cursor-not-allowed text-sm sm:text-xs font-extrabold cursor-pointer leading-none"
              >
                <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
              </button>
              <button
                type="button"
                disabled={activeIdx >= safeTotal - 1}
                onClick={() => onSelectStep(Math.min(safeTotal - 1, activeIdx + 1))}
                aria-label="Наступний етап"
                title="Наступний етап"
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] sm:min-h-[26px] sm:min-w-[26px] px-2 py-1 sm:px-1.5 sm:py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text)] hover:border-[var(--accent)] disabled:opacity-35 disabled:cursor-not-allowed text-sm sm:text-xs font-extrabold cursor-pointer leading-none"
              >
                <ChevronRight size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
              </button>
            </div>
          )}
          <span className="hidden sm:inline text-xs font-extrabold text-[var(--text-muted)] tabular-nums whitespace-nowrap">
            {desktopStatusText}
          </span>
        </div>
      </div>

      {showAllStepsDrawer && safeTotal > maxDots && onSelectStep && (
        <nav
          aria-label="Усі кроки уроку"
          className="max-w-[1440px] mx-auto px-3 pb-2 pt-1 flex flex-wrap gap-1 border-t border-[var(--border)]"
        >
          {steps.map((meta, idx) => {
            const stepId = meta?.id || `step_${idx}`;
            const isCompleted = completedBlockIds.includes(stepId);
            const isDeferred = !isCompleted && deferredBlockIds.includes(stepId);
            const isCurrent = idx === activeIdx;
            const label = stripInlineMarkup(meta?.title || meta?.headline || '') || `Крок ${idx + 1}`;
            const cls = isCompleted
              ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
              : isDeferred
              ? 'bg-[var(--warn-bg)] border-[var(--warn-border)] text-[var(--warn-text)]'
              : isCurrent
              ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
              : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]';

            return (
              <button
                key={`${stepId}_${idx}`}
                type="button"
                onClick={() => {
                  onSelectStep(idx);
                  setShowAllStepsDrawer(false);
                }}
                aria-current={isCurrent ? 'step' : undefined}
                title={`${idx + 1}. ${label}`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-sm)] border text-[11px] font-bold tabular-nums cursor-pointer ${cls} ${
                  isCurrent ? 'ring-1 ring-[var(--accent)]' : ''
                }`}
              >
                <span>{idx + 1}</span>
                {isCompleted && <span aria-hidden="true">✓</span>}
                {isDeferred && <span aria-hidden="true">⏳</span>}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};

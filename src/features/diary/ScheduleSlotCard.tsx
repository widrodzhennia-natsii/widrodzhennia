import React, { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { StoredStudyScheduleBlock } from '../../core/storage/db';
import { WEEKDAY_OPTIONS } from './useDiaryStore';

interface ScheduleSlotCardProps {
  index: number;
  block: StoredStudyScheduleBlock;
  onStartPrimary: (block: StoredStudyScheduleBlock, fsrsTarget?: 'micro_feed' | 'glossary') => void;
  onTriggerBreak: (block: StoredStudyScheduleBlock) => void;
  onToggleStatus: (block: StoredStudyScheduleBlock) => void;
  onMoveToDay: (blockId: string, dayOfWeek: number) => void;
  onDelete: (blockId: string) => void;
}

export const ScheduleSlotCard: React.FC<ScheduleSlotCardProps> = ({
  index,
  block,
  onStartPrimary,
  onTriggerBreak,
  onToggleStatus,
  onMoveToDay,
  onDelete,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const statusMeta =
    block.status === 'completed'
      ? {
          glyph: '✓',
          label: 'Виконано',
          cls: 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]',
        }
      : block.status === 'moved'
      ? {
          glyph: '↳',
          label: 'Перенесено',
          cls: 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]',
        }
      : {
          glyph: '○',
          label: 'Заплановано',
          cls: 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]',
        };

  const stepNum = String(index + 1).padStart(2, '0');
  const breakHint = block.somaticLabel
    ? `Перерва: ${block.somaticLabel} · ${block.breakAfterMin} хв`
    : `Перерва: ${block.breakAfterMin} хв`;

  return (
    <div
      className="relative p-2.5 sm:p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] grid grid-cols-[auto_1fr_auto] items-start gap-2.5 sm:gap-3 text-xs"
      data-slot-card-id={block.id}
    >
      {/* Left column: Queue index + Duration */}
      <div className="flex flex-col items-center justify-center min-w-[54px] px-2 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-center tabular-nums">
        <span className="text-xs font-black text-[var(--primary-dark)]">{stepNum}</span>
        <span className="text-[11px] font-bold text-[var(--text)] leading-tight">
          {block.durationMin} хв
        </span>
        <span className="text-[10px] font-semibold text-[var(--text-muted)] leading-tight">
          +{block.breakAfterMin} хв
        </span>
      </div>

      {/* Center column: 3 clean rows */}
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="font-extrabold text-[var(--primary-dark)] truncate">
            {block.subjectTitle}
          </span>
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[var(--radius-sm)] border text-[10px] font-bold whitespace-nowrap ${statusMeta.cls}`}
          >
            <span aria-hidden="true">{statusMeta.glyph}</span>
            <span>{statusMeta.label}</span>
          </span>
        </div>

        <div className="text-xs font-semibold text-[var(--text)] truncate">
          {block.lessonTitle || (block.blockKind === 'fsrs_review' ? 'Інтервальне повторення FSRS' : 'Урок предмета')}
        </div>

        <div className="text-[11px] text-[var(--text-muted)] truncate">{breakHint}</div>
      </div>

      {/* Right column: Single Primary Action + Compact "⋯" Overflow Menu */}
      <div className="flex flex-wrap items-center justify-end gap-1.5 min-w-0 max-w-full">
        {block.blockKind === 'fsrs_review' ? (
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => onStartPrimary(block, 'micro_feed')}
          >
            ⚡ Повтор
          </Button>
        ) : block.status === 'completed' ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onStartPrimary(block)}
          >
            ↺ Ще раз
          </Button>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => onStartPrimary(block)}
          >
            ▶ Почати
          </Button>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label={`Дії для слота ${block.subjectTitle}`}
            className="w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] hover:bg-[var(--surface-hover)] text-sm font-black text-[var(--primary-dark)] cursor-pointer"
            title="Додаткові дії"
          >
            ⋯
          </button>

          {menuOpen && (
            <div
              className="absolute right-0 top-full mt-1 z-30 w-56 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] shadow-lg p-2 space-y-1.5 text-xs"
              role="menu"
            >
              {block.blockKind === 'fsrs_review' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onStartPrimary(block, 'glossary');
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-[var(--radius-sm)] hover:bg-[var(--surface-alt)] font-semibold text-[var(--text)] cursor-pointer"
                >
                  🧠 Фейнман у Глосарії
                </button>
              )}

              {(block.somaticActivity || block.somaticScenarioId) && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onTriggerBreak(block);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-[var(--radius-sm)] hover:bg-[var(--surface-alt)] font-semibold text-[var(--text)] cursor-pointer"
                >
                  🧘 Запустити паузу
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onToggleStatus(block);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[var(--radius-sm)] hover:bg-[var(--surface-alt)] font-semibold text-[var(--text)] cursor-pointer"
              >
                {block.status === 'completed' ? '↺ Повернути в план' : '✓ Позначити виконаним'}
              </button>

              <div className="pt-1 border-t border-[var(--border)] space-y-1">
                <div className="px-1 text-[10px] font-bold text-[var(--text-muted)]">
                  Перенести на інший день:
                </div>
                <div className="flex flex-wrap gap-1 px-1">
                  {WEEKDAY_OPTIONS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      disabled={d.id === block.dayOfWeek}
                      onClick={() => {
                        setMenuOpen(false);
                        onMoveToDay(block.id, d.id);
                      }}
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                        d.id === block.dayOfWeek
                          ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)] opacity-75'
                          : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)] cursor-pointer'
                      }`}
                    >
                      {d.short}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-1 border-t border-[var(--border)]">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(block.id);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-[var(--radius-sm)] hover:bg-[var(--err-bg)] font-bold text-[var(--err-text)] cursor-pointer"
                >
                  ✕ Видалити слот
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

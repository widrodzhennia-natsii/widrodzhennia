import React, { useRef } from 'react';
import type {
  SolutionLogEntry,
  SolutionLogViewMode,
} from '../../core/contracts/solutionLog.contract';
import type { StoredStudentNote } from '../../core/storage/db';
import { NOTE_TYPE_LABELS } from './useNotebookStore';
import { Button } from '../../components/ui/Button';
import {
  buildRoundInfoMap,
  groupEntriesForSingleCanvas,
  isSeriesRestartEntry,
} from './solutionLogGrouping';

interface SolutionLogSingleCanvasViewProps {
  entries: SolutionLogEntry[];
  notes?: StoredStudentNote[];
  includeNotes: boolean;
  viewMode: SolutionLogViewMode;
  previewHtml: string | null;
  onClosePreview: () => void;
  onDownloadHtml: () => void;
  onDownloadMarkdown: () => void;
  onRetryEntry?: (entry: SolutionLogEntry) => void;
}

export const SolutionLogSingleCanvasView: React.FC<SolutionLogSingleCanvasViewProps> = ({
  entries,
  notes = [],
  includeNotes,
  viewMode,
  previewHtml,
  onClosePreview,
  onDownloadHtml,
  onDownloadMarkdown,
  onRetryEntry,
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const roundInfoMap = buildRoundInfoMap(entries);
  const { sections, orphanNotes } = groupEntriesForSingleCanvas(
    entries,
    includeNotes ? notes : []
  );

  const handlePrintEmbeddedFrame = () => {
    try {
      iframeRef.current?.contentWindow?.focus();
      iframeRef.current?.contentWindow?.print();
    } catch {
      onDownloadHtml();
    }
  };

  return (
    <div className="space-y-4 min-w-0 max-w-full" data-canvas-view={viewMode}>
      {previewHtml && (
        <section
          aria-label="Попередній перегляд друкованого полотна"
          className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2.5 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex-prose-safe">
              <h3 className="text-xs sm:text-sm font-extrabold text-[var(--text)]">
                📜 Попередній перегляд полотна для друку та збереження
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Усі вибрані завдання зібрано в єдиний документ без переходу між вікнами.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button type="button" variant="primary" size="sm" onClick={handlePrintEmbeddedFrame}>
                🖨️ Друк
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={onDownloadHtml}>
                ⬇ .html
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={onDownloadMarkdown}>
                ⬇ .md
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={onClosePreview}>
                ✕ Згорнути
              </Button>
            </div>
          </div>

          <div className="w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <iframe
              ref={iframeRef}
              title="Попередній перегляд зошита одним полотном"
              srcDoc={previewHtml}
              sandbox="allow-modals allow-same-origin"
              className="w-full h-[460px] border-0 block"
            />
          </div>
        </section>
      )}

      {sections.length === 0 ? (
        <div className="p-6 text-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] text-xs font-bold text-[var(--text-muted)]">
          Записів для суцільного полотна за поточними фільтрами немає.
        </div>
      ) : (
        <div className="p-3 sm:p-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-5 min-w-0">
          {sections.map((section, sIdx) => (
            <section
              key={`${section.questId || section.questTitle}_${sIdx}`}
              className={`space-y-3 min-w-0 ${
                sIdx > 0 ? 'pt-4 border-t border-[var(--border)]' : ''
              }`}
            >
              <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border)] pb-1.5 min-w-0">
                <h3 className="text-sm font-extrabold text-[var(--text)] break-words">
                  {sIdx + 1}. {section.questTitle}
                </h3>
                <span className="text-[11px] font-bold text-[var(--text-muted)]">
                  {section.subjectLabel}
                </span>
              </header>

              <ol className="space-y-3 list-none p-0 m-0 min-w-0">
                {section.blocks.map((block, bIdx) => {
                  if (block.kind === 'mini_game_series') {
                    return (
                      <li
                        key={block.id}
                        className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2 min-w-0"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                          <span className="text-xs font-extrabold text-[var(--text)]">
                            {bIdx + 1}. 🎮 {block.title}
                          </span>
                          <span className="text-[11px] font-bold text-[var(--text-muted)]">
                            Раундів: {block.entries.length}
                          </span>
                        </div>

                        <ol className="space-y-2 list-none p-0 m-0 border-l-2 border-[var(--border)] pl-3 min-w-0">
                          {block.entries.map((entry, rIdx) => {
                            const rInfo = roundInfoMap.get(entry.id);
                            const restarted = isSeriesRestartEntry(entry);
                            const hasErrors = !entry.firstTry || entry.wrongAttempts.length > 0;
                            const roundLabel = rInfo?.label || `Раунд ${rIdx + 1}/${block.entries.length}`;
                            return (
                              <li key={entry.id} className="space-y-1 text-xs min-w-0">
                                <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                                  <span className="font-extrabold text-[var(--text)]">
                                    {roundLabel}:{' '}
                                    <span className="font-semibold">{entry.promptText}</span>
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {restarted && (
                                      <span className="px-1.5 py-0.5 rounded bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] text-[10px] font-extrabold">
                                        ↺ Після повтору серії
                                      </span>
                                    )}
                                    <span
                                      className={`px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${
                                        entry.firstTry
                                          ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                                          : 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                                      }`}
                                    >
                                      {entry.firstTry ? '✓ З 1-ї спроби' : `↺ ${entry.attempts} спроб`}
                                    </span>
                                    {hasErrors && onRetryEntry && (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => onRetryEntry(entry)}
                                      >
                                        ↺ Повторити
                                      </Button>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] tabular-nums">
                                  <span>
                                    <strong className="text-[var(--text-muted)]">Обрано:</strong>{' '}
                                    <span className="font-bold text-[var(--text)]">{entry.userAnswer}</span>
                                  </span>
                                  {viewMode !== 'adventure' && (
                                    <span>
                                      <strong className="text-[var(--text-muted)]">Очікувалось:</strong>{' '}
                                      <span className="font-bold text-[var(--ok-text)]">{entry.expectedAnswer}</span>
                                    </span>
                                  )}
                                  {entry.practicalOutcome && (
                                    <span className="text-[var(--accent)] font-bold">
                                      → {entry.practicalOutcome}
                                    </span>
                                  )}
                                </div>

                                {entry.wrongAttempts.length > 0 && (
                                  <div className="text-[11px] text-[var(--hl-text)] break-words">
                                    <strong>Попередні спроби / помилки:</strong>{' '}
                                    {entry.wrongAttempts.join(', ')}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ol>
                      </li>
                    );
                  }

                  const entry = block.entries[0];
                  const restarted = isSeriesRestartEntry(entry);
                  const hasErrors = !entry.firstTry || entry.wrongAttempts.length > 0;
                  return (
                    <li
                      key={block.id}
                      className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1 text-xs min-w-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                        <span className="font-bold text-[var(--text)] break-words">
                          {bIdx + 1}. {entry.promptText}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {restarted && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] text-[10px] font-extrabold">
                              ↺ Після повтору серії
                            </span>
                          )}
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${
                              entry.firstTry
                                ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok-text)]'
                                : 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                            }`}
                          >
                            {entry.firstTry ? '✓ З 1-ї спроби' : `↺ ${entry.attempts} спроб`}
                          </span>
                          {hasErrors && onRetryEntry && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => onRetryEntry(entry)}
                            >
                              ↺ Повторити
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] tabular-nums">
                        <span>
                          <strong className="text-[var(--text-muted)]">Обрано:</strong>{' '}
                          <span className="font-bold text-[var(--text)]">{entry.userAnswer}</span>
                        </span>
                        {viewMode !== 'adventure' && (
                          <span>
                            <strong className="text-[var(--text-muted)]">Очікувалось:</strong>{' '}
                            <span className="font-bold text-[var(--ok-text)]">{entry.expectedAnswer}</span>
                          </span>
                        )}
                        {entry.practicalOutcome && (
                          <span className="text-[var(--accent)] font-bold">
                            → {entry.practicalOutcome}
                          </span>
                        )}
                      </div>

                      {entry.wrongAttempts.length > 0 && (
                        <div className="text-[11px] text-[var(--hl-text)] break-words">
                          <strong>Попередні спроби / помилки:</strong>{' '}
                          {entry.wrongAttempts.join(', ')}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>

              {includeNotes && section.notes.length > 0 && (
                <aside className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1 text-xs">
                  <div className="text-[11px] font-extrabold text-[var(--text-muted)]">
                    ✍️ Нотатки записничка до теми:
                  </div>
                  <ul className="space-y-1 list-disc list-inside text-[11px] text-[var(--text)]">
                    {section.notes.map((n) => (
                      <li key={n.id}>
                        <strong>{NOTE_TYPE_LABELS[n.noteType] || 'Нотатка'}:</strong> {n.text}
                      </li>
                    ))}
                  </ul>
                </aside>
              )}
            </section>
          ))}

          {includeNotes && orphanNotes.length > 0 && (
            <section className="pt-4 border-t border-[var(--border)] space-y-2">
              <h3 className="text-xs font-extrabold text-[var(--text)]">
                ✍️ Інші нотатки записничка
              </h3>
              <ul className="space-y-1 list-disc list-inside text-[11px] text-[var(--text)]">
                {orphanNotes.map((n) => (
                  <li key={n.id}>
                    <strong>{NOTE_TYPE_LABELS[n.noteType] || 'Нотатка'}:</strong> {n.text}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
};

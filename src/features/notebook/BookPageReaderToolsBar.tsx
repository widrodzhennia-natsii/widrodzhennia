import React, { useState } from 'react';
import { StoredBookReaderMark } from '../../core/storage/db';
import { useBookReaderStore } from './useBookReaderStore';
import { Button } from '../../components/ui/Button';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';

interface BookPageReaderToolsBarProps {
  lessonId: string;
  stepId: string;
  stepIndex: number;
  fallbackExcerpt?: string;
}

export const BookPageReaderToolsBar: React.FC<BookPageReaderToolsBarProps> = ({
  lessonId,
  stepId,
  stepIndex,
  fallbackExcerpt = '',
}) => {
  const { marksByLesson, toggleBookmark, addHighlight, saveMarginNote, removeMark } =
    useBookReaderStore();
  const { notify } = useFeedbackStore();

  const marks: StoredBookReaderMark[] = marksByLesson[lessonId] || [];
  const stepBookmark = marks.find((m) => m.kind === 'bookmark' && m.stepIndex === stepIndex);
  const stepHighlights = marks.filter((m) => m.kind === 'highlight' && m.stepIndex === stepIndex);
  const stepMarginNote = marks.find((m) => m.kind === 'margin_note' && m.stepIndex === stepIndex);

  const [isEditingMargin, setIsEditingMargin] = useState(false);
  const [marginDraft, setMarginDraft] = useState(stepMarginNote?.noteText || '');

  const handleToggleBookmark = async () => {
    const added = await toggleBookmark(lessonId, stepId, stepIndex);
    notify(
      added ? `🔖 Закладку додано на абзац ${stepIndex + 1}.` : 'Закладку знято.',
      'info'
    );
  };

  const handleHighlightSelection = async () => {
    const selected = typeof window !== 'undefined' ? window.getSelection()?.toString().trim() : '';
    const textToSave = selected && selected.length >= 2 ? selected : fallbackExcerpt.slice(0, 140);
    if (!textToSave) {
      notify('Виділіть фрагмент тексту мишею/пальцем або відкрийте крок з текстом.', 'info');
      return;
    }
    await addHighlight(lessonId, stepId, stepIndex, textToSave);
    notify('🖍️ Фрагмент збережено у маркери сторінки книги.', 'success');
  };

  const handleSaveMargin = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveMarginNote(lessonId, stepId, stepIndex, marginDraft);
    setIsEditingMargin(false);
    notify(marginDraft.trim() ? '📝 Нотатку на полях збережено.' : 'Нотатку на полях очищено.', 'success');
  };

  return (
    <div className="mt-2 pt-2 border-t border-dashed border-[var(--border)] space-y-2 text-xs comfort-no-print">
      <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
        <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
          Абзац {stepIndex + 1}
        </span>
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-pressed={Boolean(stepBookmark)}
            className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer transition-colors ${
              stepBookmark
                ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {stepBookmark ? '🔖 У закладках' : '🔖 Закладка'}
          </button>

          <button
            type="button"
            onClick={handleHighlightSelection}
            className="px-2 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)] hover:text-[var(--text)] text-[11px] font-bold cursor-pointer"
            title="Виділіть текст курсором і натисніть, щоб закріпити маркер"
          >
            🖍️ Маркер
          </button>

          <button
            type="button"
            onClick={() => {
              setMarginDraft(stepMarginNote?.noteText || '');
              setIsEditingMargin((prev) => !prev);
            }}
            className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
              stepMarginNote
                ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            📝 На полях {stepMarginNote ? '✓' : ''}
          </button>
        </div>
      </div>

      {stepHighlights.length > 0 && (
        <div className="space-y-1">
          {stepHighlights.map((hl) => (
            <div
              key={hl.id}
              className="book-highlight-chip flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-[var(--radius-sm)] text-[11px]"
            >
              <span className="min-w-0 flex-1 break-words">
                🖍️ «{hl.highlightText}»
              </span>
              <button
                type="button"
                onClick={() => removeMark(lessonId, hl.id)}
                className="text-[var(--text-muted)] hover:text-[var(--text)] font-bold cursor-pointer px-1"
                aria-label="Прибрати виділення"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {stepMarginNote && !isEditingMargin && (
        <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-[11px] flex flex-wrap items-start justify-between gap-2">
          <div className="flex-prose-safe">
            <span className="font-extrabold text-[var(--primary-dark)]">📝 На полях: </span>
            <span className="text-[var(--text)] break-words">{stepMarginNote.noteText}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setMarginDraft(stepMarginNote.noteText || '');
              setIsEditingMargin(true);
            }}
            className="text-[var(--primary-dark)] font-bold hover:underline cursor-pointer shrink-0"
          >
            Змінити
          </button>
        </div>
      )}

      {isEditingMargin && (
        <form onSubmit={handleSaveMargin} className="flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            value={marginDraft}
            onChange={(e) => setMarginDraft(e.target.value)}
            placeholder="Коротка думка або пояснення до цього абзацу..."
            className="input-field py-1 text-xs flex-1 min-w-[180px]"
            autoFocus
          />
          <Button type="submit" variant="primary" size="sm">
            Зберегти
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setIsEditingMargin(false)}>
            Закрити
          </Button>
        </form>
      )}
    </div>
  );
};

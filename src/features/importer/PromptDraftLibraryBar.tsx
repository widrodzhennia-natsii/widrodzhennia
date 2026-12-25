import React, { useState } from 'react';
import { Button } from '../../components/ui/Button';
import {
  PromptSavedDraftEntry,
  formatDraftDateTime,
} from '../../core/storage/draftLibraryStore';

interface PromptDraftLibraryBarProps {
  drafts: PromptSavedDraftEntry[];
  activeDraftId: string | null;
  suggestedTitle: string;
  onSaveNew: (title: string) => void;
  onUpdateActive: () => void;
  onLoadDraft: (entry: PromptSavedDraftEntry) => void;
  onDeleteDraft: (id: string) => void;
}

export const PromptDraftLibraryBar: React.FC<PromptDraftLibraryBarProps> = ({
  drafts,
  activeDraftId,
  suggestedTitle,
  onSaveNew,
  onUpdateActive,
  onLoadDraft,
  onDeleteDraft,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');

  const activeDraft = activeDraftId ? drafts.find((d) => d.id === activeDraftId) : undefined;

  return (
    <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-expanded={isOpen}
          className="font-bold text-[var(--primary-dark)] hover:underline cursor-pointer flex items-center gap-1.5"
        >
          <span>🗂️ Чернетки промтера ({drafts.length})</span>
          {activeDraft && (
            <span className="font-semibold text-[var(--text-muted)]">
              · активна: «{activeDraft.title}»
            </span>
          )}
          <span>{isOpen ? '▴' : '▾'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeDraft && (
            <Button type="button" variant="outline" size="sm" onClick={onUpdateActive}>
              ↻ Оновити чернетку
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onSaveNew(draftTitle.trim() || suggestedTitle);
              setDraftTitle('');
              setIsOpen(true);
            }}
          >
            + Зберегти промт у базу
          </Button>
        </div>
      </div>

      {isOpen && (
        <div className="p-2.5 pt-2 border-t border-[var(--border)] bg-[var(--surface-alt)] space-y-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder={`Назва нової чернетки промту (типово: ${suggestedTitle})`}
              className="input-field text-[11px] py-1 flex-1 min-w-[200px]"
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                onSaveNew(draftTitle.trim() || suggestedTitle);
                setDraftTitle('');
              }}
            >
              Зберегти
            </Button>
          </div>

          {drafts.length === 0 ? (
            <p className="text-[var(--text-muted)] italic">
              У базі чернеток промтера ще немає записів. Ці чернетки зберігаються окремо від чернеток
              редактора уроків.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {drafts.map((item) => {
                const isActive = item.id === activeDraftId;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--radius-sm)] border ${
                      isActive
                        ? 'bg-[var(--hl-bg)] border-[var(--hl-border)]'
                        : 'bg-[var(--surface)] border-[var(--border)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-[var(--text)] truncate">
                        {item.scope === 'book' ? '📚 ' : '📄 '}
                        {item.title}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
                        {item.gradeLabel} · {item.subjectLabel} ·{' '}
                        {formatDraftDateTime(item.updatedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant={isActive ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => onLoadDraft(item)}
                      >
                        {isActive ? 'Відкрито' : 'Завантажити'}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onDeleteDraft(item.id)}
                        title="Видалити чернетку промту"
                      >
                        🗑
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

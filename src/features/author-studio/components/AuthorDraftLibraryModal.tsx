import React, { useMemo, useState } from 'react';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import {
  AuthorSavedDraftEntry,
  DraftScopeKind,
  formatDraftDateTime,
} from '../../../core/storage/draftLibraryStore';

interface AuthorDraftLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  drafts: AuthorSavedDraftEntry[];
  activeDraftId: string | null;
  currentLessonTitle: string;
  currentBlocksCount: number;
  onSaveNew: (title: string, kind: DraftScopeKind, note: string) => void;
  onUpdateActive: () => void;
  onLoadDraft: (entry: AuthorSavedDraftEntry) => void;
  onRenameDraft: (id: string, nextTitle: string) => void;
  onDeleteDraft: (id: string) => void;
}

export const AuthorDraftLibraryModal: React.FC<AuthorDraftLibraryModalProps> = ({
  isOpen,
  onClose,
  drafts,
  activeDraftId,
  currentLessonTitle,
  currentBlocksCount,
  onSaveNew,
  onUpdateActive,
  onLoadDraft,
  onRenameDraft,
  onDeleteDraft,
}) => {
  const [titleInput, setTitleInput] = useState(currentLessonTitle || '');
  const [kindInput, setKindInput] = useState<DraftScopeKind>('lesson');
  const [noteInput, setNoteInput] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | DraftScopeKind>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setTitleInput(currentLessonTitle || '');
    }
  }, [isOpen, currentLessonTitle]);

  const activeEntry = useMemo(
    () => (activeDraftId ? drafts.find((d) => d.id === activeDraftId) : undefined),
    [drafts, activeDraftId]
  );

  const visibleDrafts = useMemo(
    () => (filterKind === 'all' ? drafts : drafts.filter((d) => d.kind === filterKind)),
    [drafts, filterKind]
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="🗂️ Чернетки редактора (окремо від промтера)"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        <p className="text-[var(--text-muted)] leading-relaxed">
          Зберігайте робочі версії різних уроків чи книг у локальну базу редактора, щоб поступово
          їх доповнювати без перезапису курсу. Чернетки конструктора промтів зберігаються окремо.
        </p>

        {/* Save current editor state */}
        <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold text-[var(--primary-dark)]">
              Зберегти поточний стан редактора ({currentBlocksCount} блоків)
            </span>
            {activeEntry && (
              <Button type="button" variant="primary" size="sm" onClick={onUpdateActive}>
                ↻ Оновити «{activeEntry.title}»
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Назва чернетки (напр. Урок 2: Кольори)..."
              className="input-field text-xs py-1.5 sm:col-span-2"
            />
            <select
              value={kindInput}
              onChange={(e) => setKindInput(e.target.value as DraftScopeKind)}
              className="input-field text-xs py-1.5"
              aria-label="Тип чернетки редактора"
            >
              <option value="lesson">📄 Урок</option>
              <option value="book">📚 Книга / серія</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Коротка примітка (що дописати далі — необов’язково)..."
              className="input-field text-xs py-1.5 flex-1 min-w-[200px]"
            />
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={() => {
                onSaveNew(titleInput, kindInput, noteInput);
                setNoteInput('');
              }}
            >
              + Зберегти як нову чернетку
            </Button>
          </div>
        </div>

        {/* List header & filter */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-extrabold text-[var(--text)]">
            Збережені чернетки редактора ({visibleDrafts.length})
          </span>
          <div className="flex items-center gap-1">
            {(
              [
                ['all', 'Усі'],
                ['lesson', '📄 Уроки'],
                ['book', '📚 Книги'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilterKind(id)}
                className={`px-2 py-0.5 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                  filterKind === id
                    ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {visibleDrafts.length === 0 ? (
          <div className="p-4 rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] text-center text-[var(--text-muted)]">
            Поки що немає збережених чернеток редактора. Збережіть поточний урок або книгу вище, щоб
            повертатися до них поступово.
          </div>
        ) : (
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {visibleDrafts.map((item) => {
              const isActive = item.id === activeDraftId;
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className={`p-2.5 rounded-[var(--radius-sm)] border space-y-1.5 ${
                    isActive
                      ? 'bg-[var(--hl-bg)] border-[var(--hl-border)]'
                      : 'bg-[var(--surface)] border-[var(--border)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            className="input-field text-xs py-1 flex-1"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              onRenameDraft(item.id, editingTitle);
                              setEditingId(null);
                            }}
                          >
                            OK
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingId(null)}
                          >
                            Скасувати
                          </Button>
                        </div>
                      ) : (
                        <div className="font-extrabold text-[var(--text)] flex flex-wrap items-center gap-1.5">
                          <span>{item.kind === 'book' ? '📚' : '📄'}</span>
                          <span>{item.title}</span>
                          {isActive && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--primary)] text-white">
                              активна
                            </span>
                          )}
                        </div>
                      )}
                      <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {item.subjectLabel || item.subjectId || 'Предмет'} · {item.gradeId} ·{' '}
                        {item.blocksCount} бл. · оновлено {formatDraftDateTime(item.updatedAt)}
                      </div>
                      {item.note && (
                        <div className="text-[11px] text-[var(--text)] italic">{item.note}</div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1 min-w-0 max-w-full">
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          onLoadDraft(item);
                          onClose();
                        }}
                      >
                        Відкрити
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditingTitle(item.title);
                        }}
                        title="Перейменувати чернетку"
                      >
                        ✎
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onDeleteDraft(item.id)}
                        title="Видалити чернетку"
                      >
                        🗑
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
};

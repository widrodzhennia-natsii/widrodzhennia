import React, { useEffect, useState } from 'react';
import {
  EarnedKeepsakeRecord,
  KEEPSAKE_AUTO_NOTES,
  KEEPSAKE_STAMP_LABELS,
  KEEPSAKE_VISUAL_PRESET_LABELS,
} from '../../core/contracts/keepsake.contract';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { KeepsakeArtworkView } from './KeepsakeArtworkView';
import { useKeepsakeStore } from '../../core/state/useKeepsakeStore';

interface KeepsakeDetailModalProps {
  record: EarnedKeepsakeRecord | null;
  onClose: () => void;
  onRecallTask?: (record: EarnedKeepsakeRecord) => void;
}

export const KeepsakeDetailModal: React.FC<KeepsakeDetailModalProps> = ({
  record,
  onClose,
  onRecallTask,
}) => {
  const { updateUserNote, recordRevisit } = useKeepsakeStore();
  const [noteInput, setNoteInput] = useState(record?.userNote || '');
  const [monoPreview, setMonoPreview] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setNoteInput(record?.userNote || '');
    setMonoPreview(false);
    setSavedNotice(false);
  }, [record?.relicId, record?.userNote]);

  if (!record) return null;

  const earnedDate = new Date(record.earnedAt).toLocaleDateString('uk-UA');
  const originLabel = record.origin === 'system' ? 'Системна відзнака' : 'Сюжетна знахідка';
  const presetLabel = KEEPSAKE_VISUAL_PRESET_LABELS[record.visualPreset] || 'Пам’ятка';
  const sourceLine = [record.subjectTitle, record.chapterTitle || record.sourceLocation, earnedDate]
    .filter(Boolean)
    .join(' · ');

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserNote(record.relicId, noteInput);
    setSavedNotice(true);
  };

  return (
    <Modal
      isOpen={Boolean(record)}
      onClose={onClose}
      title={`${record.iconEmoji || '🏛️'} ${record.title}`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4 min-w-0 max-w-full">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <div className="flex-prose-safe font-semibold">
            <span>{originLabel}</span>
            <span aria-hidden="true"> · </span>
            <span>{presetLabel}</span>
            {sourceLine && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">{sourceLine}</span>
              </>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMonoPreview((v) => !v)}
            aria-pressed={monoPreview}
          >
            {monoPreview ? '🎨 Колір теми' : '⬛ Вигляд у Ч/Б'}
          </Button>
        </div>

        <div className="combined-block-grid gap-3 items-start">
          <div className="space-y-2 min-w-0">
            <KeepsakeArtworkView record={record} isMono={monoPreview} />
            {record.personalFact && (
              <div className="text-[11px] font-semibold text-[var(--text-muted)] text-center tabular-nums">
                Гравіювання: {record.personalFact}
              </div>
            )}
          </div>

          <div className="space-y-2.5 min-w-0 text-xs">
            <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1">
              <div className="font-extrabold text-[var(--primary-dark)]">📖 Як це сталося в сюжеті</div>
              <p className="text-[var(--text)] leading-relaxed">{record.storyCaption}</p>
            </div>

            <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] space-y-1">
              <div className="font-extrabold">💡 Коротке правило-спогад</div>
              <p className="font-semibold leading-relaxed">{record.memoryRuleLine}</p>
            </div>

            {(record.highlightedExcerpt || record.excerptText) && (
              <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] italic text-[var(--text)]">
                «{record.highlightedExcerpt || record.excerptText}»
              </div>
            )}

            {record.stamps.length > 0 && (
              <div className="space-y-1">
                <div className="font-bold text-[var(--text-muted)]">🔖 Штампики проходження:</div>
                <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
                  {record.stamps.map((stamp) => (
                    <span
                      key={stamp.kind}
                      className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[11px] font-bold text-[var(--text)]"
                    >
                      {KEEPSAKE_STAMP_LABELS[stamp.kind] || stamp.label}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <form
          onSubmit={handleSaveNote}
          className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] space-y-2"
        >
          <label
            htmlFor="keepsake-user-note"
            className="block text-xs font-extrabold text-[var(--primary-dark)]"
          >
            ✍️ Особистий пам’ятний підпис (необов’язково)
          </label>
          <div className="flex flex-wrap gap-2 items-center min-w-0">
            <input
              id="keepsake-user-note"
              type="text"
              maxLength={140}
              value={noteInput}
              onChange={(e) => {
                setNoteInput(e.target.value);
                setSavedNotice(false);
              }}
              placeholder="Напишіть думку в 1 рядок або оберіть готову фразу…"
              className="input-field flex-prose-safe text-xs py-1.5"
            />
            <Button type="submit" variant="primary" size="sm">
              Зберегти підпис
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {KEEPSAKE_AUTO_NOTES.map((phrase) => (
              <Button
                key={phrase}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setNoteInput(phrase);
                  setSavedNotice(false);
                }}
              >
                {phrase}
              </Button>
            ))}
          </div>
          {savedNotice && (
            <p className="text-[11px] font-bold text-[var(--ok-text)]">
              Підпис збережено й зафіксовано на полиці.
            </p>
          )}
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
          {onRecallTask && record.chapterId ? (
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={() => {
                recordRevisit(record.relicId);
                onRecallTask(record);
              }}
            >
              ↺ Пригадати цю задачу
            </Button>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">
              Збережено у персональній колекції навчання
            </span>
          )}
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Закрити
          </Button>
        </div>
      </div>
    </Modal>
  );
};

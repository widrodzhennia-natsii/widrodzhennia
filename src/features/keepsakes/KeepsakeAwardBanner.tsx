import React, { useState } from 'react';
import {
  EarnedKeepsakeRecord,
  KEEPSAKE_AUTO_NOTES,
  KEEPSAKE_STAMP_LABELS,
} from '../../core/contracts/keepsake.contract';
import { Button } from '../../components/ui/Button';
import { KeepsakeArtworkView } from './KeepsakeArtworkView';
import { useKeepsakeStore } from '../../core/state/useKeepsakeStore';

interface KeepsakeAwardBannerProps {
  records: EarnedKeepsakeRecord[];
  autoNotes?: string[];
  onOpenHall?: () => void;
}

export const KeepsakeAwardBanner: React.FC<KeepsakeAwardBannerProps> = ({
  records,
  autoNotes = KEEPSAKE_AUTO_NOTES as unknown as string[],
  onOpenHall,
}) => {
  const { updateUserNote } = useKeepsakeStore();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>({});

  if (!records || records.length === 0) return null;

  return (
    <section
      aria-label="Нова пам’ятка на полиці"
      className="p-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-left space-y-3 min-w-0 max-w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex-prose-safe space-y-0.5">
          <h4 className="text-sm font-extrabold text-[var(--primary-dark)]">
            🏛️ Збережено на полиці пам’яток
          </h4>
          <p className="text-[11px] text-[var(--text-muted)]">
            За бажанням додайте власний підпис у 1 рядок — або просто залиште так.
          </p>
        </div>
        {onOpenHall && (
          <Button type="button" variant="outline" size="sm" onClick={onOpenHall}>
            🏛️ Відкрити Залу
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {records.map((rec) => {
          const val = drafts[rec.relicId] ?? rec.userNote ?? '';
          const isSaved = Boolean(savedMap[rec.relicId]);
          const sourceText = [rec.subjectTitle, rec.chapterTitle || rec.sourceLocation]
            .filter(Boolean)
            .join(' · ');

          return (
            <div
              key={rec.relicId}
              className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] combined-block-grid gap-3 items-start"
            >
              <div className="max-w-[220px] mx-auto w-full">
                <KeepsakeArtworkView record={rec} />
              </div>

              <div className="space-y-2 text-xs min-w-0">
                <div className="space-y-0.5">
                  <div className="font-extrabold text-[var(--primary-dark)]">
                    {rec.iconEmoji || '🏺'} {rec.title}
                  </div>
                  {sourceText && (
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Звідки це: {sourceText}
                    </div>
                  )}
                </div>

                <p className="text-[var(--text)] leading-relaxed">{rec.storyCaption}</p>
                <p className="text-[11px] font-semibold text-[var(--hl-text)] bg-[var(--hl-bg)] border border-[var(--hl-border)] rounded px-2 py-1">
                  💡 {rec.memoryRuleLine}
                </p>

                {rec.stamps.length > 0 && (
                  <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                    {rec.stamps.map((st) => (
                      <span
                        key={st.kind}
                        className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg)] text-[10px] font-bold text-[var(--text)]"
                      >
                        {KEEPSAKE_STAMP_LABELS[st.kind] || st.label}
                      </span>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5 pt-1">
                  <div className="flex flex-wrap gap-1.5 items-center min-w-0">
                    <input
                      type="text"
                      maxLength={140}
                      value={val}
                      onChange={(e) => {
                        setDrafts((prev) => ({ ...prev, [rec.relicId]: e.target.value }));
                        setSavedMap((prev) => ({ ...prev, [rec.relicId]: false }));
                      }}
                      placeholder="Пам’ятний підпис у 1 рядок (необов’язково)…"
                      className="input-field flex-prose-safe text-xs py-1"
                    />
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        updateUserNote(rec.relicId, val);
                        setSavedMap((prev) => ({ ...prev, [rec.relicId]: true }));
                      }}
                    >
                      {isSaved ? '✓ Збережено на полиці' : 'Зберегти на полиці'}
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                    {autoNotes.slice(0, 3).map((phrase) => (
                      <Button
                        key={phrase}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDrafts((prev) => ({ ...prev, [rec.relicId]: phrase }));
                          setSavedMap((prev) => ({ ...prev, [rec.relicId]: false }));
                        }}
                      >
                        {phrase}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

import React, { useMemo, useState } from 'react';
import {
  EarnedKeepsakeRecord,
  KEEPSAKE_VISUAL_PRESET_LABELS,
  KeepsakeDefinition,
} from '../../core/contracts/keepsake.contract';
import { useKeepsakeStore } from '../../core/state/useKeepsakeStore';
import { Button } from '../../components/ui/Button';
import { KeepsakeArtworkView } from './KeepsakeArtworkView';
import { KeepsakeDetailModal } from './KeepsakeDetailModal';

interface SubjectKeepsakesShelfProps {
  subjectId: string;
  subjectTitle: string;
  authoredKeepsakes?: KeepsakeDefinition[];
  onOpenKeepsakesHall?: () => void;
  onJumpToChapterId?: (chapterId: string) => void;
}

type ShelfFilter = 'all' | 'key' | 'system';

export const SubjectKeepsakesShelf: React.FC<SubjectKeepsakesShelfProps> = ({
  subjectId,
  subjectTitle,
  authoredKeepsakes = [],
  onOpenKeepsakesHall,
  onJumpToChapterId,
}) => {
  const allRecords = useKeepsakeStore((s) => s.records);
  const [filter, setFilter] = useState<ShelfFilter>('all');
  const [selectedRecord, setSelectedRecord] = useState<EarnedKeepsakeRecord | null>(null);

  const subjectRecords = useMemo(() => {
    const normTarget = subjectId.replace(/^grade_\d+_/, '').toLowerCase();
    return allRecords
      .filter((r) => {
        if (!r.subjectId) return false;
        const normRec = r.subjectId.replace(/^grade_\d+_/, '').toLowerCase();
        return r.subjectId === subjectId || normRec === normTarget;
      })
      .sort((a, b) => (b.updatedAt ?? b.earnedAt) - (a.updatedAt ?? a.earnedAt));
  }, [allRecords, subjectId]);

  const filteredRecords = useMemo(() => {
    if (filter === 'key') return subjectRecords.filter((r) => r.isKeyHallRelic);
    if (filter === 'system') return subjectRecords.filter((r) => r.origin === 'system');
    return subjectRecords;
  }, [subjectRecords, filter]);

  const earnedIds = useMemo(() => new Set(subjectRecords.map((r) => r.relicId)), [subjectRecords]);
  const lockedPreviews = useMemo(
    () => authoredKeepsakes.filter((k) => !earnedIds.has(k.id)).slice(0, 3),
    [authoredKeepsakes, earnedIds]
  );

  // Strictly optional: render nothing intrusive when subject has neither earned keepsakes nor authored definitions
  if (subjectRecords.length === 0 && authoredKeepsakes.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={`Полиця цікавинок предмета ${subjectTitle}`}
      className="p-3 sm:p-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] space-y-3 min-w-0 max-w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex-prose-safe space-y-0.5">
          <h3 className="text-sm font-extrabold text-[var(--primary-dark)]">
            🏺 Полиця цікавинок предмета ({subjectRecords.length})
          </h3>
          <p className="text-[11px] text-[var(--text-muted)]">
            Знахідки з уроків, відзнаки за витримку та особисті спостереження
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            variant={filter === 'all' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setFilter('all')}
          >
            Усі ({subjectRecords.length})
          </Button>
          <Button
            type="button"
            variant={filter === 'key' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setFilter('key')}
          >
            Ключові ({subjectRecords.filter((r) => r.isKeyHallRelic).length})
          </Button>
          <Button
            type="button"
            variant={filter === 'system' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setFilter('system')}
          >
            Системні ({subjectRecords.filter((r) => r.origin === 'system').length})
          </Button>
          {onOpenKeepsakesHall && (
            <Button type="button" variant="accent" size="sm" onClick={onOpenKeepsakesHall}>
              🏛️ Зала пам’яток
            </Button>
          )}
        </div>
      </div>

      {filteredRecords.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredRecords.map((rec) => (
            <button
              key={rec.relicId}
              type="button"
              onClick={() => setSelectedRecord(rec)}
              className="text-left p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] transition-colors space-y-2 cursor-pointer min-w-0 max-w-full"
            >
              <KeepsakeArtworkView record={rec} />
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5 text-xs font-extrabold text-[var(--primary-dark)]">
                  <span className="truncate">
                    {rec.iconEmoji || '🏺'} {rec.title}
                  </span>
                  {rec.isKeyHallRelic && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--hl-bg)] text-[var(--hl-text)] shrink-0">
                      Зала
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                  {rec.userNote ? `«${rec.userNote}»` : rec.memoryRuleLine}
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--text-muted)]">
          {subjectRecords.length === 0
            ? 'Проходьте теми цього предмета — знахідки та пам’ятки за ваші зусилля з’являться тут.'
            : 'За цим фільтром поки що немає збережених пам’яток.'}
        </div>
      )}

      {lockedPreviews.length > 0 && (
        <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">
            🔍 Ще попереду на маршруті:
          </div>
          <div className="flex flex-wrap gap-2 min-w-0 max-w-full">
            {lockedPreviews.map((def) => (
              <div
                key={def.id}
                className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] bg-[var(--surface-alt)] text-[11px] font-semibold text-[var(--text-muted)]"
              >
                {def.iconEmoji || '✨'} {def.title} · {KEEPSAKE_VISUAL_PRESET_LABELS[def.visualPreset]}
              </div>
            ))}
          </div>
        </div>
      )}

      <KeepsakeDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onRecallTask={(rec) => {
          setSelectedRecord(null);
          if (rec.chapterId && onJumpToChapterId) {
            onJumpToChapterId(rec.chapterId);
          }
        }}
      />
    </section>
  );
};

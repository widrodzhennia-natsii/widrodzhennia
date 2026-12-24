import React, { useMemo, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { EarnedKeepsakeRecord } from '../../core/contracts/keepsake.contract';
import { useKeepsakeStore } from '../../core/state/useKeepsakeStore';
import { useShallow } from 'zustand/react/shallow';
import { useSessionStore } from '../../core/state/useSessionStore';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { KeepsakeArtworkView } from './KeepsakeArtworkView';
import { KeepsakeDetailModal } from './KeepsakeDetailModal';
import { resolveKeepsakeTarget } from './keepsakeNavigationHelper';

interface KeepsakesHallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type SortMode = 'date' | 'subject';

export const KeepsakesHallModal: React.FC<KeepsakesHallModalProps> = ({
  isOpen,
  onClose,
}) => {
  const records = useKeepsakeStore((s) => s.records);
  const {
    setSelectedGradeId,
    setSelectedSubjectId,
    setActiveView,
    setQuest,
  } = useSessionStore(
    useShallow((s) => ({
      setSelectedGradeId: s.setSelectedGradeId,
      setSelectedSubjectId: s.setSelectedSubjectId,
      setActiveView: s.setActiveView,
      setQuest: s.setQuest,
    }))
  );

  const [scope, setScope] = useState<'hall' | 'all'>('hall');
  const [sortMode, setSortMode] = useState<SortMode>('date');
  const [selectedRecord, setSelectedRecord] = useState<EarnedKeepsakeRecord | null>(null);

  const visibleRecords = useMemo(() => {
    const filtered = scope === 'hall' ? records.filter((r) => r.isKeyHallRelic) : records;
    return [...filtered].sort((a, b) => {
      if (sortMode === 'subject') {
        const sA = (a.subjectTitle || a.subjectId || 'Я').toLowerCase();
        const sB = (b.subjectTitle || b.subjectId || 'Я').toLowerCase();
        if (sA !== sB) return sA.localeCompare(sB, 'uk');
      }
      return (b.updatedAt ?? b.earnedAt) - (a.updatedAt ?? a.earnedAt);
    });
  }, [records, scope, sortMode]);

  const handleRecallRecord = (rec: EarnedKeepsakeRecord) => {
    const target = resolveKeepsakeTarget(
      rec,
      ContentLoaderService.getGrades(),
      (chapterId, subjectId) => ContentLoaderService.getPipelineForChapter(chapterId, subjectId)
    );

    if (target.kind === 'quest') {
      setSelectedGradeId(target.gradeId);
      setSelectedSubjectId(target.subjectId);
      setQuest(target.chapterId, target.pipeline, 'restart');
      setSelectedRecord(null);
      onClose();
      setActiveView('game');
      return;
    }

    if (target.kind === 'subject') {
      setSelectedGradeId(target.gradeId);
      setSelectedSubjectId(target.subjectId);
      setSelectedRecord(null);
      onClose();
      setActiveView('subject_hub');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="🏛️ Зала пам’яток і ключових знахідок"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4 min-w-0 max-w-full">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex-prose-safe text-xs text-[var(--text-muted)]">
            Асоціативні спогади з усіх предметів: образ, історія, головне правило та власний підпис.
          </div>
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            <Button
              type="button"
              variant={scope === 'hall' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setScope('hall')}
            >
              🏛️ Ключові ({records.filter((r) => r.isKeyHallRelic).length})
            </Button>
            <Button
              type="button"
              variant={scope === 'all' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setScope('all')}
            >
              🏺 Усі полиці ({records.length})
            </Button>
            <Button
              type="button"
              variant={sortMode === 'date' ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setSortMode('date')}
            >
              🕒 За датою
            </Button>
            <Button
              type="button"
              variant={sortMode === 'subject' ? 'accent' : 'outline'}
              size="sm"
              onClick={() => setSortMode('subject')}
            >
              📚 За предметом
            </Button>
          </div>
        </div>

        {visibleRecords.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleRecords.map((rec) => {
              const dateText = new Date(rec.earnedAt).toLocaleDateString('uk-UA');
              const originMeta = [rec.subjectTitle || rec.subjectId, rec.chapterTitle, dateText]
                .filter(Boolean)
                .join(' · ');
              return (
                <button
                  key={rec.relicId}
                  type="button"
                  onClick={() => setSelectedRecord(rec)}
                  className="text-left p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)] transition-colors space-y-2 cursor-pointer min-w-0 max-w-full"
                >
                  <KeepsakeArtworkView record={rec} />
                  <div className="space-y-1">
                    <h4 className="font-extrabold text-xs text-[var(--primary-dark)] truncate">
                      {rec.iconEmoji || '🏛️'} {rec.title}
                    </h4>
                    <div className="text-[11px] font-semibold text-[var(--text-muted)] truncate tabular-nums">
                      Звідки: {originMeta || 'Маршрут навчання'}
                    </div>
                    <p className="text-[11px] text-[var(--text)] line-clamp-2">
                      {rec.userNote ? `«${rec.userNote}»` : rec.memoryRuleLine}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-6 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-center space-y-2">
            <div className="text-2xl">🏛️</div>
            <h4 className="text-sm font-extrabold text-[var(--primary-dark)]">
              Зала пам’яток поки що чекає на перші знахідки
            </h4>
            <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
              Тут збиратимуться ключові реліквії з різних предметів, а дрібні цікавинки та відзнаки за прагнення й витримку — на полиці всередині кожного предмета.
            </p>
          </div>
        )}
      </div>

      <KeepsakeDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onRecallTask={handleRecallRecord}
      />
    </Modal>
  );
};

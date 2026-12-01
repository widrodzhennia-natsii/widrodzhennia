import React from 'react';
import { Button } from '../../../components/ui/Button';
import { RealWorldBridgeCard } from '../../bridges/RealWorldBridgeCard';
import { BranchConsequenceMap, BranchHistoryEntry } from '../blocks/BranchConsequenceMap';
import { CurriculumContextBridge } from '../../../services/pedagogy/curriculumContextBridge';

interface QuestCompletionSummaryProps {
  questId: string;
  questTitle?: string;
  subjectId: string;
  hasNextChapter: boolean;
  nextChapterTitle?: string;
  onNextChapter?: () => void;
  onBackToSubject?: () => void;
  onOpenRewardGame: (rewardKey: string) => void;
  onOpenPortfolio?: (tab?: 'pbl' | 'portfolio') => void;
  onOpenDiary?: () => void;
  onOpenNotebook?: () => void;
  onReviewFromStart: () => void;
  branchHistory?: BranchHistoryEntry[];
  branchMetrics?: Record<string, number>;
}

export const QuestCompletionSummary: React.FC<QuestCompletionSummaryProps> = ({
  questId,
  questTitle,
  subjectId,
  hasNextChapter,
  nextChapterTitle,
  onNextChapter,
  onBackToSubject,
  onOpenRewardGame,
  onOpenPortfolio,
  onOpenDiary,
  onOpenNotebook,
  onReviewFromStart,
  branchHistory,
  branchMetrics,
}) => {
  const chapterMeta = CurriculumContextBridge.getChapterMeta(questId, subjectId);

  return (
    <div className="p-6 bg-[var(--color-surface)] border-2 border-[var(--color-success)] rounded-[var(--radius-md)] shadow-card space-y-4 text-center animate-fadeIn">
      <div className="text-3xl">🎉</div>
      <div className="space-y-1">
        <h3 className="text-lg font-extrabold text-[var(--color-primary-dark)]">
          Урок «{questTitle || 'Навчальна тема'}» успішно завершено!
        </h3>
        <p className="text-xs text-[var(--color-muted)] max-w-md mx-auto leading-relaxed">
          Усі етапи цієї теми зафіксовано у вашому профілі та щоденнику дослідника.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 justify-center pt-2">
        {hasNextChapter && onNextChapter && (
          <Button
            variant="primary"
            onClick={onNextChapter}
            className="text-xs font-extrabold py-2.5 px-5"
          >
            ➡️ Наступна тема{nextChapterTitle ? `: ${nextChapterTitle}` : ''}
          </Button>
        )}
        <Button
          variant="accent"
          onClick={() => onOpenRewardGame(`quest::${questId}`)}
          className="text-xs font-extrabold py-2.5 px-4"
        >
          🎮 Коротка гра-нагорода
        </Button>
        {onOpenPortfolio && (
          <Button
            variant="outline"
            onClick={() => onOpenPortfolio('portfolio')}
            className="text-xs font-bold py-2.5 px-4"
          >
            📁 Портфоліо та проєкти
          </Button>
        )}
        {onOpenDiary && (
          <Button
            variant="outline"
            onClick={onOpenDiary}
            className="text-xs font-bold py-2.5 px-4"
          >
            📅 Щоденник уроку
          </Button>
        )}
        {onOpenNotebook && (
          <Button
            variant="outline"
            onClick={onOpenNotebook}
            className="text-xs font-bold py-2.5 px-4"
          >
            📓 Записничок
          </Button>
        )}
        {onBackToSubject && (
          <Button
            variant="outline"
            onClick={onBackToSubject}
            className="text-xs font-bold py-2.5 px-4"
          >
            📋 До списку тем
          </Button>
        )}
        <Button
          variant="outline"
          onClick={onReviewFromStart}
          className="text-xs font-bold py-2.5 px-4"
        >
          🔄 Переглянути спочатку
        </Button>
      </div>

      {branchHistory && branchHistory.length > 0 && (
        <BranchConsequenceMap history={branchHistory} finalMetrics={branchMetrics} />
      )}

      <RealWorldBridgeCard
        questId={questId}
        questTitle={questTitle}
        subjectId={subjectId}
        customTeacherHook={chapterMeta?.teacherHook}
        customFamilyMission={chapterMeta?.familyMission}
      />
    </div>
  );
};

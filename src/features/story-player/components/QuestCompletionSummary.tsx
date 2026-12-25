import React, { Suspense, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { RealWorldBridgeCard } from '../../bridges/RealWorldBridgeCard';
import { BranchConsequenceMap, BranchHistoryEntry } from '../blocks/BranchConsequenceMap';
import { CurriculumContextBridge } from '../../../services/pedagogy/curriculumContextBridge';
import {
  DeferredStepSummaryItem,
  DeferredStepsSummaryCard,
} from './DeferredStepsSummaryCard';
import { LazyModalErrorBoundary, lazyWithRetry } from '../../../components/ui/LazyBoundary';
import { CalmLoader } from '../../../components/ui/CalmLoader';

const MultidimGrowthCard = lazyWithRetry(() =>
  import('../../analytics/MultidimGrowthCard').then((m) => ({
    default: m.MultidimGrowthCard,
  }))
);
const KeepsakeAwardBanner = lazyWithRetry(() =>
  import('../../keepsakes/KeepsakeAwardBanner').then((m) => ({
    default: m.KeepsakeAwardBanner,
  }))
);
import type { EarnedKeepsakeRecord } from '../../../core/contracts/keepsake.contract';

interface QuestCompletionSummaryProps {
  questId: string;
  questTitle?: string;
  subjectId: string;
  gradeId?: string;
  hasNextChapter: boolean;
  nextChapterTitle?: string;
  onNextChapter?: () => void;
  onBackToSubject?: () => void;
  onOpenRewardGame: (rewardKey: string) => void;
  onOpenPortfolio?: (tab?: 'pbl' | 'portfolio') => void;
  onOpenDiary?: () => void;
  onOpenNotebook?: () => void;
  onOpenSolutionLog?: () => void;
  onReviewFromStart: () => void;
  deferredItems?: DeferredStepSummaryItem[];
  onJumpToDeferredStep?: (stepIndex: number) => void;
  branchHistory?: BranchHistoryEntry[];
  branchMetrics?: Record<string, number>;
  earnedKeepsakes?: EarnedKeepsakeRecord[];
  suggestedKeepsakeNotes?: string[];
  onOpenKeepsakesHall?: () => void;
}

export const QuestCompletionSummary: React.FC<QuestCompletionSummaryProps> = ({
  questId,
  questTitle,
  subjectId,
  gradeId,
  hasNextChapter,
  nextChapterTitle,
  onNextChapter,
  onBackToSubject,
  onOpenRewardGame,
  onOpenPortfolio,
  onOpenDiary,
  onOpenNotebook,
  onOpenSolutionLog,
  onReviewFromStart,
  deferredItems = [],
  onJumpToDeferredStep,
  branchHistory,
  branchMetrics,
  earnedKeepsakes = [],
  suggestedKeepsakeNotes,
  onOpenKeepsakesHall,
}) => {
  const chapterMeta = CurriculumContextBridge.getChapterMeta(questId, subjectId);
  const [showGrowth, setShowGrowth] = useState(false);

  return (
    <div className="p-6 bg-[var(--color-surface)] border-2 border-[var(--color-success)] rounded-[var(--radius-md)] shadow-card space-y-4 text-center animate-fadeIn">
      <div className="text-3xl">🎉</div>
      <div className="space-y-1">
        <h3 className="text-lg font-extrabold text-[var(--color-primary-dark)]">
          Урок «{questTitle || 'Навчальна тема'}» успішно завершено!
        </h3>
        <p className="text-xs text-[var(--color-muted)] max-w-md mx-auto leading-relaxed">
          Усі етапи цієї теми зафіксовано у вашому профілі та щоденнику спостережень.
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
        {onOpenSolutionLog && (
          <Button
            variant="outline"
            onClick={onOpenSolutionLog}
            className="text-xs font-bold py-2.5 px-4"
          >
            📜 Журнал вправ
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
        <Button
          variant="outline"
          onClick={() => setShowGrowth((v) => !v)}
          aria-pressed={showGrowth}
          className="text-xs font-bold py-2.5 px-4"
        >
          {showGrowth ? '🌱 Сховати зріз росту' : '🌱 Корисний залишок'}
        </Button>
      </div>

      {showGrowth && (
        <div className="text-left">
          <LazyModalErrorBoundary mode="inline" fallbackTitle="Не вдалося показати зріз росту">
            <Suspense fallback={<CalmLoader mode="card" label="Підчитуємо зріз росту…" />}>
              <MultidimGrowthCard
                subjectId={subjectId}
                gradeId={gradeId}
                questId={questId}
                questTitle={questTitle}
                defaultScope="byTopic"
                compact
              />
            </Suspense>
          </LazyModalErrorBoundary>
        </div>
      )}

      {deferredItems.length > 0 && onJumpToDeferredStep && (
        <DeferredStepsSummaryCard
          deferredItems={deferredItems}
          onJumpToStep={onJumpToDeferredStep}
        />
      )}

      {branchHistory && branchHistory.length > 0 && (
        <BranchConsequenceMap history={branchHistory} finalMetrics={branchMetrics} />
      )}

      {earnedKeepsakes.length > 0 && (
        <LazyModalErrorBoundary mode="inline" fallbackTitle="Не вдалося показати пам’ятку">
          <Suspense fallback={<CalmLoader mode="inline" label="Відкриваємо пам’ятку…" />}>
            <KeepsakeAwardBanner
              records={earnedKeepsakes}
              autoNotes={suggestedKeepsakeNotes}
              onOpenHall={onOpenKeepsakesHall}
            />
          </Suspense>
        </LazyModalErrorBoundary>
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

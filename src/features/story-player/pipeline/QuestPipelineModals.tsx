import React from 'react';
import type { StoryBlock } from '../../../core/contracts/campaign.contract';
import type { DevelopmentalScenario } from '../../../core/contracts/developmental.schema';
import { DevelopmentalContentService } from '../../../services/developmentalContentService';
import { useCareRhythmStore } from '../../../core/state/useCareRhythmStore';
import { inferSlotKindFromScenario } from '../../care-rhythm/careQueueResolver';
import { LazyModalErrorBoundary, lazyWithRetry } from '../../../components/ui/LazyBoundary';
import { CalmLoader } from '../../../components/ui/CalmLoader';
import { SomaticPauseModal } from '../SomaticPauseModal';

const LessonBookExportModal = lazyWithRetry(() =>
  import('../../export/LessonBookExportModal').then((m) => ({
    default: m.LessonBookExportModal,
  }))
);

interface QuestPipelineModalsProps {
  questId: string;
  questTitle?: string;
  questDescription?: string;
  questStoryText?: string;
  subjectId: string;
  gradeId?: string;
  steps: StoryBlock[];
  activeCareScenario: DevelopmentalScenario | null;
  onCloseCareScenario: () => void;
  addResilienceXp: (xp: number) => void;
  addTraitPoints: (trait: string, pts: number) => void;
  isExportModalOpen: boolean;
  onCloseExportModal: () => void;
}

export const QuestPipelineModals: React.FC<QuestPipelineModalsProps> = ({
  questId,
  questTitle,
  questDescription,
  questStoryText,
  subjectId,
  gradeId,
  steps,
  activeCareScenario,
  onCloseCareScenario,
  addResilienceXp,
  addTraitPoints,
  isExportModalOpen,
  onCloseExportModal,
}) => (
  <>
    {activeCareScenario && (
      <SomaticPauseModal
        isOpen={true}
        scenario={activeCareScenario}
        onComplete={(meta) => {
          const isEarlyClose = Boolean(meta?.isEarlyClose);
          useCareRhythmStore.getState().markExternalCareCompleted({
            scenarioId: activeCareScenario.id,
            slotKind: inferSlotKindFromScenario(activeCareScenario),
            source: 'hint_gate_return',
            elapsedSec: meta?.elapsedSec ?? 0,
            isEarlyClose,
            advanceQueue: !isEarlyClose,
            resetFocusTimer: !isEarlyClose,
          });
          if (!isEarlyClose) {
            DevelopmentalContentService.recordRecentScenarioId(activeCareScenario.id);
            addResilienceXp(activeCareScenario.reward?.resilienceXp ?? 12);
            addTraitPoints(
              activeCareScenario.reward?.trait ?? 'selfRegulation',
              activeCareScenario.reward?.traitPoints ?? 10
            );
          }
          onCloseCareScenario();
        }}
        onClose={onCloseCareScenario}
      />
    )}

    {isExportModalOpen && (
      <LazyModalErrorBoundary
        mode="modal"
        fallbackTitle="Не вдалося відкрити експорт уроку"
        onDismiss={onCloseExportModal}
      >
        <React.Suspense fallback={<CalmLoader mode="overlay" label="Відкриваємо експорт уроку…" />}>
          <LessonBookExportModal
            isOpen={true}
            onClose={onCloseExportModal}
            defaultScope="lesson"
            currentLesson={{
              questId,
              questTitle,
              description: questDescription,
              storyText: questStoryText,
              steps,
            }}
            subjectId={subjectId || undefined}
            gradeId={gradeId}
          />
        </React.Suspense>
      </LazyModalErrorBoundary>
    )}
  </>
);

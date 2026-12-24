import React from 'react';
import { Modal } from '../../components/ui/Modal';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { SomaticPauseModal } from '../story-player/SomaticPauseModal';
import { useDiaryModalState } from './modal/useDiaryModalState';
import { ScheduleTab } from './modal/ScheduleTab';
import { DiaryEntriesTab } from './modal/DiaryEntriesTab';

interface DiaryAndScheduleModalProps {
  isOpen: boolean;
  initialTab?: 'schedule' | 'diary';
  onClose: () => void;
}

export const DiaryAndScheduleModal: React.FC<DiaryAndScheduleModalProps> = ({
  isOpen,
  initialTab = 'schedule',
  onClose,
}) => {
  const state = useDiaryModalState({ isOpen, initialTab, onClose });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="📅 Щоденник учня та спокійний розклад"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-3.5 min-w-0 max-w-full">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-xs font-bold">
          <button
            type="button"
            onClick={() => state.setActiveTab('schedule')}
            className={`flex-1 py-2 px-3 rounded cursor-pointer transition-colors ${
              state.activeTab === 'schedule'
                ? 'bg-[var(--accent)] text-[var(--accent-text)] font-extrabold'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            📅 Розклад і бюджет часу
          </button>
          <button
            type="button"
            onClick={() => state.setActiveTab('diary')}
            className={`flex-1 py-2 px-3 rounded cursor-pointer transition-colors ${
              state.activeTab === 'diary'
                ? 'bg-[var(--accent)] text-[var(--accent-text)] font-extrabold'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            📖 Живий щоденник ({state.entries.length})
          </button>
        </div>

        {state.activeTab === 'schedule' && (
          <ScheduleTab state={state} onClose={onClose} onTriggerBreak={state.setActiveBreak} />
        )}

        {state.activeTab === 'diary' && <DiaryEntriesTab state={state} />}
      </div>

      {state.activeBreak && (
        <SomaticPauseModal
          isOpen={Boolean(state.activeBreak)}
          activityId={state.activeBreak.activityId}
          scenario={
            state.activeBreak.scenarioId
              ? DevelopmentalContentService.getScenarioById(state.activeBreak.scenarioId)
              : undefined
          }
          durationSec={20}
          onComplete={() => state.setActiveBreak(null)}
          onClose={() => state.setActiveBreak(null)}
        />
      )}
    </Modal>
  );
};

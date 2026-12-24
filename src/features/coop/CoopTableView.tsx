import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Button } from '../../components/ui/Button';
import { useShallow } from 'zustand/react/shallow';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useMasteryStore } from '../../core/state/useMasteryStore';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { getFamilyCoopMissions } from './coopMissions';
import type { CoopMission } from './coop.types';
import { useCoopSessionStore } from './useCoopSessionStore';
import { buildLessonTrainerQueue } from './table/lessonTrainerQueue';
import { CoopFamilyMissionPanel } from './table/CoopFamilyMissionPanel';
import { CoopLessonTrainerPanel } from './table/CoopLessonTrainerPanel';
import { CoopTeamBlueprintPanel } from './table/CoopTeamBlueprintPanel';

interface CoopTableViewProps {
  onClose?: () => void;
}

export const CoopTableView: React.FC<CoopTableViewProps> = ({ onClose }) => {
  const {
    activeTab,
    pilotName,
    navigatorName,
    isRolesSwapped,
    activeMissionIndex,
    activeStepIndex,
    navigatorHintRevealed,
    completedStepIds,
    completedMissionIds,
    teamActiveRole,
    teamTransport,
    setActiveTab,
    setPlayerNames,
    swapRoles,
    selectMission,
    selectStep,
    toggleNavigatorHint,
    markStepCompleted,
    rotateTeamRolePreview,
    setTeamTransportPreview,
  } = useCoopSessionStore();

  const { addTraitPoints, addResources, addJournalEntry } = useProfileStore(
    useShallow((s) => ({
      addTraitPoints: s.addTraitPoints,
      addResources: s.addResources,
      addJournalEntry: s.addJournalEntry,
    }))
  );
  const { currentQuestId, selectedSubjectId } = useSessionStore(
    useShallow((s) => ({
      currentQuestId: s.currentQuestId,
      selectedSubjectId: s.selectedSubjectId,
    }))
  );
  const { conceptMastery, hydrated: masteryHydrated, hydrateMastery, recordConceptAttempt } =
    useMasteryStore();
  const { notify } = useFeedbackStore();

  const [packVersion, setPackVersion] = useState(0);
  useEffect(() => {
    const onDevChange = () => setPackVersion((v) => v + 1);
    window.addEventListener('nush_developmental_change', onDevChange);
    return () => window.removeEventListener('nush_developmental_change', onDevChange);
  }, []);

  const contentVersion = useSyncExternalStore(
    ContentLoaderService.subscribeContentVersion,
    ContentLoaderService.getContentVersion
  );

  useEffect(() => {
    void ContentLoaderService.loadGradeContent('grade_5');
  }, []);

  useEffect(() => {
    if (!masteryHydrated) void hydrateMastery();
  }, [masteryHydrated, hydrateMastery]);

  const trainerQueue = useMemo(() => {
    void contentVersion;
    return buildLessonTrainerQueue({ conceptMastery, currentQuestId, selectedSubjectId });
  }, [conceptMastery, currentQuestId, selectedSubjectId, contentVersion]);

  const coopMissions = useMemo(() => getFamilyCoopMissions(), [packVersion]);
  const mission = coopMissions[activeMissionIndex] || coopMissions[0];
  const effectiveNavigator = isRolesSwapped ? pilotName : navigatorName;
  const effectivePilot = isRolesSwapped ? navigatorName : pilotName;

  const handleMissionCompleteReward = (completedMission: CoopMission) => {
    addTraitPoints('collaboration', completedMission.rewardPoints.collaboration);
    addTraitPoints('leadership', completedMission.rewardPoints.leadership);
    addResources({ energy: completedMission.rewardPoints.energy });
    addJournalEntry({
      taskTitle: `Co-op «${completedMission.title}»`,
      reflectionText: `Спільне проходження (${effectiveNavigator} та ${effectivePilot}): отримано +${completedMission.rewardPoints.collaboration} до співпраці та +${completedMission.rewardPoints.leadership} до лідерства.`,
      traitBoosted: 'collaboration',
    });
    notify(
      `Місію «${completedMission.title}» пройдено разом! +${completedMission.rewardPoints.collaboration} Співпраця, +${completedMission.rewardPoints.leadership} Лідерство, +${completedMission.rewardPoints.energy} Енергії`,
      'success'
    );
  };

  return (
    <div className="space-y-4 text-xs sm:text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'family' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('family')}
          >
            🚀 Сімейний Co-op «Пілот і Штурман»
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'lesson_trainer' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('lesson_trainer')}
          >
            🎯 Сімейний тренажер по темі уроку ({trainerQueue.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'team_blueprint' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('team_blueprint')}
          >
            👥 Командний стіл (2–4 ролі · Каркас)
          </Button>
        </div>

        {onClose && (
          <Button type="button" size="sm" variant="outline" onClick={onClose}>
            Закрити
          </Button>
        )}
      </div>

      {activeTab === 'family' ? (
        <CoopFamilyMissionPanel
          pilotName={pilotName}
          navigatorName={navigatorName}
          isRolesSwapped={isRolesSwapped}
          effectiveNavigator={effectiveNavigator}
          effectivePilot={effectivePilot}
          coopMissions={coopMissions}
          mission={mission}
          activeMissionIndex={activeMissionIndex}
          activeStepIndex={activeStepIndex}
          navigatorHintRevealed={navigatorHintRevealed}
          completedStepIds={completedStepIds}
          completedMissionIds={completedMissionIds}
          onSetPlayerNames={setPlayerNames}
          onSwapRoles={swapRoles}
          onSelectMission={selectMission}
          onSelectStep={selectStep}
          onToggleNavigatorHint={toggleNavigatorHint}
          onMarkStepCompleted={markStepCompleted}
          onMissionCompleteReward={handleMissionCompleteReward}
          onNotify={notify}
        />
      ) : activeTab === 'lesson_trainer' ? (
        <CoopLessonTrainerPanel
          trainerQueue={trainerQueue}
          effectiveNavigator={effectiveNavigator}
          effectivePilot={effectivePilot}
          onRecordAttempt={recordConceptAttempt}
          onRewardCollaboration={(pts) => addTraitPoints('collaboration', pts)}
          onNotify={notify}
        />
      ) : (
        <CoopTeamBlueprintPanel
          teamActiveRole={teamActiveRole}
          teamTransport={teamTransport}
          onRotateRole={rotateTeamRolePreview}
          onSelectTransport={setTeamTransportPreview}
        />
      )}
    </div>
  );
};

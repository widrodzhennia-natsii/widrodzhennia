import { useShallow } from 'zustand/react/shallow';
import { useSessionStore } from '../useSessionStore';

/**
 * Атомарні селектори та згруповані екшени для `useSessionStore`.
 * Зберігають стабільні посилання й запобігають зайвим перерендерам.
 */

export const useActiveView = () => useSessionStore((s) => s.activeView);
export const useSelectedGradeId = () => useSessionStore((s) => s.selectedGradeId);
export const useSelectedSubjectId = () => useSessionStore((s) => s.selectedSubjectId);
export const useCurrentQuestId = () => useSessionStore((s) => s.currentQuestId);
export const useProfileDataView = () =>
  useSessionStore(
    useShallow((s) => ({
      activeView: s.activeView,
      currentQuestId: s.currentQuestId,
      currentStepIndex: s.currentStepIndex,
      selectedGradeId: s.selectedGradeId,
    }))
  );

export const useSessionGlossaryTrigger = () =>
  useSessionStore(
    useShallow((s) => ({
      openGlossary: s.openGlossary,
      selectedSubjectId: s.selectedSubjectId,
    }))
  );

export const useSessionNavActions = () =>
  useSessionStore(
    useShallow((s) => ({
      setActiveView: s.setActiveView,
      openSimulatorLab: s.openSimulatorLab,
      openAuthorStudio: s.openAuthorStudio,
      setSelectedGradeId: s.setSelectedGradeId,
      setSelectedSubjectId: s.setSelectedSubjectId,
      setSubjectViewMode: s.setSubjectViewMode,
      setProfileOpen: s.setProfileOpen,
      setYamlImporterOpen: s.setYamlImporterOpen,
      setQuest: s.setQuest,
      setPracticeModeOnly: s.setPracticeModeOnly,
      nextStep: s.nextStep,
      previousStep: s.previousStep,
      goToStep: s.goToStep,
      jumpToTheoryAndRemember: s.jumpToTheoryAndRemember,
      returnFromTheory: s.returnFromTheory,
      setInputDraft: s.setInputDraft,
      markBlockCompleted: s.markBlockCompleted,
      deferBlock: s.deferBlock,
      undeferBlock: s.undeferBlock,
      updateSandboxState: s.updateSandboxState,
      setSomaticBreak: s.setSomaticBreak,
      bumpVariantNonce: s.bumpVariantNonce,
      resetSession: s.resetSession,
    }))
  );

export const useSessionToolOpeners = () =>
  useSessionStore(
    useShallow((s) => ({
      openGlossary: s.openGlossary,
      openRewardGame: s.openRewardGame,
      openCartridges: s.openCartridges,
      openCoop: s.openCoop,
      openPortfolio: s.openPortfolio,
      openDiary: s.openDiary,
      openAudiobook: s.openAudiobook,
      openKeepsakesHall: s.openKeepsakesHall,
      openSimulatorLab: s.openSimulatorLab,
      openAuthorStudio: s.openAuthorStudio,
      setYamlImporterOpen: s.setYamlImporterOpen,
      setProfileOpen: s.setProfileOpen,
    }))
  );

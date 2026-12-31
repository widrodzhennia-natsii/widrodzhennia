import { useShallow } from 'zustand/react/shallow';
import { useSessionStore } from '../../../core/state/useSessionStore';

export function useQuestSessionSlice() {
  return useSessionStore(
    useShallow((s) => ({
      currentStepIndex: s.currentStepIndex,
      nextStep: s.nextStep,
      goToStep: s.goToStep,
      setQuest: s.setQuest,
      inputDrafts: s.inputDrafts,
      completedBlockIds: s.completedBlockIds,
      deferredBlockIds: s.deferredBlockIds,
      questLaunchMeta: s.questLaunchMeta,
      dismissQuestLaunchBanner: s.dismissQuestLaunchBanner,
      setInputDraft: s.setInputDraft,
      markBlockCompleted: s.markBlockCompleted,
      deferBlock: s.deferBlock,
      isPracticeModeOnly: s.isPracticeModeOnly,
      setPracticeModeOnly: s.setPracticeModeOnly,
      isQuestCompletedSummaryVisible: s.isQuestCompletedSummaryVisible,
      setQuestCompletedSummaryVisible: s.setQuestCompletedSummaryVisible,
      variantNonce: s.variantNonce,
      bumpVariantNonce: s.bumpVariantNonce,
      returnFromTheoryStep: s.returnFromTheoryStep,
      jumpToTheoryAndRemember: s.jumpToTheoryAndRemember,
      returnFromTheory: s.returnFromTheory,
      activeTextLens: s.activeTextLens,
      setActiveTextLens: s.setActiveTextLens,
      openRewardGame: s.openRewardGame,
      openPortfolio: s.openPortfolio,
      openDiary: s.openDiary,
      openAudiobook: s.openAudiobook,
      openKeepsakesHall: s.openKeepsakesHall,
      sandboxState: s.sandboxState,
      updateSandboxState: s.updateSandboxState,
    }))
  );
}

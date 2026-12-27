import React from 'react';
import { Modal } from '../../components/ui/Modal';
import { useMusicStudioStore } from '../music-studio/useMusicStudioStore';
import { useAuthorGateStore } from '../../core/state/useAuthorGateStore';
import { useComfortStore } from '../../core/state/useComfortStore';
import { useNotebookStore } from '../notebook/useNotebookStore';
import { useSolutionLogStore } from '../../core/state/useSolutionLogStore';

import { lazyWithRetry } from '../../components/ui/LazyBoundary';
import { ModalErrorSlot } from './ModalErrorSlot';

const HintGate = lazyWithRetry(() =>
  import('../../components/learning/HintGate').then((m) => ({ default: m.HintGate }))
);
const ProfileModal = lazyWithRetry(() =>
  import('../../components/layout/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);
const AdultGateModal = lazyWithRetry(() =>
  import('../../components/auth/AdultGateModal').then((m) => ({ default: m.AdultGateModal }))
);
const ComfortSettingsPanel = lazyWithRetry(() =>
  import('../../components/comfort/ComfortSettingsPanel').then((m) => ({
    default: m.ComfortSettingsPanel,
  }))
);
const GlobalNotebookDrawer = lazyWithRetry(() =>
  import('../notebook/GlobalNotebookDrawer').then((m) => ({ default: m.GlobalNotebookDrawer }))
);
const SolutionLogModal = lazyWithRetry(() =>
  import('../notebook/SolutionLogModal').then((m) => ({ default: m.SolutionLogModal }))
);

const DropZoneModal = lazyWithRetry(() =>
  import('../importer/DropZoneModal').then((m) => ({ default: m.DropZoneModal }))
);
const OfflineGlossaryModal = lazyWithRetry(() =>
  import('../glossary/OfflineGlossaryModal').then((m) => ({ default: m.OfflineGlossaryModal }))
);
const RewardMiniGameModal = lazyWithRetry(() =>
  import('../rewards/RewardMiniGameModal').then((m) => ({ default: m.RewardMiniGameModal }))
);
const MusicStudioWorkspace = lazyWithRetry(() =>
  import('../music-studio/MusicStudioWorkspace').then((m) => ({ default: m.MusicStudioWorkspace }))
);
const LifeCartridgesModal = lazyWithRetry(() =>
  import('../life-cartridges/LifeCartridgesModal').then((m) => ({
    default: m.LifeCartridgesModal,
  }))
);
const CoopTableView = lazyWithRetry(() =>
  import('../coop/CoopTableView').then((m) => ({ default: m.CoopTableView }))
);
const PblAndPortfolioModal = lazyWithRetry(() =>
  import('../pbl/PblAndPortfolioModal').then((m) => ({ default: m.PblAndPortfolioModal }))
);
const DiaryAndScheduleModal = lazyWithRetry(() =>
  import('../diary/DiaryAndScheduleModal').then((m) => ({ default: m.DiaryAndScheduleModal }))
);
const AudiobookLibraryModal = lazyWithRetry(() =>
  import('../audiobook/AudiobookLibraryModal').then((m) => ({
    default: m.AudiobookLibraryModal,
  }))
);
const KeepsakesHallModal = lazyWithRetry(() =>
  import('../keepsakes/KeepsakesHallModal').then((m) => ({
    default: m.KeepsakesHallModal,
  }))
);
import { preloadMicroFeedChunk } from '../micro-feed/microFeedPreloader';

const MicroFeedModal = lazyWithRetry(() => preloadMicroFeedChunk());
const MicroFeedSettingsModal = lazyWithRetry(() =>
  import('../micro-feed/MicroFeedSettingsModal').then((m) => ({
    default: m.MicroFeedSettingsModal,
  }))
);
import { MicroFeedLaunchGate } from '../micro-feed/MicroFeedLaunchGate';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { useAppNavigation } from '../../hooks/useAppNavigation';
import { useAudioEngine } from '../../hooks/useAudioEngine';
import { useHintGate, defaultNeutralHint } from '../../hooks/useHintGate';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useSettingsStore } from '../../core/state/useSettingsStore';
import { useAttemptTracker, shouldOfferRefreshEvent } from '../../hooks/useAttemptTracker';
import { useShallow } from 'zustand/react/shallow';
import { useSessionStore } from '../../core/state/useSessionStore';
import { GuidedScheduleHost } from '../diary/GuidedScheduleHost';

export const ModalsContainer: React.FC = () => {
  const nav = useAppNavigation();
  const audio = useAudioEngine();
  const hintGate = useHintGate();
  const { captchaDurationSec, captchaMaxCycles } = useSettingsStore();
  const {
    byBlock,
    recordCaptchaCompleted,
    recordHintOpened,
    advanceHintLadder,
  } = useAttemptTracker();
  const { isStudioModalOpen, setStudioModalOpen } = useMusicStudioStore();
  const isAuthorGateOpen = useAuthorGateStore((s) => s.isGateModalOpen);
  const closeAuthorGate = useAuthorGateStore((s) => s.closeGateModal);
  const isComfortPanelOpen = useComfortStore((s) => s.isPanelOpen);
  const setComfortPanelOpen = useComfortStore((s) => s.setPanelOpen);
  const isNotebookOpen = useNotebookStore((s) => s.isOpen);
  const setNotebookOpen = useNotebookStore((s) => s.setOpen);
  const isSolutionLogOpen = useSolutionLogStore((s) => s.isOpen);
  const closeSolutionLog = useSolutionLogStore((s) => s.closeSolutionLog);
  const isMicroFeedOpen = useMicroFeedStore((s) => s.isFeedOpen);
  const isMicroFeedSettingsOpen = useMicroFeedStore((s) => s.isSettingsOpen);
  const closeMicroFeed = useMicroFeedStore((s) => s.closeFeed);
  const setMicroFeedSettingsOpen = useMicroFeedStore((s) => s.setSettingsOpen);
  const {
    currentStepIndex,
    jumpToTheoryAndRemember,
    isGlossaryOpen,
    glossaryInitialQuery,
    glossarySubjectId,
    glossaryInitialTab,
    closeGlossary,
    selectedGradeId,
    selectedSubjectId,
    currentQuestId,
    isRewardGameOpen,
    rewardGameSourceKey,
    closeRewardGame,
    isCartridgesOpen,
    cartridgesInitialTab,
    closeCartridges,
    isCoopOpen,
    closeCoop,
    isPortfolioOpen,
    portfolioInitialTab,
    closePortfolio,
    isDiaryOpen,
    diaryInitialTab,
    closeDiary,
    isAudiobookOpen,
    closeAudiobook,
    isKeepsakesHallOpen,
    closeKeepsakesHall,
  } = useSessionStore(
    useShallow((s) => ({
      currentStepIndex: s.currentStepIndex,
      jumpToTheoryAndRemember: s.jumpToTheoryAndRemember,
      isGlossaryOpen: s.isGlossaryOpen,
      glossaryInitialQuery: s.glossaryInitialQuery,
      glossarySubjectId: s.glossarySubjectId,
      glossaryInitialTab: s.glossaryInitialTab,
      closeGlossary: s.closeGlossary,
      selectedGradeId: s.selectedGradeId,
      selectedSubjectId: s.selectedSubjectId,
      currentQuestId: s.currentQuestId,
      isRewardGameOpen: s.isRewardGameOpen,
      rewardGameSourceKey: s.rewardGameSourceKey,
      closeRewardGame: s.closeRewardGame,
      isCartridgesOpen: s.isCartridgesOpen,
      cartridgesInitialTab: s.cartridgesInitialTab,
      closeCartridges: s.closeCartridges,
      isCoopOpen: s.isCoopOpen,
      closeCoop: s.closeCoop,
      isPortfolioOpen: s.isPortfolioOpen,
      portfolioInitialTab: s.portfolioInitialTab,
      closePortfolio: s.closePortfolio,
      isDiaryOpen: s.isDiaryOpen,
      diaryInitialTab: s.diaryInitialTab,
      closeDiary: s.closeDiary,
      isAudiobookOpen: s.isAudiobookOpen,
      closeAudiobook: s.closeAudiobook,
      isKeepsakesHallOpen: s.isKeepsakesHallOpen,
      closeKeepsakesHall: s.closeKeepsakesHall,
    }))
  );

  const {
    profile,
    setStudentName,
    unlockHintForTask,
    spendResources,
    addTraitPoints,
    importProfile,
    resetProfile,
  } = useProfileStore(
    useShallow((s) => ({
      profile: s.profile,
      setStudentName: s.setStudentName,
      unlockHintForTask: s.unlockHintForTask,
      spendResources: s.spendResources,
      addTraitPoints: s.addTraitPoints,
      importProfile: s.importProfile,
      resetProfile: s.resetProfile,
    }))
  );

  const currentQuestion =
    hintGate.activeHints[hintGate.currentQuestionIndex] ||
    hintGate.activeHints[0] ||
    defaultNeutralHint;

  const isHintUnlockedForTask = Boolean(
    hintGate.activeBlockId && profile.unlockedHintTaskIds.includes(hintGate.activeBlockId)
  );

  const attemptStats = hintGate.activeBlockId ? byBlock[hintGate.activeBlockId] : undefined;

  return (
    <>
      {hintGate.isOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити підказку"
          loadingLabel="Відкриваємо підказку…"
          onDismiss={hintGate.closeGate}
        >
          <HintGate
            isOpen={hintGate.isOpen}
            onClose={hintGate.closeGate}
            mode={hintGate.mode}
            onChangeMode={hintGate.setMode}
            blockId={hintGate.activeBlockId}
            subjectId={hintGate.subjectId || selectedSubjectId}
            questId={hintGate.activeQuestId || currentQuestId}
            hintText={hintGate.activeHintText || currentQuestion.explanation || 'Перевірте умову та формулу уроку.'}
            vars={hintGate.activeVars}
            step={hintGate.activeStep}
            theoryStep={hintGate.activeTheoryStep}
            profileSeed={hintGate.activeProfileSeed}
            variantNonce={hintGate.activeVariantNonce}
            question={currentQuestion}
            isUnlocked={isHintUnlockedForTask}
            initialLadderLevel={attemptStats?.hintLadderLevel ?? 1}
            showRefreshEvent={shouldOfferRefreshEvent(attemptStats)}
            onUnlock={() => {
              if (hintGate.activeBlockId) {
                unlockHintForTask(hintGate.activeBlockId);
                recordHintOpened(hintGate.activeBlockId);
              }
            }}
            onAdvanceLadder={(lvl) => {
              if (hintGate.activeBlockId) {
                advanceHintLadder(hintGate.activeBlockId, lvl);
              }
            }}
            onRetryFreshVariant={hintGate.onRetryFreshVariant}
            onRequestWarmupScaffold={hintGate.onRequestWarmupScaffold}
            onRequestCareBreak={hintGate.onRequestCareBreak}
            careExerciseTitle={hintGate.careExerciseTitle}
            careExerciseDurationSec={hintGate.careExerciseDurationSec}
            playHintUnlockedSound={audio.playHintUnlocked}
            captchaDurationSec={captchaDurationSec}
            captchaCyclesCompleted={attemptStats?.captchaCyclesCompleted ?? 0}
            captchaMaxCycles={captchaMaxCycles}
            bruteForceReason={hintGate.bruteForceReason ?? attemptStats?.bruteForceReason ?? null}
            onCompleteCaptcha={() => {
              if (hintGate.activeBlockId) {
                recordCaptchaCompleted(hintGate.activeBlockId);
              }
              addTraitPoints('selfRegulation', 5);
            }}
            canReturnToTheory={
              hintGate.theoryStepIndex !== null && hintGate.theoryStepIndex >= 0
            }
            onJumpToTheory={() => {
              if (hintGate.theoryStepIndex !== null && hintGate.theoryStepIndex >= 0) {
                addTraitPoints('curiosity', 3);
                jumpToTheoryAndRemember(hintGate.theoryStepIndex, currentStepIndex);
              }
            }}
            resources={profile.resources}
            onSpendForHint={(cost) => spendResources(cost)}
          />
        </ModalErrorSlot>
      )}

      {nav.isProfileOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити профіль"
          loadingLabel="Відкриваємо профіль…"
          onDismiss={() => nav.toggleProfile(false)}
        >
          <ProfileModal
            isOpen={nav.isProfileOpen}
            onClose={() => nav.toggleProfile(false)}
            profile={profile}
            onUpdateName={setStudentName}
            onImportProfile={importProfile}
            onResetProgress={resetProfile}
          />
        </ModalErrorSlot>
      )}

      {nav.isYamlImporterOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити імпортер уроків"
          loadingLabel="Відкриваємо імпортер…"
          onDismiss={() => nav.toggleYamlImporter(false)}
        >
          <DropZoneModal
            isOpen={nav.isYamlImporterOpen}
            initialGradeId={selectedGradeId}
            initialSubjectId={selectedSubjectId}
            onClose={() => nav.toggleYamlImporter(false)}
          />
        </ModalErrorSlot>
      )}

      {isGlossaryOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити довідник"
          loadingLabel="Відкриваємо довідник…"
          onDismiss={closeGlossary}
        >
          <OfflineGlossaryModal
            isOpen={isGlossaryOpen}
            initialQuery={glossaryInitialQuery}
            initialSubjectId={glossarySubjectId}
            initialTab={glossaryInitialTab}
            onClose={closeGlossary}
          />
        </ModalErrorSlot>
      )}

      {isRewardGameOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити гру-нагороду"
          loadingLabel="Відкриваємо гру-нагороду…"
          onDismiss={closeRewardGame}
        >
          <RewardMiniGameModal
            isOpen={isRewardGameOpen}
            sourceKey={rewardGameSourceKey}
            onClose={closeRewardGame}
          />
        </ModalErrorSlot>
      )}

      {isStudioModalOpen && (
        <Modal
          isOpen={isStudioModalOpen}
          onClose={() => setStudioModalOpen(false)}
          title="🎼 Вільна музична майстерня"
          fullScreen={true}
        >
          <div className="max-w-[1440px] mx-auto w-full">
            <ModalErrorSlot
              title="Не вдалося відкрити музичну майстерню"
              loadingLabel="Відкриваємо музичну майстерню…"
              loaderMode="page"
              onDismiss={() => setStudioModalOpen(false)}
            >
              <MusicStudioWorkspace />
            </ModalErrorSlot>
          </div>
        </Modal>
      )}

      {isCartridgesOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити життєві навички"
          loadingLabel="Відкриваємо життєві навички…"
          onDismiss={closeCartridges}
        >
          <LifeCartridgesModal
            isOpen={isCartridgesOpen}
            initialTab={cartridgesInitialTab}
            onClose={closeCartridges}
          />
        </ModalErrorSlot>
      )}

      {isCoopOpen && (
        <Modal
          isOpen={isCoopOpen}
          onClose={closeCoop}
          title="🤝 Сімейний Co-op «Пілот і Штурман» та Командний стіл"
          fullScreen={true}
        >
          <div className="max-w-[1440px] mx-auto w-full">
            <ModalErrorSlot
              title="Не вдалося відкрити командний стіл"
              loadingLabel="Відкриваємо командний стіл…"
              loaderMode="page"
              onDismiss={closeCoop}
            >
              <CoopTableView />
            </ModalErrorSlot>
          </div>
        </Modal>
      )}

      {isPortfolioOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити портфоліо"
          loadingLabel="Відкриваємо портфоліо…"
          onDismiss={closePortfolio}
        >
          <PblAndPortfolioModal
            isOpen={isPortfolioOpen}
            initialTab={portfolioInitialTab}
            onClose={closePortfolio}
          />
        </ModalErrorSlot>
      )}

      {isAuthorGateOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити перевірку доступу"
          loadingLabel="Відкриваємо вікно…"
          onDismiss={closeAuthorGate}
        >
          <AdultGateModal />
        </ModalErrorSlot>
      )}
      {isComfortPanelOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити налаштування комфорту"
          loadingLabel="Відкриваємо налаштування комфорту…"
          onDismiss={() => setComfortPanelOpen(false)}
        >
          <ComfortSettingsPanel />
        </ModalErrorSlot>
      )}
      {isNotebookOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити записничок"
          loadingLabel="Відкриваємо записничок…"
          onDismiss={() => setNotebookOpen(false)}
        >
          <GlobalNotebookDrawer />
        </ModalErrorSlot>
      )}
      {isSolutionLogOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити журнал вправ"
          loadingLabel="Відкриваємо журнал вправ…"
          onDismiss={closeSolutionLog}
        >
          <SolutionLogModal />
        </ModalErrorSlot>
      )}

      {isDiaryOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити щоденник і розклад"
          loadingLabel="Відкриваємо щоденник…"
          onDismiss={closeDiary}
        >
          <DiaryAndScheduleModal
            isOpen={isDiaryOpen}
            initialTab={diaryInitialTab}
            onClose={closeDiary}
          />
        </ModalErrorSlot>
      )}

      {isAudiobookOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити аудіохрестоматію"
          loadingLabel="Відкриваємо аудіохрестоматію…"
          onDismiss={closeAudiobook}
        >
          <AudiobookLibraryModal isOpen={isAudiobookOpen} onClose={closeAudiobook} />
        </ModalErrorSlot>
      )}

      {isKeepsakesHallOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити залу пам’яток"
          loadingLabel="Відкриваємо залу пам’яток…"
          onDismiss={closeKeepsakesHall}
        >
          <KeepsakesHallModal isOpen={isKeepsakesHallOpen} onClose={closeKeepsakesHall} />
        </ModalErrorSlot>
      )}

      <MicroFeedLaunchGate />

      {isMicroFeedOpen && (
        <ModalErrorSlot
          title="Не вдалося завантажити мікрострічку"
          loadingLabel="Відкриваємо мікрострічку…"
          loaderMode="overlay"
          onDismiss={closeMicroFeed}
        >
          <MicroFeedModal />
        </ModalErrorSlot>
      )}

      {isMicroFeedSettingsOpen && (
        <ModalErrorSlot
          title="Не вдалося відкрити налаштування мікрострічки"
          loadingLabel="Відкриваємо налаштування мікрострічки…"
          onDismiss={() => setMicroFeedSettingsOpen(false)}
        >
          <MicroFeedSettingsModal />
        </ModalErrorSlot>
      )}

      <GuidedScheduleHost />
    </>
  );
};

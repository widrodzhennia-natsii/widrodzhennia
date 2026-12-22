import React, { Suspense } from 'react';
import { Modal } from '../../components/ui/Modal';
import { useMusicStudioStore } from '../music-studio/useMusicStudioStore';
import { useAuthorGateStore } from '../../core/state/useAuthorGateStore';
import { useComfortStore } from '../../core/state/useComfortStore';
import { useNotebookStore } from '../notebook/useNotebookStore';

import { LazyModalErrorBoundary, lazyWithRetry } from '../../components/ui/LazyBoundary';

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
  const isComfortPanelOpen = useComfortStore((s) => s.isPanelOpen);
  const isNotebookOpen = useNotebookStore((s) => s.isOpen);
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
  } = useSessionStore();

  const {
    profile,
    setStudentName,
    unlockHintForTask,
    spendResources,
    addTraitPoints,
    importProfile,
    resetProfile,
  } = useProfileStore();

  const currentQuestion =
    hintGate.activeHints[hintGate.currentQuestionIndex] ||
    hintGate.activeHints[0] ||
    defaultNeutralHint;

  const isHintUnlockedForTask = Boolean(
    hintGate.activeBlockId && profile.unlockedHintTaskIds.includes(hintGate.activeBlockId)
  );

  const attemptStats = hintGate.activeBlockId ? byBlock[hintGate.activeBlockId] : undefined;

  return (
    <LazyModalErrorBoundary fallbackTitle="Помилка відкриття вікна">
      {hintGate.isOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {nav.isProfileOpen && (
        <Suspense fallback={null}>
          <ProfileModal
            isOpen={nav.isProfileOpen}
            onClose={() => nav.toggleProfile(false)}
            profile={profile}
            onUpdateName={setStudentName}
            onImportProfile={importProfile}
            onResetProgress={resetProfile}
          />
        </Suspense>
      )}

      {nav.isYamlImporterOpen && (
        <Suspense fallback={null}>
          <DropZoneModal
            isOpen={nav.isYamlImporterOpen}
            initialGradeId={selectedGradeId}
            initialSubjectId={selectedSubjectId}
            onClose={() => nav.toggleYamlImporter(false)}
          />
        </Suspense>
      )}

      {isGlossaryOpen && (
        <Suspense fallback={null}>
          <OfflineGlossaryModal
            isOpen={isGlossaryOpen}
            initialQuery={glossaryInitialQuery}
            initialSubjectId={glossarySubjectId}
            initialTab={glossaryInitialTab}
            onClose={closeGlossary}
          />
        </Suspense>
      )}

      {isRewardGameOpen && (
        <Suspense fallback={null}>
          <RewardMiniGameModal
            isOpen={isRewardGameOpen}
            sourceKey={rewardGameSourceKey}
            onClose={closeRewardGame}
          />
        </Suspense>
      )}

      {isStudioModalOpen && (
        <Modal
          isOpen={isStudioModalOpen}
          onClose={() => setStudioModalOpen(false)}
          title="🎼 Вільна музична майстерня"
          fullScreen={true}
        >
          <div className="max-w-[1440px] mx-auto w-full">
            <Suspense
              fallback={
                <div className="p-6 text-center text-sm font-bold text-[var(--text-muted)]">
                  Завантаження музичної майстерні…
                </div>
              }
            >
              <MusicStudioWorkspace />
            </Suspense>
          </div>
        </Modal>
      )}

      {isCartridgesOpen && (
        <Suspense fallback={null}>
          <LifeCartridgesModal
            isOpen={isCartridgesOpen}
            initialTab={cartridgesInitialTab}
            onClose={closeCartridges}
          />
        </Suspense>
      )}

      {isCoopOpen && (
        <Modal
          isOpen={isCoopOpen}
          onClose={closeCoop}
          title="🤝 Сімейний Co-op «Пілот і Штурман» та Командний стіл"
          fullScreen={true}
        >
          <div className="max-w-[1440px] mx-auto w-full">
            <Suspense
              fallback={
                <div className="p-6 text-center text-sm font-bold text-[var(--text-muted)]">
                  Завантаження командного столу…
                </div>
              }
            >
              <CoopTableView />
            </Suspense>
          </div>
        </Modal>
      )}

      {isPortfolioOpen && (
        <Suspense fallback={null}>
          <PblAndPortfolioModal
            isOpen={isPortfolioOpen}
            initialTab={portfolioInitialTab}
            onClose={closePortfolio}
          />
        </Suspense>
      )}

      {isAuthorGateOpen && (
        <Suspense fallback={null}>
          <AdultGateModal />
        </Suspense>
      )}
      {isComfortPanelOpen && (
        <Suspense fallback={null}>
          <ComfortSettingsPanel />
        </Suspense>
      )}
      {isNotebookOpen && (
        <Suspense fallback={null}>
          <GlobalNotebookDrawer />
        </Suspense>
      )}

      {isDiaryOpen && (
        <Suspense fallback={null}>
          <DiaryAndScheduleModal
            isOpen={isDiaryOpen}
            initialTab={diaryInitialTab}
            onClose={closeDiary}
          />
        </Suspense>
      )}

      {isAudiobookOpen && (
        <Suspense fallback={null}>
          <AudiobookLibraryModal isOpen={isAudiobookOpen} onClose={closeAudiobook} />
        </Suspense>
      )}

      <MicroFeedLaunchGate />

      {isMicroFeedOpen && (
        <LazyModalErrorBoundary
          fallbackTitle="Не вдалося завантажити мікрострічку"
          onDismiss={closeMicroFeed}
        >
          <Suspense
            fallback={
              <div className="modal-overlay modal-overlay--fullscreen flex items-center justify-center bg-[var(--bg)] text-[var(--text)] text-sm font-bold">
                Завантаження мікрострічки…
              </div>
            }
          >
            <MicroFeedModal />
          </Suspense>
        </LazyModalErrorBoundary>
      )}

      {isMicroFeedSettingsOpen && (
        <LazyModalErrorBoundary
          fallbackTitle="Не вдалося відкрити налаштування мікрострічки"
          onDismiss={() => setMicroFeedSettingsOpen(false)}
        >
          <Suspense fallback={null}>
            <MicroFeedSettingsModal />
          </Suspense>
        </LazyModalErrorBoundary>
      )}

      <GuidedScheduleHost />
    </LazyModalErrorBoundary>
  );
};

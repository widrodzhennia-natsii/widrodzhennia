import React, { useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useCareRhythmStore } from '../../core/state/useCareRhythmStore';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { useHintGate } from '../../hooks/useHintGate';
import { useGuidedScheduleStore } from '../diary/useGuidedScheduleStore';
import { useAuthorGateStore } from '../../core/state/useAuthorGateStore';
import { useComfortStore } from '../../core/state/useComfortStore';
import { useNotebookStore } from '../notebook/useNotebookStore';
import { useSolutionLogStore } from '../../core/state/useSolutionLogStore';
import { useMusicStudioStore } from '../music-studio/useMusicStudioStore';
import { extractGradeNumber } from '../../services/content/contentPathRouter';
import { SomaticPauseModal } from '../story-player/SomaticPauseModal';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { CARE_SLOT_META } from './careRhythm.types';
import { CareRhythmBridgeModal } from './CareRhythmBridgeModal';

function isEditableElement(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export const CareRhythmHeartbeat: React.FC = () => {
  const {
    activeView,
    isCartridgesOpen,
    isGlossaryOpen,
    isProfileOpen,
    isYamlImporterOpen,
    isDiaryOpen,
    isAudiobookOpen,
    isRewardGameOpen,
    isPortfolioOpen,
    isCoopOpen,
    isKeepsakesHallOpen,
  } = useSessionStore(
    useShallow((s) => ({
      activeView: s.activeView,
      isCartridgesOpen: s.isCartridgesOpen,
      isGlossaryOpen: s.isGlossaryOpen,
      isProfileOpen: s.isProfileOpen,
      isYamlImporterOpen: s.isYamlImporterOpen,
      isDiaryOpen: s.isDiaryOpen,
      isAudiobookOpen: s.isAudiobookOpen,
      isRewardGameOpen: s.isRewardGameOpen,
      isPortfolioOpen: s.isPortfolioOpen,
      isCoopOpen: s.isCoopOpen,
      isKeepsakesHallOpen: s.isKeepsakesHallOpen,
    }))
  );

  const isMicroFeedOpen = useMicroFeedStore((s) => s.isFeedOpen);
  const isHintGateOpen = useHintGate((s) => s.isOpen);
  const isAuthorGateOpen = useAuthorGateStore((s) => s.isGateModalOpen);
  const isComfortPanelOpen = useComfortStore((s) => s.isPanelOpen);
  const isNotebookOpen = useNotebookStore((s) => s.isOpen);
  const isSolutionLogOpen = useSolutionLogStore((s) => s.isOpen);
  const isStudioModalOpen = useMusicStudioStore((s) => s.isStudioModalOpen);
  const guidedPhase = useGuidedScheduleStore((s) => s.phase);
  const currentGrade = useProfileStore((s) => s.profile.currentGrade);
  const addResilienceXp = useProfileStore((s) => s.addResilienceXp);
  const addTraitPoints = useProfileStore((s) => s.addTraitPoints);
  const notify = useFeedbackStore((s) => s.notify);

  const {
    pendingBridge,
    activeCareScenario,
    activeCareSlotKind,
    activeCareDurationSec,
    isDue,
    recordUserActivity,
    setInputFocused,
    tickFocusSecond,
    triggerDueBreakIfReady,
    acceptPendingBridge,
    snoozePendingBridge,
    completeActiveCareExercise,
    skipActiveCareExercise,
  } = useCareRhythmStore(
    useShallow((s) => ({
      pendingBridge: s.pendingBridge,
      activeCareScenario: s.activeCareScenario,
      activeCareSlotKind: s.activeCareSlotKind,
      activeCareDurationSec: s.activeCareDurationSec,
      isDue: s.isDue,
      recordUserActivity: s.recordUserActivity,
      setInputFocused: s.setInputFocused,
      tickFocusSecond: s.tickFocusSecond,
      triggerDueBreakIfReady: s.triggerDueBreakIfReady,
      acceptPendingBridge: s.acceptPendingBridge,
      snoozePendingBridge: s.snoozePendingBridge,
      completeActiveCareExercise: s.completeActiveCareExercise,
      skipActiveCareExercise: s.skipActiveCareExercise,
    }))
  );

  const isLearningContext =
    activeView === 'game' ||
    activeView === 'simulator_lab' ||
    isCartridgesOpen ||
    isGlossaryOpen ||
    isMicroFeedOpen;

  const isBlockingModalOpen =
    isHintGateOpen ||
    isProfileOpen ||
    isYamlImporterOpen ||
    isDiaryOpen ||
    isAudiobookOpen ||
    isRewardGameOpen ||
    isPortfolioOpen ||
    isCoopOpen ||
    isKeepsakesHallOpen ||
    isAuthorGateOpen ||
    isComfortPanelOpen ||
    isNotebookOpen ||
    isSolutionLogOpen ||
    isStudioModalOpen;

  const isOtherPauseActive = guidedPhase === 'break' || isBlockingModalOpen;

  const lastActivityPingRef = useRef<number>(0);
  const wasBlockingRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityPingRef.current >= 2000) {
        lastActivityPingRef.current = now;
        recordUserActivity(now);
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      setInputFocused(isEditableElement(e.target));
      handleActivity();
    };

    const handleFocusOut = () => {
      window.requestAnimationFrame(() => {
        setInputFocused(isEditableElement(document.activeElement));
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        lastActivityPingRef.current = Date.now();
        recordUserActivity(lastActivityPingRef.current);
      } else {
        tickFocusSecond({
          isVisible: false,
          isLearningContext,
          isOtherPauseActive,
        });
      }
    };

    window.addEventListener('pointerdown', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });
    window.addEventListener('input', handleActivity, { passive: true });
    window.addEventListener('scroll', handleActivity, { passive: true });
    document.addEventListener('focusin', handleFocusIn, { passive: true });
    document.addEventListener('focusout', handleFocusOut, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pointerdown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('input', handleActivity);
      window.removeEventListener('scroll', handleActivity);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [
    recordUserActivity,
    setInputFocused,
    tickFocusSecond,
    isLearningContext,
    isOtherPauseActive,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const timer = window.setInterval(() => {
      tickFocusSecond({
        isVisible: document.visibilityState === 'visible',
        isLearningContext,
        isOtherPauseActive,
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [tickFocusSecond, isLearningContext, isOtherPauseActive]);

  useEffect(() => {
    const wasBlocking = wasBlockingRef.current;
    wasBlockingRef.current = isBlockingModalOpen;

    if (
      wasBlocking &&
      !isBlockingModalOpen &&
      isDue &&
      isLearningContext &&
      guidedPhase === 'idle'
    ) {
      const gradeNum = extractGradeNumber(String(currentGrade || 'grade_5'));
      triggerDueBreakIfReady({
        gradeNum,
        source: 'hint_gate_return',
        isBlockingModalOpen: false,
        isGuidedBreakActive: false,
      });
    }
  }, [
    isBlockingModalOpen,
    isDue,
    isLearningContext,
    guidedPhase,
    currentGrade,
    triggerDueBreakIfReady,
  ]);

  if (activeCareScenario) {
    const slotMeta = activeCareSlotKind ? CARE_SLOT_META[activeCareSlotKind] : null;
    return (
      <SomaticPauseModal
        isOpen={true}
        scenario={activeCareScenario}
        durationSec={activeCareDurationSec ?? undefined}
        onComplete={(meta) => {
          const result = completeActiveCareExercise({
            elapsedSec: meta?.elapsedSec,
            isEarlyClose: meta?.isEarlyClose,
          });
          if (result.outcome === 'early_closed') {
            notify(
              'Паузу закрито занадто швидко (менше 5 с) — нагорода не нарахована. Можна повернутися через 5 хв.',
              'info'
            );
            return;
          }
          if (result.scenario && result.outcome === 'completed') {
            if (result.rewarded) {
              const xp = result.scenario.reward?.resilienceXp ?? 12;
              const trait = result.scenario.reward?.trait ?? 'selfRegulation';
              const pts = result.scenario.reward?.traitPoints ?? 10;
              addResilienceXp(xp);
              addTraitPoints(trait, pts);
              if (slotMeta) {
                notify(
                  `${slotMeta.icon} Паузу турботи «${result.scenario.title}» завершено (+${pts} балів)!`,
                  'success'
                );
              }
            } else if (slotMeta) {
              notify(
                `${slotMeta.icon} Паузу «${result.scenario.title}» записано у щоденник турботи (денний ліміт балів уже досягнуто).`,
                'info'
              );
            }
          }
        }}
        onClose={() => {
          skipActiveCareExercise(5);
        }}
      />
    );
  }

  if (pendingBridge) {
    return (
      <CareRhythmBridgeModal
        prompt={pendingBridge}
        onAccept={acceptPendingBridge}
        onSnooze={() => snoozePendingBridge(5)}
      />
    );
  }

  return null;
};

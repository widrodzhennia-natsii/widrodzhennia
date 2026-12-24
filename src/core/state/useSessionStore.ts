import { create } from 'zustand';
import { QuestStep } from '../contracts/campaign.contract';
import { CrashGuard } from '../storage/crash-guard';
import { ActiveView, SubjectViewMode } from '../../app/appTypes';
import { normalizeActiveView } from '../../app/navigationRoutes';
import type { TextLensMode } from '../../features/story-player/TextLensSwitch';
import { useProfileStore } from './useProfileStore';
import { resolveInitialNavigation } from './startupNavigationResolver';
import {
  QuestResumeMode,
  resolveQuestLaunchState,
} from './questResumeHelpers';
import { useAttemptTracker } from '../../hooks/useAttemptTracker';
import {
  loadPersistedAuthorSession,
  patchPersistedAuthorSession,
} from './authorSessionPersistence';
import { readRaw, writeRaw } from '../storage/safeLocalStorage';
import { STORAGE_KEYS } from '../storage/storageRegistry';

const LEFT_PANEL_PREF_KEY = STORAGE_KEYS.CONTEXT_EXPANDED;
const DELETE_MODE_KEY = STORAGE_KEYS.DELETE_MODE;

const loadBoolPref = (key: string, fallback: boolean): boolean => {
  const raw = readRaw(key);
  if (raw === null) return fallback;
  return raw === 'true';
};

interface SessionState {
  // Navigation State
  activeView: ActiveView;
  simulatorLabReturnView: ActiveView;
  authorStudioReturnView: ActiveView;
  selectedGradeId: string;
  selectedSubjectId: string;
  subjectViewMode: SubjectViewMode;
  isMapExpanded: boolean;
  isProfileOpen: boolean;
  isYamlImporterOpen: boolean;
  isGlossaryOpen: boolean;
  glossaryInitialQuery: string;
  glossarySubjectId: string;
  glossaryInitialTab: 'dictionary' | 'srs' | 'oer_import';
  isRewardGameOpen: boolean;
  rewardGameSourceKey: string;
  isCartridgesOpen: boolean;
  cartridgesInitialTab: 'law' | 'valeology' | 'ecology' | 'diction' | 'resilience';
  isCoopOpen: boolean;
  isPortfolioOpen: boolean;
  portfolioInitialTab: 'pbl' | 'portfolio';
  isDiaryOpen: boolean;
  diaryInitialTab: 'schedule' | 'diary';
  isAudiobookOpen: boolean;
  isKeepsakesHallOpen: boolean;

  // User UI Preferences
  showLeftPanel: boolean;
  isDeleteModeEnabled: boolean;
  activeTextLens: TextLensMode;

  // Quest State
  currentQuestId: string | null;
  currentStepIndex: number;
  activeSteps: QuestStep[];
  inputDrafts: Record<string, string | number>;
  completedBlockIds: string[];
  deferredBlockIds: string[];
  sandboxState: Record<string, any>;
  isSomaticBreakActive: boolean;
  isPracticeModeOnly: boolean;
  isQuestCompletedSummaryVisible: boolean;
  variantNonce: number;
  returnFromTheoryStep: number | null;
  questLaunchMeta: {
    questId: string;
    wasResumed: boolean;
    isReviewOfCompleted: boolean;
    savedStepIndex: number;
  } | null;

  // Navigation Setters
  setActiveView: (view: ActiveView) => void;
  openSimulatorLab: (fromView?: ActiveView) => void;
  openAuthorStudio: (fromView?: ActiveView) => void;
  setSelectedGradeId: (gradeId: string) => void;
  setSelectedSubjectId: (subjectId: string) => void;
  setSubjectViewMode: (mode: SubjectViewMode) => void;
  setMapExpanded: (isExpanded: boolean) => void;
  setProfileOpen: (isOpen: boolean) => void;
  setYamlImporterOpen: (isOpen: boolean) => void;
  openGlossary: (
    query?: string,
    subjectId?: string,
    initialTab?: 'dictionary' | 'srs' | 'oer_import'
  ) => void;
  closeGlossary: () => void;
  openRewardGame: (sourceKey?: string) => void;
  closeRewardGame: () => void;
  openCartridges: (tab?: 'law' | 'valeology' | 'ecology' | 'diction' | 'resilience') => void;
  closeCartridges: () => void;
  openCoop: () => void;
  closeCoop: () => void;
  openPortfolio: (tab?: 'pbl' | 'portfolio') => void;
  closePortfolio: () => void;
  openDiary: (tab?: 'schedule' | 'diary') => void;
  closeDiary: () => void;
  openAudiobook: () => void;
  closeAudiobook: () => void;
  openKeepsakesHall: () => void;
  closeKeepsakesHall: () => void;
  setShowLeftPanel: (visible: boolean) => void;
  setDeleteModeEnabled: (enabled: boolean) => void;
  setActiveTextLens: (lens: TextLensMode) => void;

  // Quest Setters
  setQuest: (questId: string, steps: QuestStep[], resumeMode?: QuestResumeMode) => void;
  dismissQuestLaunchBanner: () => void;
  setPracticeModeOnly: (isPractice: boolean) => void;
  setQuestCompletedSummaryVisible: (visible: boolean) => void;
  nextStep: () => void;
  previousStep: () => void;
  goToStep: (index: number) => void;
  jumpToTheoryAndRemember: (theoryStepIndex: number, fromStepIndex: number) => void;
  returnFromTheory: () => void;
  setInputDraft: (blockId: string, value: string | number) => void;
  markBlockCompleted: (blockId: string) => void;
  deferBlock: (blockId: string) => void;
  undeferBlock: (blockId: string) => void;
  updateSandboxState: (key: string, value: any) => void;
  setSomaticBreak: (isActive: boolean) => void;
  bumpVariantNonce: () => void;
  resetSession: () => void;
}

const recoveredFlash = CrashGuard.recoverFlashBuffer();
const initialNav = resolveInitialNavigation(useProfileStore.getState().profile);
const initialAuthorSession = loadPersistedAuthorSession();
const restoreAuthorStudioOnBoot = Boolean(initialAuthorSession?.inStudio);

const syncQuestProgressToProfile = (state: {
  currentQuestId: string | null;
  currentStepIndex: number;
  returnFromTheoryStep: number | null;
  completedBlockIds: string[];
  deferredBlockIds: string[];
}) => {
  if (!state.currentQuestId) return;
  useProfileStore.getState().upsertQuestProgress(state.currentQuestId, {
    lastStepIndex: state.returnFromTheoryStep ?? state.currentStepIndex,
    completedBlockIds: state.completedBlockIds,
    deferredBlockIds: state.deferredBlockIds,
  });
};

const flushCrashBuffer = (state: {
  currentQuestId: string | null;
  currentStepIndex: number;
  inputDrafts: Record<string, string | number>;
  completedBlockIds: string[];
  deferredBlockIds: string[];
  sandboxState: Record<string, any>;
}) => {
  CrashGuard.saveFlashBuffer({
    questId: state.currentQuestId,
    stepIndex: state.currentStepIndex,
    inputDrafts: state.inputDrafts,
    completedBlockIds: state.completedBlockIds,
    deferredBlockIds: state.deferredBlockIds,
    sandboxState: state.sandboxState,
    timestamp: Date.now(),
  });
};

export const useSessionStore = create<SessionState>((set) => ({
  // Initial Navigation State
  activeView: restoreAuthorStudioOnBoot ? 'author_studio' : initialNav.activeView,
  simulatorLabReturnView: initialNav.activeView,
  authorStudioReturnView: restoreAuthorStudioOnBoot
    ? initialAuthorSession!.returnView
    : initialNav.activeView,
  selectedGradeId:
    restoreAuthorStudioOnBoot && initialAuthorSession?.gradeId
      ? initialAuthorSession.gradeId
      : initialNav.selectedGradeId,
  selectedSubjectId:
    restoreAuthorStudioOnBoot && initialAuthorSession?.subjectId
      ? initialAuthorSession.subjectId
      : '',
  subjectViewMode: 'map',
  isMapExpanded: false,
  isProfileOpen: false,
  isYamlImporterOpen: false,
  isGlossaryOpen: false,
  glossaryInitialQuery: '',
  glossarySubjectId: '',
  glossaryInitialTab: 'dictionary',
  isRewardGameOpen: false,
  rewardGameSourceKey: '',
  isCartridgesOpen: false,
  cartridgesInitialTab: 'resilience',
  isCoopOpen: false,
  isPortfolioOpen: false,
  portfolioInitialTab: 'pbl',
  isDiaryOpen: false,
  diaryInitialTab: 'schedule',
  isAudiobookOpen: false,
  isKeepsakesHallOpen: false,

  // User Preferences
  showLeftPanel: loadBoolPref(LEFT_PANEL_PREF_KEY, false),
  isDeleteModeEnabled: loadBoolPref(DELETE_MODE_KEY, false),
  activeTextLens: 'all',

  // Initial Quest State
  currentQuestId: recoveredFlash ? recoveredFlash.questId : null,
  currentStepIndex: recoveredFlash ? recoveredFlash.stepIndex : 0,
  activeSteps: [],
  inputDrafts: recoveredFlash?.inputDrafts ? recoveredFlash.inputDrafts : {},
  completedBlockIds: recoveredFlash?.completedBlockIds ? recoveredFlash.completedBlockIds : [],
  deferredBlockIds: recoveredFlash?.deferredBlockIds ? recoveredFlash.deferredBlockIds : [],
  sandboxState: recoveredFlash?.sandboxState ? recoveredFlash.sandboxState : {},
  isSomaticBreakActive: false,
  isPracticeModeOnly: false,
  isQuestCompletedSummaryVisible: false,
  variantNonce: 0,
  returnFromTheoryStep: null,
  questLaunchMeta: null,

  // Navigation Actions
  setActiveView: (view: ActiveView) =>
    set((state) => {
      const normalized = normalizeActiveView(view);
      if (state.activeView === 'game' && normalized !== 'game' && state.currentQuestId) {
        syncQuestProgressToProfile(state);
      }
      if (normalized === 'author_studio') {
        const returnView =
          state.activeView === 'author_studio' ? state.authorStudioReturnView : state.activeView;
        patchPersistedAuthorSession({
          inStudio: true,
          returnView,
          gradeId: state.selectedGradeId,
          subjectId: state.selectedSubjectId,
        });
        return { activeView: normalized, authorStudioReturnView: returnView };
      }
      if (state.activeView === 'author_studio') {
        patchPersistedAuthorSession({ inStudio: false });
      }
      return { activeView: normalized };
    }),
  openSimulatorLab: (fromView) =>
    set((state) => {
      if (state.activeView === 'game' && state.currentQuestId) {
        syncQuestProgressToProfile(state);
      }
      if (state.activeView === 'author_studio') {
        patchPersistedAuthorSession({ inStudio: false });
      }
      return {
        simulatorLabReturnView:
          fromView
            ? normalizeActiveView(fromView)
            : state.activeView === 'simulator_lab'
            ? state.simulatorLabReturnView
            : state.activeView,
        activeView: 'simulator_lab',
      };
    }),
  openAuthorStudio: (fromView) =>
    set((state) => {
      if (state.activeView === 'game' && state.currentQuestId) {
        syncQuestProgressToProfile(state);
      }
      const nextReturnView = fromView
        ? normalizeActiveView(fromView)
        : state.activeView === 'author_studio'
        ? state.authorStudioReturnView
        : state.activeView;
      patchPersistedAuthorSession({
        inStudio: true,
        returnView: nextReturnView,
        gradeId: state.selectedGradeId,
        subjectId: state.selectedSubjectId,
      });
      return {
        authorStudioReturnView: nextReturnView,
        activeView: 'author_studio',
      };
    }),
  setSelectedGradeId: (gradeId: string) =>
    set((state) => {
      if (state.activeView === 'author_studio') {
        patchPersistedAuthorSession({ gradeId });
      }
      return { selectedGradeId: gradeId };
    }),
  setSelectedSubjectId: (subjectId: string) =>
    set((state) => {
      if (state.activeView === 'author_studio') {
        patchPersistedAuthorSession({ subjectId });
      }
      return { selectedSubjectId: subjectId };
    }),
  setSubjectViewMode: (mode: SubjectViewMode) => set({ subjectViewMode: mode }),
  setMapExpanded: (isExpanded: boolean) => set({ isMapExpanded: isExpanded }),
  setProfileOpen: (isOpen: boolean) => set({ isProfileOpen: isOpen }),
  setYamlImporterOpen: (isOpen: boolean) => set({ isYamlImporterOpen: isOpen }),
  openGlossary: (query = '', subjectId = '', initialTab = 'dictionary') =>
    set((state) => ({
      isGlossaryOpen: true,
      glossaryInitialQuery: query,
      glossarySubjectId: subjectId || state.selectedSubjectId || '',
      glossaryInitialTab: initialTab,
    })),
  closeGlossary: () => set({ isGlossaryOpen: false }),
  openRewardGame: (sourceKey = '') =>
    set({ isRewardGameOpen: true, rewardGameSourceKey: sourceKey }),
  closeRewardGame: () => set({ isRewardGameOpen: false }),
  openCartridges: (tab = 'resilience') =>
    set({ isCartridgesOpen: true, cartridgesInitialTab: tab }),
  closeCartridges: () => set({ isCartridgesOpen: false }),
  openCoop: () => set({ isCoopOpen: true }),
  closeCoop: () => set({ isCoopOpen: false }),
  openPortfolio: (tab = 'pbl') => set({ isPortfolioOpen: true, portfolioInitialTab: tab }),
  closePortfolio: () => set({ isPortfolioOpen: false }),
  openDiary: (tab = 'schedule') => set({ isDiaryOpen: true, diaryInitialTab: tab }),
  closeDiary: () => set({ isDiaryOpen: false }),
  openAudiobook: () => set({ isAudiobookOpen: true }),
  closeAudiobook: () => set({ isAudiobookOpen: false }),
  openKeepsakesHall: () => set({ isKeepsakesHallOpen: true }),
  closeKeepsakesHall: () => set({ isKeepsakesHallOpen: false }),
  setActiveTextLens: (lens: TextLensMode) => set({ activeTextLens: lens }),

  setShowLeftPanel: (visible: boolean) => {
    writeRaw(LEFT_PANEL_PREF_KEY, visible ? 'true' : 'false');
    set({ showLeftPanel: visible });
  },

  setDeleteModeEnabled: (enabled: boolean) => {
    writeRaw(DELETE_MODE_KEY, enabled ? 'true' : 'false');
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new Event('nush_storage_change'));
      } catch {
        // Ignore dispatch errors
      }
    }
    set({ isDeleteModeEnabled: enabled });
  },

  // Quest Actions
  setPracticeModeOnly: (isPractice: boolean) => set({ isPracticeModeOnly: isPractice }),
  setQuestCompletedSummaryVisible: (visible: boolean) => set({ isQuestCompletedSummaryVisible: visible }),

  setQuest: (questId: string, steps: QuestStep[], resumeMode: QuestResumeMode = 'auto') => {
    const profileState = useProfileStore.getState();
    const profile = profileState.profile;
    const isQuestCompleted = profile.completedQuestIds.includes(questId);
    const savedRecord = profile.questProgressMap?.[questId] ?? null;

    if (resumeMode === 'restart') {
      profileState.clearQuestProgress(questId);
      const attemptTracker = useAttemptTracker.getState();
      steps.forEach((st, idx) => {
        attemptTracker.resetBlockAttempts(st.id || `step_${idx}`);
      });
    }

    const latestFlash = CrashGuard.recoverFlashBuffer();
    const matchingFlash = latestFlash && latestFlash.questId === questId ? latestFlash : null;

    const effectiveRecord =
      resumeMode === 'restart'
        ? null
        : savedRecord ||
          (matchingFlash &&
          ((matchingFlash.stepIndex ?? 0) > 0 ||
            (matchingFlash.completedBlockIds?.length ?? 0) > 0 ||
            (matchingFlash.deferredBlockIds?.length ?? 0) > 0)
            ? {
                lastStepIndex: matchingFlash.stepIndex ?? 0,
                completedBlockIds: matchingFlash.completedBlockIds ?? [],
                deferredBlockIds: matchingFlash.deferredBlockIds ?? [],
                updatedAt: matchingFlash.timestamp || Date.now(),
              }
            : null);

    const resolution = resolveQuestLaunchState({
      questId,
      totalSteps: steps.length,
      resumeMode,
      record: effectiveRecord,
      isQuestCompleted,
    });

    const restoredDrafts =
      resumeMode !== 'restart' && matchingFlash?.inputDrafts ? matchingFlash.inputDrafts : {};
    const restoredSandbox =
      resumeMode !== 'restart' && matchingFlash?.sandboxState ? matchingFlash.sandboxState : {};

    set({
      currentQuestId: questId,
      activeSteps: steps,
      currentStepIndex: resolution.stepIndex,
      inputDrafts: restoredDrafts,
      completedBlockIds: resolution.completedBlockIds,
      deferredBlockIds: resolution.deferredBlockIds,
      sandboxState: restoredSandbox,
      isSomaticBreakActive: false,
      isQuestCompletedSummaryVisible: false,
      returnFromTheoryStep: null,
      questLaunchMeta:
        resolution.wasResumed || resolution.isReviewOfCompleted
          ? {
              questId,
              wasResumed: resolution.wasResumed,
              isReviewOfCompleted: resolution.isReviewOfCompleted,
              savedStepIndex: resolution.savedStepIndex,
            }
          : null,
    });

    flushCrashBuffer({
      currentQuestId: questId,
      currentStepIndex: resolution.stepIndex,
      inputDrafts: restoredDrafts,
      completedBlockIds: resolution.completedBlockIds,
      deferredBlockIds: resolution.deferredBlockIds,
      sandboxState: restoredSandbox,
    });
  },

  dismissQuestLaunchBanner: () => set({ questLaunchMeta: null }),

  nextStep: () => {
    set((state) => {
      const nextIdx = state.currentStepIndex + 1;
      if (nextIdx >= state.activeSteps.length) return state;
      const newState = { ...state, currentStepIndex: nextIdx };
      flushCrashBuffer(newState);
      syncQuestProgressToProfile(newState);
      return newState;
    });
  },

  previousStep: () => {
    set((state) => {
      const prevIdx = Math.max(0, state.currentStepIndex - 1);
      const newState = { ...state, currentStepIndex: prevIdx };
      flushCrashBuffer(newState);
      syncQuestProgressToProfile(newState);
      return newState;
    });
  },

  goToStep: (index: number) => {
    set((state) => {
      const targetIdx = Math.min(Math.max(0, index), Math.max(0, state.activeSteps.length - 1));
      const newState = {
        ...state,
        currentStepIndex: targetIdx,
        isQuestCompletedSummaryVisible: false,
        returnFromTheoryStep: null,
      };
      flushCrashBuffer(newState);
      syncQuestProgressToProfile(newState);
      return newState;
    });
  },

  jumpToTheoryAndRemember: (theoryStepIndex: number, fromStepIndex: number) => {
    set((state) => {
      const targetIdx = Math.min(Math.max(0, theoryStepIndex), Math.max(0, state.activeSteps.length - 1));
      return {
        ...state,
        currentStepIndex: targetIdx,
        isQuestCompletedSummaryVisible: false,
        returnFromTheoryStep: fromStepIndex,
      };
    });
  },

  returnFromTheory: () => {
    set((state) => {
      if (state.returnFromTheoryStep === null) return state;
      const targetIdx = Math.min(Math.max(0, state.returnFromTheoryStep), Math.max(0, state.activeSteps.length - 1));
      return {
        ...state,
        currentStepIndex: targetIdx,
        isQuestCompletedSummaryVisible: false,
        returnFromTheoryStep: null,
      };
    });
  },

  setInputDraft: (blockId: string, value: string | number) => {
    set((state) => {
      const newDrafts = { ...state.inputDrafts, [blockId]: value };
      flushCrashBuffer({ ...state, inputDrafts: newDrafts });
      return { inputDrafts: newDrafts };
    });
  },

  markBlockCompleted: (blockId: string) => {
    set((state) => {
      const alreadyCompleted = state.completedBlockIds.includes(blockId);
      const wasDeferred = state.deferredBlockIds.includes(blockId);
      if (alreadyCompleted && !wasDeferred) return state;
      const newCompleted = alreadyCompleted
        ? state.completedBlockIds
        : [...state.completedBlockIds, blockId];
      const newDeferred = wasDeferred
        ? state.deferredBlockIds.filter((id) => id !== blockId)
        : state.deferredBlockIds;
      const newState = {
        ...state,
        completedBlockIds: newCompleted,
        deferredBlockIds: newDeferred,
      };
      flushCrashBuffer(newState);
      syncQuestProgressToProfile(newState);
      return { completedBlockIds: newCompleted, deferredBlockIds: newDeferred };
    });
  },

  deferBlock: (blockId: string) => {
    set((state) => {
      if (!blockId || state.completedBlockIds.includes(blockId)) return state;
      if (state.deferredBlockIds.includes(blockId)) return state;
      const newDeferred = [...state.deferredBlockIds, blockId];
      const newState = { ...state, deferredBlockIds: newDeferred };
      flushCrashBuffer(newState);
      syncQuestProgressToProfile(newState);
      return { deferredBlockIds: newDeferred };
    });
  },

  undeferBlock: (blockId: string) => {
    set((state) => {
      if (!state.deferredBlockIds.includes(blockId)) return state;
      const newDeferred = state.deferredBlockIds.filter((id) => id !== blockId);
      const newState = { ...state, deferredBlockIds: newDeferred };
      flushCrashBuffer(newState);
      syncQuestProgressToProfile(newState);
      return { deferredBlockIds: newDeferred };
    });
  },

  updateSandboxState: (key: string, value: any) => {
    set((state) => {
      const newSandboxState = { ...state.sandboxState, [key]: value };
      flushCrashBuffer({ ...state, sandboxState: newSandboxState });
      return { sandboxState: newSandboxState };
    });
  },

  setSomaticBreak: (isActive: boolean) => set({ isSomaticBreakActive: isActive }),

  bumpVariantNonce: () => set((state) => ({ variantNonce: state.variantNonce + 1 })),

  resetSession: () => {
    CrashGuard.clearFlashBuffer();
    set({
      currentQuestId: null,
      currentStepIndex: 0,
      activeSteps: [],
      inputDrafts: {},
      completedBlockIds: [],
      deferredBlockIds: [],
      sandboxState: {},
      isSomaticBreakActive: false,
      isQuestCompletedSummaryVisible: false,
      returnFromTheoryStep: null,
      questLaunchMeta: null,
    });
  },
}));

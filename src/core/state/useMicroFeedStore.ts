import { create } from 'zustand';
import type { BlockRoleTag } from '../contracts/campaign.contract';
import {
  CustomMicroSlide,
  MicroExportResolutionScale,
  MicroFeedCategoryId,
  MicroFeedContentSourceMode,
  MicroFeedFocusMode,
  MicroFeedGradeMode,
  MicroFeedLaunchMode,
  MicroFeedPreset,
  MicroFeedTopicOrderMode,
  MicroFrame,
} from '../contracts/microFeed.contract';
import { BUILTIN_MICRO_FEED_PRESETS } from '../pedagogy/microFeedPresets';

export const MICRO_FEED_PREFS_STORAGE_KEY = 'nush_micro_feed_prefs_v1';

export type MicroFeedCardsCount = number;

export interface MicroFeedAnalyticsTotals {
  anchorsSavedTotal: number;
  checksAttemptedTotal: number;
  checksFirstTryPassedTotal: number;
  lessonJumpsTotal: number;
  completedSessionsTotal: number;
}

export interface MicroFeedPersistedPrefs {
  launchMode: MicroFeedLaunchMode;
  cardsPerLaunchSession: MicroFeedCardsCount;
  minReentryIntervalMinutes: number;
  lastAutoLaunchedAt: number;
  gradeSelectionMode: MicroFeedGradeMode;
  manualGradeIds: string[];
  selectedSubjectCategories: string[];
  selectedRoleTags: BlockRoleTag[];
  selectedCategories: MicroFeedCategoryId[];
  selectedPackIds: string[];
  activePresetId: string;
  customPresets: MicroFeedPreset[];
  exportResolutionScale: MicroExportResolutionScale;
  focusMode: MicroFeedFocusMode;
  topicOrderMode: MicroFeedTopicOrderMode;
  contentSourceMode: MicroFeedContentSourceMode;
  selectedSubjectIdFilter: string;
  selectedChapterIdFilter: string;
  includeSandboxStubs: boolean;
  preferSystemicChains: boolean;
  showPaceTimer: boolean;
  paceSecondsPerSlide: number;
  autoAdvanceOnTimer: boolean;
  showLongPreparedTexts: boolean;
  enableAnimatedComicCards: boolean;
  enablePlayfulComicHumor: boolean;
  customSlides: CustomMicroSlide[];
  analytics: MicroFeedAnalyticsTotals;
}

export interface MicroFeedRuntimeOverrides {
  gradeIds?: string[];
  subjectCategoryFilter?: string[];
  roleTagFilter?: BlockRoleTag[];
  categoryFilter?: MicroFeedCategoryId[];
  packIdFilter?: string[];
  subjectIdFilter?: string;
  chapterIdFilter?: string;
  focusMode?: MicroFeedFocusMode;
  topicOrderMode?: MicroFeedTopicOrderMode;
  contentSourceMode?: MicroFeedContentSourceMode;
  count?: number;
  customFrames?: MicroFrame[];
  previewLabel?: string;
}

const DEFAULT_PREFS: MicroFeedPersistedPrefs = {
  launchMode: 'manual_only',
  cardsPerLaunchSession: 5,
  minReentryIntervalMinutes: 10,
  lastAutoLaunchedAt: 0,
  gradeSelectionMode: 'follow_active_door',
  manualGradeIds: ['grade_5'],
  selectedSubjectCategories: [],
  selectedRoleTags: [],
  selectedCategories: [],
  selectedPackIds: [],
  activePresetId: 'preset_balanced_mix',
  customPresets: [],
  exportResolutionScale: 'standard',
  focusMode: 'balanced',
  topicOrderMode: 'mixed_topics',
  contentSourceMode: 'all',
  selectedSubjectIdFilter: '',
  selectedChapterIdFilter: '',
  includeSandboxStubs: false,
  preferSystemicChains: true,
  showPaceTimer: true,
  paceSecondsPerSlide: 0,
  autoAdvanceOnTimer: true,
  showLongPreparedTexts: false,
  enableAnimatedComicCards: true,
  enablePlayfulComicHumor: true,
  customSlides: [],
  analytics: {
    anchorsSavedTotal: 0,
    checksAttemptedTotal: 0,
    checksFirstTryPassedTotal: 0,
    lessonJumpsTotal: 0,
    completedSessionsTotal: 0,
  },
};

function loadPersistedPrefs(): MicroFeedPersistedPrefs {
  if (typeof localStorage === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(MICRO_FEED_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    const rawCount = Number(parsed.cardsPerLaunchSession);
    const rawPace = Number(parsed.paceSecondsPerSlide);
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      cardsPerLaunchSession:
        Number.isFinite(rawCount) && rawCount >= 1
          ? Math.max(1, Math.min(50, Math.round(rawCount)))
          : DEFAULT_PREFS.cardsPerLaunchSession,
      paceSecondsPerSlide:
        Number.isFinite(rawPace) && rawPace > 0
          ? Math.max(5, Math.min(180, Math.round(rawPace)))
          : 0,
      manualGradeIds:
        Array.isArray(parsed.manualGradeIds) && parsed.manualGradeIds.length > 0
          ? parsed.manualGradeIds
          : DEFAULT_PREFS.manualGradeIds,
      selectedSubjectCategories: Array.isArray(parsed.selectedSubjectCategories)
        ? parsed.selectedSubjectCategories
        : [],
      selectedRoleTags: Array.isArray(parsed.selectedRoleTags) ? parsed.selectedRoleTags : [],
      selectedCategories: Array.isArray(parsed.selectedCategories) ? parsed.selectedCategories : [],
      selectedPackIds: Array.isArray(parsed.selectedPackIds) ? parsed.selectedPackIds : [],
      activePresetId:
        typeof parsed.activePresetId === 'string' ? parsed.activePresetId : DEFAULT_PREFS.activePresetId,
      customPresets: Array.isArray(parsed.customPresets) ? parsed.customPresets : [],
      exportResolutionScale:
        parsed.exportResolutionScale === 'compact' ||
        parsed.exportResolutionScale === 'standard' ||
        parsed.exportResolutionScale === 'hd'
          ? parsed.exportResolutionScale
          : 'standard',
      customSlides: Array.isArray(parsed.customSlides) ? parsed.customSlides : [],
      analytics: {
        ...DEFAULT_PREFS.analytics,
        ...(parsed.analytics || {}),
      },
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePersistedPrefs(prefs: MicroFeedPersistedPrefs): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(MICRO_FEED_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

function extractPrefs(state: MicroFeedState): MicroFeedPersistedPrefs {
  return {
    launchMode: state.launchMode,
    cardsPerLaunchSession: state.cardsPerLaunchSession,
    minReentryIntervalMinutes: state.minReentryIntervalMinutes,
    lastAutoLaunchedAt: state.lastAutoLaunchedAt,
    gradeSelectionMode: state.gradeSelectionMode,
    manualGradeIds: state.manualGradeIds,
    selectedSubjectCategories: state.selectedSubjectCategories,
    selectedRoleTags: state.selectedRoleTags,
    selectedCategories: state.selectedCategories,
    selectedPackIds: state.selectedPackIds,
    activePresetId: state.activePresetId,
    customPresets: state.customPresets,
    exportResolutionScale: state.exportResolutionScale,
    focusMode: state.focusMode,
    topicOrderMode: state.topicOrderMode,
    contentSourceMode: state.contentSourceMode,
    selectedSubjectIdFilter: state.selectedSubjectIdFilter,
    selectedChapterIdFilter: state.selectedChapterIdFilter,
    includeSandboxStubs: state.includeSandboxStubs,
    preferSystemicChains: state.preferSystemicChains,
    showPaceTimer: state.showPaceTimer,
    paceSecondsPerSlide: state.paceSecondsPerSlide,
    autoAdvanceOnTimer: state.autoAdvanceOnTimer,
    showLongPreparedTexts: state.showLongPreparedTexts,
    enableAnimatedComicCards: state.enableAnimatedComicCards,
    enablePlayfulComicHumor: state.enablePlayfulComicHumor,
    customSlides: state.customSlides,
    analytics: state.analytics,
  };
}

export interface MicroFeedState extends MicroFeedPersistedPrefs {
  // Runtime Session State (not persisted)
  isFeedOpen: boolean;
  isSettingsOpen: boolean;
  settingsInitialTab: 'settings' | 'custom_slides';
  isLoadingDeck: boolean;
  deckError: string | null;
  activeFrames: MicroFrame[];
  currentIndex: number;
  sessionRoundCount: number;
  activeOverrides: MicroFeedRuntimeOverrides | null;
  sessionAnchorsSaved: number;
  sessionChecksPassed: number;
  sessionLessonJumps: number;
  sessionSeenFrameIds: string[];

  // Preference Actions
  setLaunchMode: (mode: MicroFeedLaunchMode) => void;
  setCardsPerLaunchSession: (count: MicroFeedCardsCount) => void;
  setMinReentryIntervalMinutes: (minutes: number) => void;
  markAutoLaunchedNow: (nowMs?: number) => void;
  setGradeSelectionMode: (mode: MicroFeedGradeMode) => void;
  toggleManualGradeId: (gradeId: string) => void;
  setManualGradeIds: (gradeIds: string[]) => void;
  toggleSubjectCategory: (category: string) => void;
  toggleRoleTag: (role: BlockRoleTag) => void;
  setSelectedRoleTags: (roles: BlockRoleTag[]) => void;
  toggleCategory: (category: MicroFeedCategoryId) => void;
  setSelectedCategories: (categories: MicroFeedCategoryId[]) => void;
  togglePackId: (packId: string) => void;
  setSelectedPackIds: (packIds: string[]) => void;
  applyPreset: (presetId: string) => void;
  saveCurrentAsPreset: (name: string, description?: string) => MicroFeedPreset;
  deleteCustomPreset: (presetId: string) => void;
  setExportResolutionScale: (scale: MicroExportResolutionScale) => void;
  setFocusMode: (mode: MicroFeedFocusMode) => void;
  setTopicOrderMode: (mode: MicroFeedTopicOrderMode) => void;
  setContentSourceMode: (mode: MicroFeedContentSourceMode) => void;
  setTopicFilter: (subjectId: string, chapterId: string) => void;
  setIncludeSandboxStubs: (include: boolean) => void;
  setPreferSystemicChains: (prefer: boolean) => void;
  setShowPaceTimer: (show: boolean) => void;
  setPaceSecondsPerSlide: (seconds: number) => void;
  setAutoAdvanceOnTimer: (autoAdvance: boolean) => void;
  setShowLongPreparedTexts: (show: boolean) => void;
  setEnableAnimatedComicCards: (enable: boolean) => void;
  setEnablePlayfulComicHumor: (enable: boolean) => void;

  // Custom Slides Actions
  addCustomSlide: (
    slide: Omit<CustomMicroSlide, 'id' | 'createdAt' | 'updatedAt'>
  ) => CustomMicroSlide;
  updateCustomSlide: (id: string, patch: Partial<CustomMicroSlide>) => void;
  deleteCustomSlide: (id: string) => void;

  // Session Actions
  requestOpenFeed: (overrides?: MicroFeedRuntimeOverrides) => void;
  closeFeed: () => void;
  setSettingsOpen: (open: boolean, tab?: 'settings' | 'custom_slides') => void;
  setLoadingDeck: (loading: boolean, error?: string | null) => void;
  setActiveFrames: (frames: MicroFrame[], append?: boolean) => void;
  setCurrentIndex: (index: number) => void;
  markFrameSeenInSession: (frameId: string) => void;
  recordAnchorSavedMetric: () => void;
  recordCheckOutcomeMetric: (firstTryPassed: boolean) => void;
  recordLessonJumpMetric: () => void;
  recordSessionCompletedMetric: () => void;
  resetPrefs: () => void;
}

const initialPrefs = loadPersistedPrefs();

export const useMicroFeedStore = create<MicroFeedState>((set, get) => ({
  ...initialPrefs,

  isFeedOpen: false,
  isSettingsOpen: false,
  settingsInitialTab: 'settings',
  isLoadingDeck: false,
  deckError: null,
  activeFrames: [],
  currentIndex: 0,
  sessionRoundCount: 1,
  activeOverrides: null,
  sessionAnchorsSaved: 0,
  sessionChecksPassed: 0,
  sessionLessonJumps: 0,
  sessionSeenFrameIds: [],

  setLaunchMode: (launchMode) => {
    set({ launchMode });
    savePersistedPrefs(extractPrefs(get()));
  },

  setCardsPerLaunchSession: (cardsPerLaunchSession) => {
    const safeCount = Number.isFinite(cardsPerLaunchSession)
      ? Math.max(1, Math.min(50, Math.round(cardsPerLaunchSession)))
      : DEFAULT_PREFS.cardsPerLaunchSession;
    set({ cardsPerLaunchSession: safeCount });
    savePersistedPrefs(extractPrefs(get()));
  },

  setMinReentryIntervalMinutes: (minReentryIntervalMinutes) => {
    set({
      minReentryIntervalMinutes: Math.max(0, Math.min(240, Math.round(minReentryIntervalMinutes))),
    });
    savePersistedPrefs(extractPrefs(get()));
  },

  markAutoLaunchedNow: (nowMs = Date.now()) => {
    set({ lastAutoLaunchedAt: nowMs });
    savePersistedPrefs(extractPrefs(get()));
  },

  setGradeSelectionMode: (gradeSelectionMode) => {
    set({ gradeSelectionMode });
    savePersistedPrefs(extractPrefs(get()));
  },

  toggleManualGradeId: (gradeId) => {
    const current = get().manualGradeIds;
    const exists = current.includes(gradeId);
    const next = exists
      ? current.length > 1
        ? current.filter((id) => id !== gradeId)
        : current
      : [...current, gradeId];
    set({ manualGradeIds: next });
    savePersistedPrefs(extractPrefs(get()));
  },

  setManualGradeIds: (gradeIds) => {
    set({ manualGradeIds: gradeIds.length > 0 ? gradeIds : ['grade_5'] });
    savePersistedPrefs(extractPrefs(get()));
  },

  toggleSubjectCategory: (category) => {
    const cur = get().selectedSubjectCategories;
    const next = cur.includes(category) ? cur.filter((c) => c !== category) : [...cur, category];
    set({ selectedSubjectCategories: next });
    savePersistedPrefs(extractPrefs(get()));
  },

  toggleRoleTag: (role) => {
    const cur = get().selectedRoleTags;
    const next = cur.includes(role) ? cur.filter((r) => r !== role) : [...cur, role];
    set({ selectedRoleTags: next });
    savePersistedPrefs(extractPrefs(get()));
  },

  setSelectedRoleTags: (selectedRoleTags) => {
    set({ selectedRoleTags, activePresetId: '' });
    savePersistedPrefs(extractPrefs(get()));
  },

  toggleCategory: (category) => {
    const cur = get().selectedCategories;
    const next = cur.includes(category) ? cur.filter((c) => c !== category) : [...cur, category];
    set({ selectedCategories: next, activePresetId: '' });
    savePersistedPrefs(extractPrefs(get()));
  },

  setSelectedCategories: (selectedCategories) => {
    set({ selectedCategories, activePresetId: '' });
    savePersistedPrefs(extractPrefs(get()));
  },

  togglePackId: (packId) => {
    const cur = get().selectedPackIds;
    const next = cur.includes(packId) ? cur.filter((id) => id !== packId) : [...cur, packId];
    set({ selectedPackIds: next });
    savePersistedPrefs(extractPrefs(get()));
  },

  setSelectedPackIds: (selectedPackIds) => {
    set({ selectedPackIds });
    savePersistedPrefs(extractPrefs(get()));
  },

  applyPreset: (presetId) => {
    const allPresets = [...BUILTIN_MICRO_FEED_PRESETS, ...get().customPresets];
    const target = allPresets.find((p) => p.id === presetId);
    if (!target) return;
    set({
      activePresetId: target.id,
      focusMode: target.config.focusMode,
      topicOrderMode: target.config.topicOrderMode,
      contentSourceMode: target.config.contentSourceMode,
      selectedRoleTags: [...target.config.selectedRoleTags],
      selectedCategories: [...target.config.selectedCategories],
      cardsPerLaunchSession: target.config.cardsPerLaunchSession,
      includeSandboxStubs: target.config.includeSandboxStubs,
      showPaceTimer: target.config.showPaceTimer,
      paceSecondsPerSlide: target.config.paceSecondsPerSlide,
      ...(target.config.exportResolutionScale
        ? { exportResolutionScale: target.config.exportResolutionScale }
        : {}),
      ...(typeof target.config.showLongPreparedTexts === 'boolean'
        ? { showLongPreparedTexts: target.config.showLongPreparedTexts }
        : {}),
      ...(typeof target.config.enableAnimatedComicCards === 'boolean'
        ? { enableAnimatedComicCards: target.config.enableAnimatedComicCards }
        : {}),
    });
    savePersistedPrefs(extractPrefs(get()));
  },

  saveCurrentAsPreset: (name, description) => {
    const state = get();
    const now = Date.now();
    const cleanName = name.trim() || `Преcет ${state.customPresets.length + 1}`;
    const created: MicroFeedPreset = {
      id: `preset_user_${now}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      description: description?.trim() || undefined,
      isBuiltIn: false,
      createdAt: now,
      config: {
        focusMode: state.focusMode,
        topicOrderMode: state.topicOrderMode,
        contentSourceMode: state.contentSourceMode,
        selectedRoleTags: [...state.selectedRoleTags],
        selectedCategories: [...state.selectedCategories],
        cardsPerLaunchSession: state.cardsPerLaunchSession,
        includeSandboxStubs: state.includeSandboxStubs,
        showPaceTimer: state.showPaceTimer,
        paceSecondsPerSlide: state.paceSecondsPerSlide,
        exportResolutionScale: state.exportResolutionScale,
        showLongPreparedTexts: state.showLongPreparedTexts,
        enableAnimatedComicCards: state.enableAnimatedComicCards,
      },
    };
    set((s) => ({
      customPresets: [created, ...s.customPresets],
      activePresetId: created.id,
    }));
    savePersistedPrefs(extractPrefs(get()));
    return created;
  },

  deleteCustomPreset: (presetId) => {
    set((s) => ({
      customPresets: s.customPresets.filter((p) => p.id !== presetId),
      activePresetId: s.activePresetId === presetId ? 'preset_balanced_mix' : s.activePresetId,
    }));
    savePersistedPrefs(extractPrefs(get()));
  },

  setExportResolutionScale: (exportResolutionScale) => {
    set({ exportResolutionScale });
    savePersistedPrefs(extractPrefs(get()));
  },

  setFocusMode: (focusMode) => {
    set({ focusMode, activePresetId: '' });
    savePersistedPrefs(extractPrefs(get()));
  },

  setTopicOrderMode: (topicOrderMode) => {
    set({ topicOrderMode });
    savePersistedPrefs(extractPrefs(get()));
  },

  setContentSourceMode: (contentSourceMode) => {
    set({ contentSourceMode });
    savePersistedPrefs(extractPrefs(get()));
  },

  setTopicFilter: (selectedSubjectIdFilter, selectedChapterIdFilter) => {
    set({ selectedSubjectIdFilter, selectedChapterIdFilter });
    savePersistedPrefs(extractPrefs(get()));
  },

  setIncludeSandboxStubs: (includeSandboxStubs) => {
    set({ includeSandboxStubs });
    savePersistedPrefs(extractPrefs(get()));
  },

  setPreferSystemicChains: (preferSystemicChains) => {
    set({ preferSystemicChains });
    savePersistedPrefs(extractPrefs(get()));
  },

  setShowPaceTimer: (showPaceTimer) => {
    set({ showPaceTimer });
    savePersistedPrefs(extractPrefs(get()));
  },

  setPaceSecondsPerSlide: (seconds) => {
    const safeSec =
      !Number.isFinite(seconds) || seconds <= 0
        ? 0
        : Math.max(5, Math.min(180, Math.round(seconds)));
    set({ paceSecondsPerSlide: safeSec });
    savePersistedPrefs(extractPrefs(get()));
  },

  setAutoAdvanceOnTimer: (autoAdvanceOnTimer) => {
    set({ autoAdvanceOnTimer });
    savePersistedPrefs(extractPrefs(get()));
  },

  setShowLongPreparedTexts: (showLongPreparedTexts) => {
    set({ showLongPreparedTexts });
    savePersistedPrefs(extractPrefs(get()));
  },

  setEnableAnimatedComicCards: (enableAnimatedComicCards) => {
    set({ enableAnimatedComicCards });
    savePersistedPrefs(extractPrefs(get()));
  },

  setEnablePlayfulComicHumor: (enablePlayfulComicHumor) => {
    set({ enablePlayfulComicHumor });
    savePersistedPrefs(extractPrefs(get()));
  },

  addCustomSlide: (slideInput) => {
    const now = Date.now();
    const created: CustomMicroSlide = {
      ...slideInput,
      id: `cs_${now}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => ({ customSlides: [created, ...s.customSlides] }));
    savePersistedPrefs(extractPrefs(get()));
    return created;
  },

  updateCustomSlide: (id, patch) => {
    set((s) => ({
      customSlides: s.customSlides.map((item) =>
        item.id === id ? { ...item, ...patch, updatedAt: Date.now() } : item
      ),
    }));
    savePersistedPrefs(extractPrefs(get()));
  },

  deleteCustomSlide: (id) => {
    set((s) => ({
      customSlides: s.customSlides.filter((item) => item.id !== id),
    }));
    savePersistedPrefs(extractPrefs(get()));
  },

  requestOpenFeed: (overrides) => {
    set({
      isFeedOpen: true,
      isSettingsOpen: false,
      activeOverrides: overrides || null,
      activeFrames: overrides?.customFrames ? overrides.customFrames : [],
      currentIndex: 0,
      sessionRoundCount: 1,
      sessionAnchorsSaved: 0,
      sessionChecksPassed: 0,
      sessionLessonJumps: 0,
      sessionSeenFrameIds: [],
      deckError: null,
    });
  },

  closeFeed: () => {
    set({
      isFeedOpen: false,
      isLoadingDeck: false,
      activeOverrides: null,
    });
  },

  setSettingsOpen: (isSettingsOpen, tab) =>
    set((s) => ({
      isSettingsOpen,
      settingsInitialTab: tab ?? (isSettingsOpen ? s.settingsInitialTab : 'settings'),
    })),

  setLoadingDeck: (isLoadingDeck, error = null) => set({ isLoadingDeck, deckError: error }),

  setActiveFrames: (frames, append = false) =>
    set((s) => ({
      activeFrames: append ? [...s.activeFrames, ...frames] : frames,
      sessionRoundCount: append ? s.sessionRoundCount + 1 : 1,
      isLoadingDeck: false,
      deckError: null,
    })),

  setCurrentIndex: (currentIndex) => set({ currentIndex }),

  markFrameSeenInSession: (frameId) =>
    set((s) =>
      s.sessionSeenFrameIds.includes(frameId)
        ? s
        : { sessionSeenFrameIds: [...s.sessionSeenFrameIds, frameId] }
    ),

  recordAnchorSavedMetric: () => {
    set((s) => ({
      sessionAnchorsSaved: s.sessionAnchorsSaved + 1,
      analytics: {
        ...s.analytics,
        anchorsSavedTotal: s.analytics.anchorsSavedTotal + 1,
      },
    }));
    savePersistedPrefs(extractPrefs(get()));
  },

  recordCheckOutcomeMetric: (firstTryPassed) => {
    set((s) => ({
      sessionChecksPassed: s.sessionChecksPassed + (firstTryPassed ? 1 : 0),
      analytics: {
        ...s.analytics,
        checksAttemptedTotal: s.analytics.checksAttemptedTotal + 1,
        checksFirstTryPassedTotal:
          s.analytics.checksFirstTryPassedTotal + (firstTryPassed ? 1 : 0),
      },
    }));
    savePersistedPrefs(extractPrefs(get()));
  },

  recordLessonJumpMetric: () => {
    set((s) => ({
      sessionLessonJumps: s.sessionLessonJumps + 1,
      analytics: {
        ...s.analytics,
        lessonJumpsTotal: s.analytics.lessonJumpsTotal + 1,
      },
    }));
    savePersistedPrefs(extractPrefs(get()));
  },

  recordSessionCompletedMetric: () => {
    set((s) => ({
      analytics: {
        ...s.analytics,
        completedSessionsTotal: s.analytics.completedSessionsTotal + 1,
      },
    }));
    savePersistedPrefs(extractPrefs(get()));
  },

  resetPrefs: () => {
    set({ ...DEFAULT_PREFS });
    savePersistedPrefs(DEFAULT_PREFS);
  },
}));

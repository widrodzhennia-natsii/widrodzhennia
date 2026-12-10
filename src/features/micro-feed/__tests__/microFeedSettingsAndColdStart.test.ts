import { beforeEach, describe, expect, it } from 'vitest';
import {
  MICRO_FEED_PREFS_STORAGE_KEY,
  useMicroFeedStore,
} from '../../../core/state/useMicroFeedStore';

describe('useMicroFeedStore: launch modes, manual grades & local analytics', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(MICRO_FEED_PREFS_STORAGE_KEY);
    }
    useMicroFeedStore.getState().resetPrefs();
  });

  it('starts in manual_only launch mode with follow_active_door and default 5 cards', () => {
    const st = useMicroFeedStore.getState();
    expect(st.launchMode).toBe('manual_only');
    expect(st.cardsPerLaunchSession).toBe(5);
    expect(st.gradeSelectionMode).toBe('follow_active_door');
    expect(st.manualGradeIds).toEqual(['grade_5']);
  });

  it('switches to auto_on_app_launch, allows manual multi-grade selection without stats, and persists to localStorage', () => {
    const store = useMicroFeedStore.getState();
    store.setLaunchMode('auto_on_app_launch');
    store.setCardsPerLaunchSession(7);
    store.setGradeSelectionMode('manual');
    store.toggleManualGradeId('grade_8');
    store.toggleManualGradeId('grade_10');

    const updated = useMicroFeedStore.getState();
    expect(updated.launchMode).toBe('auto_on_app_launch');
    expect(updated.cardsPerLaunchSession).toBe(7);
    expect(updated.gradeSelectionMode).toBe('manual');
    expect(updated.manualGradeIds).toEqual(['grade_5', 'grade_8', 'grade_10']);

    if (typeof localStorage !== 'undefined') {
      const saved = JSON.parse(localStorage.getItem(MICRO_FEED_PREFS_STORAGE_KEY) || '{}');
      expect(saved.launchMode).toBe('auto_on_app_launch');
      expect(saved.cardsPerLaunchSession).toBe(7);
      expect(saved.manualGradeIds).toContain('grade_8');
    }
  });

  it('never leaves manualGradeIds empty when toggling off the last selected grade', () => {
    const store = useMicroFeedStore.getState();
    store.toggleManualGradeId('grade_5');
    expect(useMicroFeedStore.getState().manualGradeIds).toEqual(['grade_5']);
  });

  it('tracks session and lifetime metrics (anchors saved, first-try accuracy, lesson jumps)', () => {
    const store = useMicroFeedStore.getState();
    store.requestOpenFeed({ gradeIds: ['grade_6'] });
    expect(useMicroFeedStore.getState().isFeedOpen).toBe(true);

    store.recordAnchorSavedMetric();
    store.recordCheckOutcomeMetric(true);
    store.recordCheckOutcomeMetric(false);
    store.recordLessonJumpMetric();
    store.recordSessionCompletedMetric();

    const after = useMicroFeedStore.getState();
    expect(after.analytics.anchorsSavedTotal).toBe(1);
    expect(after.analytics.checksAttemptedTotal).toBe(2);
    expect(after.analytics.checksFirstTryPassedTotal).toBe(1);
    expect(after.analytics.lessonJumpsTotal).toBe(1);
    expect(after.analytics.completedSessionsTotal).toBe(1);

    after.closeFeed();
    expect(useMicroFeedStore.getState().isFeedOpen).toBe(false);
  });

  it('manages topicOrderMode, contentSourceMode, sandbox stub filtering, and customSlides CRUD', () => {
    const store = useMicroFeedStore.getState();
    expect(store.topicOrderMode).toBe('mixed_topics');
    expect(store.contentSourceMode).toBe('all');
    expect(store.includeSandboxStubs).toBe(false);

    store.setTopicOrderMode('selected_topic');
    store.setTopicFilter('grade_5_ukrainian', 'uk_prefixes_5');
    store.setContentSourceMode('custom_and_seeds');
    store.setIncludeSandboxStubs(true);

    const created = store.addCustomSlide({
      gradeId: 'grade_5',
      title: 'Мій слайд про птаха',
      associativeHook: 'КаФе ПТаХ',
      explanation: 'Правило С- і З-',
      illustrationKind: 'bird_cafe',
      estimatedSec: 20,
    });

    let st = useMicroFeedStore.getState();
    expect(st.topicOrderMode).toBe('selected_topic');
    expect(st.selectedChapterIdFilter).toBe('uk_prefixes_5');
    expect(st.autoAdvanceOnTimer).toBe(true);
    store.setAutoAdvanceOnTimer(false);
    expect(useMicroFeedStore.getState().autoAdvanceOnTimer).toBe(false);
    expect(st.customSlides.length).toBe(1);
    expect(st.customSlides[0].id).toBe(created.id);

    store.updateCustomSlide(created.id, { title: 'Оновлений слайд' });
    expect(useMicroFeedStore.getState().customSlides[0].title).toBe('Оновлений слайд');

    store.deleteCustomSlide(created.id);
    st = useMicroFeedStore.getState();
    expect(st.customSlides.length).toBe(0);
  });

  it('supports extended slide counts up to 50 and configurable slide pace duration (auto or 5-180s)', () => {
    const store = useMicroFeedStore.getState();
    expect(store.paceSecondsPerSlide).toBe(0);

    store.setCardsPerLaunchSession(25);
    expect(useMicroFeedStore.getState().cardsPerLaunchSession).toBe(25);

    store.setCardsPerLaunchSession(120);
    expect(useMicroFeedStore.getState().cardsPerLaunchSession).toBe(50);

    store.setPaceSecondsPerSlide(90);
    expect(useMicroFeedStore.getState().paceSecondsPerSlide).toBe(90);

    store.setPaceSecondsPerSlide(300);
    expect(useMicroFeedStore.getState().paceSecondsPerSlide).toBe(180);

    store.setPaceSecondsPerSlide(0);
    expect(useMicroFeedStore.getState().paceSecondsPerSlide).toBe(0);
  });

  it('toggles and persists showLongPreparedTexts, enableAnimatedComicCards, and enablePlayfulComicHumor', () => {
    const store = useMicroFeedStore.getState();
    expect(store.showLongPreparedTexts).toBe(false);
    expect(store.enableAnimatedComicCards).toBe(true);
    expect(store.enablePlayfulComicHumor).toBe(true);

    store.setShowLongPreparedTexts(true);
    store.setEnablePlayfulComicHumor(false);
    store.setEnableAnimatedComicCards(false);

    const updated = useMicroFeedStore.getState();
    expect(updated.showLongPreparedTexts).toBe(true);
    expect(updated.enablePlayfulComicHumor).toBe(false);
    expect(updated.enableAnimatedComicCards).toBe(false);
  });
});

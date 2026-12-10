import React, { useEffect, useRef } from 'react';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { useSessionStore } from '../../core/state/useSessionStore';
import { prewarmMicroFeedDeck, scheduleMicroFeedIdlePrefetch } from './microFeedPreloader';

/**
 * Priority startup & prefetch gate:
 * - Selecting a class on Doors NEVER pops up a prompt.
 * - If user enabled `launchMode === 'auto_on_app_launch'`, immediately prewarms chunk + deck
 *   and launches the feed on app entry without artificial delay.
 * - In manual mode, schedules quiet idle prefetch of the Micro-Feed chunk & due queue.
 */
export const MicroFeedLaunchGate: React.FC = () => {
  const {
    launchMode,
    minReentryIntervalMinutes,
    lastAutoLaunchedAt,
    gradeSelectionMode,
    manualGradeIds,
    selectedSubjectCategories,
    focusMode,
    topicOrderMode,
    contentSourceMode,
    selectedSubjectIdFilter,
    selectedChapterIdFilter,
    includeSandboxStubs,
    customSlides,
    cardsPerLaunchSession,
    preferSystemicChains,
    showLongPreparedTexts,
    enableAnimatedComicCards,
    enablePlayfulComicHumor,
    isFeedOpen,
    markAutoLaunchedNow,
    requestOpenFeed,
  } = useMicroFeedStore();

  const selectedGradeId = useSessionStore((s) => s.selectedGradeId);
  const activeView = useSessionStore((s) => s.activeView);
  const attemptedMountRef = useRef(false);

  useEffect(() => {
    if (attemptedMountRef.current) return;
    attemptedMountRef.current = true;

    const targetGrades =
      gradeSelectionMode === 'manual' && manualGradeIds.length > 0
        ? manualGradeIds
        : [selectedGradeId || 'grade_5'];

    if (launchMode !== 'auto_on_app_launch' || isFeedOpen || activeView === 'author_studio') {
      scheduleMicroFeedIdlePrefetch(targetGrades[0] || 'grade_5');
      return;
    }

    if (!targetGrades.length) return;

    const now = Date.now();
    const minGapMs = Math.max(0, minReentryIntervalMinutes) * 60 * 1000;
    if (lastAutoLaunchedAt > 0 && now - lastAutoLaunchedAt < minGapMs) {
      scheduleMicroFeedIdlePrefetch(targetGrades[0] || 'grade_5');
      return;
    }

    const resolvedSubjectFilter =
      topicOrderMode === 'selected_topic' && selectedSubjectIdFilter
        ? selectedSubjectIdFilter
        : undefined;
    const resolvedChapterFilter =
      topicOrderMode === 'selected_topic' && selectedChapterIdFilter
        ? selectedChapterIdFilter
        : undefined;

    void prewarmMicroFeedDeck({
      targetGradeIds: targetGrades,
      subjectCategoryFilter: selectedSubjectCategories,
      subjectIdFilter: resolvedSubjectFilter,
      chapterIdFilter: resolvedChapterFilter,
      focusMode,
      topicOrderMode,
      contentSourceMode,
      includeSandboxStubs,
      customSlides,
      count: cardsPerLaunchSession,
      preferSystemicChains,
      variantNonce: 0,
      showLongPreparedTexts,
      enableAnimatedComicCards,
      enablePlayfulComicHumor,
    });

    markAutoLaunchedNow(now);
    requestOpenFeed({
      gradeIds: targetGrades,
      previewLabel: 'Автозапуск при вході',
    });
  }, []);

  return null;
};

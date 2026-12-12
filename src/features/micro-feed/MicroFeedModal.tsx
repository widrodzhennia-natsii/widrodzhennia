import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { MicroFrame, MicroRecordedAction } from '../../core/contracts/microFeed.contract';
import { FsrsRating } from '../../core/storage/db';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useComfortStore } from '../../core/state/useComfortStore';
import { useSettingsStore } from '../../core/state/useSettingsStore';
import { systemSpeechService } from '../../core/audio/systemSpeechService';
import { acquireRootInert } from '../../core/utils/modalInertManager';
import { useNotebookStore } from '../notebook/useNotebookStore';
import { buildMicroFeedDeck } from '../../core/pedagogy/microFeedDeckBuilder';
import { BUILTIN_MICRO_FEED_PRESETS } from '../../core/pedagogy/microFeedPresets';
import { extractMicroFramesFromChapter } from '../../core/pedagogy/microFeedExtractor';
import { consumePrewarmedMicroFeedDeck } from './microFeedPreloader';
import { ContentLoaderService } from '../../services/contentLoaderService';
import {
  jumpFromMicroFrameToLesson,
  logMicroFeedDiarySummary,
  recordMicroFeedFrameOutcome,
  recordMicroFeedInteractiveAttempt,
  saveMicroFeedFsrsReview,
} from '../../core/pedagogy/microFeedService';
import {
  resolveDisplayChapterTitle,
  resolveDisplayGradeLabel,
  resolveDisplaySubjectTitle,
} from '../../core/pedagogy/microFeedDisplayLabels';
import { MicroFeedSlideCard } from './MicroFeedSlideCard';
import { MicroFeedRoundSummary } from './MicroFeedRoundSummary';
import { ExportScopeMode, MicroFeedExportModal } from './MicroFeedExportModal';
import {
  clampSlideIndex,
  ProgrammaticScrollGuard,
  resolveSlideIndexFromScroll,
  resolveSnapSettleIndex,
  shouldDeferScrollSync,
} from './microFeedScrollUtils';

export const MicroFeedModal: React.FC = () => {
  const {
    isFeedOpen,
    isLoadingDeck,
    deckError,
    activeFrames,
    currentIndex,
    activeOverrides,
    gradeSelectionMode,
    manualGradeIds,
    selectedSubjectCategories,
    selectedRoleTags,
    selectedCategories,
    selectedPackIds,
    activePresetId,
    customPresets,
    focusMode,
    topicOrderMode,
    contentSourceMode,
    selectedSubjectIdFilter,
    selectedChapterIdFilter,
    includeSandboxStubs,
    customSlides,
    cardsPerLaunchSession,
    preferSystemicChains,
    showPaceTimer,
    paceSecondsPerSlide,
    showLongPreparedTexts,
    enableAnimatedComicCards,
    enablePlayfulComicHumor,
    sessionAnchorsSaved,
    sessionChecksPassed,
    sessionLessonJumps,
    sessionSeenFrameIds,
    applyPreset,
    closeFeed,
    setSettingsOpen,
    setLoadingDeck,
    setActiveFrames,
    setCurrentIndex,
    markFrameSeenInSession,
    recordAnchorSavedMetric,
    recordCheckOutcomeMetric,
    recordLessonJumpMetric,
    recordSessionCompletedMetric,
  } = useMicroFeedStore();

  const selectedGradeId = useSessionStore((s) => s.selectedGradeId);
  const comfortPresetActive = useComfortStore((s) => s.comfortPresetActive);
  const calmMode = useComfortStore((s) => s.calmMode);
  const reduceMotion = comfortPresetActive || calmMode;
  const volume = useSettingsStore((s) => s.volume);
  const addNotebookNote = useNotebookStore((s) => s.addNote);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const frameShownAtRef = useRef<number>(Date.now());
  const programmaticGuardRef = useRef<ProgrammaticScrollGuard | null>(null);
  const programmaticTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const isTouchingRef = useRef<boolean>(false);
  const dragStartIndexRef = useRef<number | null>(null);
  const currentIndexRef = useRef<number>(currentIndex);
  currentIndexRef.current = currentIndex;
  const [variantNonce, setVariantNonce] = useState(0);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [ratedById, setRatedById] = useState<Record<string, FsrsRating>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [exportTargetFrame, setExportTargetFrame] = useState<MicroFrame | null>(null);
  const [exportInitialScope, setExportInitialScope] = useState<ExportScopeMode>('single');
  const [isRecordingActions, setIsRecordingActions] = useState(true);
  const [recordedActionsByFrameId, setRecordedActionsByFrameId] = useState<
    Record<string, MicroRecordedAction[]>
  >({});

  const targetGrades = activeOverrides?.gradeIds?.length
    ? activeOverrides.gradeIds
    : gradeSelectionMode === 'manual' && manualGradeIds.length > 0
    ? manualGradeIds
    : [selectedGradeId || 'grade_5'];

  // Load real deck whenever modal opens without customFrames
  useEffect(() => {
    if (!isFeedOpen) return;
    if (activeOverrides?.customFrames && activeOverrides.customFrames.length > 0) return;

    let cancelled = false;
    setRecordedActionsByFrameId({});
    setLoadingDeck(true, null);

    const resolvedSubjectFilter =
      activeOverrides?.subjectIdFilter ??
      (topicOrderMode === 'selected_topic' && selectedSubjectIdFilter
        ? selectedSubjectIdFilter
        : undefined);
    const resolvedChapterFilter =
      activeOverrides?.chapterIdFilter ??
      (topicOrderMode === 'selected_topic' && selectedChapterIdFilter
        ? selectedChapterIdFilter
        : undefined);

    const deckOptions = {
      targetGradeIds: targetGrades,
      subjectCategoryFilter: activeOverrides?.subjectCategoryFilter ?? selectedSubjectCategories,
      subjectIdFilter: resolvedSubjectFilter,
      chapterIdFilter: resolvedChapterFilter,
      roleTagFilter: activeOverrides?.roleTagFilter ?? selectedRoleTags,
      categoryFilter: activeOverrides?.categoryFilter ?? selectedCategories,
      packIdFilter: activeOverrides?.packIdFilter ?? selectedPackIds,
      focusMode: activeOverrides?.focusMode ?? focusMode,
      topicOrderMode: activeOverrides?.topicOrderMode ?? topicOrderMode,
      contentSourceMode: activeOverrides?.contentSourceMode ?? contentSourceMode,
      includeSandboxStubs,
      customSlides,
      count: activeOverrides?.count ?? cardsPerLaunchSession,
      preferSystemicChains,
      variantNonce,
      showLongPreparedTexts,
      enableAnimatedComicCards,
      enablePlayfulComicHumor,
    };

    const deckPromise = consumePrewarmedMicroFeedDeck(deckOptions) || buildMicroFeedDeck(deckOptions);
    deckPromise
      .then((frames) => {
        if (!cancelled) {
          setActiveFrames(frames, false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadingDeck(false, 'Не вдалося зібрати картки. Спробуйте ще раз.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isFeedOpen, activePresetId]);

  const totalSlides = activeFrames.length + (activeFrames.length > 0 ? 1 : 0);

  // Track viewed frames and reaction start timestamps
  useEffect(() => {
    if (!isFeedOpen || activeFrames.length === 0) return;
    frameShownAtRef.current = Date.now();
    const frame = activeFrames[currentIndex];
    if (frame) {
      markFrameSeenInSession(frame.id);
      void recordMicroFeedFrameOutcome(frame, 'viewed');
    } else if (currentIndex === activeFrames.length) {
      recordSessionCompletedMetric();
    }
  }, [isFeedOpen, currentIndex, activeFrames.length]);

  const getSlideTop = (el: HTMLDivElement, idx: number): number => {
    const slot = el.querySelector<HTMLElement>(`[data-slide-index="${idx}"]`);
    return slot ? slot.offsetTop : idx * el.clientHeight;
  };

  const clearScrollTimers = () => {
    if (programmaticTimerRef.current !== null) {
      window.clearTimeout(programmaticTimerRef.current);
      programmaticTimerRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  };

  const scrollToSlide = (idx: number, instantOverride = false) => {
    const clamped = clampSlideIndex(idx, totalSlides);
    const el = scrollerRef.current;
    clearScrollTimers();
    dragStartIndexRef.current = null;

    setCurrentIndex(clamped);

    if (el && el.clientHeight > 0) {
      const targetTop = getSlideTop(el, clamped);
      const instant = instantOverride || reduceMotion;
      const durationGuardMs = instant ? 80 : 620;
      programmaticGuardRef.current = {
        targetIndex: clamped,
        targetTop,
        untilMs: Date.now() + durationGuardMs,
      };
      // Suspend native snap momentarily during smooth programmatic scroll so
      // snap-mandatory does not fight or cancel the animation mid-transition.
      el.style.scrollSnapType = 'none';
      el.scrollTo({
        top: targetTop,
        behavior: instant ? 'auto' : 'smooth',
      });

      programmaticTimerRef.current = window.setTimeout(() => {
        programmaticTimerRef.current = null;
        const scroller = scrollerRef.current;
        if (!scroller) return;
        const exactTop = getSlideTop(scroller, clamped);
        if (Math.abs(scroller.scrollTop - exactTop) > 3) {
          scroller.scrollTo({ top: exactTop, behavior: 'auto' });
        }
        scroller.style.scrollSnapType = '';
        programmaticGuardRef.current = null;
      }, durationGuardMs);
    }
  };

  const settleManualScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientHeight <= 0 || isTouchingRef.current || programmaticGuardRef.current) return;
    const targetIdx = resolveSnapSettleIndex({
      scrollTop: el.scrollTop,
      clientHeight: el.clientHeight,
      totalSlides,
      dragStartIndex: dragStartIndexRef.current,
    });
    dragStartIndexRef.current = null;
    const targetTop = getSlideTop(el, targetIdx);
    if (targetIdx !== currentIndexRef.current) {
      setCurrentIndex(targetIdx);
    }
    if (Math.abs(el.scrollTop - targetTop) > 3) {
      scrollToSlide(targetIdx);
    }
  };

  const scheduleSettleCheck = (delayMs = 140) => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      settleManualScroll();
    }, delayMs);
  };

  const handleClose = () => {
    clearScrollTimers();
    programmaticGuardRef.current = null;
    systemSpeechService.stop();
    void logMicroFeedDiarySummary({
      gradeLabel: resolveDisplayGradeLabel(targetGrades[0], activeFrames[0]?.gradeLabel),
      seenCount: sessionSeenFrameIds.length,
      anchorsSaved: sessionAnchorsSaved,
      lessonJumps: sessionLessonJumps,
    });
    closeFeed();
  };

  useEffect(() => {
    if (!isFeedOpen) return;
    return acquireRootInert();
  }, [isFeedOpen]);

  useEffect(() => {
    if (!isFeedOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (exportTargetFrame) return;
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        scrollToSlide(currentIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToSlide(currentIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      systemSpeechService.stop();
    };
  }, [isFeedOpen, currentIndex, totalSlides, reduceMotion, exportTargetFrame]);

  useEffect(() => {
    return () => {
      clearScrollTimers();
    };
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!isFeedOpen || !el) return;

    const handleScrollEnd = () => {
      const guard = programmaticGuardRef.current;
      if (guard) {
        const exactTop = getSlideTop(el, guard.targetIndex);
        if (Math.abs(el.scrollTop - exactTop) > 3) {
          el.scrollTo({ top: exactTop, behavior: 'auto' });
        }
        el.style.scrollSnapType = '';
        programmaticGuardRef.current = null;
        if (programmaticTimerRef.current !== null) {
          window.clearTimeout(programmaticTimerRef.current);
          programmaticTimerRef.current = null;
        }
        return;
      }
      settleManualScroll();
    };

    const handleResize = () => {
      if (isTouchingRef.current || programmaticGuardRef.current || el.clientHeight <= 0) return;
      const exactTop = getSlideTop(el, currentIndexRef.current);
      if (Math.abs(el.scrollTop - exactTop) > 2) {
        el.scrollTo({ top: exactTop, behavior: 'auto' });
      }
    };

    el.addEventListener('scrollend', handleScrollEnd);
    window.addEventListener('resize', handleResize);
    return () => {
      el.removeEventListener('scrollend', handleScrollEnd);
      window.removeEventListener('resize', handleResize);
    };
  }, [isFeedOpen, isLoadingDeck, totalSlides, reduceMotion]);

  useEffect(() => {
    if (!toastMsg) return;
    const id = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(id);
  }, [toastMsg]);

  if (!isFeedOpen || typeof document === 'undefined') return null;

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientHeight === 0) return;

    const { defer, arrived } = shouldDeferScrollSync(
      programmaticGuardRef.current,
      el.scrollTop,
      Date.now()
    );
    if (arrived) {
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
        programmaticTimerRef.current = null;
      }
      programmaticGuardRef.current = null;
      el.style.scrollSnapType = '';
    }
    if (defer) return;

    const idx = resolveSlideIndexFromScroll(el.scrollTop, el.clientHeight, totalSlides);
    if (idx !== currentIndexRef.current) {
      setCurrentIndex(idx);
    }
    if (!isTouchingRef.current) {
      scheduleSettleCheck(150);
    }
  };

  const handleAddMoreRound = async () => {
    const nextNonce = variantNonce + 1;
    setVariantNonce(nextNonce);
    const resolvedSubjectFilter =
      activeOverrides?.subjectIdFilter ??
      (topicOrderMode === 'selected_topic' && selectedSubjectIdFilter
        ? selectedSubjectIdFilter
        : undefined);
    const resolvedChapterFilter =
      activeOverrides?.chapterIdFilter ??
      (topicOrderMode === 'selected_topic' && selectedChapterIdFilter
        ? selectedChapterIdFilter
        : undefined);
    const more = await buildMicroFeedDeck({
      targetGradeIds: targetGrades,
      subjectCategoryFilter: activeOverrides?.subjectCategoryFilter ?? selectedSubjectCategories,
      subjectIdFilter: resolvedSubjectFilter,
      chapterIdFilter: resolvedChapterFilter,
      roleTagFilter: activeOverrides?.roleTagFilter ?? selectedRoleTags,
      categoryFilter: activeOverrides?.categoryFilter ?? selectedCategories,
      packIdFilter: activeOverrides?.packIdFilter ?? selectedPackIds,
      focusMode: activeOverrides?.focusMode ?? focusMode,
      topicOrderMode: activeOverrides?.topicOrderMode ?? topicOrderMode,
      contentSourceMode: activeOverrides?.contentSourceMode ?? contentSourceMode,
      includeSandboxStubs,
      customSlides,
      count: activeOverrides?.count ?? Math.min(cardsPerLaunchSession, 20),
      preferSystemicChains,
      variantNonce: nextNonce,
      showLongPreparedTexts,
      enableAnimatedComicCards,
      enablePlayfulComicHumor,
    });
    const existingIds = new Set(activeFrames.map((f) => f.id));
    const uniqueMore = more.filter((f) => !existingIds.has(f.id));
    const toAppend = uniqueMore.length > 0 ? uniqueMore : more;
    setActiveFrames(toAppend, true);
    requestAnimationFrame(() => scrollToSlide(activeFrames.length));
  };

  const handleRegenerateFrame = (frame: MicroFrame) => {
    const nextNonce = variantNonce + 1;
    setVariantNonce(nextNonce);
    const subj = ContentLoaderService.getSubjectById(frame.subjectId, frame.gradeId);
    const chapter = subj?.chapters.find((c) => c.id === frame.chapterId);
    const pipeline = chapter
      ? ContentLoaderService.getPipelineForChapter(chapter.id, subj?.id)
      : null;
    if (!chapter || !pipeline || !subj) return;

    const refreshed = extractMicroFramesFromChapter({
      chapter,
      pipeline,
      gradeId: frame.gradeId,
      gradeLabel: frame.gradeLabel,
      subjectId: subj.id,
      subjectTitle: subj.name,
      subjectCategory: subj.subjectCategory,
      chapterIndex: frame.chapterIndex,
      variantNonce: nextNonce,
    }).find((f) => f.id === frame.id);

    if (refreshed) {
      setActiveFrames(
        activeFrames.map((f) => (f.id === frame.id ? refreshed : f)),
        false
      );
      setToastMsg('Підставлено свіжі числа!');
    }
  };

  const handleRecordAction = (
    frame: MicroFrame,
    action: Omit<MicroRecordedAction, 'offsetMs'>
  ) => {
    if (!isRecordingActions) return;
    const offsetMs = Math.max(0, Date.now() - frameShownAtRef.current);
    setRecordedActionsByFrameId((prev) => {
      const existing = prev[frame.id] || [];
      const last = existing[existing.length - 1];
      const isContinuousParam =
        action.actionType === 'widget_param' ||
        (action.actionType === 'touch_step' && action.paramKey === 'axisValue');

      if (
        isContinuousParam &&
        last &&
        last.actionType === action.actionType &&
        offsetMs - last.offsetMs < 650 &&
        ((action.widgetType && last.widgetType === action.widgetType) ||
          (action.paramKey && last.paramKey === action.paramKey))
      ) {
        const mergedSnapshot =
          last.paramSnapshot || action.paramSnapshot
            ? { ...(last.paramSnapshot || {}), ...(action.paramSnapshot || {}) }
            : undefined;
        const updatedLast: MicroRecordedAction = {
          ...last,
          ...action,
          offsetMs,
          paramSnapshot: mergedSnapshot,
        };
        return {
          ...prev,
          [frame.id]: [...existing.slice(0, -1), updatedLast],
        };
      }

      if (existing.length >= 16) return prev;
      return {
        ...prev,
        [frame.id]: [...existing, { ...action, offsetMs }],
      };
    });
  };

  const activeTopbarFrame = activeFrames[Math.min(Math.max(0, currentIndex), Math.max(0, activeFrames.length - 1))];
  const currentCardRecordedCount = activeTopbarFrame
    ? recordedActionsByFrameId[activeTopbarFrame.id]?.length || 0
    : 0;

  const walkedSessionFrames = activeFrames.filter((f) => sessionSeenFrameIds.includes(f.id));
  const exportSessionFrames =
    walkedSessionFrames.length > 0 ? walkedSessionFrames : activeFrames;

  return createPortal(
    <div
      id="micro_feed_dialog"
      className="modal-overlay modal-overlay--fullscreen flex flex-col bg-[var(--bg)] text-[var(--text)]"
      role="dialog"
      aria-modal="true"
      aria-label="Вертикальна стрічка мікронавчання"
    >
      {/* Top Bar */}
      <div
        id="micro_feed_topbar"
        className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 px-2 py-1 sm:px-3 sm:py-1.5 border-b border-[var(--border)] bg-[var(--surface)] min-w-0 max-w-full"
      >
        <div className="min-w-0">
          <div className="text-xs sm:text-sm lg:text-base font-extrabold text-[var(--primary-dark)] truncate">
            {paceSecondsPerSlide > 0
              ? `⚡ Мікрострічка (${paceSecondsPerSlide} с)`
              : '⚡ Мікрострічка'}
          </div>
          {activeOverrides?.previewLabel && (
            <div className="text-xs text-[var(--text-muted)] truncate">
              {activeOverrides.previewLabel}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 min-w-0">
          {!activeOverrides?.customFrames && (
            <select
              value={activePresetId}
              onChange={(e) => {
                if (e.target.value) applyPreset(e.target.value);
              }}
              aria-label="Швидкий вибір режиму стрічки"
              className="hidden md:block max-w-[136px] lg:max-w-[175px] px-2 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--primary-dark)] truncate"
            >
              {!activePresetId && <option value="">Власний фільтр</option>}
              {[...BUILTIN_MICRO_FEED_PRESETS, ...customPresets].map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
          )}
          {!isLoadingDeck && activeFrames.length > 0 && (
            <>
              <Button
                type="button"
                variant={isRecordingActions ? 'accent' : 'outline'}
                size="sm"
                className="!px-2 sm:!px-3"
                onClick={() => {
                  setIsRecordingActions((prev) => {
                    const next = !prev;
                    setToastMsg(
                      next
                        ? '🔴 Запис дій для експорту увімкнено'
                        : '⚪ Запис дій для експорту призупинено'
                    );
                    return next;
                  });
                }}
                aria-pressed={isRecordingActions}
                aria-label={
                  isRecordingActions
                    ? `Запис дій увімкнено (зафіксовано на картці: ${currentCardRecordedCount})`
                    : 'Запис дій призупинено'
                }
              >
                {isRecordingActions ? (
                  currentCardRecordedCount > 0 ? (
                    <>🔴 {currentCardRecordedCount}</>
                  ) : (
                    <>
                      🔴 <span className="hidden lg:inline">Запис дій</span>
                      <span className="lg:hidden">Запис</span>
                    </>
                  )
                ) : (
                  <>
                    ⚪ <span className="hidden lg:inline">Запис пауза</span>
                    <span className="lg:hidden">Пауза</span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="!px-2 sm:!px-3"
                onClick={() => {
                  const el = scrollerRef.current;
                  const liveIdx =
                    el && el.clientHeight > 0
                      ? Math.max(
                          0,
                          Math.min(
                            activeFrames.length - 1,
                            Math.round(el.scrollTop / el.clientHeight)
                          )
                        )
                      : Math.min(activeFrames.length - 1, Math.max(0, currentIndex));
                  setExportInitialScope('single');
                  setExportTargetFrame(
                    activeFrames[liveIdx] || activeFrames[currentIndex] || activeFrames[0]
                  );
                }}
                aria-label="Експортувати поточну картку у PNG, відео або GIF"
              >
                🎬 <span className="hidden sm:inline">Експорт</span>
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="!px-2 sm:!px-3"
            onClick={() => setSettingsOpen(true)}
            aria-label="Налаштування стрічки"
          >
            ⚙️ <span className="hidden sm:inline">Опції</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="!px-2 sm:!px-3"
            onClick={handleClose}
            aria-label="Закрити стрічку"
          >
            <X className="w-4 h-4 lg:mr-1" />
            <span className="hidden lg:inline">Закрити</span>
          </Button>
        </div>
      </div>

      {/* Main Viewport Container */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-0 sm:p-1.5 lg:p-3 overflow-hidden">
        <div className="micro-feed-card-shell relative w-full sm:max-w-[700px] lg:max-w-[780px] sm:rounded-[var(--radius-lg)] sm:border border-[var(--border)] bg-[var(--surface)] shadow-md overflow-hidden">
          {isLoadingDeck ? (
            <div className="h-full flex items-center justify-center p-6 text-center text-[15px] font-bold text-[var(--text-muted)]">
              Готуємо стрічку мікронавчання…
            </div>
          ) : deckError ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-3">
              <div className="status-panel status-panel--warning">{deckError}</div>
              <Button type="button" variant="primary" onClick={handleClose}>
                Закрити
              </Button>
            </div>
          ) : activeFrames.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-3">
              <div className="status-panel status-panel--neutral text-[15px] leading-relaxed">
                За обраними фільтрами карток ще немає. Додайте власний слайд або оберіть інше
                джерело.
              </div>
              <div className="flex flex-wrap justify-center gap-2 min-w-0 max-w-full">
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => {
                    closeFeed();
                    setSettingsOpen(true, 'custom_slides');
                  }}
                >
                  🎨 Додати власний слайд
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    closeFeed();
                    setSettingsOpen(true, 'settings');
                  }}
                >
                  ⚙️ Налаштування
                </Button>
              </div>
            </div>
          ) : (
            <div
              id="micro_feed_scroller"
              ref={scrollerRef}
              onScroll={handleScroll}
              onTouchStart={() => {
                isTouchingRef.current = true;
                if (settleTimerRef.current !== null) {
                  window.clearTimeout(settleTimerRef.current);
                  settleTimerRef.current = null;
                }
                const el = scrollerRef.current;
                if (el && el.clientHeight > 0) {
                  dragStartIndexRef.current = resolveSlideIndexFromScroll(
                    el.scrollTop,
                    el.clientHeight,
                    totalSlides
                  );
                }
              }}
              onTouchEnd={() => {
                isTouchingRef.current = false;
                scheduleSettleCheck(120);
              }}
              onTouchCancel={() => {
                isTouchingRef.current = false;
                scheduleSettleCheck(120);
              }}
              className="h-full w-full overflow-y-auto overscroll-y-contain touch-pan-y snap-y snap-mandatory"
            >
              {activeFrames.map((frame, idx) => {
                // Windowed DOM rendering inside permanent snap-slot wrappers so CSS scroll-snap targets never churn
                const isNearActive = Math.abs(idx - currentIndex) <= 1;
                return (
                  <div
                    key={frame.id}
                    data-slide-index={idx}
                    id={
                      isNearActive
                        ? undefined
                        : `micro_slide_placeholder_${frame.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`
                    }
                    className="h-full w-full shrink-0 snap-start snap-always overflow-hidden bg-[var(--surface)]"
                  >
                    {isNearActive ? (
                      <MicroFeedSlideCard
                        frame={frame}
                        index={idx}
                        totalSlides={totalSlides}
                        nextTitle={activeFrames[idx + 1]?.headline}
                        isActive={idx === currentIndex && !exportTargetFrame}
                        isSavedToNote={savedIds.includes(frame.id)}
                        ratedFsrs={ratedById[frame.id]}
                        showPaceTimer={showPaceTimer}
                        isMuted={volume === 0}
                        onGoPrev={() => scrollToSlide(idx - 1)}
                        onGoNext={() => scrollToSlide(idx + 1)}
                        onAnchorSaved={(f) => {
                          recordAnchorSavedMetric();
                          void recordMicroFeedFrameOutcome(f, 'anchor_saved');
                        }}
                        onCheckResult={(f, ok, firstTry, details) => {
                          recordCheckOutcomeMetric(ok && firstTry);
                          const responseMs = Math.max(500, Date.now() - frameShownAtRef.current);
                          void recordMicroFeedInteractiveAttempt({
                            frame: f,
                            passed: ok,
                            firstTry,
                            details: { ...details, responseMs },
                          });
                        }}
                        onRateFsrs={(f, rating) => {
                          setRatedById((prev) => ({ ...prev, [f.id]: rating }));
                          recordAnchorSavedMetric();
                          void saveMicroFeedFsrsReview(f, rating).then(({ intervalLabel }) => {
                            setToastMsg(`Заплановано в FSRS через ${intervalLabel}`);
                          });
                        }}
                        onSaveToNote={(f) => {
                          if (savedIds.includes(f.id)) return;
                          setSavedIds((prev) => [...prev, f.id]);
                          recordAnchorSavedMetric();
                          void addNotebookNote({
                            text: `${f.headline}: ${f.associativeHook}`,
                            noteType: 'rule',
                            contextRef: {
                              gradeId: f.gradeId,
                              subjectId: f.subjectId,
                              subjectTitle: resolveDisplaySubjectTitle(f.subjectId, f.subjectTitle),
                              chapterId: f.chapterId,
                              lessonTitle: resolveDisplayChapterTitle(f.chapterId, f.chapterTitle),
                              stepIndex: f.stepIndex,
                            },
                          });
                          setToastMsg('Якір збережено в записнику!');
                        }}
                        onJumpToLesson={(f) => {
                          recordLessonJumpMetric();
                          void jumpFromMicroFrameToLesson(f).then((ok) => {
                            if (ok) {
                              closeFeed();
                            } else {
                              setToastMsg('Повний урок цього предмета наразі ще формується.');
                            }
                          });
                        }}
                        onOpenSettings={() => setSettingsOpen(true)}
                        onOpenExport={(f) => {
                          setExportInitialScope('single');
                          setExportTargetFrame(f);
                        }}
                        onRecordAction={handleRecordAction}
                        onRegenerateFrame={handleRegenerateFrame}
                        onToast={setToastMsg}
                      />
                    ) : null}
                  </div>
                );
              })}

              {activeFrames.length > 0 && (
                <div
                  data-slide-index={activeFrames.length}
                  className="h-full w-full shrink-0 snap-start snap-always overflow-hidden bg-[var(--surface)]"
                  aria-hidden={currentIndex !== activeFrames.length || Boolean(exportTargetFrame)}
                  ref={(el) => {
                    if (el) {
                      (el as HTMLElement & { inert: boolean }).inert =
                        currentIndex !== activeFrames.length || Boolean(exportTargetFrame);
                    }
                  }}
                >
                  <MicroFeedRoundSummary
                    framesCount={exportSessionFrames.length}
                    anchorsSaved={sessionAnchorsSaved}
                    checksPassed={sessionChecksPassed}
                    lessonJumps={sessionLessonJumps}
                    onAddMoreRound={() => void handleAddMoreRound()}
                    onExportSession={() => {
                      setExportInitialScope('combined');
                      setExportTargetFrame(exportSessionFrames[0] || activeFrames[0]);
                    }}
                    onOpenSettings={() => setSettingsOpen(true)}
                    onClose={handleClose}
                  />
                </div>
              )}
            </div>
          )}

          {toastMsg && (
            <div
              role="status"
              aria-live="polite"
              className="absolute top-12 left-3 right-3 z-20 status-panel status-panel--success shadow-sm"
            >
              {toastMsg}
            </div>
          )}
        </div>
      </div>

      <MicroFeedExportModal
        frame={exportTargetFrame}
        sessionFrames={exportSessionFrames}
        recordedActionsByFrameId={recordedActionsByFrameId}
        initialScope={exportInitialScope}
        onResetRecordedActions={(frameId) => {
          setRecordedActionsByFrameId((prev) => {
            const next = { ...prev };
            delete next[frameId];
            return next;
          });
        }}
        onClose={() => setExportTargetFrame(null)}
      />
    </div>,
    document.body
  );
};

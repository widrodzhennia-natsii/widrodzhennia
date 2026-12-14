import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  MicroFeedCheckAttemptDetails,
  MicroFrame,
  MicroRecordedAction,
} from '../../core/contracts/microFeed.contract';
import { FsrsRating } from '../../core/storage/db';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { MicroFeedPaceBar } from './MicroFeedPaceBar';
import {
  MicroFeedDesktopRail,
  MicroFeedFsrsBar,
  MicroFeedMobileDock,
} from './MicroFeedActionRail';
import { AnchorAndConceptFrameBody } from './frames/AnchorAndConceptFrameBody';
import { InteractiveTaskFrameBody } from './frames/InteractiveTaskFrameBody';
import { VocabularyFrameBody } from './frames/VocabularyFrameBody';
import { useComfortStore } from '../../core/state/useComfortStore';
import {
  resolveDisplayChapterTitle,
  resolveDisplayGradeLabel,
  resolveDisplayHeadline,
  resolveDisplaySubjectTitle,
} from '../../core/pedagogy/microFeedDisplayLabels';
import { systemSpeechService } from '../../core/audio/systemSpeechService';
import { buildMicroFrameSpeechText } from '../../core/audio/speechTextBuilder';
import { RichBlockText } from '../../components/ui/RichBlockText';

interface MicroFeedSlideCardProps {
  frame: MicroFrame;
  index: number;
  totalSlides: number;
  nextTitle?: string;
  isActive: boolean;
  isSuspended?: boolean;
  isSavedToNote: boolean;
  ratedFsrs?: FsrsRating;
  showPaceTimer: boolean;
  isMuted: boolean;
  onGoPrev: () => void;
  onGoNext: () => void;
  onAnchorSaved: (frame: MicroFrame) => void;
  onCheckResult: (
    frame: MicroFrame,
    passed: boolean,
    firstTry: boolean,
    details?: MicroFeedCheckAttemptDetails
  ) => void;
  onRateFsrs: (frame: MicroFrame, rating: FsrsRating) => void;
  onSaveToNote: (frame: MicroFrame) => void;
  onJumpToLesson: (frame: MicroFrame) => void;
  onOpenSettings: () => void;
  onOpenExport?: (frame: MicroFrame) => void;
  onRecordAction?: (
    frame: MicroFrame,
    action: Omit<MicroRecordedAction, 'offsetMs'>
  ) => void;
  onRegenerateFrame: (frame: MicroFrame) => void;
  onToast: (msg: string) => void;
}

const ORIGIN_LABELS: Record<MicroFrame['origin'], string> = {
  manual_yaml_anchor: 'Авторський якір',
  extracted_scenario: 'Із сценарію уроку',
  fsrs_due: 'Повторення FSRS',
  misconception_repair: 'Точкове підсилення',
  interdisciplinary_seed: 'Зернятко до уроку',
  vocabulary_pack: 'Словниковий набір',
  dictionary_entry: 'Зі словника',
};

export const MicroFeedSlideCard: React.FC<MicroFeedSlideCardProps> = ({
  frame,
  index,
  totalSlides,
  nextTitle,
  isActive,
  isSuspended = false,
  isSavedToNote,
  ratedFsrs,
  showPaceTimer,
  isMuted,
  onGoPrev,
  onGoNext,
  onAnchorSaved,
  onCheckResult,
  onRateFsrs,
  onSaveToNote,
  onJumpToLesson,
  onOpenSettings,
  onOpenExport,
  onRecordAction,
  onRegenerateFrame,
  onToast,
}) => {
  const reactUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const safeSlideId = `${frame.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(-24)}_${reactUid}`;
  const speakSourceId = `micro_slide_speak_${frame.id}`;
  const comfortPresetActive = useComfortStore((s) => s.comfortPresetActive);
  const calmMode = useComfortStore((s) => s.calmMode);
  const calmMotion = comfortPresetActive || calmMode;
  const autoAdvanceOnTimer = useMicroFeedStore((s) => s.autoAdvanceOnTimer);
  const paceSecondsPerSlide = useMicroFeedStore((s) => s.paceSecondsPerSlide);
  const setAutoAdvanceOnTimer = useMicroFeedStore((s) => s.setAutoAdvanceOnTimer);
  const effectiveSec = paceSecondsPerSlide > 0 ? paceSecondsPerSlide : frame.estimatedSec;

  const [isPaused, setIsPaused] = useState(false);
  const [hasNextPulse, setHasNextPulse] = useState(false);
  const [isFsrsOpen, setIsFsrsOpen] = useState(false);
  const [isNoteRevealed, setIsNoteRevealed] = useState(false);
  const [hasBottomOverflow, setHasBottomOverflow] = useState(false);
  const [speechSnap, setSpeechSnap] = useState(() => systemSpeechService.getSnapshot());

  const sectionRef = useRef<HTMLElement | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);
  const swipeStartYRef = useRef<number | null>(null);

  const isSpeaking =
    speechSnap.status === 'speaking' && speechSnap.activeSourceId === speakSourceId;

  useEffect(() => {
    return systemSpeechService.subscribe(setSpeechSnap);
  }, []);

  // Keep offscreen mounted slides inert so Android TalkBack & Chrome Read Aloud only traverse the active slide
  useEffect(() => {
    const sec = sectionRef.current;
    if (!sec) return;
    (sec as HTMLElement & { inert: boolean }).inert = !isActive || isSuspended;
  }, [isActive, isSuspended]);

  useEffect(() => {
    setHasNextPulse(false);
    setIsPaused(false);
    setIsNoteRevealed(false);
    if (!isActive && systemSpeechService.getSnapshot().activeSourceId === speakSourceId) {
      systemSpeechService.stop();
    }
  }, [isActive, frame.id, speakSourceId]);

  const checkBodyOverflow = useCallback(() => {
    const el = bodyScrollRef.current;
    if (!el) {
      setHasBottomOverflow(false);
      return;
    }
    const remaining = el.scrollHeight - el.clientHeight - el.scrollTop;
    setHasBottomOverflow(remaining > 10);
  }, []);

  useEffect(() => {
    if (!isActive) {
      setHasBottomOverflow(false);
      return;
    }
    checkBodyOverflow();
    const el = bodyScrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => checkBodyOverflow());
    ro.observe(el);
    if (el.firstElementChild) {
      ro.observe(el.firstElementChild);
    }
    return () => ro.disconnect();
  }, [checkBodyOverflow, frame.id, isActive]);

  const handleToggleSpeak = () => {
    if (isMuted) {
      onToast('Увімкніть звук у шапці застосунку, щоб прослухати картку.');
      return;
    }
    if (!systemSpeechService.isSupported()) {
      onToast('Озвучення недоступне у цьому браузері.');
      return;
    }
    if (isSpeaking) {
      systemSpeechService.stop();
      return;
    }
    const { text, lang } = buildMicroFrameSpeechText(frame, {
      includeRevealed: isNoteRevealed || frame.origin !== 'fsrs_due',
    });
    if (!text) {
      onToast('На цій картці немає тексту для озвучення.');
      return;
    }
    void systemSpeechService.speak(text, {
      sourceId: speakSourceId,
      lang,
      rate: 0.94,
    });
  };

  const isVocabFrame = frame.interaction.kind === 'vocabulary_card';
  const hasAnchorVisual =
    !isVocabFrame &&
    (frame.kind === 'associative_anchor' ||
      frame.kind === 'express_concept' ||
      Boolean(
        frame.illustrationKind ||
          frame.inlineWidgetMarkup ||
          frame.fullInlineWidgetMarkup ||
          frame.formulaText
      ));
  const hasInteractiveCheck =
    !isVocabFrame &&
    (frame.interaction.kind === 'quick_check' ||
      frame.interaction.kind === 'micro_cloze_input' ||
      frame.interaction.kind === 'touch_micro' ||
      frame.interaction.kind === 'micro_sandbox');

  const normText = (s?: string) => (s || '').replace(/\s+/g, ' ').trim();
  const taskPromptText =
    frame.interaction.kind === 'quick_check'
      ? frame.interaction.question
      : frame.interaction.kind === 'micro_cloze_input'
      ? frame.interaction.prompt
      : frame.interaction.kind === 'touch_micro'
      ? frame.interaction.prompt
      : frame.interaction.kind === 'micro_sandbox'
      ? frame.interaction.instruction
      : '';
  const showStandaloneHookForTask =
    !hasAnchorVisual &&
    hasInteractiveCheck &&
    Boolean(normText(frame.associativeHook)) &&
    normText(frame.associativeHook) !== normText(frame.headline) &&
    normText(frame.associativeHook) !== normText(taskPromptText);

  const handleSwipeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeStartYRef.current = e.clientY;
  };

  const handleSwipeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (swipeStartYRef.current === null) return;
    const deltaY = e.clientY - swipeStartYRef.current;
    swipeStartYRef.current = null;
    if (deltaY <= -30 && index < totalSlides - 1) {
      onGoNext();
    } else if (deltaY >= 30 && index > 0) {
      onGoPrev();
    }
  };

  const railProps = {
    frameId: safeSlideId,
    index,
    total: totalSlides,
    isSpeaking,
    isSavedToNote,
    ratedFsrs,
    isFsrsOpen,
    hasNextPulse,
    onGoPrev,
    onGoNext,
    onToggleSpeak: handleToggleSpeak,
    onToggleFsrsDrawer: () => {
      setIsPaused(true);
      setIsFsrsOpen((v) => !v);
    },
    onRateFsrs: (rating: FsrsRating) => onRateFsrs(frame, rating),
    onSaveToNote: () => onSaveToNote(frame),
    onJumpToLesson: () => onJumpToLesson(frame),
    onOpenSettings,
  };

  return (
    <section
      ref={sectionRef}
      id={`micro_slide_${safeSlideId}`}
      role="region"
      aria-roledescription="картка мікронавчання"
      aria-label={`${frame.headline} (${index + 1} з ${totalSlides})`}
      aria-hidden={!isActive || isSuspended}
      className="h-full w-full flex flex-col justify-between bg-[var(--surface)] text-[var(--text)] px-2.5 pt-1.5 pb-1.5 sm:px-4 sm:pt-2.5 sm:pb-2.5 lg:px-5 lg:pt-3.5 lg:pb-3.5 overflow-hidden"
    >
      {/* Top Progress & Context Line (also swipeable on drag) */}
      <div
        id={`micro_slide_header_${safeSlideId}`}
        className="shrink-0 space-y-0.5 sm:space-y-1 min-w-0 max-w-full select-none"
      >
        <MicroFeedPaceBar
          slideKey={frame.id}
          currentIndex={index}
          totalSlides={totalSlides}
          estimatedSec={effectiveSec}
          isActive={isActive}
          isPaused={isPaused || isSuspended}
          showPaceTimer={showPaceTimer}
          autoAdvanceOnTimer={autoAdvanceOnTimer}
          calmMotion={calmMotion}
          onTogglePause={() => setIsPaused((p) => !p)}
          onToggleAutoAdvance={() => setAutoAdvanceOnTimer(!autoAdvanceOnTimer)}
          onPaceElapsed={() => {
            setHasNextPulse(true);
            if (autoAdvanceOnTimer && !isPaused && !isSuspended && isActive && index < totalSlides - 1) {
              onGoNext();
            }
          }}
        />

        <div className="flex items-center justify-between gap-2 text-[11px] sm:text-[13px] text-[var(--text-muted)] min-w-0">
          <div className="truncate font-bold">
            {resolveDisplayGradeLabel(frame.gradeId, frame.gradeLabel)} ·{' '}
            {resolveDisplaySubjectTitle(frame.subjectId, frame.subjectTitle)} ·{' '}
            {resolveDisplayChapterTitle(frame.chapterId, frame.chapterTitle)}
          </div>
          <span className="tabular-nums font-extrabold text-[var(--accent)]">
            {index + 1}/{totalSlides}
          </span>
        </div>
      </div>

      {/* Main Content Area (Full readable width on mobile; flanked by labeled right rail on sm+) */}
      <div className="relative flex-1 min-h-0 flex items-stretch gap-2.5 my-1 sm:my-1.5">
        <div
          ref={bodyScrollRef}
          id={`micro_slide_body_${safeSlideId}`}
          data-micro-body-scroll="true"
          onScroll={checkBodyOverflow}
          className="flex-1 min-w-0 overflow-y-auto overscroll-y-auto touch-pan-y pr-0.5 pb-3 flex flex-col justify-start gap-1.5 sm:gap-2.5"
        >
          <div
            className={`text-[11px] sm:text-xs font-semibold text-[var(--text-muted)] ${
              frame.origin === 'extracted_scenario' && !(frame.chainTotal && frame.chainTotal > 1)
                ? 'hidden sm:block'
                : ''
            }`}
          >
            {ORIGIN_LABELS[frame.origin]}
            {frame.chainTotal && frame.chainTotal > 1
              ? ` · Ланцюжок ${frame.chainOrder}/${frame.chainTotal}`
              : ''}
          </div>

          <h2 className="text-[15px] sm:text-xl font-extrabold leading-snug text-[var(--primary-dark)]">
            {resolveDisplayHeadline(frame.headline)}
          </h2>

          {/* Visual & Story Explanation Zone */}
          {frame.interaction.kind === 'vocabulary_card' ? (
            <div
              id={`micro_interactive_box_${safeSlideId}`}
              className="pt-1.5 border-t border-[var(--border)] space-y-1.5 sm:space-y-2 min-w-0 max-w-full"
            >
              <VocabularyFrameBody
                frame={frame}
                vocab={frame.interaction.vocabulary}
                isMuted={isMuted}
                onInteract={() => setIsPaused(true)}
                onRevealOrComplete={() => {
                  setIsNoteRevealed(true);
                  setIsFsrsOpen(true);
                }}
                onCheckResult={(f, ok, firstTry, details) => {
                  onCheckResult(f, ok, firstTry, details);
                  if (ok) setIsFsrsOpen(true);
                }}
                onRecordAction={onRecordAction}
              />
            </div>
          ) : hasAnchorVisual && !hasInteractiveCheck ? (
            <div
              id={`micro_interactive_box_${safeSlideId}`}
              className="pt-1.5 border-t border-[var(--border)] space-y-1.5 sm:space-y-2 min-w-0 max-w-full"
            >
              <AnchorAndConceptFrameBody
                frame={frame}
                isActive={isActive}
                isPaused={isPaused || isSuspended}
                isMuted={isMuted}
                onInteract={() => setIsPaused(true)}
                onAnchorSaved={(f) => {
                  onAnchorSaved(f);
                  onRecordAction?.(f, {
                    actionType: 'reveal_anchor',
                    label: 'Образ закріплено',
                    passed: true,
                  });
                }}
                onSelfRecallReveal={(f, revealed) => {
                  setIsNoteRevealed(revealed);
                  if (revealed) {
                    setIsFsrsOpen(true);
                    onRecordAction?.(f, {
                      actionType: 'reveal_note',
                      label: 'Нотатку відкрито',
                      passed: true,
                    });
                  }
                }}
                onRecordAction={onRecordAction}
                onOpenExport={onOpenExport}
              />
            </div>
          ) : (
            <>
              {hasAnchorVisual && (
                <AnchorAndConceptFrameBody
                  frame={frame}
                  isActive={isActive}
                  isPaused={isPaused || isSuspended}
                  isMuted={isMuted}
                  onInteract={() => setIsPaused(true)}
                  onAnchorSaved={(f) => {
                    onAnchorSaved(f);
                    onRecordAction?.(f, {
                      actionType: 'reveal_anchor',
                      label: 'Образ закріплено',
                      passed: true,
                    });
                  }}
                  onSelfRecallReveal={(f, revealed) => {
                    setIsNoteRevealed(revealed);
                    if (revealed) {
                      setIsFsrsOpen(true);
                      onRecordAction?.(f, {
                        actionType: 'reveal_note',
                        label: 'Нотатку відкрито',
                        passed: true,
                      });
                    }
                  }}
                  onRecordAction={onRecordAction}
                  onOpenExport={onOpenExport}
                />
              )}

              {showStandaloneHookForTask && (
                <div className="text-sm leading-snug text-[var(--text)] font-medium">
                  <RichBlockText text={frame.associativeHook} interactiveWidgets={true} />
                </div>
              )}

              {hasInteractiveCheck && (
                <div
                  id={`micro_interactive_box_${safeSlideId}`}
                  className="pt-1.5 border-t border-[var(--border)] space-y-1.5 sm:space-y-2 min-w-0 max-w-full"
                >
                  {frame.interaction.kind === 'touch_micro' && (
                    <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--primary-dark)]">
                      👆 Сенсорна вправа · Торкнись елемента
                    </div>
                  )}
                  <InteractiveTaskFrameBody
                    frame={frame}
                    onInteract={() => setIsPaused(true)}
                    onCheckResult={(f, ok, firstTry, details) => {
                      onCheckResult(f, ok, firstTry, details);
                      if (ok) setIsFsrsOpen(true);
                    }}
                    onRecordAction={onRecordAction}
                    onRegenerateFrame={onRegenerateFrame}
                    onJumpToLesson={onJumpToLesson}
                  />
                </div>
              )}
            </>
          )}

          {isFsrsOpen && (
            <MicroFeedFsrsBar
              ratedFsrs={ratedFsrs}
              onRateFsrs={(rating) => {
                onRateFsrs(frame, rating);
                onRecordAction?.(frame, {
                  actionType: 'fsrs_rate',
                  label: `Оцінка FSRS: ${rating}`,
                  value: rating,
                  passed: rating >= 3,
                });
              }}
            />
          )}
        </div>

        {hasBottomOverflow && isActive && (
          <button
            type="button"
            onClick={() => {
              const el = bodyScrollRef.current;
              if (!el) return;
              el.scrollBy({ top: Math.max(120, Math.round(el.clientHeight * 0.65)), behavior: 'smooth' });
            }}
            className="absolute bottom-1 left-1/2 -translate-x-1/2 z-10 px-2.5 py-0.5 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--surface)]/95 text-[11px] font-extrabold text-[var(--primary-dark)] shadow-sm cursor-pointer"
            aria-label="Прокрутити картку нижче"
          >
            ↓ Нижче є ще текст
          </button>
        )}

        <MicroFeedDesktopRail {...railProps} />
      </div>

      {/* Explicit Swipe / Drag Navigation Handle (sm+) + Labeled Mobile Action Dock */}
      <div id={`micro_slide_footer_${safeSlideId}`} className="shrink-0 space-y-1 min-w-0 max-w-full">
        <div
          id={`micro_swipe_zone_${safeSlideId}`}
          onPointerDown={handleSwipeStart}
          onPointerUp={handleSwipeEnd}
          onPointerCancel={() => {
            swipeStartYRef.current = null;
          }}
          role="region"
          aria-label="Зона свайпу для переходу між картками"
          className="hidden sm:block rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1 lg:py-1.5 text-xs font-semibold text-[var(--text-muted)] truncate cursor-grab active:cursor-grabbing select-none touch-none"
        >
          {nextTitle
            ? `⇅ Свайп вгору/вниз → далі: «${nextTitle}»`
            : '⇅ Свайп вгору/вниз → Підсумок раунду'}
        </div>
        <MicroFeedMobileDock {...railProps} />
      </div>
    </section>
  );
};

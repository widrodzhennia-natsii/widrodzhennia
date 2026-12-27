import React, { useEffect, useMemo, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { ScenarioBuilderService } from '../../services/scenarioBuilderService';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { OfflineGlossaryService } from '../../services/offlineGlossaryService';
import { extractMicroFramesFromChapter } from '../../core/pedagogy/microFeedExtractor';
import { matchesSubjectAndGradeFilter } from '../../core/pedagogy/subjectIdentity';
import { useShallow } from 'zustand/react/shallow';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { useCareRhythmStore } from '../../core/state/useCareRhythmStore';
import {
  inferSlotKindFromScenario,
  resolveNextCareExercise,
} from '../care-rhythm/careQueueResolver';
import { ScheduleMapHopOverlay } from './ScheduleMapHopOverlay';
import { DIARY_MOOD_LABELS, formatMinutesUk, useDiaryStore } from './useDiaryStore';
import {
  GuidedSlotSnapshot,
  resolveBreakKindForSlot,
  useGuidedScheduleStore,
} from './useGuidedScheduleStore';
import { GuidedLessonHud, formatClockMmSs } from './GuidedLessonHud';
import { GuidedBreakModal } from './GuidedBreakModal';
import { DEFAULT_BREAK_END_PHRASE, GuidedSoundMode, playGuidedAlert } from './guidedScheduleAudio';
import { RichBlockText } from '../../components/ui/RichBlockText';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';
import type { DiaryMood } from '../../core/storage/db';
import type { MicroFrame } from '../../core/contracts/microFeed.contract';

const THEORY_WARMUP_KINDS = new Set<MicroFrame['kind']>([
  'associative_anchor',
  'express_concept',
  'vocabulary_card',
]);

export function selectTheoryWarmupFrames(frames: MicroFrame[], limit = 3): MicroFrame[] {
  const out: MicroFrame[] = [];
  for (const f of frames) {
    if (out.length >= limit) break;
    if (f.blockRoleTag && f.blockRoleTag !== 'theory') continue;
    if (!THEORY_WARMUP_KINDS.has(f.kind)) continue;
    const cleanBody = stripInlineMarkup(f.bodyText || '');
    if (!cleanBody) continue;
    out.push(f);
  }
  return out;
}

interface WarmupCard {
  id: string;
  headline: string;
  body: string;
  badge: string;
}

const MOSAIC_ROUNDS = [
  { title: 'Кристал симетрії', left: [1, 4, 5, 9, 13] },
  { title: 'Рівновага', left: [0, 5, 9, 12] },
];

const mirrorCell = (idx: number): number => {
  const row = Math.floor(idx / 4);
  const col = idx % 4;
  return row * 4 + (3 - col);
};

const CalmBreakMiniGameModal: React.FC<{
  isOpen: boolean;
  breakMinutes: number;
  fullBreakTimer: boolean;
  soundMode: GuidedSoundMode;
  soundVolume: number;
  breakEndPhrase?: string;
  onComplete: (elapsedBreakSec: number) => void;
  onSkip: () => void;
}> = ({
  isOpen,
  breakMinutes,
  fullBreakTimer,
  soundMode,
  soundVolume,
  breakEndPhrase,
  onComplete,
  onSkip,
}) => {
  const totalSec = fullBreakTimer
    ? Math.max(60, Math.round((breakMinutes || 5) * 60))
    : Math.min(45, Math.max(15, Math.round((breakMinutes || 5) * 4)));
  const [roundIdx, setRoundIdx] = useState(0);
  const [selectedRight, setSelectedRight] = useState<number[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const alertedEndRef = React.useRef(false);
  const anchorMsRef = React.useRef(Date.now());

  useEffect(() => {
    if (isOpen) {
      setRoundIdx(0);
      setSelectedRight([]);
      setErrorMsg(null);
      setElapsedSec(0);
      alertedEndRef.current = false;
      anchorMsRef.current = Date.now();
    }
  }, [isOpen, totalSec]);

  useEffect(() => {
    if (!isOpen) return;
    anchorMsRef.current = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.floor((now - anchorMsRef.current) / 1000);
      if (delta <= 0) return;
      anchorMsRef.current += delta * 1000;
      setElapsedSec((prev) => Math.min(totalSec, prev + Math.min(delta, 30)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, totalSec]);

  const remainingSec = Math.max(0, totalSec - elapsedSec);
  const isTimeUp = remainingSec <= 0;

  useEffect(() => {
    if (!isOpen || !isTimeUp || alertedEndRef.current) return;
    alertedEndRef.current = true;
    void playGuidedAlert('break_end', {
      mode: soundMode,
      volume: soundVolume,
      breakEndPhrase: breakEndPhrase || DEFAULT_BREAK_END_PHRASE,
    });
  }, [isOpen, isTimeUp, soundMode, soundVolume, breakEndPhrase]);

  if (!isOpen) return null;

  const round = MOSAIC_ROUNDS[roundIdx % MOSAIC_ROUNDS.length];
  const expected = Array.from(new Set(round.left.map(mirrorCell))).sort((a, b) => a - b);

  const toggleRight = (idx: number) => {
    setErrorMsg(null);
    setSelectedRight((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]));
  };

  const handleVerify = () => {
    const sorted = [...selectedRight].sort((a, b) => a - b);
    const ok = sorted.length === expected.length && sorted.every((v, i) => v === expected[i]);
    if (!ok) {
      setErrorMsg('Дзеркальні клітинки праворуч ще не збігаються з лівою половиною.');
      return;
    }
    if (roundIdx + 1 >= MOSAIC_ROUNDS.length) {
      onComplete(elapsedSec);
    } else {
      setRoundIdx((r) => r + 1);
      setSelectedRight([]);
      setErrorMsg(null);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onSkip} title="🎮 Спокійна гра на перерві" maxWidthClass="max-w-md">
      <div className="space-y-3.5 text-center">
        <div
          className={`p-2.5 rounded-[var(--radius-sm)] border text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
            isTimeUp
              ? 'border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)]'
              : 'border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)]'
          }`}
        >
          <span>
            Перерва ({breakMinutes} хв) · Раунд {roundIdx + 1}/{MOSAIC_ROUNDS.length}: {round.title}
          </span>
          <span className="font-mono font-black tabular-nums">
            {isTimeUp ? '00:00 ✨' : formatClockMmSs(remainingSec)}
          </span>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Віддзеркаліть візерунок на праву половину, а після гри — встаньте й трохи потягніться.
        </p>

        <div className="grid grid-cols-4 gap-1.5 max-w-[216px] mx-auto p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
          {Array.from({ length: 16 }).map((_, idx) => {
            const col = idx % 4;
            const isLeft = col < 2;
            const leftActive = isLeft && round.left.includes(idx);
            const rightActive = !isLeft && selectedRight.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                disabled={isLeft}
                onClick={() => toggleRight(idx)}
                className={`h-11 rounded-[var(--radius-sm)] border text-xs font-extrabold transition-colors ${
                  isLeft
                    ? leftActive
                      ? 'bg-[var(--primary-dark)] border-[var(--primary-dark)] text-[var(--surface)]'
                      : 'bg-[var(--surface)] border-[var(--border)] opacity-50'
                    : rightActive
                    ? 'bg-[var(--accent)] border-[var(--primary-dark)] text-[var(--accent-text)] cursor-pointer'
                    : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--accent)] cursor-pointer'
                }`}
                aria-label={`Клітинка ${Math.floor(idx / 4) + 1}-${col + 1}`}
              >
                {leftActive || rightActive ? '◆' : ''}
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="text-xs font-bold text-[var(--err-text)] bg-[var(--err-bg)] border border-[var(--err-border)] rounded-[var(--radius-sm)] px-2.5 py-1.5">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={onSkip}>
            ⏩ Пропустити перерву
          </Button>
          {isTimeUp ? (
            <Button type="button" variant="primary" size="sm" onClick={() => onComplete(elapsedSec)}>
              ▶ До наступного уроку
            </Button>
          ) : (
            <Button type="button" variant="primary" size="sm" onClick={handleVerify}>
              ✓ Перевірити візерунок
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};

const GuidedDaySummaryStats: React.FC<{ totalSlots: number }> = ({ totalSlots }) => {
  const { completedSlotsCount, totalStudySeconds, totalBreakSeconds, totalBreaksTaken } =
    useGuidedScheduleStore(
      useShallow((s) => ({
        completedSlotsCount: s.completedSlotsCount,
        totalStudySeconds: s.totalStudySeconds,
        totalBreakSeconds: s.totalBreakSeconds,
        totalBreaksTaken: s.totalBreaksTaken,
      }))
    );

  return (
    <div className="grid grid-cols-3 gap-2 text-center">
      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
        <div className="text-lg font-black text-[var(--primary-dark)] tabular-nums">
          {completedSlotsCount}/{totalSlots}
        </div>
        <div className="text-[11px] font-bold text-[var(--text-muted)]">Слотів пройдено</div>
      </div>
      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
        <div className="text-lg font-black text-[var(--primary-dark)] tabular-nums">
          {formatMinutesUk(Math.max(1, Math.round(totalStudySeconds / 60)))}
        </div>
        <div className="text-[11px] font-bold text-[var(--text-muted)]">Час у фокусі</div>
      </div>
      <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
        <div className="text-lg font-black text-[var(--primary-dark)] tabular-nums">
          {totalBreaksTaken}
          {totalBreakSeconds >= 60 ? ` · ${formatMinutesUk(Math.round(totalBreakSeconds / 60))}` : ''}
        </div>
        <div className="text-[11px] font-bold text-[var(--text-muted)]">Перерв</div>
      </div>
    </div>
  );
};

export const GuidedScheduleHost: React.FC = () => {
  const {
    phase,
    slots,
    currentSlotIndex,
    options,
    isPaused,
    advanceFromWarmup,
    completeBreak,
    completeMapHop,
    tickLessonSecond,
    stopGuidedDay,
    finishDaySummary,
  } = useGuidedScheduleStore(
    useShallow((s) => ({
      phase: s.phase,
      slots: s.slots,
      currentSlotIndex: s.currentSlotIndex,
      options: s.options,
      isPaused: s.isPaused,
      advanceFromWarmup: s.advanceFromWarmup,
      completeBreak: s.completeBreak,
      completeMapHop: s.completeMapHop,
      tickLessonSecond: s.tickLessonSecond,
      stopGuidedDay: s.stopGuidedDay,
      finishDaySummary: s.finishDaySummary,
    }))
  );

  const { setSelectedGradeId, setSelectedSubjectId, setActiveView, setPracticeModeOnly } =
    useSessionStore(
      useShallow((s) => ({
        setSelectedGradeId: s.setSelectedGradeId,
        setSelectedSubjectId: s.setSelectedSubjectId,
        setActiveView: s.setActiveView,
        setPracticeModeOnly: s.setPracticeModeOnly,
      }))
    );
  const { setSubjectChapterIndex, setSelectedSubject, markQuestStarted } = useProfileStore(
    useShallow((s) => ({
      setSubjectChapterIndex: s.setSubjectChapterIndex,
      setSelectedSubject: s.setSelectedSubject,
      markQuestStarted: s.markQuestStarted,
    }))
  );
  const { addManualDiaryNote } = useDiaryStore();
  const { notify } = useFeedbackStore();

  const activeSlot: GuidedSlotSnapshot | undefined = slots[currentSlotIndex];

  // Warmup cards state
  const [warmupCards, setWarmupCards] = useState<WarmupCard[]>([]);
  const [warmupIdx, setWarmupIdx] = useState(0);

  // Day summary quick reflection state
  const [summaryMood, setSummaryMood] = useState<DiaryMood>('proud');
  const [summaryNote, setSummaryNote] = useState('');

  // Gentle 1s lesson timer (updates only isolated clock readout)
  useEffect(() => {
    if (phase !== 'lesson' || isPaused) return;
    const timer = window.setInterval(() => {
      tickLessonSecond();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, isPaused, tickLessonSecond]);

  // Play a calm chime/voice alert when entering a break
  useEffect(() => {
    if (phase !== 'break') return;
    void playGuidedAlert('break_start', {
      mode: options.soundMode || 'synth',
      volume: options.soundVolume ?? 0.7,
      breakEndPhrase: options.breakEndPhrase,
    });
  }, [phase, currentSlotIndex, options.soundMode, options.soundVolume, options.breakEndPhrase]);

  // Load 2-3 warmup cards whenever entering warmup phase for a slot
  useEffect(() => {
    if (phase !== 'warmup' || !activeSlot) return;
    let cancelled = false;
    setWarmupIdx(0);

    const loadWarmup = async () => {
      const out: WarmupCard[] = [];
      await ContentLoaderService.loadGradeContent(activeSlot.gradeId || 'grade_5').catch(() => {});
      const srsCards = await OfflineGlossaryService.getSrsQueue().catch(() => []);
      const matchingSrs = srsCards
        .filter((c) =>
          matchesSubjectAndGradeFilter({
            candidateSubjectId: c.subjectId,
            candidateGradeId: c.gradeId,
            subjectIdFilter: activeSlot.subjectId,
            targetGradeIds: activeSlot.gradeId ? [activeSlot.gradeId] : [],
          })
        )
        .slice(0, 2);

      for (const srs of matchingSrs) {
        out.push({
          id: `srs_${srs.id}`,
          headline: stripInlineMarkup(srs.termTitle) || srs.termTitle,
          body: srs.feynmanNote || 'Пригадайте це поняття своїми словами перед початком уроку.',
          badge: '🧠 Повтор FSRS',
        });
      }

      if (out.length < 3 && activeSlot.blockKind !== 'fsrs_review') {
        const chapters = ContentLoaderService.getChaptersForSubject(
          activeSlot.subjectId,
          activeSlot.gradeId
        );
        const chapter =
          chapters.find((c) => c.id === activeSlot.lessonId) ||
          chapters[activeSlot.chapterIndex ?? 0] ||
          chapters[0];
        if (chapter) {
          const pipeline =
            ContentLoaderService.getPipelineForChapter(
              chapter.id,
              activeSlot.subjectId
            ) || [];
          const grades = ContentLoaderService.getGrades();
          const gradeObj = grades.find((g) => g.id === activeSlot.gradeId);
          const subjObj = gradeObj?.subjects.find((s) => s.id === activeSlot.subjectId);
          const frames: MicroFrame[] = extractMicroFramesFromChapter({
            chapter,
            pipeline,
            gradeId: activeSlot.gradeId,
            gradeLabel: gradeObj?.name || '5 клас',
            subjectId: activeSlot.subjectId,
            subjectTitle: activeSlot.subjectTitle,
            subjectCategory: subjObj?.subjectCategory,
            chapterIndex: activeSlot.chapterIndex ?? 0,
            includeSandboxStubs: false,
          });
          const theoryFrames = selectTheoryWarmupFrames(frames, 3 - out.length);
          for (const f of theoryFrames) {
            out.push({
              id: f.id,
              headline: stripInlineMarkup(f.headline || chapter.title) || chapter.title,
              body: f.bodyText || '',
              badge: '📌 Ключовий аспект',
            });
          }
        }
      }

      if (out.length === 0) {
        out.push({
          id: `intro_${activeSlot.blockId}`,
          headline: activeSlot.lessonTitle || activeSlot.subjectTitle,
          body: 'Сфокусуйтеся на головному запитанні уроку: прочитайте перше правило і перевірте себе на практиці.',
          badge: '🎯 Фокус уроку',
        });
      }

      if (!cancelled) {
        setWarmupCards(out.slice(0, 3));
      }
    };

    void loadWarmup();
    return () => {
      cancelled = true;
    };
  }, [phase, activeSlot]);

  // Navigate to the scheduled lesson automatically when entering 'lesson' phase
  useEffect(() => {
    if (phase !== 'lesson' || !activeSlot) return;
    if (activeSlot.blockKind === 'fsrs_review') return;

    const launchLesson = async () => {
      await Promise.all([
        ContentLoaderService.loadGradeContent(activeSlot.gradeId || 'grade_5').catch(() => {}),
        import('../story-player/QuestPipeline').catch(() => {}),
      ]);
      const grades = ContentLoaderService.getGrades();
      const gradeObj = grades.find((g) => g.id === activeSlot.gradeId) || grades[0];
      const chapters = ContentLoaderService.getChaptersForSubject(
        activeSlot.subjectId,
        activeSlot.gradeId
      );
      let targetIdx = Math.max(0, activeSlot.chapterIndex ?? 0);
      if (activeSlot.lessonId) {
        const idx = chapters.findIndex((c) => c.id === activeSlot.lessonId);
        if (idx !== -1) targetIdx = idx;
      }
      const targetChapter = chapters[targetIdx] || chapters[0];
      setSelectedGradeId(activeSlot.gradeId);
      setSelectedSubjectId(activeSlot.subjectId);
      setSelectedSubject(gradeObj?.gradeNumber || 5, activeSlot.subjectId);
      setPracticeModeOnly(false);

      if (targetChapter) {
        setSubjectChapterIndex(activeSlot.subjectId, targetIdx, 0);
        markQuestStarted(targetChapter.id);
        ScenarioBuilderService.loadChapterScenario(targetChapter, activeSlot.subjectId);
      }
      setActiveView('game');
    };

    void launchLesson();
  }, [
    phase,
    activeSlot?.blockId,
    setSelectedGradeId,
    setSelectedSubjectId,
    setSelectedSubject,
    setPracticeModeOnly,
    setSubjectChapterIndex,
    markQuestStarted,
    setActiveView,
  ]);

  const resolvedBreakResolution = useMemo(() => {
    if (phase !== 'break' || !activeSlot) return undefined;
    const careState = useCareRhythmStore.getState();
    if (activeSlot.somaticScenarioId) {
      const byId = DevelopmentalContentService.getScenarioById(activeSlot.somaticScenarioId);
      if (byId) {
        return {
          scenario: byId,
          slotKind: inferSlotKindFromScenario(byId),
          nextQueueIndex: undefined as number | undefined,
        };
      }
    }
    const gNum = Number((activeSlot.gradeId || '').match(/\d+/)?.[0] || 5);
    const resolved = resolveNextCareExercise({
      queueIndex: careState.queueIndex,
      enabledSlots: careState.enabledSlots,
      gradeNum: gNum,
      lastSlotKind: careState.lastSlotKind,
    });
    return {
      scenario: resolved.scenario,
      slotKind: resolved.slotKind,
      nextQueueIndex: resolved.nextQueueIndex,
    };
  }, [phase, activeSlot, currentSlotIndex]);

  if (phase === 'idle') return null;

  const activeBreakKind = resolveBreakKindForSlot(options.breakMode, currentSlotIndex);
  const nextSlot = currentSlotIndex + 1 < slots.length ? slots[currentSlotIndex + 1] : undefined;

  const handleSaveSummaryAndFinish = async () => {
    if (summaryNote.trim()) {
      await addManualDiaryNote({
        summaryText: summaryNote.trim(),
        reflectionText: summaryNote.trim(),
        mood: summaryMood,
      });
      notify('📖 Підсумок дня збережено у щоденник.', 'success');
    }
    setSummaryNote('');
    finishDaySummary();
  };

  return (
    <>
      {/* Phase 1: Optional Pre-lesson Warmup */}
      {phase === 'warmup' && activeSlot && (
        <Modal
          isOpen={true}
          onClose={advanceFromWarmup}
          title={`🧠 Перед-урокний розігрів · Слот ${currentSlotIndex + 1}/${slots.length}`}
          maxWidthClass="max-w-lg"
        >
          <div className="space-y-3.5 text-xs">
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-[var(--primary-dark)]">
                {activeSlot.subjectTitle}
                {activeSlot.lessonTitle ? ` — ${activeSlot.lessonTitle}` : ''}
              </span>
              <span className="font-mono font-bold text-[var(--text-muted)] tabular-nums">
                Картка {Math.min(warmupIdx + 1, Math.max(1, warmupCards.length))}/
                {Math.max(1, warmupCards.length)}
              </span>
            </div>

            {warmupCards[warmupIdx] && (
              <div className="p-4 rounded-[var(--radius-md)] border-2 border-[var(--hl-border)] bg-[var(--surface)] space-y-2">
                <div className="text-[11px] font-extrabold text-[var(--accent)]">
                  {warmupCards[warmupIdx].badge}
                </div>
                <div className="text-sm font-black text-[var(--primary-dark)] break-words">
                  {stripInlineMarkup(warmupCards[warmupIdx].headline)}
                </div>
                <div className="text-xs leading-relaxed text-[var(--text)] break-words">
                  <RichBlockText text={warmupCards[warmupIdx].body} />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={stopGuidedDay}>
                  ✕ Зупинити маршрут
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={advanceFromWarmup}>
                  ⏩ Пропустити розігрів
                </Button>
              </div>

              {warmupIdx + 1 < warmupCards.length ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setWarmupIdx((i) => i + 1)}
                >
                  Наступна теза →
                </Button>
              ) : (
                <Button type="button" variant="accent" size="sm" onClick={advanceFromWarmup}>
                  ▶ До уроку
                </Button>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Phase 2: Isolated Collapsible Lesson Timer HUD */}
      {phase === 'lesson' && activeSlot && (
        <GuidedLessonHud
          activeSlot={activeSlot}
          slotIndex={currentSlotIndex}
          totalSlots={slots.length}
        />
      )}

      {/* Phase 3: Break (Real Countdown with Movement Prompts or Calm Mini-Game) */}
      {phase === 'break' && activeSlot && activeBreakKind === 'somatic' && (
        <GuidedBreakModal
          isOpen={true}
          breakMinutes={activeSlot.breakAfterMin}
          fullBreakTimer={options.fullBreakTimer !== false}
          activityId={activeSlot.somaticActivity || 'eye_eight'}
          scenario={resolvedBreakResolution?.scenario}
          nextSlotTitle={nextSlot?.subjectTitle}
          soundMode={options.soundMode || 'synth'}
          soundVolume={options.soundVolume ?? 0.7}
          breakEndPhrase={options.breakEndPhrase}
          onComplete={(elapsedSec) => {
            useCareRhythmStore.getState().markExternalCareCompleted({
              scenarioId: resolvedBreakResolution?.scenario.id,
              slotKind: resolvedBreakResolution?.slotKind,
              nextQueueIndex: resolvedBreakResolution?.nextQueueIndex,
              advanceQueue: true,
              resetFocusTimer: true,
            });
            completeBreak(false, elapsedSec);
          }}
          onSkip={() => {
            useCareRhythmStore.getState().markExternalCareCompleted({
              scenarioId: resolvedBreakResolution?.scenario.id,
              slotKind: resolvedBreakResolution?.slotKind,
              advanceQueue: false,
              resetFocusTimer: true,
            });
            completeBreak(true, 0);
          }}
        />
      )}

      {phase === 'break' && activeSlot && activeBreakKind === 'minigame' && (
        <CalmBreakMiniGameModal
          isOpen={true}
          breakMinutes={activeSlot.breakAfterMin}
          fullBreakTimer={options.fullBreakTimer !== false}
          soundMode={options.soundMode || 'synth'}
          soundVolume={options.soundVolume ?? 0.7}
          breakEndPhrase={options.breakEndPhrase}
          onComplete={(elapsedSec) => {
            useCareRhythmStore.getState().markExternalCareCompleted({
              slotKind: 'breath_or_brain',
              advanceQueue: true,
              resetFocusTimer: true,
            });
            completeBreak(false, elapsedSec);
          }}
          onSkip={() => {
            useCareRhythmStore.getState().resetFocusTimer();
            completeBreak(true, 0);
          }}
        />
      )}

      {/* Phase 4: Animated Map Hop Overlay */}
      {phase === 'map_hop' && (
        <ScheduleMapHopOverlay
          isOpen={true}
          slots={slots}
          completedIndex={currentSlotIndex}
          nextIndex={Math.min(slots.length - 1, currentSlotIndex + 1)}
          onProceedNow={completeMapHop}
          onStopRoute={stopGuidedDay}
        />
      )}

      {/* Phase 5: End-of-Day Summary */}
      {phase === 'day_summary' && (
        <Modal
          isOpen={true}
          onClose={finishDaySummary}
          title="🌟 Маршрут дня завершено!"
          maxWidthClass="max-w-lg"
        >
          <div className="space-y-3.5 text-xs">
            <GuidedDaySummaryStats totalSlots={slots.length} />

            <div className="space-y-1.5">
              <div className="font-bold text-[var(--primary-dark)]">Настрій після занять:</div>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(DIARY_MOOD_LABELS) as DiaryMood[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSummaryMood(m)}
                    className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                      summaryMood === m
                        ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                        : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
                    }`}
                  >
                    {DIARY_MOOD_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={2}
              value={summaryNote}
              onChange={(e) => setSummaryNote(e.target.value)}
              placeholder="Коротка нотатка в щоденник (необов’язково)…"
              className="input-field w-full text-xs"
            />

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={finishDaySummary}>
                Закрити без запису
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={handleSaveSummaryAndFinish}>
                ✓ Завершити маршрут дня
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};

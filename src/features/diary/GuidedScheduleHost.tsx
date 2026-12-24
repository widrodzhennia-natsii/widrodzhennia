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
import { SomaticPauseModal } from '../story-player/SomaticPauseModal';
import { ScheduleMapHopOverlay } from './ScheduleMapHopOverlay';
import { DIARY_MOOD_LABELS, formatMinutesUk, useDiaryStore } from './useDiaryStore';
import {
  GuidedSlotSnapshot,
  resolveBreakKindForSlot,
  useGuidedScheduleStore,
} from './useGuidedScheduleStore';
import type { DiaryMood } from '../../core/storage/db';
import type { MicroFrame } from '../../core/contracts/microFeed.contract';

function formatClockMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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
  onComplete: () => void;
  onSkip: () => void;
}> = ({ isOpen, breakMinutes, onComplete, onSkip }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [selectedRight, setSelectedRight] = useState<number[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setRoundIdx(0);
      setSelectedRight([]);
      setErrorMsg(null);
    }
  }, [isOpen]);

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
      onComplete();
    } else {
      setRoundIdx((r) => r + 1);
      setSelectedRight([]);
      setErrorMsg(null);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onSkip} title="🎮 Спокійна гра на перерві" maxWidthClass="max-w-md">
      <div className="space-y-3.5 text-center">
        <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-xs font-bold">
          Перерва ({breakMinutes} хв) · Раунд {roundIdx + 1}/{MOSAIC_ROUNDS.length}: {round.title}
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Віддзеркаліть візерунок на праву половину поля, щоб перемкнути увагу між уроками.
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
          <Button type="button" variant="primary" size="sm" onClick={handleVerify}>
            ✓ Перевірити візерунок
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export const GuidedScheduleHost: React.FC = () => {
  const {
    phase,
    slots,
    currentSlotIndex,
    options,
    isPaused,
    lessonElapsedSec,
    lessonExtraMinutes,
    softTimeoutDismissed,
    totalStudySeconds,
    totalBreaksTaken,
    completedSlotsCount,
    advanceFromWarmup,
    completeCurrentLesson,
    extendSlotTime,
    dismissTimeoutBanner,
    completeBreak,
    completeMapHop,
    togglePause,
    tickLessonSecond,
    stopGuidedDay,
    finishDaySummary,
  } = useGuidedScheduleStore();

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

  // Gentle 1s lesson timer
  useEffect(() => {
    if (phase !== 'lesson' || isPaused) return;
    const timer = window.setInterval(() => {
      tickLessonSecond();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, isPaused, tickLessonSecond]);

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
          headline: srs.termTitle,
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
          for (const f of frames) {
            if (out.length >= 3) break;
            if (!f.bodyText) continue;
            out.push({
              id: f.id,
              headline: f.headline || chapter.title,
              body: f.bodyText,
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
      await ContentLoaderService.loadGradeContent(activeSlot.gradeId || 'grade_5').catch(() => {});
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

  const resolvedBreakScenario = useMemo(() => {
    if (!activeSlot) return undefined;
    if (activeSlot.somaticScenarioId) {
      const byId = DevelopmentalContentService.getScenarioById(activeSlot.somaticScenarioId);
      if (byId) return byId;
    }
    const gNum = Number((activeSlot.gradeId || '').match(/\d+/)?.[0] || 5);
    return DevelopmentalContentService.pickNextScenario(
      currentSlotIndex % 2 === 0 ? 'eye_rest' : 'somatic_pause',
      gNum
    );
  }, [activeSlot, currentSlotIndex]);

  if (phase === 'idle') return null;

  const targetSec = ((activeSlot?.durationMin ?? 20) + lessonExtraMinutes) * 60;
  const isSoftTimeout = phase === 'lesson' && lessonElapsedSec >= targetSec && !softTimeoutDismissed;
  const activeBreakKind = resolveBreakKindForSlot(options.breakMode, currentSlotIndex);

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
                <div className="text-sm font-black text-[var(--primary-dark)]">
                  {warmupCards[warmupIdx].headline}
                </div>
                <p className="text-xs leading-relaxed text-[var(--text)]">
                  {warmupCards[warmupIdx].body}
                </p>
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

      {/* Phase 2: Calm Top HUD during Lesson + FSRS Review helper + Soft Timeout */}
      {phase === 'lesson' && activeSlot && (
        <div
          className="fixed bottom-3 right-3 left-3 sm:left-auto sm:max-w-md z-40 rounded-[var(--radius-md)] border-2 border-[var(--accent)] bg-[var(--surface)] shadow-lg p-3 space-y-2 text-xs"
          role="region"
          aria-label="Провідник дня за розкладом"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold text-[var(--accent)] uppercase tracking-wide">
                ▶ Маршрут дня · Слот {currentSlotIndex + 1}/{slots.length}
              </div>
              <div className="font-extrabold text-[var(--primary-dark)] truncate">
                {activeSlot.subjectTitle}
                {activeSlot.lessonTitle ? ` — ${activeSlot.lessonTitle}` : ''}
              </div>
            </div>
            <div className="font-mono font-black text-sm text-[var(--primary-dark)] tabular-nums">
              {formatClockMmSs(lessonElapsedSec)} / {formatClockMmSs(targetSec)}
            </div>
          </div>

          {activeSlot.blockKind === 'fsrs_review' && (
            <div className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[11px] text-[var(--text)]">
              🧠 Це слот повторення FSRS. Перегляньте картки у Глосарії або натисніть «Завершити слот», коли закінчите.
            </div>
          )}

          {isSoftTimeout && (
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] space-y-2">
              <div className="font-extrabold">
                ⏰ Час слота вийшов — завершити поточне завдання чи перейти на перерву?
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button type="button" variant="outline" size="sm" onClick={() => extendSlotTime(5)}>
                  +5 хв допрацювати
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={dismissTimeoutBanner}>
                  Закінчу цей крок сам
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => completeCurrentLesson(true)}
                >
                  🧘 На перерву
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button type="button" variant="outline" size="sm" onClick={togglePause}>
                {isPaused ? '▶ Продовжити' : '⏸ Пауза'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => completeCurrentLesson(true)}
              >
                ⏭ Завершити слот
              </Button>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={stopGuidedDay}>
              ✕ Зупинити
            </Button>
          </div>
        </div>
      )}

      {/* Phase 3: Break (Somatic Exercise or Calm Mini-Game) */}
      {phase === 'break' && activeSlot && activeBreakKind === 'somatic' && (
        <SomaticPauseModal
          isOpen={true}
          activityId={activeSlot.somaticActivity || 'eye_eight'}
          scenario={resolvedBreakScenario}
          durationSec={Math.min(45, Math.max(15, (activeSlot.breakAfterMin || 5) * 4))}
          onComplete={() => completeBreak(false)}
          onClose={() => completeBreak(true)}
        />
      )}

      {phase === 'break' && activeSlot && activeBreakKind === 'minigame' && (
        <CalmBreakMiniGameModal
          isOpen={true}
          breakMinutes={activeSlot.breakAfterMin}
          onComplete={() => completeBreak(false)}
          onSkip={() => completeBreak(true)}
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
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)]">
                <div className="text-lg font-black text-[var(--primary-dark)] tabular-nums">
                  {completedSlotsCount}/{slots.length}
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
                </div>
                <div className="text-[11px] font-bold text-[var(--text-muted)]">Перерв</div>
              </div>
            </div>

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

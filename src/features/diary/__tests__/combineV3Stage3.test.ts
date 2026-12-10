import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  computeNextPhaseAfterBreak,
  computeNextPhaseAfterLesson,
  computeNextPhaseAfterMapHop,
  createGuidedQueue,
  DEFAULT_GUIDED_OPTIONS,
  resolveBreakKindForSlot,
  useGuidedScheduleStore,
} from '../useGuidedScheduleStore';
import { ScheduleSlotCard } from '../ScheduleSlotCard';
import { ScheduleMapHopCard } from '../ScheduleMapHopOverlay';
import type { StoredStudyScheduleBlock } from '../../../core/storage/db';

const SAMPLE_BLOCKS: StoredStudyScheduleBlock[] = [
  {
    id: 'blk_1',
    dayOfWeek: 1,
    gradeId: 'grade_5',
    subjectId: 'math',
    subjectTitle: 'Математика',
    lessonId: 'm_ch_1',
    lessonTitle: 'Звичайні дроби',
    chapterIndex: 0,
    durationMin: 20,
    breakAfterMin: 5,
    blockKind: 'lesson',
    somaticActivity: 'eye_eight',
    somaticLabel: '👀 Розминка очей',
    status: 'planned',
    order: 0,
    createdAt: 1000,
  },
  {
    id: 'blk_2',
    dayOfWeek: 1,
    gradeId: 'grade_5',
    subjectId: 'ukrainian',
    subjectTitle: 'Українська мова',
    lessonId: 'u_ch_1',
    lessonTitle: 'Фонетика та наголос',
    chapterIndex: 1,
    durationMin: 15,
    breakAfterMin: 5,
    blockKind: 'lesson',
    somaticActivity: 'double_sigh',
    somaticLabel: '🫁 Подвійний видих',
    status: 'planned',
    order: 1,
    createdAt: 1001,
  },
];

describe('Combine Engine v3 — Stage 3 Diary Cards & Guided Day Runner', () => {
  beforeEach(() => {
    useGuidedScheduleStore.getState().stopGuidedDay();
  });

  it('starts strictly in idle (opt-in only) and walks warmup -> lesson -> break -> map_hop -> next -> day_summary', () => {
    expect(useGuidedScheduleStore.getState().phase).toBe('idle');

    const started = useGuidedScheduleStore.getState().startGuidedDay({
      dayOfWeek: 1,
      blocks: SAMPLE_BLOCKS,
      options: {
        enableWarmup: true,
        breakMode: 'auto',
        enableMapHop: true,
      },
    });
    expect(started).toBe(true);
    expect(useGuidedScheduleStore.getState().phase).toBe('warmup');
    expect(useGuidedScheduleStore.getState().currentSlotIndex).toBe(0);

    // Phase 1 -> 2
    useGuidedScheduleStore.getState().advanceFromWarmup();
    expect(useGuidedScheduleStore.getState().phase).toBe('lesson');

    // Simulate soft timer extension without interrupting lesson
    useGuidedScheduleStore.getState().extendSlotTime(5);
    expect(useGuidedScheduleStore.getState().phase).toBe('lesson');
    expect(useGuidedScheduleStore.getState().lessonExtraMinutes).toBe(5);
    expect(useGuidedScheduleStore.getState().softTimeoutDismissed).toBe(true);

    // Phase 2 -> 3 (break)
    useGuidedScheduleStore.getState().completeCurrentLesson(true);
    expect(useGuidedScheduleStore.getState().phase).toBe('break');
    expect(useGuidedScheduleStore.getState().completedSlotsCount).toBe(1);

    // Phase 3 -> 4 (map_hop)
    useGuidedScheduleStore.getState().completeBreak(false);
    expect(useGuidedScheduleStore.getState().phase).toBe('map_hop');
    expect(useGuidedScheduleStore.getState().totalBreaksTaken).toBe(1);

    // Phase 4 -> Slot 2 warmup
    useGuidedScheduleStore.getState().completeMapHop();
    expect(useGuidedScheduleStore.getState().currentSlotIndex).toBe(1);
    expect(useGuidedScheduleStore.getState().phase).toBe('warmup');

    // Slot 2 warmup -> lesson -> break -> day_summary
    useGuidedScheduleStore.getState().advanceFromWarmup();
    expect(useGuidedScheduleStore.getState().phase).toBe('lesson');
    useGuidedScheduleStore.getState().completeCurrentLesson(true);
    expect(useGuidedScheduleStore.getState().phase).toBe('break');
    useGuidedScheduleStore.getState().completeBreak(false);
    expect(useGuidedScheduleStore.getState().phase).toBe('day_summary');

    useGuidedScheduleStore.getState().finishDaySummary();
    expect(useGuidedScheduleStore.getState().phase).toBe('idle');
  });

  it('supports instant safe stopGuidedDay() from any phase and handles pure transition helpers', () => {
    const queue = createGuidedQueue([
      { ...SAMPLE_BLOCKS[0], status: 'completed' },
      SAMPLE_BLOCKS[1],
    ]);
    expect(queue).toHaveLength(1);
    expect(queue[0].blockId).toBe('blk_2');

    expect(resolveBreakKindForSlot('auto', 0)).toBe('somatic');
    expect(resolveBreakKindForSlot('auto', 1)).toBe('minigame');
    expect(resolveBreakKindForSlot('none', 0)).toBe('none');

    const afterLessonNoBreak = computeNextPhaseAfterLesson({
      slots: createGuidedQueue(SAMPLE_BLOCKS),
      currentSlotIndex: 0,
      options: { enableWarmup: false, breakMode: 'none', enableMapHop: false },
    });
    expect(afterLessonNoBreak).toEqual({ phase: 'lesson', nextSlotIndex: 1 });

    const afterBreakNoMap = computeNextPhaseAfterBreak({
      slots: createGuidedQueue(SAMPLE_BLOCKS),
      currentSlotIndex: 0,
      options: { enableWarmup: false, breakMode: 'somatic', enableMapHop: false },
    });
    expect(afterBreakNoMap).toEqual({ phase: 'lesson', nextSlotIndex: 1 });

    const afterMap = computeNextPhaseAfterMapHop({
      slots: createGuidedQueue(SAMPLE_BLOCKS),
      currentSlotIndex: 0,
      options: DEFAULT_GUIDED_OPTIONS,
    });
    expect(afterMap).toEqual({ phase: 'warmup', nextSlotIndex: 1 });

    useGuidedScheduleStore.getState().startGuidedDay({
      dayOfWeek: 1,
      blocks: SAMPLE_BLOCKS,
      options: { enableWarmup: true, breakMode: 'auto', enableMapHop: true },
    });
    useGuidedScheduleStore.getState().stopGuidedDay();
    expect(useGuidedScheduleStore.getState().phase).toBe('idle');
    expect(useGuidedScheduleStore.getState().slots).toHaveLength(0);
  });

  it('renders ScheduleSlotCard and ScheduleMapHopOverlay cleanly with primary CTA and overflow menu', () => {
    const htmlCard = renderToStaticMarkup(
      React.createElement(ScheduleSlotCard, {
        index: 0,
        block: SAMPLE_BLOCKS[0],
        onStartPrimary: () => {},
        onTriggerBreak: () => {},
        onToggleStatus: () => {},
        onMoveToDay: () => {},
        onDelete: () => {},
      })
    );
    expect(htmlCard).toContain('01');
    expect(htmlCard).toContain('20 хв');
    expect(htmlCard).toContain('Математика');
    expect(htmlCard).toContain('Звичайні дроби');
    expect(htmlCard).toContain('▶ Почати');
    expect(htmlCard).toContain('⋯');

    const htmlHop = renderToStaticMarkup(
      React.createElement(ScheduleMapHopCard, {
        slots: createGuidedQueue(SAMPLE_BLOCKS),
        completedIndex: 0,
        nextIndex: 1,
        paused: false,
        progress: 0.5,
        onTogglePause: () => {},
        onProceedNow: () => {},
        onStopRoute: () => {},
      })
    );
    expect(htmlHop).toContain('Наступна точка');
    expect(htmlHop).toContain('Українська мова');
    expect(htmlHop).toContain('Перейти одразу');
    expect(htmlHop).toContain('Зупинити маршрут');
  });
});

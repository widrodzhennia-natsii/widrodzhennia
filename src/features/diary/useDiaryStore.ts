import { create } from 'zustand';
import {
  db,
  DiaryMood,
  StoredDiaryEntry,
  StoredStudyScheduleBlock,
} from '../../core/storage/db';
import { DevelopmentalContentService } from '../../services/developmentalContentService';

export const WEEKDAY_OPTIONS: Array<{ id: number; short: string; label: string }> = [
  { id: 1, short: 'Пн', label: 'Понеділок' },
  { id: 2, short: 'Вт', label: 'Вівторок' },
  { id: 3, short: 'Ср', label: 'Середа' },
  { id: 4, short: 'Чт', label: 'Четвер' },
  { id: 5, short: 'Пт', label: 'П’ятниця' },
  { id: 6, short: 'Сб', label: 'Субота' },
  { id: 7, short: 'Нд', label: 'Неділя' },
];

export const DIARY_MOOD_LABELS: Record<DiaryMood, string> = {
  calm: '🌿 Спокійно',
  curious: '🔍 Цікаво',
  tired: '🌙 Потрібен перепочинок',
  proud: '🌟 Пишаюся собою',
};

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getTodayWeekdayId(): number {
  const jsDay = new Date().getDay(); // 0=Sun..6=Sat
  return jsDay === 0 ? 7 : jsDay;
}

export type ScheduleIntensity = 'light' | 'balanced' | 'intensive';
export type SchedulePattern = 'variable' | 'steady';
type SomaticKind = NonNullable<StoredStudyScheduleBlock['somaticActivity']>;

export const SCHEDULE_INTENSITY_META: Record<
  ScheduleIntensity,
  {
    label: string;
    shortDesc: string;
    blocksCount: number;
    durationMin: number;
    breakAfterMin: number;
  }
> = {
  light: {
    label: '🌿 Легкий',
    shortDesc: '1–2 предм. · 15 хв + перерва 10 хв',
    blocksCount: 2,
    durationMin: 15,
    breakAfterMin: 10,
  },
  balanced: {
    label: '⚖️ Збалансований',
    shortDesc: '2–3 предм. · 20 хв + перерва 10 хв',
    blocksCount: 3,
    durationMin: 20,
    breakAfterMin: 10,
  },
  intensive: {
    label: '⚡ Насичений',
    shortDesc: '4 предм. · 25 хв + перерва 10 хв',
    blocksCount: 4,
    durationMin: 25,
    breakAfterMin: 10,
  },
};

export interface SubjectPlanInput {
  id: string;
  name: string;
  lessonId?: string;
  lessonTitle?: string;
  chapterIndex?: number;
  estimatedMinutes?: number;
}

export interface DiarySomaticOption {
  scenarioId?: string;
  activityId: SomaticKind;
  label: string;
  category: string;
}

export interface FsrsScheduleMeta {
  dueCardsCount: number;
  unresolvedMisconceptionsCount: number;
  focusSubjectId?: string;
  focusQuery?: string;
}

export interface DayTimeTotals {
  blockCount: number;
  studyMin: number;
  breakMin: number;
  totalMin: number;
  completedCount: number;
  completedStudyMin: number;
  completedTotalMin: number;
}

export function formatMinutesUk(totalMin: number): string {
  const safe = Math.max(0, Math.round(totalMin));
  if (safe < 60) return `${safe} хв`;
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return mins > 0 ? `${hours} год ${mins} хв` : `${hours} год`;
}

export function calculateBlocksTimeTotals(blocks: StoredStudyScheduleBlock[]): DayTimeTotals {
  let studyMin = 0;
  let breakMin = 0;
  let completedCount = 0;
  let completedStudyMin = 0;
  let completedTotalMin = 0;

  for (const blk of blocks) {
    const d = Math.max(0, blk.durationMin || 0);
    const br = Math.max(0, blk.breakAfterMin || 0);
    studyMin += d;
    breakMin += br;
    if (blk.status === 'completed') {
      completedCount += 1;
      completedStudyMin += d;
      completedTotalMin += d + br;
    }
  }

  return {
    blockCount: blocks.length,
    studyMin,
    breakMin,
    totalMin: studyMin + breakMin,
    completedCount,
    completedStudyMin,
    completedTotalMin,
  };
}

const FALLBACK_SOMATIC_OPTIONS: DiarySomaticOption[] = [
  { activityId: 'eye_eight', label: '👀 Розминка очей (∞)', category: 'eye_rest' },
  { activityId: 'double_sigh', label: '🫁 Подвійний видих', category: 'somatic_pause' },
  { activityId: 'muscle_squeeze', label: '✊ Скидання напруги', category: 'somatic_pause' },
  { activityId: 'vocal_humming', label: '🐝 Голосова розминка', category: 'voice_and_speech' },
];

export function getGradeNumberFromId(gradeId?: string): number {
  const m = String(gradeId || '').match(/(\d+)/);
  return m ? Math.max(1, Math.min(12, Number(m[1]))) : 5;
}

export function getDiarySomaticOptions(gradeId?: string): DiarySomaticOption[] {
  const gradeNum = getGradeNumberFromId(gradeId);
  const categories = ['somatic_pause', 'eye_rest', 'voice_and_speech', 'brain_break'] as const;
  const scenarios = categories.flatMap((cat) =>
    DevelopmentalContentService.getScenarios(cat, gradeNum)
  );
  if (scenarios.length === 0) return FALLBACK_SOMATIC_OPTIONS;

  const catIcon = (cat: string): string => {
    if (cat === 'eye_rest') return '👀';
    if (cat === 'voice_and_speech') return '🎙️';
    if (cat === 'brain_break') return '🧠';
    return '🧘';
  };

  return scenarios.map((sc) => ({
    scenarioId: sc.id,
    activityId: (sc.activityId || 'double_sigh') as SomaticKind,
    label: `${catIcon(sc.category)} ${sc.title}`,
    category: sc.category,
  }));
}

function resolveBlockDurationMin(subj: SubjectPlanInput, fallbackMin: number): number {
  if (typeof subj.estimatedMinutes === 'number' && Number.isFinite(subj.estimatedMinutes) && subj.estimatedMinutes > 0) {
    return Math.max(10, Math.min(45, Math.round(subj.estimatedMinutes)));
  }
  return fallbackMin;
}

function classifySubjectSphere(subjectId: string): 'stem' | 'humanities' | 'creative' {
  const id = subjectId.toLowerCase();
  if (/(math|algebra|geom|phys|chem|inform|cyber|logic)/.test(id)) return 'stem';
  if (/(ukr|lit|hist|eng|lang|civic|law)/.test(id)) return 'humanities';
  return 'creative';
}

function buildInterleavedPool(subjects: SubjectPlanInput[], dayOffset: number): SubjectPlanInput[] {
  if (subjects.length <= 1) return [...subjects];
  const buckets: Record<'stem' | 'humanities' | 'creative', SubjectPlanInput[]> = {
    stem: [],
    humanities: [],
    creative: [],
  };
  subjects.forEach((s) => {
    buckets[classifySubjectSphere(s.id)].push(s);
  });

  const rotate = <T,>(arr: T[], shift: number): T[] => {
    if (arr.length === 0) return arr;
    const k = ((shift % arr.length) + arr.length) % arr.length;
    return [...arr.slice(k), ...arr.slice(0, k)];
  };

  const stem = rotate(buckets.stem, dayOffset);
  const hum = rotate(buckets.humanities, dayOffset);
  const cre = rotate(buckets.creative, dayOffset);

  const orderedGroups =
    dayOffset % 2 === 0 ? [hum, stem, cre] : [stem, hum, cre];

  const result: SubjectPlanInput[] = [];
  const maxLen = Math.max(stem.length, hum.length, cre.length);
  for (let i = 0; i < maxLen; i++) {
    for (const grp of orderedGroups) {
      if (grp[i]) result.push(grp[i]);
    }
  }
  return result;
}

function getDayProfile(
  dayOfWeek: number,
  intensity: ScheduleIntensity,
  pattern: SchedulePattern
): { count: number; durationMin: number; breakAfterMin: number } {
  const base = SCHEDULE_INTENSITY_META[intensity];
  if (pattern === 'steady') {
    return {
      count: base.blocksCount,
      durationMin: base.durationMin,
      breakAfterMin: base.breakAfterMin,
    };
  }

  // Variable daily load curve across Mon..Sun
  switch (dayOfWeek) {
    case 1: // Пн: спокійний старт на базі обраної інтенсивності
      return {
        count: base.blocksCount,
        durationMin: base.durationMin,
        breakAfterMin: base.breakAfterMin,
      };
    case 2: // Вт: піковий день трохи більшої концентрації
      return {
        count: Math.min(5, base.blocksCount + 1),
        durationMin: Math.min(35, base.durationMin + 5),
        breakAfterMin: base.breakAfterMin,
      };
    case 3: // Ср: розвантажувальний день посеред тижня
      return {
        count: Math.max(1, base.blocksCount - 1),
        durationMin: Math.max(15, base.durationMin - 5),
        breakAfterMin: Math.min(15, base.breakAfterMin + 5),
      };
    case 4: // Чт: активний робочий день
      return {
        count: Math.min(5, base.blocksCount + (intensity === 'light' ? 1 : 0)),
        durationMin: base.durationMin,
        breakAfterMin: base.breakAfterMin,
      };
    case 5: // Пт: узагальнення перед вихідними
      return {
        count: Math.max(2, base.blocksCount),
        durationMin: Math.max(15, base.durationMin - (intensity === 'intensive' ? 5 : 0)),
        breakAfterMin: base.breakAfterMin,
      };
    case 6: // Сб: творчий / легший ритм
      return {
        count: Math.max(1, Math.min(2, base.blocksCount)),
        durationMin: 15,
        breakAfterMin: 10,
      };
    default: // Нд: м’яке повторення або хобі
      return {
        count: 1,
        durationMin: 15,
        breakAfterMin: 10,
      };
  }
}

interface DiaryState {
  entries: StoredDiaryEntry[];
  scheduleBlocks: StoredStudyScheduleBlock[];
  isLoaded: boolean;
  activeLessonStartedAt: Record<string, number>;

  loadDiary: () => Promise<void>;
  markLessonSessionStarted: (lessonId: string) => void;
  recordAutoLessonCompletion: (params: {
    gradeId?: string;
    subjectId?: string;
    subjectTitle?: string;
    lessonId: string;
    lessonTitle?: string;
    hintsUsed?: number;
    linkedNoteIds?: string[];
  }) => Promise<void>;
  recordAutoTaskCompletion: (params: {
    gradeId?: string;
    subjectId?: string;
    subjectTitle?: string;
    lessonId?: string;
    lessonTitle?: string;
    summaryText: string;
    durationMin?: number;
    hintsUsed?: number;
  }) => Promise<void>;
  addManualDiaryNote: (params: {
    dateKey?: string;
    subjectTitle?: string;
    lessonTitle?: string;
    summaryText: string;
    reflectionText?: string;
    parentNote?: string;
    mood?: DiaryMood;
  }) => Promise<void>;
  deleteDiaryEntry: (id: string) => Promise<void>;

  addScheduleBlock: (params: {
    dayOfWeek: number;
    gradeId: string;
    subjectId: string;
    subjectTitle: string;
    lessonId?: string;
    lessonTitle?: string;
    chapterIndex?: number;
    durationMin: number;
    breakAfterMin: number;
    blockKind?: 'lesson' | 'fsrs_review';
    somaticActivity?: StoredStudyScheduleBlock['somaticActivity'];
    somaticScenarioId?: string;
    somaticLabel?: string;
    reviewHint?: string;
  }) => Promise<void>;
  generateDaySchedule: (params: {
    dayOfWeek: number;
    gradeId: string;
    subjects: SubjectPlanInput[];
    intensity: ScheduleIntensity;
    pattern?: SchedulePattern;
    replaceDay?: boolean;
    includeFsrsReview?: boolean;
    fsrsMeta?: FsrsScheduleMeta;
  }) => Promise<number>;
  generateWeekSchedule: (params: {
    days: number[];
    gradeId: string;
    subjects: SubjectPlanInput[];
    intensity: ScheduleIntensity;
    pattern: SchedulePattern;
    replaceExisting?: boolean;
    includeFsrsReview?: boolean;
    fsrsMeta?: FsrsScheduleMeta;
  }) => Promise<number>;
  clearDaySchedule: (dayOfWeek: number) => Promise<void>;
  updateScheduleStatus: (id: string, status: StoredStudyScheduleBlock['status']) => Promise<void>;
  moveScheduleToDay: (id: string, dayOfWeek: number) => Promise<void>;
  deleteScheduleBlock: (id: string) => Promise<void>;
}

export const useDiaryStore = create<DiaryState>((set, get) => ({
  entries: [],
  scheduleBlocks: [],
  isLoaded: false,
  activeLessonStartedAt: {},

  loadDiary: async () => {
    try {
      const [entries, scheduleBlocks] = await Promise.all([
        db.diaryEntries.toArray(),
        db.studyScheduleBlocks.toArray(),
      ]);
      entries.sort((a, b) => b.createdAt - a.createdAt);
      scheduleBlocks.sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.order - b.order);
      set({ entries, scheduleBlocks, isLoaded: true });
    } catch {
      set({ isLoaded: true });
    }
  },

  markLessonSessionStarted: (lessonId) => {
    if (!lessonId) return;
    set((s) => ({
      activeLessonStartedAt: {
        ...s.activeLessonStartedAt,
        [lessonId]: s.activeLessonStartedAt[lessonId] || Date.now(),
      },
    }));
  },

  recordAutoLessonCompletion: async ({
    gradeId,
    subjectId,
    subjectTitle,
    lessonId,
    lessonTitle,
    hintsUsed = 0,
    linkedNoteIds = [],
  }) => {
    const now = Date.now();
    const dateKey = getTodayDateKey();
    const startedAt = get().activeLessonStartedAt[lessonId] || now - 4 * 60_000;
    const durationMin = Math.max(1, Math.round((now - startedAt) / 60_000));

    const entry: StoredDiaryEntry = {
      id: `diary_auto_${lessonId}_${now}`,
      dateKey,
      kind: 'auto_lesson',
      gradeId,
      subjectId,
      subjectTitle,
      lessonId,
      lessonTitle: lessonTitle || 'Урок',
      durationMin,
      hintsUsed,
      linkedNoteIds,
      summaryText: `Завершено урок «${lessonTitle || lessonId}» (${durationMin} хв${
        hintsUsed > 0 ? `, підказок: ${hintsUsed}` : ''
      }).`,
      createdAt: now,
      updatedAt: now,
    };

    await db.diaryEntries.put(entry);

    // Also softly mark any matching planned schedule block for today as completed
    const todayId = getTodayWeekdayId();
    const matchingBlocks = get().scheduleBlocks.filter(
      (b) =>
        b.dayOfWeek === todayId &&
        b.status === 'planned' &&
        ((lessonId && b.lessonId === lessonId) || (subjectId && b.subjectId === subjectId && !b.lessonId))
    );
    for (const blk of matchingBlocks) {
      const updated = { ...blk, status: 'completed' as const };
      await db.studyScheduleBlocks.put(updated);
    }

    set((s) => ({
      entries: [entry, ...s.entries],
      scheduleBlocks: s.scheduleBlocks.map((b) =>
        matchingBlocks.some((m) => m.id === b.id) ? { ...b, status: 'completed' } : b
      ),
    }));
  },

  recordAutoTaskCompletion: async ({
    gradeId,
    subjectId,
    subjectTitle,
    lessonId,
    lessonTitle,
    summaryText,
    durationMin,
    hintsUsed = 0,
  }) => {
    const cleanSummary = summaryText.trim();
    if (!cleanSummary) return;
    const now = Date.now();
    const dateKey = getTodayDateKey();
    const entry: StoredDiaryEntry = {
      id: `diary_task_${now}_${Math.random().toString(36).slice(2, 6)}`,
      dateKey,
      kind: 'auto_task',
      gradeId,
      subjectId,
      subjectTitle,
      lessonId,
      lessonTitle,
      durationMin:
        typeof durationMin === 'number' && Number.isFinite(durationMin) && durationMin > 0
          ? Math.round(durationMin)
          : undefined,
      hintsUsed,
      summaryText: cleanSummary,
      createdAt: now,
      updatedAt: now,
    };
    await db.diaryEntries.put(entry);
    set((s) => ({ entries: [entry, ...s.entries] }));
  },

  addManualDiaryNote: async ({
    dateKey = getTodayDateKey(),
    subjectTitle,
    lessonTitle,
    summaryText,
    reflectionText,
    parentNote,
    mood,
  }) => {
    const cleanSummary = summaryText.trim() || reflectionText?.trim() || parentNote?.trim() || '';
    if (!cleanSummary) return;
    const now = Date.now();
    const entry: StoredDiaryEntry = {
      id: `diary_manual_${now}_${Math.random().toString(36).slice(2, 6)}`,
      dateKey,
      kind: 'manual_note',
      subjectTitle: subjectTitle?.trim() || undefined,
      lessonTitle: lessonTitle?.trim() || undefined,
      summaryText: cleanSummary,
      reflectionText: reflectionText?.trim() || undefined,
      parentNote: parentNote?.trim() || undefined,
      mood,
      createdAt: now,
      updatedAt: now,
    };
    await db.diaryEntries.put(entry);
    set((s) => ({ entries: [entry, ...s.entries] }));
  },

  deleteDiaryEntry: async (id) => {
    await db.diaryEntries.delete(id);
    set((s) => ({ entries: s.entries.filter((e) => e.id !== id) }));
  },

  addScheduleBlock: async (params) => {
    const now = Date.now();
    const currentDayItems = get().scheduleBlocks.filter((b) => b.dayOfWeek === params.dayOfWeek);
    const block: StoredStudyScheduleBlock = {
      id: `sched_${now}_${Math.random().toString(36).slice(2, 6)}`,
      dayOfWeek: params.dayOfWeek,
      gradeId: params.gradeId,
      subjectId: params.subjectId,
      subjectTitle: params.subjectTitle,
      lessonId: params.lessonId,
      lessonTitle: params.lessonTitle,
      chapterIndex: params.chapterIndex,
      durationMin: params.durationMin,
      breakAfterMin: params.breakAfterMin,
      blockKind: params.blockKind || 'lesson',
      somaticActivity: params.somaticActivity,
      somaticScenarioId: params.somaticScenarioId,
      somaticLabel: params.somaticLabel,
      reviewHint: params.reviewHint,
      status: 'planned',
      order: currentDayItems.length,
      createdAt: now,
    };
    await db.studyScheduleBlocks.put(block);
    set((s) => ({
      scheduleBlocks: [...s.scheduleBlocks, block].sort(
        (a, b) => a.dayOfWeek - b.dayOfWeek || a.order - b.order
      ),
    }));
  },

  generateDaySchedule: async ({
    dayOfWeek,
    gradeId,
    subjects,
    intensity,
    pattern = 'steady',
    replaceDay = true,
    includeFsrsReview = false,
    fsrsMeta,
  }) => {
    if (subjects.length === 0) return 0;
    const now = Date.now();
    const existing = get().scheduleBlocks;
    const toDeleteIds = replaceDay
      ? existing.filter((b) => b.dayOfWeek === dayOfWeek).map((b) => b.id)
      : [];
    const baseRemaining = replaceDay
      ? existing.filter((b) => b.dayOfWeek !== dayOfWeek)
      : existing;

    const existingDayCount = replaceDay
      ? 0
      : baseRemaining.filter((b) => b.dayOfWeek === dayOfWeek).length;

    const profile = getDayProfile(dayOfWeek, intensity, pattern);
    const pool = buildInterleavedPool(subjects, dayOfWeek - 1);
    const targetCount = Math.min(profile.count, pool.length);
    const somaticPool = getDiarySomaticOptions(gradeId);

    const newBlocks: StoredStudyScheduleBlock[] = [];
    let orderOffset = 0;

    if (
      includeFsrsReview &&
      fsrsMeta &&
      (fsrsMeta.dueCardsCount > 0 || fsrsMeta.unresolvedMisconceptionsCount > 0)
    ) {
      const pauseOpt = somaticPool[dayOfWeek % somaticPool.length];
      const parts: string[] = [];
      if (fsrsMeta.dueCardsCount > 0) parts.push(`FSRS-карток: ${fsrsMeta.dueCardsCount}`);
      if (fsrsMeta.unresolvedMisconceptionsCount > 0) {
        parts.push(`активних оман: ${fsrsMeta.unresolvedMisconceptionsCount}`);
      }
      newBlocks.push({
        id: `sched_fsrs_${now}_${dayOfWeek}`,
        dayOfWeek,
        gradeId,
        subjectId: fsrsMeta.focusSubjectId || 'fsrs_review',
        subjectTitle: '🧠 Вікно повторення (FSRS)',
        lessonId: fsrsMeta.focusQuery,
        lessonTitle: parts.join(' · ') || 'Інтервальне закріплення теорії',
        durationMin: 10,
        breakAfterMin: 5,
        blockKind: 'fsrs_review',
        somaticActivity: pauseOpt?.activityId || 'eye_eight',
        somaticScenarioId: pauseOpt?.scenarioId,
        somaticLabel: pauseOpt?.label,
        reviewHint: parts.join(' · '),
        status: 'planned',
        order: existingDayCount,
        createdAt: now,
      });
      orderOffset = 1;
    }

    for (let i = 0; i < targetCount; i++) {
      const subj = pool[i];
      const pauseOpt = somaticPool[(dayOfWeek + i + orderOffset) % somaticPool.length];
      newBlocks.push({
        id: `sched_${now}_${dayOfWeek}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        dayOfWeek,
        gradeId,
        subjectId: subj.id,
        subjectTitle: subj.name,
        lessonId: subj.lessonId,
        lessonTitle: subj.lessonTitle,
        chapterIndex: subj.chapterIndex,
        durationMin: resolveBlockDurationMin(subj, profile.durationMin),
        breakAfterMin: profile.breakAfterMin,
        blockKind: 'lesson',
        somaticActivity: pauseOpt?.activityId || 'double_sigh',
        somaticScenarioId: pauseOpt?.scenarioId,
        somaticLabel: pauseOpt?.label,
        status: 'planned',
        order: existingDayCount + orderOffset + i,
        createdAt: now + orderOffset + i,
      });
    }

    if (toDeleteIds.length > 0) {
      await db.studyScheduleBlocks.bulkDelete(toDeleteIds);
    }
    if (newBlocks.length > 0) {
      await db.studyScheduleBlocks.bulkPut(newBlocks);
    }

    set({
      scheduleBlocks: [...baseRemaining, ...newBlocks].sort(
        (a, b) => a.dayOfWeek - b.dayOfWeek || a.order - b.order
      ),
    });
    return newBlocks.length;
  },

  generateWeekSchedule: async ({
    days,
    gradeId,
    subjects,
    intensity,
    pattern,
    replaceExisting = true,
    includeFsrsReview = false,
    fsrsMeta,
  }) => {
    if (subjects.length === 0 || days.length === 0) return 0;
    const now = Date.now();
    const existing = get().scheduleBlocks;
    const daySet = new Set(days);
    const toDeleteIds = replaceExisting
      ? existing.filter((b) => daySet.has(b.dayOfWeek)).map((b) => b.id)
      : [];
    const baseRemaining = replaceExisting
      ? existing.filter((b) => !daySet.has(b.dayOfWeek))
      : existing;

    const somaticPool = getDiarySomaticOptions(gradeId);
    const hasFsrsWork = Boolean(
      includeFsrsReview &&
        fsrsMeta &&
        (fsrsMeta.dueCardsCount > 0 || fsrsMeta.unresolvedMisconceptionsCount > 0)
    );

    const newBlocks: StoredStudyScheduleBlock[] = [];
    days.forEach((dayOfWeek, dayIdx) => {
      const profile = getDayProfile(dayOfWeek, intensity, pattern);
      const pool = buildInterleavedPool(subjects, dayIdx + (pattern === 'variable' ? dayOfWeek : 0));
      const targetCount = Math.min(profile.count, pool.length);
      const startOrder = replaceExisting
        ? 0
        : baseRemaining.filter((b) => b.dayOfWeek === dayOfWeek).length;

      let orderOffset = 0;
      if (hasFsrsWork && fsrsMeta && dayIdx % 2 === 0) {
        const pauseOpt = somaticPool[(dayOfWeek + dayIdx) % somaticPool.length];
        const parts: string[] = [];
        if (fsrsMeta.dueCardsCount > 0) parts.push(`FSRS-карток: ${fsrsMeta.dueCardsCount}`);
        if (fsrsMeta.unresolvedMisconceptionsCount > 0) {
          parts.push(`оман: ${fsrsMeta.unresolvedMisconceptionsCount}`);
        }
        newBlocks.push({
          id: `sched_fsrs_${now}_${dayOfWeek}_${dayIdx}`,
          dayOfWeek,
          gradeId,
          subjectId: fsrsMeta.focusSubjectId || 'fsrs_review',
          subjectTitle: '🧠 Вікно повторення (FSRS)',
          lessonId: fsrsMeta.focusQuery,
          lessonTitle: parts.join(' · ') || 'Інтервальне закріплення теорії',
          durationMin: 10,
          breakAfterMin: 5,
          blockKind: 'fsrs_review',
          somaticActivity: pauseOpt?.activityId || 'eye_eight',
          somaticScenarioId: pauseOpt?.scenarioId,
          somaticLabel: pauseOpt?.label,
          reviewHint: parts.join(' · '),
          status: 'planned',
          order: startOrder,
          createdAt: now + dayIdx * 10,
        });
        orderOffset = 1;
      }

      for (let i = 0; i < targetCount; i++) {
        const subj = pool[i];
        const pauseOpt = somaticPool[(dayOfWeek + i + orderOffset) % somaticPool.length];
        newBlocks.push({
          id: `sched_${now}_${dayOfWeek}_${i}_${Math.random().toString(36).slice(2, 5)}`,
          dayOfWeek,
          gradeId,
          subjectId: subj.id,
          subjectTitle: subj.name,
          lessonId: subj.lessonId,
          lessonTitle: subj.lessonTitle,
          chapterIndex: subj.chapterIndex,
          durationMin: resolveBlockDurationMin(subj, profile.durationMin),
          breakAfterMin: profile.breakAfterMin,
          blockKind: 'lesson',
          somaticActivity: pauseOpt?.activityId || 'double_sigh',
          somaticScenarioId: pauseOpt?.scenarioId,
          somaticLabel: pauseOpt?.label,
          status: 'planned',
          order: startOrder + orderOffset + i,
          createdAt: now + dayIdx * 10 + orderOffset + i,
        });
      }
    });

    if (toDeleteIds.length > 0) {
      await db.studyScheduleBlocks.bulkDelete(toDeleteIds);
    }
    if (newBlocks.length > 0) {
      await db.studyScheduleBlocks.bulkPut(newBlocks);
    }

    set({
      scheduleBlocks: [...baseRemaining, ...newBlocks].sort(
        (a, b) => a.dayOfWeek - b.dayOfWeek || a.order - b.order
      ),
    });
    return newBlocks.length;
  },

  clearDaySchedule: async (dayOfWeek) => {
    const ids = get()
      .scheduleBlocks.filter((b) => b.dayOfWeek === dayOfWeek)
      .map((b) => b.id);
    if (ids.length === 0) return;
    await db.studyScheduleBlocks.bulkDelete(ids);
    set((s) => ({
      scheduleBlocks: s.scheduleBlocks.filter((b) => b.dayOfWeek !== dayOfWeek),
    }));
  },

  updateScheduleStatus: async (id, status) => {
    const existing = get().scheduleBlocks.find((b) => b.id === id);
    if (!existing) return;
    const updated: StoredStudyScheduleBlock = { ...existing, status };
    await db.studyScheduleBlocks.put(updated);
    set((s) => ({
      scheduleBlocks: s.scheduleBlocks.map((b) => (b.id === id ? updated : b)),
    }));
  },

  moveScheduleToDay: async (id, dayOfWeek) => {
    const existing = get().scheduleBlocks.find((b) => b.id === id);
    if (!existing) return;
    const updated: StoredStudyScheduleBlock = {
      ...existing,
      dayOfWeek,
      status: 'planned',
    };
    await db.studyScheduleBlocks.put(updated);
    set((s) => ({
      scheduleBlocks: s.scheduleBlocks
        .map((b) => (b.id === id ? updated : b))
        .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.order - b.order),
    }));
  },

  deleteScheduleBlock: async (id) => {
    await db.studyScheduleBlocks.delete(id);
    set((s) => ({
      scheduleBlocks: s.scheduleBlocks.filter((b) => b.id !== id),
    }));
  },
}));

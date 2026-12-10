import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { ScenarioBuilderService } from '../../services/scenarioBuilderService';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { CurriculumContextBridge } from '../../services/pedagogy/curriculumContextBridge';
import { OfflineGlossaryService } from '../../services/offlineGlossaryService';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useMasteryStore } from '../../core/state/useMasteryStore';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { useNotebookStore } from '../notebook/useNotebookStore';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { SomaticPauseModal, SomaticActivityId } from '../story-player/SomaticPauseModal';
import {
  DIARY_MOOD_LABELS,
  DiarySomaticOption,
  FsrsScheduleMeta,
  SCHEDULE_INTENSITY_META,
  ScheduleIntensity,
  SchedulePattern,
  SubjectPlanInput,
  WEEKDAY_OPTIONS,
  calculateBlocksTimeTotals,
  formatMinutesUk,
  getDiarySomaticOptions,
  getTodayDateKey,
  getTodayWeekdayId,
  useDiaryStore,
} from './useDiaryStore';
import { ScheduleSlotCard } from './ScheduleSlotCard';
import { GuidedBreakMode, useGuidedScheduleStore } from './useGuidedScheduleStore';
import { DiaryMood, StoredStudyScheduleBlock } from '../../core/storage/db';

interface DiaryAndScheduleModalProps {
  isOpen: boolean;
  initialTab?: 'schedule' | 'diary';
  onClose: () => void;
}

const DURATION_OPTIONS = [15, 20, 25, 30, 45];
const BREAK_OPTIONS = [5, 10, 15];
type DiarySomaticActivity = NonNullable<StoredStudyScheduleBlock['somaticActivity']>;

const WEEK_RANGE_PRESETS: Array<{ id: 'mon_fri' | 'mon_sat' | 'all'; label: string; days: number[] }> = [
  { id: 'mon_fri', label: 'Пн–Пт (5 дн.)', days: [1, 2, 3, 4, 5] },
  { id: 'mon_sat', label: 'Пн–Сб (6 дн.)', days: [1, 2, 3, 4, 5, 6] },
  { id: 'all', label: 'Усі 7 днів', days: [1, 2, 3, 4, 5, 6, 7] },
];

export const DiaryAndScheduleModal: React.FC<DiaryAndScheduleModalProps> = ({
  isOpen,
  initialTab = 'schedule',
  onClose,
}) => {
  const {
    entries,
    scheduleBlocks,
    isLoaded,
    loadDiary,
    addManualDiaryNote,
    deleteDiaryEntry,
    addScheduleBlock,
    generateDaySchedule,
    generateWeekSchedule,
    clearDaySchedule,
    updateScheduleStatus,
    moveScheduleToDay,
    deleteScheduleBlock,
  } = useDiaryStore();

  const { notes, isLoaded: notesLoaded, loadNotes } = useNotebookStore();
  const {
    selectedGradeId,
    setSelectedGradeId,
    setSelectedSubjectId,
    setActiveView,
    setPracticeModeOnly,
    openGlossary,
  } = useSessionStore();
  const { profile, markQuestStarted, setSubjectChapterIndex, setSelectedSubject } = useProfileStore();
  const {
    misconceptions,
    hydrated: masteryHydrated,
    hydrateMastery,
  } = useMasteryStore();
  const { notify } = useFeedbackStore();
  const {
    phase: guidedPhase,
    options: guidedOptions,
    updateDefaultOptions: updateGuidedOptions,
    startGuidedDay,
    setPaused: setGuidedPaused,
  } = useGuidedScheduleStore();

  const [activeTab, setActiveTab] = useState<'schedule' | 'diary'>(initialTab);
  const [selectedDay, setSelectedDay] = useState<number>(() => getTodayWeekdayId());

  const contentVersion = useSyncExternalStore(
    ContentLoaderService.subscribeContentVersion,
    ContentLoaderService.getContentVersion
  );

  // Smart auto-combination settings (low-click planner)
  const grades = useMemo(() => {
    void contentVersion;
    return ContentLoaderService.getGrades();
  }, [contentVersion]);
  const [planGradeId, setPlanGradeId] = useState<string>(selectedGradeId || 'grade_5');

  useEffect(() => {
    if (!isOpen) return;
    void ContentLoaderService.loadGradeContent(planGradeId || 'grade_5');
  }, [isOpen, planGradeId]);

  const [intensity, setIntensity] = useState<ScheduleIntensity>('balanced');
  const [pattern, setPattern] = useState<SchedulePattern>('variable');
  const [weekRangeId, setWeekRangeId] = useState<'mon_fri' | 'mon_sat' | 'all'>('mon_fri');
  const [excludedSubjectIds, setExcludedSubjectIds] = useState<Record<string, boolean>>({});
  const [includeFsrsReview, setIncludeFsrsReview] = useState<boolean>(true);
  const [dueFsrsCount, setDueFsrsCount] = useState<number>(0);

  const availableSubjects = useMemo(
    () => grades.find((g) => g.id === planGradeId)?.subjects || [],
    [grades, planGradeId]
  );

  const somaticOptions: DiarySomaticOption[] = useMemo(
    () => getDiarySomaticOptions(planGradeId),
    [planGradeId]
  );

  // Manual fine-tuning builder form state
  const [planSubjectId, setPlanSubjectId] = useState<string>('');
  const resolvedPlanSubjectId = planSubjectId || availableSubjects[0]?.id || '';
  const availableChapters = useMemo(
    () => ContentLoaderService.getChaptersForSubject(resolvedPlanSubjectId, planGradeId),
    [resolvedPlanSubjectId, planGradeId]
  );
  const [planChapterIndex, setPlanChapterIndex] = useState<number>(0);
  const [planDuration, setPlanDuration] = useState<number>(20);
  const [planBreak, setPlanBreak] = useState<number>(10);
  const [planSomaticKey, setPlanSomaticKey] = useState<string>(
    () => somaticOptions[0]?.scenarioId || somaticOptions[0]?.activityId || 'eye_eight'
  );

  // Somatic break runner state (supports real YAML scenario)
  const [activeBreak, setActiveBreak] = useState<{
    activityId: SomaticActivityId;
    scenarioId?: string;
  } | null>(null);

  // Manual diary note form state
  const [diaryDate, setDiaryDate] = useState<string>(() => getTodayDateKey());
  const [diaryMood, setDiaryMood] = useState<DiaryMood>('calm');
  const [diaryReflection, setDiaryReflection] = useState('');
  const [diaryParentNote, setDiaryParentNote] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    if (!isLoaded) loadDiary();
    if (!notesLoaded) loadNotes();
    if (!masteryHydrated) hydrateMastery();
    OfflineGlossaryService.getSrsQueue()
      .then((cards) => {
        const due = cards.filter((c) => c.nextReviewAt <= Date.now()).length;
        setDueFsrsCount(due);
      })
      .catch(() => setDueFsrsCount(0));
  }, [isOpen, initialTab, isLoaded, loadDiary, notesLoaded, loadNotes, masteryHydrated, hydrateMastery]);

  useEffect(() => {
    if (availableSubjects.length > 0 && !availableSubjects.some((s) => s.id === planSubjectId)) {
      setPlanSubjectId(availableSubjects[0].id);
      setPlanChapterIndex(0);
    }
  }, [availableSubjects, planSubjectId]);

  useEffect(() => {
    if (
      somaticOptions.length > 0 &&
      !somaticOptions.some((opt) => (opt.scenarioId || opt.activityId) === planSomaticKey)
    ) {
      setPlanSomaticKey(somaticOptions[0].scenarioId || somaticOptions[0].activityId);
    }
  }, [somaticOptions, planSomaticKey]);

  const dayBlocks = useMemo(
    () => scheduleBlocks.filter((b) => b.dayOfWeek === selectedDay),
    [scheduleBlocks, selectedDay]
  );

  const dayTotals = useMemo(() => calculateBlocksTimeTotals(dayBlocks), [dayBlocks]);
  const weekTotals = useMemo(() => calculateBlocksTimeTotals(scheduleBlocks), [scheduleBlocks]);

  const dayTotalsById = useMemo(() => {
    const map: Record<number, ReturnType<typeof calculateBlocksTimeTotals>> = {};
    for (const d of WEEKDAY_OPTIONS) {
      map[d.id] = calculateBlocksTimeTotals(
        scheduleBlocks.filter((b) => b.dayOfWeek === d.id)
      );
    }
    return map;
  }, [scheduleBlocks]);

  const activeSubjectPool: SubjectPlanInput[] = useMemo(() => {
    const included = availableSubjects.filter((s) => !excludedSubjectIds[s.id]);
    return included.map((s) => {
      const chapters = ContentLoaderService.getChaptersForSubject(s.id, planGradeId);
      const nextCh =
        CurriculumContextBridge.getNextUnfinishedChapter(
          planGradeId,
          s.id,
          profile.completedQuestIds
        ) || chapters[0];
      const nextIdx = nextCh ? Math.max(0, chapters.findIndex((c) => c.id === nextCh.id)) : undefined;
      return {
        id: s.id,
        name: s.name,
        lessonId: nextCh?.id,
        lessonTitle: nextCh?.title,
        chapterIndex: nextIdx,
        estimatedMinutes: nextCh?.estimatedMinutes,
      };
    });
  }, [availableSubjects, excludedSubjectIds, planGradeId, profile.completedQuestIds]);

  const unresolvedMisconceptions = useMemo(
    () => misconceptions.filter((m) => !m.resolved),
    [misconceptions]
  );

  const fsrsMeta: FsrsScheduleMeta = useMemo(
    () => ({
      dueCardsCount: dueFsrsCount,
      unresolvedMisconceptionsCount: unresolvedMisconceptions.length,
      focusSubjectId: unresolvedMisconceptions[0]?.subjectId,
    }),
    [dueFsrsCount, unresolvedMisconceptions]
  );

  const groupedDiaryByDate = useMemo(() => {
    const map = new Map<string, typeof entries>();
    entries.forEach((e) => {
      const list = map.get(e.dateKey) || [];
      list.push(e);
      map.set(e.dateKey, list);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [entries]);

  const totalDiaryStudyMin = useMemo(
    () => entries.reduce((sum, e) => sum + (e.durationMin || 0), 0),
    [entries]
  );

  const selectedDayMeta = WEEKDAY_OPTIONS.find((d) => d.id === selectedDay);
  const selectedIntensityMeta = SCHEDULE_INTENSITY_META[intensity];
  const resolvedSelectedSomatic = useMemo(
    () =>
      somaticOptions.find((opt) => (opt.scenarioId || opt.activityId) === planSomaticKey) ||
      somaticOptions[0],
    [somaticOptions, planSomaticKey]
  );

  const handleToggleSubjectPool = (subjectId: string) => {
    setExcludedSubjectIds((prev) => ({
      ...prev,
      [subjectId]: !prev[subjectId],
    }));
  };

  const handleQuickAddSubject = async (subjId: string, subjName: string) => {
    const chapters = ContentLoaderService.getChaptersForSubject(subjId, planGradeId);
    const ch =
      CurriculumContextBridge.getNextUnfinishedChapter(
        planGradeId,
        subjId,
        profile.completedQuestIds
      ) || chapters[0];
    const chIdx = ch ? Math.max(0, chapters.findIndex((c) => c.id === ch.id)) : undefined;
    const durationMin = ch?.estimatedMinutes
      ? Math.max(10, Math.min(45, Math.round(ch.estimatedMinutes)))
      : selectedIntensityMeta.durationMin;
    await addScheduleBlock({
      dayOfWeek: selectedDay,
      gradeId: planGradeId,
      subjectId: subjId,
      subjectTitle: subjName,
      lessonId: ch?.id,
      lessonTitle: ch?.title,
      chapterIndex: chIdx,
      durationMin,
      breakAfterMin: selectedIntensityMeta.breakAfterMin,
      somaticActivity: resolvedSelectedSomatic?.activityId || 'eye_eight',
      somaticScenarioId: resolvedSelectedSomatic?.scenarioId,
      somaticLabel: resolvedSelectedSomatic?.label,
    });
    notify(`➕ Додано «${subjName}» (${durationMin} + ${selectedIntensityMeta.breakAfterMin} хв).`, 'success');
  };

  const handleAutoCombineDay = async () => {
    if (activeSubjectPool.length === 0) {
      notify('Оберіть хоча б один предмет для автокомбінування.', 'info');
      return;
    }
    const count = await generateDaySchedule({
      dayOfWeek: selectedDay,
      gradeId: planGradeId,
      subjects: activeSubjectPool,
      intensity,
      pattern,
      replaceDay: true,
      includeFsrsReview,
      fsrsMeta,
    });
    notify(
      `✨ На ${selectedDayMeta?.label.toLowerCase()} автоматично скомбіновано занять: ${count}.`,
      'success'
    );
  };

  const handleAutoCombineWeek = async () => {
    if (activeSubjectPool.length === 0) {
      notify('Оберіть хоча б один предмет для автокомбінування.', 'info');
      return;
    }
    const preset = WEEK_RANGE_PRESETS.find((p) => p.id === weekRangeId) || WEEK_RANGE_PRESETS[0];
    const totalCreated = await generateWeekSchedule({
      days: preset.days,
      gradeId: planGradeId,
      subjects: activeSubjectPool,
      intensity,
      pattern,
      replaceExisting: true,
      includeFsrsReview,
      fsrsMeta,
    });
    notify(
      `🗓️ Скомбіновано тиждень (${preset.label}, ${
        pattern === 'variable' ? 'змінний ритм' : 'сталий ритм'
      }): ${totalCreated} занять.`,
      'success'
    );
  };

  const handleAddPlanBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const subj = availableSubjects.find((s) => s.id === resolvedPlanSubjectId);
    if (!subj) return;
    const ch = availableChapters[planChapterIndex] || availableChapters[0];
    await addScheduleBlock({
      dayOfWeek: selectedDay,
      gradeId: planGradeId,
      subjectId: subj.id,
      subjectTitle: subj.name,
      lessonId: ch?.id,
      lessonTitle: ch?.title,
      chapterIndex: ch ? planChapterIndex : undefined,
      durationMin: planDuration,
      breakAfterMin: planBreak,
      somaticActivity: resolvedSelectedSomatic?.activityId || 'eye_eight',
      somaticScenarioId: resolvedSelectedSomatic?.scenarioId,
      somaticLabel: resolvedSelectedSomatic?.label,
    });
    notify('📅 Заняття додано у спокійний розклад дня.', 'success');
  };

  const handleLaunchScheduledBlock = (
    block: StoredStudyScheduleBlock,
    fsrsTarget: 'micro_feed' | 'glossary' = 'glossary'
  ) => {
    if (block.blockKind === 'fsrs_review') {
      const subjectFilter = block.subjectId && block.subjectId !== 'fsrs_review' ? block.subjectId : '';
      onClose();
      if (fsrsTarget === 'micro_feed') {
        useMicroFeedStore.getState().requestOpenFeed({
          focusMode: 'fsrs_review',
          gradeIds: block.gradeId ? [block.gradeId] : undefined,
          subjectIdFilter: subjectFilter || undefined,
          previewLabel: block.lessonTitle || 'Вікно повторення (FSRS)',
        });
      } else {
        openGlossary('', subjectFilter, 'srs');
      }
      return;
    }

    const gradeObj = grades.find((g) => g.id === block.gradeId) || grades[4] || grades[0];
    const chapters = ContentLoaderService.getChaptersForSubject(block.subjectId, block.gradeId);
    let targetIdx = Math.max(0, block.chapterIndex ?? 0);
    if (block.lessonId) {
      const foundIdx = chapters.findIndex((c) => c.id === block.lessonId);
      if (foundIdx !== -1) targetIdx = foundIdx;
    }
    const targetChapter = chapters[targetIdx] || chapters[0];

    setSelectedGradeId(block.gradeId);
    setSelectedSubjectId(block.subjectId);
    setSelectedSubject(gradeObj?.gradeNumber || 5, block.subjectId);
    setPracticeModeOnly(false);

    if (targetChapter) {
      setSubjectChapterIndex(block.subjectId, targetIdx, 0);
      markQuestStarted(targetChapter.id);
      ScenarioBuilderService.loadChapterScenario(targetChapter, block.subjectId);
    }

    onClose();
    setActiveView('game');
  };

  const handleSaveManualDiary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diaryReflection.trim() && !diaryParentNote.trim()) return;
    await addManualDiaryNote({
      dateKey: diaryDate,
      summaryText: diaryReflection.trim() || diaryParentNote.trim(),
      reflectionText: diaryReflection.trim(),
      parentNote: diaryParentNote.trim(),
      mood: diaryMood,
    });
    setDiaryReflection('');
    setDiaryParentNote('');
    notify('📖 Запис додано у живий щоденник.', 'success');
  };

  const handleExportDiaryJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      entries,
      scheduleBlocks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nush_diary_${getTodayDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pacingStatusLabel =
    dayTotals.totalMin === 0
      ? 'Вільний день'
      : dayTotals.totalMin <= 60
      ? '🌿 Легкий темп'
      : dayTotals.totalMin <= 120
      ? '⚖️ Збалансований день'
      : '⚡ Насичений день · важливі перерви';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="📅 Щоденник учня та спокійний розклад"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-3.5 min-w-0 max-w-full">
        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`flex-1 py-2 px-3 rounded cursor-pointer transition-colors ${
              activeTab === 'schedule'
                ? 'bg-[var(--accent)] text-[var(--accent-text)] font-extrabold'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            📅 Розклад і бюджет часу
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('diary')}
            className={`flex-1 py-2 px-3 rounded cursor-pointer transition-colors ${
              activeTab === 'diary'
                ? 'bg-[var(--accent)] text-[var(--accent-text)] font-extrabold'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            📖 Живий щоденник ({entries.length})
          </button>
        </div>

        {activeTab === 'schedule' && (
          <div className="space-y-3.5">
            {/* Total Time Accounting Summary (Day + Week) */}
            <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-extrabold">
                  ⏱️ {selectedDayMeta?.label}: {dayTotals.blockCount} зан. · Разом{' '}
                  <span className="underline decoration-dotted">
                    {formatMinutesUk(dayTotals.totalMin)}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] text-[11px] font-bold">
                  {pacingStatusLabel}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold tabular-nums">
                <span>Заняття: {formatMinutesUk(dayTotals.studyMin)}</span>
                <span>Перерви: {formatMinutesUk(dayTotals.breakMin)}</span>
                {dayTotals.completedCount > 0 && (
                  <span>
                    Опрацьовано: {dayTotals.completedCount}/{dayTotals.blockCount} (
                    {formatMinutesUk(dayTotals.completedTotalMin)})
                  </span>
                )}
              </div>
              <div className="pt-1 border-t border-[var(--hl-border)]/40 text-[11px] font-semibold tabular-nums opacity-95">
                🗓️ Увесь тиждень: {weekTotals.blockCount} зан. · Уроки{' '}
                {formatMinutesUk(weekTotals.studyMin)} + перерви{' '}
                {formatMinutesUk(weekTotals.breakMin)} ={' '}
                <strong>{formatMinutesUk(weekTotals.totalMin)}</strong>
              </div>
            </div>

            {/* Weekday selector with block counts & day duration */}
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_OPTIONS.map((d) => {
                const stats = dayTotalsById[d.id];
                const isToday = d.id === getTodayWeekdayId();
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDay(d.id)}
                    className={`px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer tabular-nums ${
                      selectedDay === d.id
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                        : 'bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text)]'
                    }`}
                  >
                    {d.short}
                    {isToday ? '·с' : ''}
                    {stats && stats.blockCount > 0
                      ? ` (${stats.blockCount} · ${formatMinutesUk(stats.totalMin)})`
                      : ''}
                  </button>
                );
              })}
            </div>

            {/* Low-Click Auto-Combination Studio */}
            <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-extrabold text-[var(--primary-dark)]">
                  ⚡ Швидке комбінування у 1 клік
                </div>
                <select
                  value={planGradeId}
                  onChange={(e) => setPlanGradeId(e.target.value)}
                  className="input-field py-1 px-2 text-xs w-auto max-w-full"
                  aria-label="Клас для розкладу"
                >
                  {grades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Intensity scale & Day-to-day rhythm mode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[var(--text-muted)]">
                    Насиченість предметами та шкала часу:
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(['light', 'balanced', 'intensive'] as ScheduleIntensity[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setIntensity(lvl)}
                        className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                          intensity === lvl
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                            : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
                        }`}
                      >
                        {SCHEDULE_INTENSITY_META[lvl].label}
                      </button>
                    ))}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {selectedIntensityMeta.shortDesc}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[var(--text-muted)]">
                    Ритм тижня (день до дня):
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => setPattern('variable')}
                      className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                        pattern === 'variable'
                          ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                          : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
                      }`}
                    >
                      🌊 Змінний по днях
                    </button>
                    <button
                      type="button"
                      onClick={() => setPattern('steady')}
                      className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                        pattern === 'steady'
                          ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-text)]'
                          : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)]'
                      }`}
                    >
                      📐 Сталий щодня
                    </button>
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {pattern === 'variable'
                      ? 'Вт/Чт глибші, Ср/Сб легші — предмети чергуються.'
                      : 'Однакове навантаження щодня, предмети змінюються.'}
                  </div>
                </div>
              </div>

              {/* Subject Pool Chips + 1-click single add */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">
                    Предмети у пулі ({activeSubjectPool.length}/{availableSubjects.length}) — клік вмикає/вимикає, «+» додає одразу:
                  </span>
                  <select
                    value={weekRangeId}
                    onChange={(e) =>
                      setWeekRangeId(e.target.value as 'mon_fri' | 'mon_sat' | 'all')
                    }
                    className="input-field py-0.5 px-2 text-[11px] w-auto"
                    aria-label="Дні тижня для авторозкладу"
                  >
                    {WEEK_RANGE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {availableSubjects.map((s) => {
                    const included = !excludedSubjectIds[s.id];
                    return (
                      <div
                        key={s.id}
                        className={`inline-flex items-center rounded-[var(--radius-sm)] border text-[11px] font-bold overflow-hidden ${
                          included
                            ? 'bg-[var(--surface)] border-[var(--accent)] text-[var(--text)]'
                            : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] opacity-60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleSubjectPool(s.id)}
                          className="px-2 py-1 cursor-pointer hover:bg-[var(--surface-hover)]"
                          title={included ? 'Виключити з автокомбінування' : 'Повернути в автокомбінування'}
                        >
                          {included ? '✓ ' : ''}
                          {s.iconName} {s.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickAddSubject(s.id, s.name)}
                          className="px-2 py-1 border-l border-[var(--border)] bg-[var(--surface-alt)] hover:bg-[var(--hl-bg)] cursor-pointer font-extrabold"
                          title={`Швидко додати 1 блок «${s.name}» на ${selectedDayMeta?.short}`}
                          aria-label={`Швидко додати ${s.name}`}
                        >
                          +
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <label className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] cursor-pointer">
                <span className="inline-flex items-center gap-2 font-bold text-[var(--text)]">
                  <input
                    type="checkbox"
                    checked={includeFsrsReview}
                    onChange={(e) => setIncludeFsrsReview(e.target.checked)}
                    className="w-4 h-4 accent-[var(--accent)]"
                  />
                  <span>🧠 + Включати вікно повторення (FSRS) на початок дня</span>
                </span>
                <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                  {dueFsrsCount > 0 || unresolvedMisconceptions.length > 0
                    ? `До повторення: ${dueFsrsCount} карток · оман: ${unresolvedMisconceptions.length}`
                    : 'Черга FSRS порожня (автоматично активується після перших карток)'}
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleAutoCombineDay}
                  disabled={activeSubjectPool.length === 0}
                >
                  ✨ Скомбінувати день ({selectedDayMeta?.short})
                </Button>
                <Button
                  type="button"
                  variant="accent"
                  size="sm"
                  onClick={handleAutoCombineWeek}
                  disabled={activeSubjectPool.length === 0}
                >
                  🗓️ Скомбінувати тиждень
                </Button>
                {dayBlocks.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => clearDaySchedule(selectedDay)}
                  >
                    🧹 Очистити {selectedDayMeta?.short}
                  </Button>
                )}
              </div>
            </div>

            {/* Opt-In Guided Day Runner (Manual Trigger Only) */}
            {(dayBlocks.length > 0 || guidedPhase !== 'idle') && (
              <div className="p-3 rounded-[var(--radius-sm)] border-2 border-[var(--accent)]/60 bg-[var(--surface)] space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-extrabold text-[var(--primary-dark)]">
                      🧭 Керований Провідник дня за розкладом
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Ручний запуск: послідовні уроки з м’яким таймером, паузами й переходом по мапі.
                    </div>
                  </div>
                  {guidedPhase !== 'idle' ? (
                    <Button
                      type="button"
                      variant="accent"
                      size="sm"
                      onClick={() => {
                        setGuidedPaused(false);
                        onClose();
                      }}
                    >
                      ▶ Продовжити маршрут дня
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={dayBlocks.length === 0}
                      onClick={() => {
                        const started = startGuidedDay({
                          dayOfWeek: selectedDay,
                          blocks: dayBlocks,
                          options: guidedOptions,
                        });
                        if (started) {
                          onClose();
                          notify('🧭 Маршрут дня активовано.', 'success');
                        }
                      }}
                    >
                      ▶ Запустити день за розкладом
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-[var(--border)] text-[11px]">
                  <label className="flex items-center gap-1.5 font-bold text-[var(--text)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={guidedOptions.enableWarmup}
                      onChange={(e) => updateGuidedOptions({ enableWarmup: e.target.checked })}
                      className="w-3.5 h-3.5 accent-[var(--accent)]"
                    />
                    <span>Перед-урокний розігрів (2–3 тези)</span>
                  </label>

                  <label className="flex items-center gap-1.5 font-bold text-[var(--text)]">
                    <span className="shrink-0 text-[var(--text-muted)]">Перерва:</span>
                    <select
                      value={guidedOptions.breakMode}
                      onChange={(e) =>
                        updateGuidedOptions({ breakMode: e.target.value as GuidedBreakMode })
                      }
                      className="input-field py-0.5 px-1.5 text-[11px] flex-1"
                      aria-label="Тип паузи між уроками"
                    >
                      <option value="auto">Авто (соматика + гра)</option>
                      <option value="somatic">Тілесна розминка</option>
                      <option value="minigame">Спокійна міні-гра</option>
                      <option value="none">Без перерв</option>
                    </select>
                  </label>

                  <label className="flex items-center gap-1.5 font-bold text-[var(--text)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={guidedOptions.enableMapHop}
                      onChange={(e) => updateGuidedOptions({ enableMapHop: e.target.checked })}
                      className="w-3.5 h-3.5 accent-[var(--accent)]"
                    />
                    <span>Перехід через мапу дня</span>
                  </label>
                </div>
              </div>
            )}

            {/* Clean Planned Schedule Cards */}
            <div className="space-y-2">
              {dayBlocks.length > 0 ? (
                dayBlocks.map((blk, idx) => (
                  <ScheduleSlotCard
                    key={blk.id}
                    index={idx}
                    block={blk}
                    onStartPrimary={handleLaunchScheduledBlock}
                    onTriggerBreak={(block) =>
                      setActiveBreak({
                        activityId: block.somaticActivity || 'eye_eight',
                        scenarioId: block.somaticScenarioId,
                      })
                    }
                    onToggleStatus={(block) =>
                      updateScheduleStatus(
                        block.id,
                        block.status === 'completed' ? 'planned' : 'completed'
                      )
                    }
                    onMoveToDay={moveScheduleToDay}
                    onDelete={deleteScheduleBlock}
                  />
                ))
              ) : (
                <div className="p-4 text-center text-xs text-[var(--text-muted)] rounded-[var(--radius-sm)] border border-dashed border-[var(--border)]">
                  На {selectedDayMeta?.label.toLowerCase()} поки немає слотів. Натисніть «✨ Скомбінувати день» або «+» біля предмета вище.
                </div>
              )}
            </div>

            {/* Collapsible manual fine-tuning form */}
            <details className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs">
              <summary className="px-3.5 py-2.5 font-extrabold text-[var(--primary-dark)] cursor-pointer select-none">
                ➕ Точно налаштувати окремий урок ({selectedDayMeta?.label})
              </summary>
              <form
                onSubmit={handleAddPlanBlock}
                className="px-3.5 pb-3.5 pt-1 space-y-2.5 border-t border-[var(--border)]"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={resolvedPlanSubjectId}
                    onChange={(e) => {
                      setPlanSubjectId(e.target.value);
                      setPlanChapterIndex(0);
                    }}
                    className="input-field py-1.5 text-xs"
                    aria-label="Предмет"
                  >
                    {availableSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.iconName} {s.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={planChapterIndex}
                    onChange={(e) => setPlanChapterIndex(Number(e.target.value))}
                    className="input-field py-1.5 text-xs"
                    aria-label="Урок"
                  >
                    {availableChapters.length > 0 ? (
                      availableChapters.map((ch, idx) => (
                        <option key={ch.id} value={idx}>
                          {idx + 1}. {ch.title}
                        </option>
                      ))
                    ) : (
                      <option value={0}>Загальне заняття з предмета</option>
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold text-[var(--text-muted)] block">
                      Час заняття
                    </span>
                    <select
                      value={planDuration}
                      onChange={(e) => setPlanDuration(Number(e.target.value))}
                      className="input-field py-1.5 text-xs w-full"
                    >
                      {DURATION_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m} хвилин
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-bold text-[var(--text-muted)] block">
                      Перерва після
                    </span>
                    <select
                      value={planBreak}
                      onChange={(e) => setPlanBreak(Number(e.target.value))}
                      className="input-field py-1.5 text-xs w-full"
                    >
                      {BREAK_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m} хвилин
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-bold text-[var(--text-muted)] block">
                      Соматична пауза / голос (YAML)
                    </span>
                    <select
                      value={planSomaticKey}
                      onChange={(e) => setPlanSomaticKey(e.target.value)}
                      className="input-field py-1.5 text-xs w-full"
                    >
                      {somaticOptions.map((opt) => {
                        const key = opt.scenarioId || opt.activityId;
                        return (
                          <option key={key} value={key}>
                            {opt.label}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" variant="outline" size="sm" disabled={availableSubjects.length === 0}>
                    📅 Додати вручну
                  </Button>
                </div>
              </form>
            </details>
          </div>
        )}

        {activeTab === 'diary' && (
          <div className="space-y-3.5">
            {/* Overall logged study time strip */}
            <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] text-xs flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <span className="font-extrabold">
                📖 Записів у щоденнику: {entries.length}
              </span>
              <span className="font-bold">
                ⏱️ Зафіксовано занять: {formatMinutesUk(totalDiaryStudyMin)}
              </span>
            </div>

            {/* Manual reflection + parent note form */}
            <form
              onSubmit={handleSaveManualDiary}
              className="p-3.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-[var(--primary-dark)]">
                  ✍️ Власна замітка дитини або батьків
                </span>
                <input
                  type="date"
                  value={diaryDate}
                  onChange={(e) => setDiaryDate(e.target.value)}
                  className="input-field py-1 text-xs w-auto"
                  aria-label="Дата запису"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(DIARY_MOOD_LABELS) as DiaryMood[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDiaryMood(m)}
                    className={`px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold cursor-pointer ${
                      diaryMood === m
                        ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                        : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
                    }`}
                  >
                    {DIARY_MOOD_LABELS[m]}
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                value={diaryReflection}
                onChange={(e) => setDiaryReflection(e.target.value)}
                placeholder="Як минув день або урок? Що зацікавило, до чого хочеться повернутись..."
                className="input-field w-full text-xs"
              />

              <input
                type="text"
                value={diaryParentNote}
                onChange={(e) => setDiaryParentNote(e.target.value)}
                placeholder="Коментар батьків або орієнтир на завтра (необов’язково)"
                className="input-field w-full text-xs"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button type="button" variant="outline" size="sm" onClick={handleExportDiaryJson}>
                  💾 Експорт щоденника (JSON)
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={!diaryReflection.trim() && !diaryParentNote.trim()}
                >
                  📖 Зберегти у щоденник
                </Button>
              </div>
            </form>

            {/* Daily feed with per-day summary & collapsible details */}
            <div className="space-y-3">
              {groupedDiaryByDate.length > 0 ? (
                groupedDiaryByDate.map(([dateKey, dayEntries]) => {
                  const dayLoggedMin = dayEntries.reduce(
                    (sum, item) => sum + (item.durationMin || 0),
                    0
                  );
                  const lessonsDoneCount = dayEntries.filter((e) => e.kind === 'auto_lesson').length;
                  const lastMood = dayEntries.find((e) => e.mood)?.mood;
                  return (
                    <div
                      key={dateKey}
                      className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] p-2.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-[var(--primary-dark)] tabular-nums">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>📆 {dateKey}</span>
                          {lessonsDoneCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok-text)]">
                              ✓ Уроків: {lessonsDoneCount}
                            </span>
                          )}
                          {lastMood && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--text)]">
                              {DIARY_MOOD_LABELS[lastMood]}
                            </span>
                          )}
                        </div>
                        {dayLoggedMin > 0 && (
                          <span>⏱️ {formatMinutesUk(dayLoggedMin)}</span>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {dayEntries.map((item) => {
                          const relatedNotesCount = item.lessonId
                            ? notes.filter((n) => n.contextRef.lessonId === item.lessonId).length
                            : 0;
                          const hasExtraDetails = Boolean(
                            item.parentNote ||
                              (item.reflectionText && item.reflectionText !== item.summaryText) ||
                              relatedNotesCount > 0
                          );
                          return (
                            <div
                              key={item.id}
                              className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                                <span className="truncate font-semibold">
                                  {item.kind === 'auto_lesson' ? '✓ Автозвіт уроку' : '✍️ Нотатка'}
                                  {item.subjectTitle ? ` · ${item.subjectTitle}` : ''}
                                  {item.durationMin ? ` · ${item.durationMin} хв` : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => deleteDiaryEntry(item.id)}
                                  className="cursor-pointer font-bold hover:text-[var(--err-text)] shrink-0"
                                  aria-label="Видалити запис зі щоденника"
                                >
                                  ✕
                                </button>
                              </div>
                              <p className="text-[var(--text)] font-semibold break-words leading-snug">
                                {item.summaryText}
                              </p>
                              {hasExtraDetails && (
                                <details className="text-[11px] text-[var(--text-muted)] pt-0.5">
                                  <summary className="cursor-pointer font-bold text-[var(--primary-dark)] select-none">
                                    Деталі нотатки{relatedNotesCount > 0 ? ` (${relatedNotesCount})` : ''}
                                  </summary>
                                  <div className="pt-1 space-y-1">
                                    {item.reflectionText && item.reflectionText !== item.summaryText && (
                                      <p className="break-words">{item.reflectionText}</p>
                                    )}
                                    {item.parentNote && (
                                      <p className="break-words">👪 Нотатка батьків: {item.parentNote}</p>
                                    )}
                                    {relatedNotesCount > 0 && (
                                      <p>📓 Прикріплених нотаток конспекту: {relatedNotesCount}</p>
                                    )}
                                  </div>
                                </details>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-4 text-center text-xs text-[var(--text-muted)]">
                  📖 Щоденник поки що порожній. Завершіть урок або додайте власний запис вище.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {activeBreak && (
        <SomaticPauseModal
          isOpen={Boolean(activeBreak)}
          activityId={activeBreak.activityId}
          scenario={
            activeBreak.scenarioId
              ? DevelopmentalContentService.getScenarioById(activeBreak.scenarioId)
              : undefined
          }
          durationSec={20}
          onComplete={() => setActiveBreak(null)}
          onClose={() => setActiveBreak(null)}
        />
      )}
    </Modal>
  );
};

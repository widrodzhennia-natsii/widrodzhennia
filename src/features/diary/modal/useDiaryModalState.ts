import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { loadViewDraft, saveViewDraft } from '../../../core/storage/viewDraftPersistence';
import { ContentLoaderService } from '../../../services/contentLoaderService';
import { CurriculumContextBridge } from '../../../services/pedagogy/curriculumContextBridge';
import { OfflineGlossaryService } from '../../../services/offlineGlossaryService';
import { useShallow } from 'zustand/react/shallow';
import { useProfileStore } from '../../../core/state/useProfileStore';
import { useSessionStore } from '../../../core/state/useSessionStore';
import { useMasteryStore } from '../../../core/state/useMasteryStore';
import { useFeedbackStore } from '../../../core/state/useFeedbackStore';
import type { SomaticActivityId } from '../../story-player/SomaticPauseModal';
import {
  DiarySomaticOption,
  FsrsScheduleMeta,
  SCHEDULE_INTENSITY_META,
  ScheduleIntensity,
  SchedulePattern,
  SubjectPlanInput,
  WEEKDAY_OPTIONS,
  calculateBlocksTimeTotals,
  getDiarySomaticOptions,
  getTodayWeekdayId,
  useDiaryStore,
} from '../useDiaryStore';
import { useGuidedScheduleStore } from '../useGuidedScheduleStore';
import { useDiaryNotesState } from './useDiaryNotesState';
import { useDiaryAutoPlanner } from './useDiaryAutoPlanner';
import { DURATION_OPTIONS, BREAK_OPTIONS, WEEK_RANGE_PRESETS } from './constants';

export { DURATION_OPTIONS, BREAK_OPTIONS, WEEK_RANGE_PRESETS };

export function useDiaryModalState(params: {
  isOpen: boolean;
  initialTab: 'schedule' | 'diary';
  onClose: () => void;
}) {
  const { isOpen, initialTab, onClose } = params;
  const diary = useDiaryStore();
  const {
    selectedGradeId,
    setSelectedGradeId,
    setSelectedSubjectId,
    setActiveView,
    setPracticeModeOnly,
    openGlossary,
  } = useSessionStore(
    useShallow((s) => ({
      selectedGradeId: s.selectedGradeId,
      setSelectedGradeId: s.setSelectedGradeId,
      setSelectedSubjectId: s.setSelectedSubjectId,
      setActiveView: s.setActiveView,
      setPracticeModeOnly: s.setPracticeModeOnly,
      openGlossary: s.openGlossary,
    }))
  );
  const { profile, markQuestStarted, setSubjectChapterIndex, setSelectedSubject } =
    useProfileStore(
      useShallow((s) => ({
        profile: s.profile,
        markQuestStarted: s.markQuestStarted,
        setSubjectChapterIndex: s.setSubjectChapterIndex,
        setSelectedSubject: s.setSelectedSubject,
      }))
    );
  const { misconceptions, hydrated: masteryHydrated, hydrateMastery } = useMasteryStore();
  const { notify } = useFeedbackStore();
  const guided = useGuidedScheduleStore(
    useShallow((s) => ({
      phase: s.phase,
      options: s.options,
      updateDefaultOptions: s.updateDefaultOptions,
      startGuidedDay: s.startGuidedDay,
      setPaused: s.setPaused,
    }))
  );
  const notesState = useDiaryNotesState({
    entries: diary.entries,
    scheduleBlocks: diary.scheduleBlocks,
    addManualDiaryNote: diary.addManualDiaryNote,
    notify,
  });

  const [activeTab, setActiveTab] = useState<'schedule' | 'diary'>(() =>
    loadViewDraft<'schedule' | 'diary'>('nush_diary_modal_tab_v1', 1, initialTab).value
  );
  const prevInitialTabRef = useRef(initialTab);
  const [selectedDay, setSelectedDay] = useState<number>(() => getTodayWeekdayId());

  useEffect(() => {
    saveViewDraft('nush_diary_modal_tab_v1', 1, activeTab);
  }, [activeTab]);

  const contentVersion = useSyncExternalStore(
    ContentLoaderService.subscribeContentVersion,
    ContentLoaderService.getContentVersion
  );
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
  const [activeBreak, setActiveBreak] = useState<{
    activityId: SomaticActivityId;
    scenarioId?: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialTab && initialTab !== prevInitialTabRef.current) setActiveTab(initialTab);
    prevInitialTabRef.current = initialTab;
    if (!diary.isLoaded) diary.loadDiary();
    if (!notesState.notesLoaded) notesState.loadNotes();
    if (!masteryHydrated) hydrateMastery();
    OfflineGlossaryService.getSrsQueue()
      .then((cards) => setDueFsrsCount(cards.filter((c) => c.nextReviewAt <= Date.now()).length))
      .catch(() => setDueFsrsCount(0));
  }, [
    isOpen,
    initialTab,
    diary.isLoaded,
    diary.loadDiary,
    notesState.notesLoaded,
    notesState.loadNotes,
    masteryHydrated,
    hydrateMastery,
  ]);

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
    () => diary.scheduleBlocks.filter((b) => b.dayOfWeek === selectedDay),
    [diary.scheduleBlocks, selectedDay]
  );
  const dayTotals = useMemo(() => calculateBlocksTimeTotals(dayBlocks), [dayBlocks]);
  const weekTotals = useMemo(() => calculateBlocksTimeTotals(diary.scheduleBlocks), [diary.scheduleBlocks]);
  const dayTotalsById = useMemo(() => {
    const map: Record<number, ReturnType<typeof calculateBlocksTimeTotals>> = {};
    for (const d of WEEKDAY_OPTIONS) {
      map[d.id] = calculateBlocksTimeTotals(diary.scheduleBlocks.filter((b) => b.dayOfWeek === d.id));
    }
    return map;
  }, [diary.scheduleBlocks]);

  const activeSubjectPool: SubjectPlanInput[] = useMemo(() => {
    return availableSubjects
      .filter((s) => !excludedSubjectIds[s.id])
      .map((s) => {
        const chapters = ContentLoaderService.getChaptersForSubject(s.id, planGradeId);
        const nextCh =
          CurriculumContextBridge.getNextUnfinishedChapter(planGradeId, s.id, profile.completedQuestIds) ||
          chapters[0];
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

  const unresolvedMisconceptions = useMemo(() => misconceptions.filter((m) => !m.resolved), [misconceptions]);
  const fsrsMeta: FsrsScheduleMeta = useMemo(
    () => ({
      dueCardsCount: dueFsrsCount,
      unresolvedMisconceptionsCount: unresolvedMisconceptions.length,
      focusSubjectId: unresolvedMisconceptions[0]?.subjectId,
    }),
    [dueFsrsCount, unresolvedMisconceptions]
  );

  const selectedDayMeta = WEEKDAY_OPTIONS.find((d) => d.id === selectedDay);
  const selectedIntensityMeta = SCHEDULE_INTENSITY_META[intensity];
  const resolvedSelectedSomatic = useMemo(
    () =>
      somaticOptions.find((opt) => (opt.scenarioId || opt.activityId) === planSomaticKey) ||
      somaticOptions[0],
    [somaticOptions, planSomaticKey]
  );

  const handleToggleSubjectPool = (subjectId: string) =>
    setExcludedSubjectIds((prev) => ({ ...prev, [subjectId]: !prev[subjectId] }));

  const planner = useDiaryAutoPlanner({
    planGradeId,
    selectedDay,
    selectedDayMeta,
    selectedIntensityMeta,
    intensity,
    pattern,
    weekRangeId,
    includeFsrsReview,
    fsrsMeta,
    activeSubjectPool,
    availableSubjects,
    resolvedPlanSubjectId,
    availableChapters,
    planChapterIndex,
    planDuration,
    planBreak,
    resolvedSelectedSomatic,
    grades,
    completedQuestIds: profile.completedQuestIds,
    addScheduleBlock: diary.addScheduleBlock,
    generateDaySchedule: diary.generateDaySchedule,
    generateWeekSchedule: diary.generateWeekSchedule,
    notify,
    setSelectedGradeId,
    setSelectedSubjectId,
    setSelectedSubject,
    setPracticeModeOnly,
    setSubjectChapterIndex,
    markQuestStarted,
    openGlossary,
    onClose,
    setActiveView,
  });

  const pacingStatusLabel =
    dayTotals.totalMin === 0
      ? 'Вільний день'
      : dayTotals.totalMin <= 60
      ? '🌿 Легкий темп'
      : dayTotals.totalMin <= 120
      ? '⚖️ Збалансований день'
      : '⚡ Насичений день · важливі перерви';

  return {
    ...diary,
    ...notesState,
    activeTab,
    setActiveTab,
    selectedDay,
    setSelectedDay,
    grades,
    planGradeId,
    setPlanGradeId,
    intensity,
    setIntensity,
    pattern,
    setPattern,
    weekRangeId,
    setWeekRangeId,
    excludedSubjectIds,
    includeFsrsReview,
    setIncludeFsrsReview,
    dueFsrsCount,
    availableSubjects,
    somaticOptions,
    resolvedPlanSubjectId,
    setPlanSubjectId,
    availableChapters,
    planChapterIndex,
    setPlanChapterIndex,
    planDuration,
    setPlanDuration,
    planBreak,
    setPlanBreak,
    planSomaticKey,
    setPlanSomaticKey,
    activeBreak,
    setActiveBreak,
    dayBlocks,
    dayTotals,
    weekTotals,
    dayTotalsById,
    activeSubjectPool,
    unresolvedMisconceptions,
    selectedDayMeta,
    selectedIntensityMeta,
    pacingStatusLabel,
    guidedPhase: guided.phase,
    guidedOptions: guided.options,
    updateGuidedOptions: guided.updateDefaultOptions,
    startGuidedDay: guided.startGuidedDay,
    setGuidedPaused: guided.setPaused,
    notify,
    handleToggleSubjectPool,
    ...planner,
  };
}

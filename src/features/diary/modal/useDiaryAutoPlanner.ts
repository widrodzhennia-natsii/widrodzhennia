import type React from 'react';
import { ContentLoaderService } from '../../../services/contentLoaderService';
import { ScenarioBuilderService } from '../../../services/scenarioBuilderService';
import { CurriculumContextBridge } from '../../../services/pedagogy/curriculumContextBridge';
import { useMicroFeedStore } from '../../../core/state/useMicroFeedStore';
import {
  DiarySomaticOption,
  FsrsScheduleMeta,
  ScheduleIntensity,
  SchedulePattern,
  SubjectPlanInput,
} from '../useDiaryStore';
import { StoredStudyScheduleBlock } from '../../../core/storage/db';
import type { GradeConfig, SubjectConfig, Chapter } from '../../../curriculum/types';
import type { ActiveView } from '../../../app/appTypes';
import { WEEK_RANGE_PRESETS } from './constants';

interface UseDiaryAutoPlannerParams {
  planGradeId: string;
  selectedDay: number;
  selectedDayMeta?: { id: number; short: string; label: string };
  selectedIntensityMeta: { durationMin: number; breakAfterMin: number };
  intensity: ScheduleIntensity;
  pattern: SchedulePattern;
  weekRangeId: 'mon_fri' | 'mon_sat' | 'all';
  includeFsrsReview: boolean;
  fsrsMeta: FsrsScheduleMeta;
  activeSubjectPool: SubjectPlanInput[];
  availableSubjects: SubjectConfig[];
  resolvedPlanSubjectId: string;
  availableChapters: Chapter[];
  planChapterIndex: number;
  planDuration: number;
  planBreak: number;
  resolvedSelectedSomatic?: DiarySomaticOption;
  grades: GradeConfig[];
  completedQuestIds: string[];
  addScheduleBlock: (block: {
    dayOfWeek: number;
    gradeId: string;
    subjectId: string;
    subjectTitle: string;
    lessonId?: string;
    lessonTitle?: string;
    chapterIndex?: number;
    durationMin: number;
    breakAfterMin: number;
    somaticActivity: DiarySomaticOption['activityId'];
    somaticScenarioId?: string;
    somaticLabel?: string;
  }) => Promise<unknown>;
  generateDaySchedule: (opts: {
    dayOfWeek: number;
    gradeId: string;
    subjects: SubjectPlanInput[];
    intensity: ScheduleIntensity;
    pattern: SchedulePattern;
    replaceDay: boolean;
    includeFsrsReview: boolean;
    fsrsMeta: FsrsScheduleMeta;
  }) => Promise<number>;
  generateWeekSchedule: (opts: {
    days: number[];
    gradeId: string;
    subjects: SubjectPlanInput[];
    intensity: ScheduleIntensity;
    pattern: SchedulePattern;
    replaceExisting: boolean;
    includeFsrsReview: boolean;
    fsrsMeta: FsrsScheduleMeta;
  }) => Promise<number>;
  notify: (msg: string, tone: 'success' | 'info' | 'error') => void;
  setSelectedGradeId: (id: string) => void;
  setSelectedSubjectId: (id: string) => void;
  setSelectedSubject: (gradeNumber: number, subjectId: string) => void;
  setPracticeModeOnly: (val: boolean) => void;
  setSubjectChapterIndex: (subjectId: string, chapterIndex: number, stepIndex: number) => void;
  markQuestStarted: (questId: string) => void;
  openGlossary: (
    query?: string,
    subjectId?: string,
    initialTab?: 'dictionary' | 'srs' | 'oer_import'
  ) => void;
  onClose: () => void;
  setActiveView: (view: ActiveView) => void;
}

export function useDiaryAutoPlanner(p: UseDiaryAutoPlannerParams) {
  const handleQuickAddSubject = async (subjId: string, subjName: string) => {
    const chapters = ContentLoaderService.getChaptersForSubject(subjId, p.planGradeId);
    const ch =
      CurriculumContextBridge.getNextUnfinishedChapter(p.planGradeId, subjId, p.completedQuestIds) ||
      chapters[0];
    const chIdx = ch ? Math.max(0, chapters.findIndex((c) => c.id === ch.id)) : undefined;
    const durationMin = ch?.estimatedMinutes
      ? Math.max(10, Math.min(45, Math.round(ch.estimatedMinutes)))
      : p.selectedIntensityMeta.durationMin;
    await p.addScheduleBlock({
      dayOfWeek: p.selectedDay,
      gradeId: p.planGradeId,
      subjectId: subjId,
      subjectTitle: subjName,
      lessonId: ch?.id,
      lessonTitle: ch?.title,
      chapterIndex: chIdx,
      durationMin,
      breakAfterMin: p.selectedIntensityMeta.breakAfterMin,
      somaticActivity: p.resolvedSelectedSomatic?.activityId || 'eye_eight',
      somaticScenarioId: p.resolvedSelectedSomatic?.scenarioId,
      somaticLabel: p.resolvedSelectedSomatic?.label,
    });
    p.notify(`➕ Додано «${subjName}» (${durationMin} + ${p.selectedIntensityMeta.breakAfterMin} хв).`, 'success');
  };

  const handleAutoCombineDay = async () => {
    if (p.activeSubjectPool.length === 0) {
      return p.notify('Оберіть хоча б один предмет для автокомбінування.', 'info');
    }
    const count = await p.generateDaySchedule({
      dayOfWeek: p.selectedDay,
      gradeId: p.planGradeId,
      subjects: p.activeSubjectPool,
      intensity: p.intensity,
      pattern: p.pattern,
      replaceDay: true,
      includeFsrsReview: p.includeFsrsReview,
      fsrsMeta: p.fsrsMeta,
    });
    p.notify(
      `✨ На ${p.selectedDayMeta?.label.toLowerCase()} автоматично скомбіновано занять: ${count}.`,
      'success'
    );
  };

  const handleAutoCombineWeek = async () => {
    if (p.activeSubjectPool.length === 0) {
      return p.notify('Оберіть хоча б один предмет для автокомбінування.', 'info');
    }
    const preset = WEEK_RANGE_PRESETS.find((item) => item.id === p.weekRangeId) || WEEK_RANGE_PRESETS[0];
    const totalCreated = await p.generateWeekSchedule({
      days: preset.days,
      gradeId: p.planGradeId,
      subjects: p.activeSubjectPool,
      intensity: p.intensity,
      pattern: p.pattern,
      replaceExisting: true,
      includeFsrsReview: p.includeFsrsReview,
      fsrsMeta: p.fsrsMeta,
    });
    p.notify(
      `🗓️ Скомбіновано тиждень (${preset.label}, ${
        p.pattern === 'variable' ? 'змінний ритм' : 'сталий ритм'
      }): ${totalCreated} занять.`,
      'success'
    );
  };

  const handleAddPlanBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const subj = p.availableSubjects.find((s) => s.id === p.resolvedPlanSubjectId);
    if (!subj) return;
    const ch = p.availableChapters[p.planChapterIndex] || p.availableChapters[0];
    await p.addScheduleBlock({
      dayOfWeek: p.selectedDay,
      gradeId: p.planGradeId,
      subjectId: subj.id,
      subjectTitle: subj.name,
      lessonId: ch?.id,
      lessonTitle: ch?.title,
      chapterIndex: ch ? p.planChapterIndex : undefined,
      durationMin: p.planDuration,
      breakAfterMin: p.planBreak,
      somaticActivity: p.resolvedSelectedSomatic?.activityId || 'eye_eight',
      somaticScenarioId: p.resolvedSelectedSomatic?.scenarioId,
      somaticLabel: p.resolvedSelectedSomatic?.label,
    });
    p.notify('📅 Заняття додано у спокійний розклад дня.', 'success');
  };

  const handleLaunchScheduledBlock = (
    block: StoredStudyScheduleBlock,
    fsrsTarget: 'micro_feed' | 'glossary' = 'glossary'
  ) => {
    if (block.blockKind === 'fsrs_review') {
      const subjectFilter = block.subjectId && block.subjectId !== 'fsrs_review' ? block.subjectId : '';
      p.onClose();
      if (fsrsTarget === 'micro_feed') {
        useMicroFeedStore.getState().requestOpenFeed({
          focusMode: 'fsrs_review',
          gradeIds: block.gradeId ? [block.gradeId] : undefined,
          subjectIdFilter: subjectFilter || undefined,
          previewLabel: block.lessonTitle || 'Вікно повторення (FSRS)',
        });
      } else {
        p.openGlossary('', subjectFilter, 'srs');
      }
      return;
    }

    const gradeObj = p.grades.find((g) => g.id === block.gradeId) || p.grades[4] || p.grades[0];
    const chapters = ContentLoaderService.getChaptersForSubject(block.subjectId, block.gradeId);
    let targetIdx = Math.max(0, block.chapterIndex ?? 0);
    if (block.lessonId) {
      const foundIdx = chapters.findIndex((c) => c.id === block.lessonId);
      if (foundIdx !== -1) targetIdx = foundIdx;
    }
    const targetChapter = chapters[targetIdx] || chapters[0];
    p.setSelectedGradeId(block.gradeId);
    p.setSelectedSubjectId(block.subjectId);
    p.setSelectedSubject(gradeObj?.gradeNumber || 5, block.subjectId);
    p.setPracticeModeOnly(false);
    if (targetChapter) {
      p.setSubjectChapterIndex(block.subjectId, targetIdx, 0);
      p.markQuestStarted(targetChapter.id);
      ScenarioBuilderService.loadChapterScenario(targetChapter, block.subjectId);
    }
    p.onClose();
    p.setActiveView('game');
  };

  return {
    handleQuickAddSubject,
    handleAutoCombineDay,
    handleAutoCombineWeek,
    handleAddPlanBlock,
    handleLaunchScheduledBlock,
  };
}

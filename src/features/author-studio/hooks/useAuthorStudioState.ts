import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { ContentLoaderService } from '../../../services/contentLoaderService';
import { YamlCurriculumParser } from '../../../services/yamlCurriculumParser';
import { ScenarioContractValidator } from '../../../core/ingestion/scenario-contract-validator';
import { applyVarsToValue, resolveVarsSpec } from '../../../core/vars/var-engine';
import { ThemeMode } from '../../../core/state/useThemeStore';
import { useAuthorGateStore } from '../../../core/state/useAuthorGateStore';
import { useProfileStore } from '../../../core/state/useProfileStore';
import { useFeedbackStore } from '../../../core/state/useFeedbackStore';
import { serializeLessonToYaml } from '../../../core/export/course-exporter';
import { MicroAnchorSpec } from '../../../core/contracts/microFeed.contract';
import { BLOCK_TYPE_TEMPLATES, getUniqueBlockSortIds } from '../presets/blockTemplates';
import {
  confirmDeleteCourse,
  confirmDeleteLesson,
  confirmResetStudentProgress,
  createAuthorCourse,
  saveLessonDraft,
} from './authorCourseActions';

export function useAuthorStudioState(initialGradeId?: string, initialSubjectId?: string) {
  const { gateMode, pinCode, setGateConfig, lockAuthorSession } = useAuthorGateStore();
  const { profile, resetProfile } = useProfileStore();
  const { notify, confirm } = useFeedbackStore();

  const [refreshTick, setRefreshTick] = useState(0);
  const grades = useMemo(() => ContentLoaderService.getGrades(), [refreshTick]);
  const [selectedGradeId, setSelectedGradeId] = useState(initialGradeId || 'grade_5');
  const activeGrade = useMemo(
    () => grades.find((g) => g.id === selectedGradeId) || grades[4] || grades[0],
    [grades, selectedGradeId]
  );

  const [selectedSubjectId, setSelectedSubjectId] = useState(
    () => initialSubjectId || activeGrade?.subjects[0]?.id || ''
  );
  const activeSubject = useMemo(
    () => activeGrade?.subjects.find((s) => s.id === selectedSubjectId) || activeGrade?.subjects[0],
    [activeGrade, selectedSubjectId]
  );

  const chapters = useMemo(
    () =>
      activeSubject
        ? ContentLoaderService.getChaptersForSubject(activeSubject.id, activeGrade?.id)
        : [],
    [activeSubject, activeGrade, refreshTick]
  );
  const [selectedChapterId, setSelectedChapterId] = useState<string>(() => chapters[0]?.id || '');

  useEffect(() => {
    if (chapters.length > 0 && !chapters.some((c) => c.id === selectedChapterId)) {
      setSelectedChapterId(chapters[0].id);
    }
  }, [chapters, selectedChapterId]);

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === selectedChapterId) || chapters[0],
    [chapters, selectedChapterId]
  );

  const [studioTab, setStudioTab] = useState<'editor' | 'guide' | 'micro_feed'>('editor');
  const [editorMode, setEditorMode] = useState<'form' | 'diagram' | 'graph' | 'yaml'>('form');
  const [showGateSettings, setShowGateSettings] = useState(false);
  const [showNewCourseForm, setShowNewCourseForm] = useState(false);
  const [newCourseName, setNewCourseName] = useState('Новий авторський курс');
  const [newCourseCategory, setNewCourseCategory] = useState('ukrainian');
  const [draftPin, setDraftPin] = useState(pinCode);

  const [lessonId, setLessonId] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonDesc, setLessonDesc] = useState('');
  const [lessonStage, setLessonStage] = useState('');
  const [lessonEstimatedMinutes, setLessonEstimatedMinutes] = useState<number | undefined>(undefined);
  const [lessonTeacherHook, setLessonTeacherHook] = useState('');
  const [lessonFamilyMission, setLessonFamilyMission] = useState('');
  const [lessonMicroAnchors, setLessonMicroAnchors] = useState<MicroAnchorSpec[]>([]);
  const [draftBlocks, setDraftBlocks] = useState<any[]>([]);
  const [selectedBlockIdx, setSelectedBlockIdx] = useState(0);
  const [yamlCodeText, setYamlCodeText] = useState('');
  const [yamlParseError, setYamlParseError] = useState<string | null>(null);

  const [previewWidth, setPreviewWidth] = useState<'desktop' | 'mobile'>('desktop');
  const [previewTheme, setPreviewTheme] = useState<ThemeMode>('cream');
  const [previewStepIdx, setPreviewStepIdx] = useState(0);
  const [previewVariantNonce, setPreviewVariantNonce] = useState(0);
  const [previewSomaticModalOpen, setPreviewSomaticModalOpen] = useState(false);

  const activeFieldRef = useRef<{
    element: HTMLTextAreaElement | HTMLInputElement | null;
    apply: (nextVal: string) => void;
  } | null>(null);

  useEffect(() => {
    if (!activeChapter) {
      setLessonId(`lesson_${Date.now()}`);
      setLessonTitle('Новий урок');
      setLessonDesc('Опис уроку');
      setLessonStage('');
      setLessonEstimatedMinutes(20);
      setLessonTeacherHook('');
      setLessonFamilyMission('');
      setLessonMicroAnchors([]);
      setDraftBlocks([BLOCK_TYPE_TEMPLATES[0].create(1)]);
      setSelectedBlockIdx(0);
      setPreviewStepIdx(0);
      return;
    }

    const rawBlocks = ContentLoaderService.getPipelineForChapter(activeChapter.id) || [];
    const cloned = JSON.parse(JSON.stringify(rawBlocks));
    const clonedAnchors: MicroAnchorSpec[] = Array.isArray(activeChapter.microAnchors)
      ? JSON.parse(JSON.stringify(activeChapter.microAnchors))
      : [];
    setLessonId(activeChapter.id);
    setLessonTitle(activeChapter.title);
    setLessonDesc(activeChapter.description || '');
    setLessonStage(activeChapter.islandStageName || '');
    setLessonEstimatedMinutes(activeChapter.estimatedMinutes);
    setLessonTeacherHook(activeChapter.teacherHook || '');
    setLessonFamilyMission(activeChapter.familyMission || '');
    setLessonMicroAnchors(clonedAnchors);
    setDraftBlocks(cloned);
    setSelectedBlockIdx(0);
    setPreviewStepIdx(0);
    setPreviewSomaticModalOpen(false);
    setYamlParseError(null);
    setYamlCodeText(
      serializeLessonToYaml({
        id: activeChapter.id,
        title: activeChapter.title,
        subjectId: activeSubject?.subjectCategory || activeSubject?.id || 'math',
        gradeId: activeGrade?.id || 'grade_5',
        description: activeChapter.description,
        islandStageName: activeChapter.islandStageName,
        estimatedMinutes: activeChapter.estimatedMinutes,
        teacherHook: activeChapter.teacherHook,
        familyMission: activeChapter.familyMission,
        microAnchors: clonedAnchors.length > 0 ? clonedAnchors : undefined,
        blocks: cloned,
      })
    );
  }, [activeChapter?.id]);

  useEffect(() => {
    const onStorage = () => setRefreshTick((t) => t + 1);
    window.addEventListener('nush_storage_change', onStorage);
    return () => window.removeEventListener('nush_storage_change', onStorage);
  }, []);

  const validation = useMemo(
    () =>
      ScenarioContractValidator.validateLessonContract({
        blocks: draftBlocks,
        title: lessonTitle,
        subjectId: activeSubject?.subjectCategory || activeSubject?.id,
        gradeId: activeGrade?.id,
      }),
    [draftBlocks, lessonTitle, activeSubject?.subjectCategory, activeSubject?.id, activeGrade?.id]
  );
  const currentEditBlock = draftBlocks[selectedBlockIdx] || draftBlocks[0];
  const currentPreviewRawBlock = draftBlocks[previewStepIdx] || draftBlocks[0];

  const resolvedPreviewVars = useMemo(() => {
    if (!currentPreviewRawBlock?.vars) return {};
    return resolveVarsSpec(currentPreviewRawBlock.vars, {
      profileSeed: profile.profileSeed || profile.id,
      lessonId: currentPreviewRawBlock.id || `step_${previewStepIdx}`,
      chapterId: lessonId,
      variantNonce: previewVariantNonce,
    });
  }, [currentPreviewRawBlock, profile.profileSeed, profile.id, previewStepIdx, lessonId, previewVariantNonce]);

  const resolvedPreviewBlock = useMemo(() => {
    if (!currentPreviewRawBlock) return null;
    return applyVarsToValue(currentPreviewRawBlock, resolvedPreviewVars);
  }, [currentPreviewRawBlock, resolvedPreviewVars]);

  const blockSortIds = useMemo(() => getUniqueBlockSortIds(draftBlocks), [draftBlocks]);

  const updateBlockAt = (idx: number, patch: Record<string, any>) => {
    setDraftBlocks((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const handleDragEndBlocks = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = blockSortIds.indexOf(String(active.id));
    const newIndex = blockSortIds.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;

    const selectedSortId = blockSortIds[selectedBlockIdx];
    const reordered = arrayMove(draftBlocks, oldIndex, newIndex);
    setDraftBlocks(reordered);

    const nextIds = getUniqueBlockSortIds(reordered);
    const nextIdx = selectedSortId ? nextIds.indexOf(selectedSortId) : newIndex;
    const resolvedIdx = nextIdx >= 0 ? nextIdx : newIndex;
    setSelectedBlockIdx(resolvedIdx);
    setPreviewStepIdx(resolvedIdx);
  };

  const handleSwitchEditorMode = (nextMode: 'form' | 'diagram' | 'graph' | 'yaml') => {
    if (nextMode === 'yaml') {
      setYamlCodeText(
        serializeLessonToYaml({
          id: lessonId,
          title: lessonTitle,
          subjectId: activeSubject?.subjectCategory || activeSubject?.id,
          gradeId: activeGrade?.id,
          description: lessonDesc,
          islandStageName: lessonStage,
          estimatedMinutes: lessonEstimatedMinutes,
          teacherHook: lessonTeacherHook,
          familyMission: lessonFamilyMission,
          microAnchors: lessonMicroAnchors.length > 0 ? lessonMicroAnchors : undefined,
          blocks: draftBlocks,
        })
      );
      setYamlParseError(null);
    }
    setEditorMode(nextMode);
  };

  const handleYamlChange = (rawText: string) => {
    setYamlCodeText(rawText);
    try {
      const parsed = YamlCurriculumParser.parseQuestYaml(rawText, `${lessonId || 'lesson'}.yaml`);
      if (parsed.title) setLessonTitle(parsed.title);
      if (parsed.description) setLessonDesc(parsed.description);
      if (parsed.estimatedMinutes !== undefined) setLessonEstimatedMinutes(parsed.estimatedMinutes);
      if (parsed.teacherHook !== undefined) setLessonTeacherHook(parsed.teacherHook);
      if (parsed.familyMission !== undefined) setLessonFamilyMission(parsed.familyMission);
      if (Array.isArray(parsed.microAnchors)) setLessonMicroAnchors(parsed.microAnchors);
      if (Array.isArray(parsed.pipeline) && parsed.pipeline.length > 0) {
        setDraftBlocks(parsed.pipeline);
      }
      setYamlParseError(null);
    } catch (err) {
      setYamlParseError((err as Error).message || 'Помилка розбору YAML.');
    }
  };

  const handleInsertSnippet = (snippet: string) => {
    if (editorMode === 'yaml') {
      const ta = activeFieldRef.current?.element;
      if (ta && ta.tagName === 'TEXTAREA') {
        const start = ta.selectionStart ?? yamlCodeText.length;
        const end = ta.selectionEnd ?? yamlCodeText.length;
        handleYamlChange(yamlCodeText.slice(0, start) + snippet + yamlCodeText.slice(end));
        notify('Тег вставлено в YAML.', 'info');
        return;
      }
      setYamlCodeText((prev) => `${prev}\n# ${snippet}`);
      notify('Тег додано в кінець YAML.', 'info');
      return;
    }

    if (activeFieldRef.current?.element) {
      const el = activeFieldRef.current.element;
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      activeFieldRef.current.apply(el.value.slice(0, start) + snippet + el.value.slice(end));
      notify('Тег вставлено в активне поле.', 'info');
      return;
    }

    if (!currentEditBlock) return;
    const targetKey =
      currentEditBlock.ruleSummary !== undefined
        ? 'ruleSummary'
        : currentEditBlock.contentSummary !== undefined
        ? 'contentSummary'
        : currentEditBlock.notebookPrompt !== undefined
        ? 'notebookPrompt'
        : currentEditBlock.sentence !== undefined
        ? 'sentence'
        : 'text';
    updateBlockAt(selectedBlockIdx, {
      [targetKey]: `${String(currentEditBlock[targetKey] || '')} ${snippet}`.trim(),
    });
    notify('Конструкцію додано в текст активного блоку.', 'info');
  };

  const handleSaveLesson = () =>
    saveLessonDraft({
      activeGrade,
      activeSubject,
      lessonId,
      lessonTitle,
      lessonDesc,
      lessonStage,
      lessonEstimatedMinutes,
      lessonTeacherHook,
      lessonFamilyMission,
      lessonMicroAnchors,
      draftBlocks,
      onRefresh: () => setRefreshTick((t) => t + 1),
      onSelectVolumeAndChapter: (vId, qId) => {
        setSelectedSubjectId(vId);
        setSelectedChapterId(qId);
      },
      notify,
    });

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    createAuthorCourse({
      activeGrade,
      newCourseName,
      newCourseCategory,
      onCreated: (vId, qId) => {
        setRefreshTick((t) => t + 1);
        setSelectedSubjectId(vId);
        setSelectedChapterId(qId);
        setShowNewCourseForm(false);
      },
      notify,
    });
  };

  const handleCreateLesson = () => {
    if (!activeSubject?.isCustom) {
      notify('Оберіть власний авторський курс або створіть «+ Новий курс», щоб додавати уроки.', 'info');
      return;
    }
    const newId = `lesson_${Date.now()}`;
    ContentLoaderService.upsertChapterInVolume(
      activeSubject.id,
      { id: newId, title: `Новий урок ${chapters.length + 1}`, description: 'Опис нового уроку.' },
      [BLOCK_TYPE_TEMPLATES[0].create(1), BLOCK_TYPE_TEMPLATES[2].create(2)]
    );
    setRefreshTick((t) => t + 1);
    setSelectedChapterId(newId);
    notify('Додано новий урок до курсу.', 'success');
  };

  const handleMoveChapter = (idx: number, dir: -1 | 1) => {
    if (!activeSubject?.isCustom) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= chapters.length) return;
    const ids = chapters.map((c) => c.id);
    [ids[idx], ids[nextIdx]] = [ids[nextIdx], ids[idx]];
    ContentLoaderService.reorderVolumeChapters(activeSubject.id, ids);
    setRefreshTick((t) => t + 1);
  };

  const handleDeleteCurrentLesson = () =>
    confirmDeleteLesson({
      activeSubject,
      activeChapter,
      confirm,
      onDeleted: () => setRefreshTick((t) => t + 1),
      notify,
    });

  const handleDeleteCurrentCourse = () =>
    confirmDeleteCourse({
      activeSubject,
      chaptersCount: chapters.length,
      confirm,
      onDeleted: () => setRefreshTick((t) => t + 1),
      notify,
    });

  const handleResetStudentProgress = () =>
    confirmResetStudentProgress({ confirm, resetProfile, notify });

  const registerFocus = (apply: (val: string) => void) => ({
    onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      activeFieldRef.current = { element: e.currentTarget, apply };
    },
  });

  return {
    gateMode,
    setGateConfig,
    lockAuthorSession,
    notify,
    profileSeed: profile.profileSeed || profile.id,
    grades,
    selectedGradeId,
    setSelectedGradeId,
    activeGrade,
    activeSubject,
    setSelectedSubjectId,
    chapters,
    activeChapter,
    setSelectedChapterId,
    studioTab,
    setStudioTab,
    editorMode,
    setEditorMode,
    showGateSettings,
    setShowGateSettings,
    showNewCourseForm,
    setShowNewCourseForm,
    newCourseName,
    setNewCourseName,
    newCourseCategory,
    setNewCourseCategory,
    draftPin,
    setDraftPin,
    lessonId,
    lessonTitle,
    setLessonTitle,
    lessonDesc,
    setLessonDesc,
    lessonStage,
    lessonEstimatedMinutes,
    setLessonEstimatedMinutes,
    lessonTeacherHook,
    setLessonTeacherHook,
    lessonFamilyMission,
    setLessonFamilyMission,
    lessonMicroAnchors,
    setLessonMicroAnchors,
    draftBlocks,
    setDraftBlocks,
    selectedBlockIdx,
    setSelectedBlockIdx,
    yamlCodeText,
    yamlParseError,
    validation,
    currentEditBlock,
    resolvedPreviewVars,
    resolvedPreviewBlock,
    blockSortIds,
    previewWidth,
    setPreviewWidth,
    previewTheme,
    setPreviewTheme,
    previewStepIdx,
    setPreviewStepIdx,
    previewVariantNonce,
    setPreviewVariantNonce,
    previewSomaticModalOpen,
    setPreviewSomaticModalOpen,
    updateBlockAt,
    handleDragEndBlocks,
    handleSwitchEditorMode,
    handleYamlChange,
    handleInsertSnippet,
    handleSaveLesson,
    handleCreateCourse,
    handleCreateLesson,
    handleMoveChapter,
    handleDeleteCurrentLesson,
    handleDeleteCurrentCourse,
    handleResetStudentProgress,
    registerFocus,
  };
}

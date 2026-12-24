import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { YamlCurriculumParser } from '../../../services/yamlCurriculumParser';
import { ScenarioContractValidator } from '../../../core/ingestion/scenario-contract-validator';
import { applyVarsToValue, resolveVarsSpec } from '../../../core/vars/var-engine';
import { ThemeMode } from '../../../core/state/useThemeStore';
import { useAuthorGateStore } from '../../../core/state/useAuthorGateStore';
import { useShallow } from 'zustand/react/shallow';
import { useProfileStore } from '../../../core/state/useProfileStore';
import { useFeedbackStore } from '../../../core/state/useFeedbackStore';
import { serializeLessonToYaml } from '../../../core/export/course-exporter';
import {
  AuthorEditorMode,
  loadAuthorStudioDraft,
} from '../../../core/storage/workshopDraftCache';
import { BLOCK_TYPE_TEMPLATES, getUniqueBlockSortIds } from '../presets/blockTemplates';
import {
  confirmDeleteCourse,
  confirmDeleteLesson,
  confirmResetStudentProgress,
  saveLessonDraft,
} from './authorCourseActions';
import { useAuthorCourseContext } from './useAuthorCourseContext';
import { useAuthorDraftPersistence } from './useAuthorDraftPersistence';
import { useViewDraftState } from '../../../core/storage/viewDraftPersistence';

export function useAuthorStudioState(initialGradeId?: string, initialSubjectId?: string) {
  const { gateMode, pinCode, sessionTtlHours, setGateConfig, touchAuthorSession, lockAuthorSession } =
    useAuthorGateStore();
  const { profile, resetProfile } = useProfileStore(
    useShallow((s) => ({
      profile: s.profile,
      resetProfile: s.resetProfile,
    }))
  );
  const { notify, confirm } = useFeedbackStore();

  useEffect(() => {
    touchAuthorSession();
    let lastTouch = Date.now();
    const onActivity = () => {
      const now = Date.now();
      if (now - lastTouch < 60_000) return;
      lastTouch = now;
      touchAuthorSession();
    };
    window.addEventListener('pointerdown', onActivity, { passive: true });
    window.addEventListener('keydown', onActivity, { passive: true });
    document.addEventListener('visibilitychange', onActivity);
    return () => {
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      document.removeEventListener('visibilitychange', onActivity);
    };
  }, [touchAuthorSession]);

  const { value: studioTab, setValue: setStudioTab } = useViewDraftState<
    'editor' | 'guide' | 'micro_feed'
  >('nush_author_studio_tab_v1', 1, 'editor');
  const [showGateSettings, setShowGateSettings] = useState(false);
  const [draftPin, setDraftPin] = useState(pinCode);

  const [previewWidth, setPreviewWidth] = useState<'desktop' | 'mobile'>('desktop');
  const [previewTheme, setPreviewTheme] = useState<ThemeMode>('cream');
  const [previewStepIdx, setPreviewStepIdx] = useState(0);
  const [previewVariantNonce, setPreviewVariantNonce] = useState(0);
  const [previewSomaticModalOpen, setPreviewSomaticModalOpen] = useState(false);

  const flushRef = useRef<() => void>(() => {});
  const stableFlush = useCallback(() => flushRef.current(), []);

  const course = useAuthorCourseContext(initialGradeId, initialSubjectId, stableFlush, notify);

  const onSyncPreviewStep = useCallback((idx: number) => {
    setPreviewStepIdx(idx);
    setPreviewSomaticModalOpen(false);
  }, []);

  const draft = useAuthorDraftPersistence({
    activeGrade: course.activeGrade,
    activeSubject: course.activeSubject,
    activeChapter: course.activeChapter,
    selectedGradeId: course.selectedGradeId,
    selectedSubjectId: course.selectedSubjectId,
    setSelectedGradeIdState: course.setSelectedGradeIdState,
    setSelectedSubjectIdState: course.setSelectedSubjectIdState,
    setSelectedChapterIdState: course.setSelectedChapterIdState,
    notify,
    onSyncPreviewStep,
  });

  flushRef.current = draft.flushDraftNow;

  const activeFieldRef = useRef<{
    element: HTMLTextAreaElement | HTMLInputElement | null;
    apply: (nextVal: string) => void;
  } | null>(null);

  const validation = useMemo(
    () =>
      ScenarioContractValidator.validateLessonContract({
        blocks: draft.draftBlocks,
        title: draft.lessonTitle,
        subjectId: course.activeSubject?.subjectCategory || course.activeSubject?.id,
        gradeId: course.activeGrade?.id,
      }),
    [draft.draftBlocks, draft.lessonTitle, course.activeSubject?.subjectCategory, course.activeSubject?.id, course.activeGrade?.id]
  );

  const currentEditBlock = draft.draftBlocks[draft.selectedBlockIdx] || draft.draftBlocks[0];
  const currentPreviewRawBlock = draft.draftBlocks[previewStepIdx] || draft.draftBlocks[0];

  const resolvedPreviewVars = useMemo(() => {
    if (!currentPreviewRawBlock?.vars) return {};
    return resolveVarsSpec(currentPreviewRawBlock.vars, {
      profileSeed: profile.profileSeed || profile.id,
      lessonId: currentPreviewRawBlock.id || `step_${previewStepIdx}`,
      chapterId: draft.lessonId,
      variantNonce: previewVariantNonce,
    });
  }, [currentPreviewRawBlock, profile.profileSeed, profile.id, previewStepIdx, draft.lessonId, previewVariantNonce]);

  const resolvedPreviewBlock = useMemo(() => {
    if (!currentPreviewRawBlock) return null;
    return applyVarsToValue(currentPreviewRawBlock, resolvedPreviewVars);
  }, [currentPreviewRawBlock, resolvedPreviewVars]);

  const blockSortIds = useMemo(() => getUniqueBlockSortIds(draft.draftBlocks), [draft.draftBlocks]);

  const updateBlockAt = (idx: number, patch: Record<string, any>) => {
    draft.markDirty();
    draft.setDraftBlocksRaw((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const insertBlockAfter = (idx: number, blockType: string) => {
    const tpl = BLOCK_TYPE_TEMPLATES.find((t) => t.type === blockType);
    if (!tpl) return;
    const insertAt = Math.min(Math.max(0, idx + 1), draft.draftBlocks.length);
    const nextBlock = tpl.create(draft.draftBlocks.length + 1);
    draft.markDirty();
    draft.setDraftBlocksRaw((prev) => [
      ...prev.slice(0, insertAt),
      nextBlock,
      ...prev.slice(insertAt),
    ]);
    draft.setSelectedBlockIdx(insertAt);
    setPreviewStepIdx(insertAt);
  };

  const duplicateBlockAt = (idx: number) => {
    const source = draft.draftBlocks[idx];
    if (!source) return;
    const cloned = JSON.parse(JSON.stringify(source));
    cloned.id = `${String(source.id || 'step')}_copy_${Date.now().toString(36).slice(-4)}`;
    const insertAt = idx + 1;
    draft.markDirty();
    draft.setDraftBlocksRaw((prev) => [
      ...prev.slice(0, insertAt),
      cloned,
      ...prev.slice(insertAt),
    ]);
    draft.setSelectedBlockIdx(insertAt);
    setPreviewStepIdx(insertAt);
    notify('Крок скопійовано поруч.', 'info');
  };

  const handleDragEndBlocks = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = blockSortIds.indexOf(String(active.id));
    const newIndex = blockSortIds.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;

    const selectedSortId = blockSortIds[draft.selectedBlockIdx];
    const reordered = arrayMove(draft.draftBlocks, oldIndex, newIndex);
    draft.markDirty();
    draft.setDraftBlocksRaw(reordered);

    const nextIds = getUniqueBlockSortIds(reordered);
    const nextIdx = selectedSortId ? nextIds.indexOf(selectedSortId) : newIndex;
    const resolvedIdx = nextIdx >= 0 ? nextIdx : newIndex;
    draft.setSelectedBlockIdx(resolvedIdx);
    setPreviewStepIdx(resolvedIdx);
  };

  const handleSwitchEditorMode = (nextMode: AuthorEditorMode) => {
    if (nextMode === 'yaml') {
      draft.setYamlCodeText(
        serializeLessonToYaml({
          id: draft.lessonId,
          title: draft.lessonTitle,
          subjectId: course.activeSubject?.subjectCategory || course.activeSubject?.id,
          gradeId: course.activeGrade?.id,
          description: draft.lessonDesc,
          islandStageName: draft.lessonStage,
          estimatedMinutes: draft.lessonEstimatedMinutes,
          teacherHook: draft.lessonTeacherHook,
          familyMission: draft.lessonFamilyMission,
          microAnchors: draft.lessonMicroAnchors.length > 0 ? draft.lessonMicroAnchors : undefined,
          authorLabel: draft.lessonAttribution?.authorLabel,
          attribution: draft.lessonAttribution,
          blocks: draft.draftBlocks,
        })
      );
      draft.setYamlParseError(null);
    }
    draft.setEditorMode(nextMode);
  };

  const handleYamlChange = (rawText: string) => {
    draft.markDirty();
    draft.setYamlCodeText(rawText);
    try {
      const parsed = YamlCurriculumParser.parseQuestYaml(rawText, `${draft.lessonId || 'lesson'}.yaml`);
      if (parsed.title) draft.setLessonTitleRaw(parsed.title);
      if (parsed.description) draft.setLessonDescRaw(parsed.description);
      if (parsed.estimatedMinutes !== undefined) draft.setLessonEstimatedMinutesRaw(parsed.estimatedMinutes);
      if (parsed.teacherHook !== undefined) draft.setLessonTeacherHookRaw(parsed.teacherHook);
      if (parsed.familyMission !== undefined) draft.setLessonFamilyMissionRaw(parsed.familyMission);
      if (Array.isArray(parsed.microAnchors)) draft.setLessonMicroAnchorsRaw(parsed.microAnchors);
      if (parsed.attribution !== undefined || parsed.authorLabel !== undefined) {
        draft.setLessonAttributionRaw(
          parsed.attribution || (parsed.authorLabel ? { authorLabel: parsed.authorLabel } : undefined)
        );
      }
      if (Array.isArray(parsed.pipeline) && parsed.pipeline.length > 0) {
        draft.setDraftBlocksRaw(parsed.pipeline);
      }
      draft.setYamlParseError(null);
    } catch (err) {
      draft.setYamlParseError((err as Error).message || 'Помилка розбору YAML.');
    }
  };

  const handleInsertSnippet = (snippet: string) => {
    draft.markDirty();
    if (draft.editorMode === 'yaml') {
      const ta = activeFieldRef.current?.element;
      if (ta && ta.tagName === 'TEXTAREA') {
        const start = ta.selectionStart ?? draft.yamlCodeText.length;
        const end = ta.selectionEnd ?? draft.yamlCodeText.length;
        handleYamlChange(draft.yamlCodeText.slice(0, start) + snippet + draft.yamlCodeText.slice(end));
        notify('Тег вставлено в YAML.', 'info');
        return;
      }
      draft.setYamlCodeText((prev) => `${prev}\n# ${snippet}`);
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
    updateBlockAt(draft.selectedBlockIdx, {
      [targetKey]: `${String(currentEditBlock[targetKey] || '')} ${snippet}`.trim(),
    });
    notify('Конструкцію додано в текст активного блоку.', 'info');
  };

  const handleSaveLesson = () => {
    const saved = saveLessonDraft({
      activeGrade: course.activeGrade,
      activeSubject: course.activeSubject,
      lessonId: draft.lessonId,
      lessonTitle: draft.lessonTitle,
      lessonDesc: draft.lessonDesc,
      lessonStage: draft.lessonStage,
      lessonEstimatedMinutes: draft.lessonEstimatedMinutes,
      lessonTeacherHook: draft.lessonTeacherHook,
      lessonFamilyMission: draft.lessonFamilyMission,
      lessonMicroAnchors: draft.lessonMicroAnchors,
      lessonAttribution: draft.lessonAttribution,
      draftBlocks: draft.draftBlocks,
      onRefresh: course.bumpRefresh,
      onSelectVolumeAndChapter: (vId, qId) => {
        course.setSelectedSubjectIdState(vId);
        course.setSelectedChapterIdState(qId);
      },
      notify,
    });
    if (saved) draft.resetDirtyState();
  };

  const handleDeleteCurrentLesson = () =>
    confirmDeleteLesson({
      activeSubject: course.activeSubject,
      activeChapter: course.activeChapter,
      confirm,
      onDeleted: () => {
        const saved = loadAuthorStudioDraft();
        if (saved && course.activeChapter && saved.chapterId === course.activeChapter.id) {
          draft.resetDirtyState();
        }
        course.bumpRefresh();
      },
      notify,
    });

  const handleDeleteCurrentCourse = () =>
    confirmDeleteCourse({
      activeSubject: course.activeSubject,
      chaptersCount: course.chapters.length,
      confirm,
      onDeleted: () => {
        const saved = loadAuthorStudioDraft();
        if (saved && course.activeSubject && saved.subjectId === course.activeSubject.id) {
          draft.resetDirtyState();
        }
        course.bumpRefresh();
      },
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
    sessionTtlHours,
    setGateConfig,
    lockAuthorSession,
    notify,
    profileSeed: profile.profileSeed || profile.id,
    ...course,
    ...draft,
    studioTab,
    setStudioTab,
    showGateSettings,
    setShowGateSettings,
    draftPin,
    setDraftPin,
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
    insertBlockAfter,
    duplicateBlockAt,
    handleDragEndBlocks,
    handleSwitchEditorMode,
    handleYamlChange,
    handleInsertSnippet,
    handleSaveLesson,
    handleDeleteCurrentLesson,
    handleDeleteCurrentCourse,
    handleResetStudentProgress,
    registerFocus,
  };
}

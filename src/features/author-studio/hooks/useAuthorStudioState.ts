import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import {
  AuthorEditorMode,
  AuthorLessonDraft,
  clearAuthorStudioDraft,
  loadAuthorStudioDraft,
  saveAuthorStudioDraft,
} from '../../../core/storage/workshopDraftCache';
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
  const [selectedGradeId, setSelectedGradeIdState] = useState(initialGradeId || 'grade_5');
  const activeGrade = useMemo(
    () => grades.find((g) => g.id === selectedGradeId) || grades[4] || grades[0],
    [grades, selectedGradeId]
  );

  const [selectedSubjectId, setSelectedSubjectIdState] = useState(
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
  const [selectedChapterId, setSelectedChapterIdState] = useState<string>(
    () => chapters[0]?.id || ''
  );

  useEffect(() => {
    if (chapters.length > 0 && !chapters.some((c) => c.id === selectedChapterId)) {
      setSelectedChapterIdState(chapters[0].id);
    }
  }, [chapters, selectedChapterId]);

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === selectedChapterId) || chapters[0],
    [chapters, selectedChapterId]
  );

  const [studioTab, setStudioTab] = useState<'editor' | 'guide' | 'micro_feed'>('editor');
  const [editorMode, setEditorMode] = useState<AuthorEditorMode>('form');
  const [showGateSettings, setShowGateSettings] = useState(false);
  const [showNewCourseForm, setShowNewCourseForm] = useState(false);
  const [newCourseName, setNewCourseName] = useState('Новий авторський курс');
  const [newCourseCategory, setNewCourseCategory] = useState('ukrainian');
  const [draftPin, setDraftPin] = useState(pinCode);

  const [lessonId, setLessonId] = useState('');
  const [lessonTitle, setLessonTitleState] = useState('');
  const [lessonDesc, setLessonDescState] = useState('');
  const [lessonStage, setLessonStage] = useState('');
  const [lessonEstimatedMinutes, setLessonEstimatedMinutesState] = useState<number | undefined>(
    undefined
  );
  const [lessonTeacherHook, setLessonTeacherHookState] = useState('');
  const [lessonFamilyMission, setLessonFamilyMissionState] = useState('');
  const [lessonMicroAnchors, setLessonMicroAnchorsState] = useState<MicroAnchorSpec[]>([]);
  const [draftBlocks, setDraftBlocksState] = useState<any[]>([]);
  const [selectedBlockIdx, setSelectedBlockIdx] = useState(0);
  const [yamlCodeText, setYamlCodeText] = useState('');
  const [yamlParseError, setYamlParseError] = useState<string | null>(null);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [restoredDraftAt, setRestoredDraftAt] = useState<number | null>(null);
  const [pendingOtherDraft, setPendingOtherDraft] = useState<AuthorLessonDraft | null>(null);
  const isDirtyRef = useRef(false);
  const pendingRestoreTargetRef = useRef<AuthorLessonDraft | null>(null);
  const hydratedContextRef = useRef<string>('');
  const latestDraftSnapshotRef = useRef<Omit<AuthorLessonDraft, 'version' | 'updatedAt'> | null>(
    null
  );

  const [previewWidth, setPreviewWidth] = useState<'desktop' | 'mobile'>('desktop');
  const [previewTheme, setPreviewTheme] = useState<ThemeMode>('cream');
  const [previewStepIdx, setPreviewStepIdx] = useState(0);
  const [previewVariantNonce, setPreviewVariantNonce] = useState(0);
  const [previewSomaticModalOpen, setPreviewSomaticModalOpen] = useState(false);

  const activeFieldRef = useRef<{
    element: HTMLTextAreaElement | HTMLInputElement | null;
    apply: (nextVal: string) => void;
  } | null>(null);

  const buildCurrentDraftSnapshot = useCallback(
    (): Omit<AuthorLessonDraft, 'version' | 'updatedAt'> => ({
      gradeId: activeGrade?.id || selectedGradeId,
      subjectId: activeSubject?.id || selectedSubjectId,
      chapterId: activeChapter?.id || '',
      lessonId,
      lessonTitle,
      lessonDesc,
      lessonStage,
      lessonEstimatedMinutes,
      lessonTeacherHook,
      lessonFamilyMission,
      lessonMicroAnchors,
      draftBlocks,
      selectedBlockIdx,
      editorMode,
      yamlCodeText,
    }),
    [
      activeGrade?.id,
      selectedGradeId,
      activeSubject?.id,
      selectedSubjectId,
      activeChapter?.id,
      lessonId,
      lessonTitle,
      lessonDesc,
      lessonStage,
      lessonEstimatedMinutes,
      lessonTeacherHook,
      lessonFamilyMission,
      lessonMicroAnchors,
      draftBlocks,
      selectedBlockIdx,
      editorMode,
      yamlCodeText,
    ]
  );

  latestDraftSnapshotRef.current = buildCurrentDraftSnapshot();

  const flushDraftNow = useCallback(() => {
    if (!isDirtyRef.current || !latestDraftSnapshotRef.current) return;
    saveAuthorStudioDraft(latestDraftSnapshotRef.current);
  }, []);

  const markDirty = useCallback(() => {
    isDirtyRef.current = true;
    setHasUnsavedChanges(true);
  }, []);

  const hydrateCleanFromChapter = useCallback(() => {
    if (!activeChapter) {
      const nextBlocks = [BLOCK_TYPE_TEMPLATES[0].create(1)];
      setLessonId(`lesson_${Date.now()}`);
      setLessonTitleState('Новий урок');
      setLessonDescState('Опис уроку');
      setLessonStage('');
      setLessonEstimatedMinutesState(20);
      setLessonTeacherHookState('');
      setLessonFamilyMissionState('');
      setLessonMicroAnchorsState([]);
      setDraftBlocksState(nextBlocks);
      setSelectedBlockIdx(0);
      setPreviewStepIdx(0);
      setPreviewSomaticModalOpen(false);
      setYamlParseError(null);
      setYamlCodeText(
        serializeLessonToYaml({
          id: 'new_lesson',
          title: 'Новий урок',
          subjectId: activeSubject?.subjectCategory || activeSubject?.id || 'math',
          gradeId: activeGrade?.id || 'grade_5',
          description: 'Опис уроку',
          estimatedMinutes: 20,
          blocks: nextBlocks,
        })
      );
      return;
    }

    const rawBlocks = ContentLoaderService.getPipelineForChapter(activeChapter.id) || [];
    const cloned = JSON.parse(JSON.stringify(rawBlocks));
    const clonedAnchors: MicroAnchorSpec[] = Array.isArray(activeChapter.microAnchors)
      ? JSON.parse(JSON.stringify(activeChapter.microAnchors))
      : [];
    setLessonId(activeChapter.id);
    setLessonTitleState(activeChapter.title);
    setLessonDescState(activeChapter.description || '');
    setLessonStage(activeChapter.islandStageName || '');
    setLessonEstimatedMinutesState(activeChapter.estimatedMinutes);
    setLessonTeacherHookState(activeChapter.teacherHook || '');
    setLessonFamilyMissionState(activeChapter.familyMission || '');
    setLessonMicroAnchorsState(clonedAnchors);
    setDraftBlocksState(cloned);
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
  }, [activeChapter, activeSubject?.subjectCategory, activeSubject?.id, activeGrade?.id]);

  const applyDraftToState = useCallback(
    (draft: AuthorLessonDraft) => {
      const safeBlocks =
        Array.isArray(draft.draftBlocks) && draft.draftBlocks.length > 0
          ? draft.draftBlocks
          : [BLOCK_TYPE_TEMPLATES[0].create(1)];
      const clampedIdx = Math.min(Math.max(0, draft.selectedBlockIdx || 0), safeBlocks.length - 1);

      setLessonId(draft.lessonId || activeChapter?.id || `lesson_${Date.now()}`);
      setLessonTitleState(draft.lessonTitle);
      setLessonDescState(draft.lessonDesc);
      setLessonStage(draft.lessonStage);
      setLessonEstimatedMinutesState(draft.lessonEstimatedMinutes);
      setLessonTeacherHookState(draft.lessonTeacherHook);
      setLessonFamilyMissionState(draft.lessonFamilyMission);
      setLessonMicroAnchorsState(
        Array.isArray(draft.lessonMicroAnchors) ? draft.lessonMicroAnchors : []
      );
      setDraftBlocksState(safeBlocks);
      setSelectedBlockIdx(clampedIdx);
      setPreviewStepIdx(clampedIdx);
      setPreviewSomaticModalOpen(false);
      setEditorMode(draft.editorMode || 'form');

      if (draft.yamlCodeText) {
        setYamlCodeText(draft.yamlCodeText);
        if (draft.editorMode === 'yaml') {
          try {
            YamlCurriculumParser.parseQuestYaml(
              draft.yamlCodeText,
              `${draft.lessonId || 'lesson'}.yaml`
            );
            setYamlParseError(null);
          } catch (err) {
            setYamlParseError((err as Error).message || 'Помилка розбору YAML.');
          }
        } else {
          setYamlParseError(null);
        }
      } else {
        setYamlParseError(null);
        setYamlCodeText(
          serializeLessonToYaml({
            id: draft.lessonId || activeChapter?.id || 'lesson',
            title: draft.lessonTitle,
            subjectId: activeSubject?.subjectCategory || activeSubject?.id || 'math',
            gradeId: activeGrade?.id || 'grade_5',
            description: draft.lessonDesc,
            islandStageName: draft.lessonStage,
            estimatedMinutes: draft.lessonEstimatedMinutes,
            teacherHook: draft.lessonTeacherHook,
            familyMission: draft.lessonFamilyMission,
            microAnchors: draft.lessonMicroAnchors.length > 0 ? draft.lessonMicroAnchors : undefined,
            blocks: safeBlocks,
          })
        );
      }

      isDirtyRef.current = true;
      setHasUnsavedChanges(true);
      setRestoredDraftAt(draft.updatedAt);
      setPendingOtherDraft(null);
    },
    [activeChapter?.id, activeSubject?.subjectCategory, activeSubject?.id, activeGrade?.id]
  );

  useEffect(() => {
    const contextKey = `${activeGrade?.id || ''}::${activeSubject?.id || ''}::${activeChapter?.id || '__empty__'}`;
    const pendingTarget = pendingRestoreTargetRef.current;

    if (
      pendingTarget &&
      ((activeChapter && pendingTarget.chapterId === activeChapter.id) ||
        (!activeChapter &&
          pendingTarget.chapterId === '' &&
          pendingTarget.gradeId === activeGrade?.id &&
          pendingTarget.subjectId === activeSubject?.id))
    ) {
      pendingRestoreTargetRef.current = null;
      hydratedContextRef.current = contextKey;
      applyDraftToState(pendingTarget);
      return;
    }

    if (hydratedContextRef.current === contextKey) {
      return;
    }
    hydratedContextRef.current = contextKey;

    const savedDraft = loadAuthorStudioDraft();
    const matchesCurrentChapter =
      savedDraft &&
      ((activeChapter && savedDraft.chapterId === activeChapter.id) ||
        (!activeChapter &&
          savedDraft.chapterId === '' &&
          savedDraft.gradeId === activeGrade?.id &&
          savedDraft.subjectId === activeSubject?.id));

    if (matchesCurrentChapter && savedDraft) {
      applyDraftToState(savedDraft);
      return;
    }

    hydrateCleanFromChapter();
    isDirtyRef.current = false;
    setHasUnsavedChanges(false);
    setRestoredDraftAt(null);
    setPendingOtherDraft(savedDraft);
  }, [activeChapter?.id, activeSubject?.id, activeGrade?.id, activeChapter, applyDraftToState, hydrateCleanFromChapter]);

  // Debounced autosave whenever dirty state updates
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const snapshot = buildCurrentDraftSnapshot();
    const timer = window.setTimeout(() => {
      if (isDirtyRef.current) {
        saveAuthorStudioDraft(snapshot);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [hasUnsavedChanges, buildCurrentDraftSnapshot]);

  // Immediate flush on tab hide / reload / unmount
  useEffect(() => {
    const onBeforeUnload = () => flushDraftNow();
    const onPageHide = () => flushDraftNow();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushDraftNow();
      }
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      flushDraftNow();
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [flushDraftNow]);

  useEffect(() => {
    const onStorage = () => setRefreshTick((t) => t + 1);
    window.addEventListener('nush_storage_change', onStorage);
    return () => window.removeEventListener('nush_storage_change', onStorage);
  }, []);

  const setSelectedGradeId = (gradeId: string) => {
    flushDraftNow();
    setSelectedGradeIdState(gradeId);
  };

  const setSelectedSubjectId = (subjectId: string) => {
    flushDraftNow();
    setSelectedSubjectIdState(subjectId);
  };

  const setSelectedChapterId = (chapterId: string) => {
    flushDraftNow();
    setSelectedChapterIdState(chapterId);
  };

  const setLessonTitle = (val: React.SetStateAction<string>) => {
    markDirty();
    setLessonTitleState(val);
  };

  const setLessonDesc = (val: React.SetStateAction<string>) => {
    markDirty();
    setLessonDescState(val);
  };

  const setLessonEstimatedMinutes = (val: React.SetStateAction<number | undefined>) => {
    markDirty();
    setLessonEstimatedMinutesState(val);
  };

  const setLessonTeacherHook = (val: React.SetStateAction<string>) => {
    markDirty();
    setLessonTeacherHookState(val);
  };

  const setLessonFamilyMission = (val: React.SetStateAction<string>) => {
    markDirty();
    setLessonFamilyMissionState(val);
  };

  const setLessonMicroAnchors = (val: React.SetStateAction<MicroAnchorSpec[]>) => {
    markDirty();
    setLessonMicroAnchorsState(val);
  };

  const setDraftBlocks = (val: React.SetStateAction<any[]>) => {
    markDirty();
    setDraftBlocksState(val);
  };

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
    markDirty();
    setDraftBlocksState((prev) => {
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
    markDirty();
    setDraftBlocksState(reordered);

    const nextIds = getUniqueBlockSortIds(reordered);
    const nextIdx = selectedSortId ? nextIds.indexOf(selectedSortId) : newIndex;
    const resolvedIdx = nextIdx >= 0 ? nextIdx : newIndex;
    setSelectedBlockIdx(resolvedIdx);
    setPreviewStepIdx(resolvedIdx);
  };

  const handleSwitchEditorMode = (nextMode: AuthorEditorMode) => {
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
    markDirty();
    setYamlCodeText(rawText);
    try {
      const parsed = YamlCurriculumParser.parseQuestYaml(rawText, `${lessonId || 'lesson'}.yaml`);
      if (parsed.title) setLessonTitleState(parsed.title);
      if (parsed.description) setLessonDescState(parsed.description);
      if (parsed.estimatedMinutes !== undefined)
        setLessonEstimatedMinutesState(parsed.estimatedMinutes);
      if (parsed.teacherHook !== undefined) setLessonTeacherHookState(parsed.teacherHook);
      if (parsed.familyMission !== undefined) setLessonFamilyMissionState(parsed.familyMission);
      if (Array.isArray(parsed.microAnchors)) setLessonMicroAnchorsState(parsed.microAnchors);
      if (Array.isArray(parsed.pipeline) && parsed.pipeline.length > 0) {
        setDraftBlocksState(parsed.pipeline);
      }
      setYamlParseError(null);
    } catch (err) {
      setYamlParseError((err as Error).message || 'Помилка розбору YAML.');
    }
  };

  const handleInsertSnippet = (snippet: string) => {
    markDirty();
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

  const handleSaveLesson = () => {
    const saved = saveLessonDraft({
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
        setSelectedSubjectIdState(vId);
        setSelectedChapterIdState(qId);
      },
      notify,
    });
    if (saved) {
      clearAuthorStudioDraft();
      isDirtyRef.current = false;
      setHasUnsavedChanges(false);
      setRestoredDraftAt(null);
      setPendingOtherDraft(null);
    }
  };

  const handleRestoreOtherDraft = () => {
    const draft = pendingOtherDraft || loadAuthorStudioDraft();
    if (!draft) return;

    const alreadyAtChapter =
      (activeChapter && draft.chapterId === activeChapter.id) ||
      (!activeChapter &&
        draft.chapterId === '' &&
        draft.gradeId === activeGrade?.id &&
        draft.subjectId === activeSubject?.id);

    if (alreadyAtChapter) {
      applyDraftToState(draft);
      notify(`Чернетку уроку «${draft.lessonTitle || 'Урок'}» відновлено.`, 'info');
      return;
    }

    pendingRestoreTargetRef.current = draft;
    setSelectedGradeIdState(draft.gradeId);
    setSelectedSubjectIdState(draft.subjectId);
    setSelectedChapterIdState(draft.chapterId);
    notify(`Перехід до чернетки уроку «${draft.lessonTitle || 'Урок'}»...`, 'info');
  };

  const handleDiscardCurrentDraft = () => {
    clearAuthorStudioDraft();
    isDirtyRef.current = false;
    setHasUnsavedChanges(false);
    setRestoredDraftAt(null);
    setPendingOtherDraft(null);
    hydrateCleanFromChapter();
    notify('Незбережену чернетку очищено, повернуто збережену версію.', 'info');
  };

  const handleDismissOtherDraft = () => {
    clearAuthorStudioDraft();
    setPendingOtherDraft(null);
    notify('Відкладену чернетку видалено.', 'info');
  };

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    flushDraftNow();
    createAuthorCourse({
      activeGrade,
      newCourseName,
      newCourseCategory,
      onCreated: (vId, qId) => {
        setRefreshTick((t) => t + 1);
        setSelectedSubjectIdState(vId);
        setSelectedChapterIdState(qId);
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
    flushDraftNow();
    const newId = `lesson_${Date.now()}`;
    ContentLoaderService.upsertChapterInVolume(
      activeSubject.id,
      { id: newId, title: `Новий урок ${chapters.length + 1}`, description: 'Опис нового уроку.' },
      [BLOCK_TYPE_TEMPLATES[0].create(1), BLOCK_TYPE_TEMPLATES[2].create(2)]
    );
    setRefreshTick((t) => t + 1);
    setSelectedChapterIdState(newId);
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
      onDeleted: () => {
        const draft = loadAuthorStudioDraft();
        if (draft && activeChapter && draft.chapterId === activeChapter.id) {
          clearAuthorStudioDraft();
          isDirtyRef.current = false;
          setHasUnsavedChanges(false);
          setRestoredDraftAt(null);
          setPendingOtherDraft(null);
        }
        setRefreshTick((t) => t + 1);
      },
      notify,
    });

  const handleDeleteCurrentCourse = () =>
    confirmDeleteCourse({
      activeSubject,
      chaptersCount: chapters.length,
      confirm,
      onDeleted: () => {
        const draft = loadAuthorStudioDraft();
        if (draft && activeSubject && draft.subjectId === activeSubject.id) {
          clearAuthorStudioDraft();
          isDirtyRef.current = false;
          setHasUnsavedChanges(false);
          setRestoredDraftAt(null);
          setPendingOtherDraft(null);
        }
        setRefreshTick((t) => t + 1);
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
    hasUnsavedChanges,
    restoredDraftAt,
    pendingOtherDraft,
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
    handleRestoreOtherDraft,
    handleDiscardCurrentDraft,
    handleDismissOtherDraft,
    handleCreateCourse,
    handleCreateLesson,
    handleMoveChapter,
    handleDeleteCurrentLesson,
    handleDeleteCurrentCourse,
    handleResetStudentProgress,
    registerFocus,
  };
}

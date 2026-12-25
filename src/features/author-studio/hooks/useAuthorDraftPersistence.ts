import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Chapter, GradeConfig, SubjectConfig } from '../../../curriculum/types';
import type { ContentAttribution } from '../../../core/contracts/attribution.contract';
import { MicroAnchorSpec } from '../../../core/contracts/microFeed.contract';
import { ContentLoaderService } from '../../../services/contentLoaderService';
import { YamlCurriculumParser } from '../../../services/yamlCurriculumParser';
import {
  AuthorEditorMode,
  AuthorLessonDraft,
  clearAuthorStudioDraft,
  loadAuthorStudioDraft,
  saveAuthorStudioDraft,
} from '../../../core/storage/workshopDraftCache';
import {
  createFallbackBlocks,
  doesDraftMatchChapter,
  serializeLessonSnapshotToYaml,
} from './authorDraftHelpers';
import {
  AuthorSavedDraftEntry,
  DraftScopeKind,
  deleteAuthorSavedDraft,
  listAuthorSavedDrafts,
  renameAuthorSavedDraft,
  upsertAuthorSavedDraft,
} from '../../../core/storage/draftLibraryStore';

interface DraftPersistenceParams {
  activeGrade: GradeConfig | undefined;
  activeSubject: SubjectConfig | undefined;
  activeChapter: Chapter | undefined;
  selectedGradeId: string;
  selectedSubjectId: string;
  setSelectedGradeIdState: (id: string) => void;
  setSelectedSubjectIdState: (id: string) => void;
  setSelectedChapterIdState: (id: string) => void;
  notify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void;
  onSyncPreviewStep: (idx: number) => void;
}

export function useAuthorDraftPersistence({
  activeGrade,
  activeSubject,
  activeChapter,
  selectedGradeId,
  selectedSubjectId,
  setSelectedGradeIdState,
  setSelectedSubjectIdState,
  setSelectedChapterIdState,
  notify,
  onSyncPreviewStep,
}: DraftPersistenceParams) {
  const [editorMode, setEditorMode] = useState<AuthorEditorMode>('form');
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
  const [lessonAttribution, setLessonAttributionState] = useState<ContentAttribution | undefined>(undefined);
  const [draftBlocks, setDraftBlocksState] = useState<any[]>([]);
  const [selectedBlockIdx, setSelectedBlockIdx] = useState(0);
  const [yamlCodeText, setYamlCodeText] = useState('');
  const [yamlParseError, setYamlParseError] = useState<string | null>(null);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [restoredDraftAt, setRestoredDraftAt] = useState<number | null>(null);
  const [pendingOtherDraft, setPendingOtherDraft] = useState<AuthorLessonDraft | null>(null);
  const [savedDrafts, setSavedDrafts] = useState<AuthorSavedDraftEntry[]>(() =>
    listAuthorSavedDrafts()
  );
  const [activeSavedDraftId, setActiveSavedDraftId] = useState<string | null>(null);

  const isDirtyRef = useRef(false);
  const pendingRestoreTargetRef = useRef<AuthorLessonDraft | null>(null);
  const hydratedContextRef = useRef<string>('');
  const latestSnapshotRef = useRef<Omit<AuthorLessonDraft, 'version' | 'updatedAt'> | null>(null);

  const buildCurrentSnapshot = useCallback(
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
      lessonAttribution,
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
      lessonAttribution,
      draftBlocks,
      selectedBlockIdx,
      editorMode,
      yamlCodeText,
    ]
  );

  latestSnapshotRef.current = buildCurrentSnapshot();

  const flushDraftNow = useCallback(() => {
    if (!isDirtyRef.current || !latestSnapshotRef.current) return;
    saveAuthorStudioDraft(latestSnapshotRef.current);
  }, []);

  const markDirty = useCallback(() => {
    isDirtyRef.current = true;
    setHasUnsavedChanges(true);
  }, []);

  const resetDirtyState = useCallback(() => {
    clearAuthorStudioDraft();
    isDirtyRef.current = false;
    setHasUnsavedChanges(false);
    setRestoredDraftAt(null);
    setPendingOtherDraft(null);
  }, []);

  const hydrateCleanFromChapter = useCallback(() => {
    const subjectId = activeSubject?.subjectCategory || activeSubject?.id || 'math';
    const gradeId = activeGrade?.id || 'grade_5';
    if (!activeChapter) {
      const nextBlocks = createFallbackBlocks();
      setLessonId(`lesson_${Date.now()}`);
      setLessonTitleState('Новий урок');
      setLessonDescState('Опис уроку');
      setLessonStage('');
      setLessonEstimatedMinutesState(20);
      setLessonTeacherHookState('');
      setLessonFamilyMissionState('');
      setLessonMicroAnchorsState([]);
      setLessonAttributionState(undefined);
      setDraftBlocksState(nextBlocks);
      setSelectedBlockIdx(0);
      onSyncPreviewStep(0);
      setYamlParseError(null);
      setYamlCodeText(
        serializeLessonSnapshotToYaml({
          id: 'new_lesson',
          title: 'Новий урок',
          subjectId,
          gradeId,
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
    const clonedAttribution = activeChapter.attribution
      ? JSON.parse(JSON.stringify(activeChapter.attribution))
      : activeChapter.authorLabel
      ? { authorLabel: activeChapter.authorLabel }
      : undefined;
    setLessonId(activeChapter.id);
    setLessonTitleState(activeChapter.title);
    setLessonDescState(activeChapter.description || '');
    setLessonStage(activeChapter.islandStageName || '');
    setLessonEstimatedMinutesState(activeChapter.estimatedMinutes);
    setLessonTeacherHookState(activeChapter.teacherHook || '');
    setLessonFamilyMissionState(activeChapter.familyMission || '');
    setLessonMicroAnchorsState(clonedAnchors);
    setLessonAttributionState(clonedAttribution);
    setDraftBlocksState(cloned);
    setSelectedBlockIdx(0);
    onSyncPreviewStep(0);
    setYamlParseError(null);
    setYamlCodeText(
      serializeLessonSnapshotToYaml({
        id: activeChapter.id,
        title: activeChapter.title,
        subjectId,
        gradeId,
        description: activeChapter.description,
        islandStageName: activeChapter.islandStageName,
        estimatedMinutes: activeChapter.estimatedMinutes,
        teacherHook: activeChapter.teacherHook,
        familyMission: activeChapter.familyMission,
        microAnchors: clonedAnchors,
        authorLabel: clonedAttribution?.authorLabel,
        attribution: clonedAttribution,
        blocks: cloned,
      })
    );
  }, [activeChapter, activeSubject?.subjectCategory, activeSubject?.id, activeGrade?.id, onSyncPreviewStep]);

  const applyDraftToState = useCallback(
    (draft: AuthorLessonDraft) => {
      const safeBlocks =
        Array.isArray(draft.draftBlocks) && draft.draftBlocks.length > 0
          ? draft.draftBlocks
          : createFallbackBlocks();
      const clampedIdx = Math.min(Math.max(0, draft.selectedBlockIdx || 0), safeBlocks.length - 1);

      setLessonId(draft.lessonId || activeChapter?.id || `lesson_${Date.now()}`);
      setLessonTitleState(draft.lessonTitle);
      setLessonDescState(draft.lessonDesc);
      setLessonStage(draft.lessonStage);
      setLessonEstimatedMinutesState(draft.lessonEstimatedMinutes);
      setLessonTeacherHookState(draft.lessonTeacherHook);
      setLessonFamilyMissionState(draft.lessonFamilyMission);
      setLessonMicroAnchorsState(Array.isArray(draft.lessonMicroAnchors) ? draft.lessonMicroAnchors : []);
      setLessonAttributionState(draft.lessonAttribution);
      setDraftBlocksState(safeBlocks);
      setSelectedBlockIdx(clampedIdx);
      onSyncPreviewStep(clampedIdx);
      setEditorMode(draft.editorMode || 'form');

      if (draft.yamlCodeText) {
        setYamlCodeText(draft.yamlCodeText);
        if (draft.editorMode === 'yaml') {
          try {
            YamlCurriculumParser.parseQuestYaml(draft.yamlCodeText, `${draft.lessonId || 'lesson'}.yaml`);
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
          serializeLessonSnapshotToYaml({
            id: draft.lessonId || activeChapter?.id || 'lesson',
            title: draft.lessonTitle,
            subjectId: activeSubject?.subjectCategory || activeSubject?.id,
            gradeId: activeGrade?.id,
            description: draft.lessonDesc,
            islandStageName: draft.lessonStage,
            estimatedMinutes: draft.lessonEstimatedMinutes,
            teacherHook: draft.lessonTeacherHook,
            familyMission: draft.lessonFamilyMission,
            microAnchors: draft.lessonMicroAnchors,
            authorLabel: draft.lessonAttribution?.authorLabel,
            attribution: draft.lessonAttribution,
            blocks: safeBlocks,
          })
        );
      }

      isDirtyRef.current = true;
      setHasUnsavedChanges(true);
      setRestoredDraftAt(draft.updatedAt);
      setPendingOtherDraft(null);
    },
    [activeChapter?.id, activeSubject?.subjectCategory, activeSubject?.id, activeGrade?.id, onSyncPreviewStep]
  );

  useEffect(() => {
    const contextKey = `${activeGrade?.id || ''}::${activeSubject?.id || ''}::${activeChapter?.id || '__empty__'}`;
    const pendingTarget = pendingRestoreTargetRef.current;

    if (doesDraftMatchChapter(pendingTarget, activeChapter, activeGrade, activeSubject) && pendingTarget) {
      pendingRestoreTargetRef.current = null;
      hydratedContextRef.current = contextKey;
      applyDraftToState(pendingTarget);
      return;
    }

    if (hydratedContextRef.current === contextKey) return;
    hydratedContextRef.current = contextKey;

    const savedDraft = loadAuthorStudioDraft();
    if (doesDraftMatchChapter(savedDraft, activeChapter, activeGrade, activeSubject) && savedDraft) {
      applyDraftToState(savedDraft);
      return;
    }

    hydrateCleanFromChapter();
    isDirtyRef.current = false;
    setHasUnsavedChanges(false);
    setRestoredDraftAt(null);
    setPendingOtherDraft(savedDraft);
  }, [activeChapter, activeSubject, activeGrade, applyDraftToState, hydrateCleanFromChapter]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const snapshot = buildCurrentSnapshot();
    const timer = window.setTimeout(() => {
      if (isDirtyRef.current) saveAuthorStudioDraft(snapshot);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [hasUnsavedChanges, buildCurrentSnapshot]);

  useEffect(() => {
    const onBeforeUnload = () => flushDraftNow();
    const onPageHide = () => flushDraftNow();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushDraftNow();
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

  const handleRestoreOtherDraft = () => {
    const draft = pendingOtherDraft || loadAuthorStudioDraft();
    if (!draft) return;
    if (doesDraftMatchChapter(draft, activeChapter, activeGrade, activeSubject)) {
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
    resetDirtyState();
    hydrateCleanFromChapter();
    notify('Незбережену чернетку очищено, повернуто збережену версію.', 'info');
  };

  const handleDismissOtherDraft = () => {
    clearAuthorStudioDraft();
    setPendingOtherDraft(null);
    notify('Відкладену чернетку видалено.', 'info');
  };

  const handleSaveToLibrary = (title: string, kind: DraftScopeKind, note: string) => {
    const snapshot = buildCurrentSnapshot();
    const res = upsertAuthorSavedDraft({
      title,
      kind,
      note,
      subjectLabel: activeSubject?.name,
      snapshot,
    });
    if (res.saved) {
      setSavedDrafts(listAuthorSavedDrafts());
      setActiveSavedDraftId(res.entry.id);
      notify(`Збережено чернетку редактора «${res.entry.title}».`, 'success');
    } else {
      notify('Не вдалося зберегти чернетку: недостатньо місця у сховищі.', 'error');
    }
  };

  const handleUpdateActiveLibraryDraft = () => {
    if (!activeSavedDraftId) return;
    const existing = savedDrafts.find((d) => d.id === activeSavedDraftId);
    if (!existing) return;
    const snapshot = buildCurrentSnapshot();
    const res = upsertAuthorSavedDraft({
      id: existing.id,
      title: existing.title,
      kind: existing.kind,
      note: existing.note,
      subjectLabel: activeSubject?.name || existing.subjectLabel,
      snapshot,
    });
    if (res.saved) {
      setSavedDrafts(listAuthorSavedDrafts());
      notify(`Чернетку «${res.entry.title}» оновлено.`, 'success');
    } else {
      notify('Не вдалося оновити чернетку: недостатньо місця у сховищі.', 'error');
    }
  };

  const handleLoadLibraryDraft = (entry: AuthorSavedDraftEntry) => {
    const fullDraft: AuthorLessonDraft = {
      ...entry.snapshot,
      version: 1,
      updatedAt: entry.updatedAt,
    };
    setActiveSavedDraftId(entry.id);
    if (doesDraftMatchChapter(fullDraft, activeChapter, activeGrade, activeSubject)) {
      applyDraftToState(fullDraft);
      notify(`Відкрито чернетку редактора «${entry.title}».`, 'info');
      return;
    }
    pendingRestoreTargetRef.current = fullDraft;
    setSelectedGradeIdState(fullDraft.gradeId);
    setSelectedSubjectIdState(fullDraft.subjectId);
    setSelectedChapterIdState(fullDraft.chapterId);
    applyDraftToState(fullDraft);
    notify(`Завантажено чернетку «${entry.title}».`, 'info');
  };

  const handleRenameLibraryDraft = (id: string, nextTitle: string) => {
    if (renameAuthorSavedDraft(id, nextTitle)) {
      setSavedDrafts(listAuthorSavedDrafts());
      notify('Назву чернетки оновлено.', 'info');
    }
  };

  const handleDeleteLibraryDraft = (id: string) => {
    if (deleteAuthorSavedDraft(id)) {
      setSavedDrafts(listAuthorSavedDrafts());
      if (activeSavedDraftId === id) setActiveSavedDraftId(null);
      notify('Чернетку видалено з бази редактора.', 'info');
    }
  };

  return {
    editorMode,
    setEditorMode,
    lessonId,
    lessonTitle,
    setLessonTitle: (val: React.SetStateAction<string>) => { markDirty(); setLessonTitleState(val); },
    setLessonTitleRaw: setLessonTitleState,
    lessonDesc,
    setLessonDesc: (val: React.SetStateAction<string>) => { markDirty(); setLessonDescState(val); },
    setLessonDescRaw: setLessonDescState,
    lessonStage,
    lessonEstimatedMinutes,
    setLessonEstimatedMinutes: (val: React.SetStateAction<number | undefined>) => { markDirty(); setLessonEstimatedMinutesState(val); },
    setLessonEstimatedMinutesRaw: setLessonEstimatedMinutesState,
    lessonTeacherHook,
    setLessonTeacherHook: (val: React.SetStateAction<string>) => { markDirty(); setLessonTeacherHookState(val); },
    setLessonTeacherHookRaw: setLessonTeacherHookState,
    lessonFamilyMission,
    setLessonFamilyMission: (val: React.SetStateAction<string>) => { markDirty(); setLessonFamilyMissionState(val); },
    setLessonFamilyMissionRaw: setLessonFamilyMissionState,
    lessonMicroAnchors,
    setLessonMicroAnchors: (val: React.SetStateAction<MicroAnchorSpec[]>) => { markDirty(); setLessonMicroAnchorsState(val); },
    setLessonMicroAnchorsRaw: setLessonMicroAnchorsState,
    lessonAttribution,
    setLessonAttribution: (val: React.SetStateAction<ContentAttribution | undefined>) => { markDirty(); setLessonAttributionState(val); },
    setLessonAttributionRaw: setLessonAttributionState,
    draftBlocks,
    setDraftBlocks: (val: React.SetStateAction<any[]>) => { markDirty(); setDraftBlocksState(val); },
    setDraftBlocksRaw: setDraftBlocksState,
    selectedBlockIdx,
    setSelectedBlockIdx,
    yamlCodeText,
    setYamlCodeText,
    yamlParseError,
    setYamlParseError,
    hasUnsavedChanges,
    restoredDraftAt,
    pendingOtherDraft,
    savedDrafts,
    activeSavedDraftId,
    markDirty,
    flushDraftNow,
    resetDirtyState,
    handleRestoreOtherDraft,
    handleDiscardCurrentDraft,
    handleDismissOtherDraft,
    handleSaveToLibrary,
    handleUpdateActiveLibraryDraft,
    handleLoadLibraryDraft,
    handleRenameLibraryDraft,
    handleDeleteLibraryDraft,
  };
}

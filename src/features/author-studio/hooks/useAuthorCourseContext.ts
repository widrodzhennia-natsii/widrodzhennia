import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ContentLoaderService } from '../../../services/contentLoaderService';
import { BLOCK_TYPE_TEMPLATES } from '../presets/blockTemplates';
import { createInitialCourseDraft, NewCourseDraft } from '../components/NewCourseCreatorForm';
import { createAuthorCourse } from './authorCourseActions';
import {
  loadPersistedAuthorSession,
  patchPersistedAuthorSession,
} from '../../../core/state/authorSessionPersistence';

export function useAuthorCourseContext(
  initialGradeId: string | undefined,
  initialSubjectId: string | undefined,
  flushDraftNow: () => void,
  notify: (msg: string, level: 'info' | 'success' | 'warning' | 'error') => void
) {
  const [refreshTick, setRefreshTick] = useState(0);
  const bumpRefresh = useCallback(() => setRefreshTick((t) => t + 1), []);

  const grades = useMemo(() => ContentLoaderService.getGrades(), [refreshTick]);
  const [persistedSession] = useState(() => loadPersistedAuthorSession());
  const [selectedGradeId, setSelectedGradeIdState] = useState(
    initialGradeId || persistedSession?.gradeId || 'grade_5'
  );
  const activeGrade = useMemo(
    () => grades.find((g) => g.id === selectedGradeId) || grades[4] || grades[0],
    [grades, selectedGradeId]
  );

  const [selectedSubjectId, setSelectedSubjectIdState] = useState(
    () => initialSubjectId || persistedSession?.subjectId || activeGrade?.subjects[0]?.id || ''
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
    () =>
      (persistedSession?.chapterId && chapters.some((c) => c.id === persistedSession.chapterId)
        ? persistedSession.chapterId
        : chapters[0]?.id) || ''
  );

  useEffect(() => {
    if (chapters.length > 0 && !chapters.some((c) => c.id === selectedChapterId)) {
      setSelectedChapterIdState(chapters[0].id);
    }
  }, [chapters, selectedChapterId]);

  useEffect(() => {
    patchPersistedAuthorSession({
      inStudio: true,
      gradeId: selectedGradeId,
      subjectId: activeSubject?.id || selectedSubjectId,
      chapterId: selectedChapterId,
    });
  }, [selectedGradeId, activeSubject?.id, selectedSubjectId, selectedChapterId]);

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === selectedChapterId) || chapters[0],
    [chapters, selectedChapterId]
  );

  const [showNewCourseForm, setShowNewCourseForm] = useState(false);
  const [newCourseDraft, setNewCourseDraft] = useState<NewCourseDraft>(createInitialCourseDraft);

  useEffect(() => {
    const onStorage = () => bumpRefresh();
    window.addEventListener('nush_storage_change', onStorage);
    return () => window.removeEventListener('nush_storage_change', onStorage);
  }, [bumpRefresh]);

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

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    flushDraftNow();
    createAuthorCourse({
      activeGrade,
      newCourseName: newCourseDraft.bookTitle,
      newCourseCategory: newCourseDraft.category,
      customSubjectName: newCourseDraft.customSubjectName,
      subjectDomain: newCourseDraft.subjectDomain,
      authorLabel: newCourseDraft.authorLabel,
      attribution: newCourseDraft.attribution,
      description: newCourseDraft.description,
      iconName: newCourseDraft.iconName,
      onCreated: (vId, qId) => {
        bumpRefresh();
        setSelectedSubjectIdState(vId);
        setSelectedChapterIdState(qId);
        setShowNewCourseForm(false);
        setNewCourseDraft(createInitialCourseDraft());
      },
      notify,
    });
  };

  const handleCreateLesson = () => {
    if (!activeSubject?.isCustom) {
      notify(
        'Оберіть власний авторський курс або створіть «+ Новий курс», щоб додавати уроки.',
        'info'
      );
      return;
    }
    flushDraftNow();
    const newId = `lesson_${Date.now()}`;
    ContentLoaderService.upsertChapterInVolume(
      activeSubject.id,
      { id: newId, title: `Новий урок ${chapters.length + 1}`, description: 'Опис нового уроку.' },
      [BLOCK_TYPE_TEMPLATES[0].create(1), BLOCK_TYPE_TEMPLATES[2].create(2)]
    );
    bumpRefresh();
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
    bumpRefresh();
  };

  return {
    bumpRefresh,
    grades,
    selectedGradeId,
    setSelectedGradeId,
    setSelectedGradeIdState,
    activeGrade,
    selectedSubjectId,
    activeSubject,
    setSelectedSubjectId,
    setSelectedSubjectIdState,
    chapters,
    activeChapter,
    setSelectedChapterId,
    setSelectedChapterIdState,
    showNewCourseForm,
    setShowNewCourseForm,
    newCourseDraft,
    setNewCourseDraft,
    handleCreateCourse,
    handleCreateLesson,
    handleMoveChapter,
  };
}

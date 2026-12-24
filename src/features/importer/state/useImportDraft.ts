import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExtractedLessonItem } from '../../../core/ingestion/archive-extractor';
import { ContentLoaderService } from '../../../services/contentLoaderService';
import type { ContentAttribution } from '../../../core/contracts/attribution.contract';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import {
  clearImporterDraft,
  hasImporterWorkInProgress,
  ImporterDraft,
  ImporterMode,
  ImporterTabMode,
  loadImporterDraft,
  saveImporterDraft,
} from '../../../core/storage/workshopDraftCache';

export function useImportDraft(
  initialGradeId?: string,
  initialSubjectId?: string,
  notify?: (msg: string, type?: 'success' | 'info' | 'error') => void
) {
  const initialDraft = useMemo(() => loadImporterDraft(), []);
  const activeDraft = useMemo(
    () => (hasImporterWorkInProgress(initialDraft) ? initialDraft : null),
    [initialDraft]
  );
  const availableGrades = ContentLoaderService.getGrades();

  const resolvedContext = useMemo(() => {
    const grade =
      availableGrades.find((g) => g.id === initialGradeId) ||
      availableGrades[4] ||
      availableGrades[0];
    const subj =
      (initialSubjectId && grade?.subjects.find((s) => s.id === initialSubjectId)) || undefined;
    return { grade, subj };
  }, [availableGrades, initialGradeId, initialSubjectId]);

  const [activeTab, setActiveTab] = useState<ImporterTabMode>(activeDraft?.activeTab || 'upload');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [fileQueue, setFileQueue] = useState<ExtractedLessonItem[]>(
    () => activeDraft?.fileQueue || []
  );
  const [rawPasteText, setRawPasteText] = useState<string>(
    () => activeDraft?.rawPasteText || ''
  );
  const [restoredDraftAt, setRestoredDraftAt] = useState<number | null>(() =>
    activeDraft ? activeDraft.updatedAt || Date.now() : null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedGrade, setSelectedGrade] = useState(
    activeDraft?.selectedGrade || resolvedContext.grade?.id || 'grade_5'
  );
  const [selectedSubjectCategory, setSelectedSubjectCategory] = useState(
    activeDraft?.selectedSubjectCategory ||
      resolvedContext.subj?.subjectCategory ||
      'math'
  );
  const [subjectDomain, setSubjectDomain] = useState<EducationDomainId | undefined>(
    activeDraft?.subjectDomain || resolvedContext.subj?.subjectDomain
  );
  const [bookTitle, setBookTitle] = useState(
    activeDraft?.bookTitle ??
      (resolvedContext.subj?.isCustom ? resolvedContext.subj.name : '')
  );
  const [authorLabel, setAuthorLabel] = useState(
    activeDraft?.authorLabel ?? resolvedContext.subj?.authorLabel ?? ''
  );
  const [attribution, setAttribution] = useState<ContentAttribution | undefined>(
    activeDraft?.attribution ?? resolvedContext.subj?.attribution
  );
  const [importMode, setImportMode] = useState<ImporterMode>(
    activeDraft?.importMode || (resolvedContext.subj ? 'append' : 'create_new_book')
  );

  const currentGrade =
    availableGrades.find((g) => g.id === selectedGrade) || availableGrades[4] || availableGrades[0];

  const [targetSubjectId, setTargetSubjectId] = useState(() => {
    const draftSubj = activeDraft?.targetSubjectId;
    if (draftSubj && currentGrade.subjects.some((s) => s.id === draftSubj)) return draftSubj;
    if (resolvedContext.subj && currentGrade.subjects.some((s) => s.id === resolvedContext.subj!.id)) {
      return resolvedContext.subj.id;
    }
    return currentGrade.subjects[0]?.id || '';
  });

  const [targetChapterId, setTargetChapterId] = useState(() => {
    const subj =
      currentGrade.subjects.find(
        (s) => s.id === (activeDraft?.targetSubjectId || resolvedContext.subj?.id || '')
      ) || currentGrade.subjects[0];
    const draftChapter = activeDraft?.targetChapterId;
    if (draftChapter && subj?.chapters.some((c) => c.id === draftChapter)) return draftChapter;
    return subj?.chapters[0]?.id || '';
  });

  const currentSubject =
    currentGrade.subjects.find((s) => s.id === targetSubjectId) || currentGrade.subjects[0];
  const availableChapters = currentSubject ? currentSubject.chapters : [];

  const latestDraftSnapshotRef = useRef<Omit<ImporterDraft, 'version' | 'updatedAt'>>({
    activeTab,
    selectedGrade,
    selectedSubjectCategory,
    subjectDomain,
    bookTitle,
    authorLabel,
    attribution,
    importMode,
    targetSubjectId,
    targetChapterId,
    fileQueue,
    rawPasteText,
  });

  latestDraftSnapshotRef.current = {
    activeTab,
    selectedGrade,
    selectedSubjectCategory,
    subjectDomain,
    bookTitle,
    authorLabel,
    attribution,
    importMode,
    targetSubjectId,
    targetChapterId,
    fileQueue,
    rawPasteText,
  };

  const flushImporterDraftNow = useCallback(() => {
    const snap = latestDraftSnapshotRef.current;
    if (hasImporterWorkInProgress(snap)) saveImporterDraft(snap);
  }, []);

  useEffect(() => {
    const gradeSubjects = currentGrade.subjects || [];
    if (gradeSubjects.length === 0) {
      if (targetSubjectId !== '') setTargetSubjectId('');
      if (targetChapterId !== '') setTargetChapterId('');
      return;
    }
    const matchedSubj = gradeSubjects.find((s) => s.id === targetSubjectId);
    if (!matchedSubj) {
      const nextSubj = gradeSubjects[0];
      setTargetSubjectId(nextSubj.id);
      setTargetChapterId(nextSubj.chapters[0]?.id || '');
      return;
    }
    if (
      matchedSubj.chapters.length > 0 &&
      targetChapterId &&
      !matchedSubj.chapters.some((c) => c.id === targetChapterId)
    ) {
      setTargetChapterId(matchedSubj.chapters[0].id);
    }
  }, [currentGrade, targetSubjectId, targetChapterId]);

  useEffect(() => {
    const snapshot = latestDraftSnapshotRef.current;
    if (!hasImporterWorkInProgress(snapshot)) {
      clearImporterDraft();
      setRestoredDraftAt(null);
      return;
    }
    const timer = window.setTimeout(() => saveImporterDraft(snapshot), 300);
    return () => window.clearTimeout(timer);
  }, [
    activeTab,
    selectedGrade,
    selectedSubjectCategory,
    subjectDomain,
    bookTitle,
    authorLabel,
    attribution,
    importMode,
    targetSubjectId,
    targetChapterId,
    fileQueue,
    rawPasteText,
  ]);

  useEffect(() => {
    const onBeforeUnload = () => flushImporterDraftNow();
    const onPageHide = () => flushImporterDraftNow();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushImporterDraftNow();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      flushImporterDraftNow();
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [flushImporterDraftNow]);

  const clearQueueDraftAfterCommit = useCallback(() => {
    const remaining = latestDraftSnapshotRef.current.rawPasteText.trim();
    const nextSnap = { ...latestDraftSnapshotRef.current, fileQueue: [] };
    latestDraftSnapshotRef.current = nextSnap;
    setFileQueue([]);
    setRestoredDraftAt(null);
    if (remaining) saveImporterDraft(nextSnap);
    else clearImporterDraft();
  }, []);

  const clearPasteDraftAfterCommit = useCallback(() => {
    const hasRemainingQueue = latestDraftSnapshotRef.current.fileQueue.length > 0;
    const nextSnap = { ...latestDraftSnapshotRef.current, rawPasteText: '' };
    latestDraftSnapshotRef.current = nextSnap;
    setRawPasteText('');
    setRestoredDraftAt(null);
    if (hasRemainingQueue) saveImporterDraft(nextSnap);
    else clearImporterDraft();
  }, []);

  const handleClearAllImporterDrafts = useCallback(() => {
    latestDraftSnapshotRef.current = {
      ...latestDraftSnapshotRef.current,
      fileQueue: [],
      rawPasteText: '',
    };
    clearImporterDraft();
    setFileQueue([]);
    setRawPasteText('');
    setRestoredDraftAt(null);
    setErrorMessage(null);
    notify?.('Чернетку імпорту очищено.', 'info');
  }, [notify]);

  return {
    availableGrades,
    currentGrade,
    availableChapters,
    activeTab,
    setActiveTab,
    isDragging,
    setIsDragging,
    isProcessing,
    setIsProcessing,
    fileQueue,
    setFileQueue,
    rawPasteText,
    setRawPasteText,
    restoredDraftAt,
    errorMessage,
    setErrorMessage,
    fileInputRef,
    selectedGrade,
    setSelectedGrade,
    selectedSubjectCategory,
    setSelectedSubjectCategory,
    subjectDomain,
    setSubjectDomain,
    bookTitle,
    setBookTitle,
    authorLabel,
    setAuthorLabel,
    attribution,
    setAttribution,
    importMode,
    setImportMode,
    targetSubjectId,
    setTargetSubjectId,
    targetChapterId,
    setTargetChapterId,
    latestDraftSnapshotRef,
    flushImporterDraftNow,
    clearQueueDraftAfterCommit,
    clearPasteDraftAfterCommit,
    handleClearAllImporterDrafts,
  };
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExtractedLessonItem } from '../../core/ingestion/archive-extractor';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { StoryBlockZod } from '../../core/contracts/blocks.schema';
import type { EducationDomainId } from '../../core/curriculum/educationSubjectCatalog';
import {
  clearImporterDraft,
  hasImporterWorkInProgress,
  ImporterDraft,
  ImporterMode,
  ImporterTabMode,
  loadImporterDraft,
  saveImporterDraft,
} from '../../core/storage/workshopDraftCache';
import { commitImportedQueue, scanUploadedFiles } from './zipCurriculumScanner';
import {
  deduplicateQueueItems,
  persistRawTextLesson,
  resolveUpdatedQueueItem,
  serializeLessonItemToYaml,
  serializeQueueLessonsToYaml,
  validateLessonQueueItems,
} from './importerQueueHelpers';
import { downloadTextFile } from '../../core/export/course-exporter';

export function useImporterState(
  onClose: () => void,
  initialGradeId?: string,
  initialSubjectId?: string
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
  // Default to 'append' when opened directly from inside an existing book/subject
  // so adding a lesson doesn't accidentally spawn a brand-new duplicate book.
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

  const { setQuest, setSelectedGradeId, setSelectedSubjectId, setActiveView } = useSessionStore();
  const { notify } = useFeedbackStore();
  const [devPacksTick, setDevPacksTick] = useState(0);
  const customDevPacks = DevelopmentalContentService.getCustomPacksSummary();
  void devPacksTick;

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
    bookTitle,
    authorLabel,
    importMode,
    targetSubjectId,
    targetChapterId,
    fileQueue,
    rawPasteText,
  ]);

  useEffect(() => {
    const onBeforeUnload = () => flushImporterDraftNow();
    const onPageHide = () => flushImporterDraftNow();
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      flushImporterDraftNow();
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [flushImporterDraftNow]);

  const clearQueueDraftAfterCommit = () => {
    const remaining = latestDraftSnapshotRef.current.rawPasteText.trim();
    const nextSnap = { ...latestDraftSnapshotRef.current, fileQueue: [] };
    latestDraftSnapshotRef.current = nextSnap;
    setFileQueue([]);
    setRestoredDraftAt(null);
    if (remaining) saveImporterDraft(nextSnap);
    else clearImporterDraft();
  };

  const clearPasteDraftAfterCommit = () => {
    const hasRemainingQueue = latestDraftSnapshotRef.current.fileQueue.length > 0;
    const nextSnap = { ...latestDraftSnapshotRef.current, rawPasteText: '' };
    latestDraftSnapshotRef.current = nextSnap;
    setRawPasteText('');
    setRestoredDraftAt(null);
    if (hasRemainingQueue) saveImporterDraft(nextSnap);
    else clearImporterDraft();
  };

  const handleClearAllImporterDrafts = () => {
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
    notify('Чернетку імпорту очищено.', 'info');
  };

  const processFiles = async (files: File[]) => {
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const { collected, errors } = await scanUploadedFiles(files);
      if (collected.length > 0) setFileQueue((prev) => [...prev, ...collected]);
      if (errors.length > 0) setErrorMessage(errors.join(' '));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeduplicate = () => setFileQueue((prev) => deduplicateQueueItems(prev));

  const handleAppendToQueue = (items: ExtractedLessonItem[]) => {
    if (items.length === 0) return;
    setErrorMessage(null);
    const nextQueue = [...latestDraftSnapshotRef.current.fileQueue, ...items];
    const nextSnap = {
      ...latestDraftSnapshotRef.current,
      fileQueue: nextQueue,
      rawPasteText: '',
    };
    latestDraftSnapshotRef.current = nextSnap;
    setFileQueue(nextQueue);
    setRawPasteText('');
    saveImporterDraft(nextSnap);
    const lessonsAdded = items.filter((i) => i.fileType === 'lesson').length;
    const totalLessons = nextQueue.filter((i) => i.fileType === 'lesson').length;
    if (lessonsAdded > 0) {
      notify(
        `Додано до списку: ${lessonsAdded} урок(ів) (усього уроків у черзі: ${totalLessons}). Можна вставити ще текст або імпортувати все.`,
        'success'
      );
    } else {
      notify(
        `Додано до списку: ${items.length} елемент(ів) (усього в черзі: ${nextQueue.length}).`,
        'success'
      );
    }
  };

  const handleClearQueue = () => {
    const remainingPaste = latestDraftSnapshotRef.current.rawPasteText.trim();
    const nextSnap = { ...latestDraftSnapshotRef.current, fileQueue: [] };
    latestDraftSnapshotRef.current = nextSnap;
    setFileQueue([]);
    setErrorMessage(null);
    if (remainingPaste) saveImporterDraft(nextSnap);
    else clearImporterDraft();
    notify('Чергу імпорту очищено.', 'info');
  };

  const sanitizeExportBaseName = (raw: string): string =>
    raw
      .toLowerCase()
      .replace(/[^a-z0-9а-яіїєґ_-]+/gi, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'curriculum_export';

  const handleDownloadItemYaml = (item: ExtractedLessonItem) => {
    const yamlContent = serializeLessonItemToYaml(item);
    if (!yamlContent) return;
    const fileName = `${sanitizeExportBaseName(item.id || item.title)}.yaml`;
    downloadTextFile(fileName, yamlContent, 'text/yaml;charset=utf-8');
    notify(`Збережено ${fileName}`, 'success');
  };

  const handleDownloadAllYaml = () => {
    const yamlContent = serializeQueueLessonsToYaml(fileQueue, bookTitle);
    if (!yamlContent) {
      notify('У черзі немає уроків для збереження у YAML.', 'info');
      return;
    }
    const base = bookTitle.trim() || fileQueue.find((i) => i.fileType === 'lesson')?.title || 'course_bundle';
    const fileName = `${sanitizeExportBaseName(base)}.yaml`;
    downloadTextFile(fileName, yamlContent, 'text/yaml;charset=utf-8');
    notify(`Усю структуру збережено у ${fileName}`, 'success');
  };

  const handleUpdateFileType = (index: number, newType: ExtractedLessonItem['fileType']) => {
    let parseErr: string | null = null;
    setFileQueue((prev) => {
      const copy = [...prev];
      const { nextItem, error } = resolveUpdatedQueueItem(copy[index], newType);
      if (error) parseErr = error;
      copy[index] = nextItem;
      return copy;
    });
    if (parseErr) setErrorMessage(parseErr);
  };

  const handleImportExecute = async (singleItem?: ExtractedLessonItem) => {
    const itemsToProcess = singleItem ? [singleItem] : fileQueue;
    if (itemsToProcess.length === 0) return;

    const validationErr = validateLessonQueueItems(itemsToProcess);
    if (validationErr) {
      setErrorMessage(validationErr);
      return;
    }

    if (importMode !== 'create_new_book' && !targetSubjectId) {
      setErrorMessage('Оберіть книгу / предмет у вибраному класі або перемкніться на «Новий предмет / книга».');
      return;
    }

    const result = await commitImportedQueue({
      itemsToProcess,
      selectedGrade,
      selectedSubjectCategory,
      subjectDomain,
      bookTitle,
      authorLabel,
      importMode,
      targetSubjectId,
      targetChapterId,
    });

    const gamesCount = result.canvasGameCount || 0;
    const gameSuffix = gamesCount > 0 ? ` Canvas-ігор додано: ${gamesCount}.` : '';

    if ((result.developmentalCount > 0 || gamesCount > 0) && !result.volumeId) {
      if (result.developmentalCount > 0) setDevPacksTick((t) => t + 1);
      if (singleItem) {
        setFileQueue((prev) => prev.filter((item) => item !== singleItem));
      } else {
        clearQueueDraftAfterCommit();
      }
      if (result.developmentalCount > 0) {
        notify(
          `Розвивальні пакети (${result.developmentalCount}) збережено у контур пауз, мовлення та картриджів (поза предметами).${gameSuffix}`,
          'success'
        );
      } else {
        notify(`Імпортовано Canvas-ігор: ${gamesCount}. Вони готові до запуску в уроках.`, 'success');
      }
      if (!singleItem) onClose();
      return;
    }

    if (!result.volumeId) return;
    setSelectedGradeId(selectedGrade);
    setSelectedSubjectId(result.volumeId);

    const devSuffix =
      result.developmentalCount > 0
        ? ` Також додано розвивальних пакетів: ${result.developmentalCount}.`
        : '';

    if (result.lessonCount === 0) {
      notify(
        `Матеріали пакета (${itemsToProcess.length} файлів) успішно додано до предмета.${devSuffix}${gameSuffix}`,
        'success'
      );
    } else {
      if (importMode === 'create_new_book') {
        useProfileStore.getState().setSubjectChapterIndex(result.volumeId, 0, 0);
      }
      if (result.firstQuestId) setQuest(result.firstQuestId, result.firstBlocks as any);
      notify(`Імпортовано уроків: ${result.lessonCount}.${devSuffix}${gameSuffix}`, 'success');
    }

    if (singleItem) {
      const nextQueue = latestDraftSnapshotRef.current.fileQueue.filter((item) => item !== singleItem);
      const nextSnap = {
        ...latestDraftSnapshotRef.current,
        fileQueue: nextQueue,
        targetSubjectId: result.volumeId,
        importMode: 'append' as const,
      };
      latestDraftSnapshotRef.current = nextSnap;
      setFileQueue(nextQueue);
      setTargetSubjectId(result.volumeId);
      setImportMode('append');
      if (nextQueue.length > 0 || nextSnap.rawPasteText.trim()) saveImporterDraft(nextSnap);
      else clearImporterDraft();
      return;
    }

    clearQueueDraftAfterCommit();
    setActiveView('subject_hub');
    onClose();
  };

  const registerFromRawText = (
    blocks: StoryBlockZod[],
    title: string,
    description?: string,
    customQuestId?: string
  ) => {
    if (importMode !== 'create_new_book' && !targetSubjectId) {
      setErrorMessage('Оберіть книгу / предмет у вибраному класі або перемкніться на «Новий предмет / книга».');
      return;
    }
    const res = persistRawTextLesson({
      blocks,
      title,
      description,
      customQuestId,
      selectedGrade,
      selectedSubjectCategory,
      subjectDomain,
      bookTitle,
      authorLabel,
      importMode,
      targetSubjectId,
      targetChapterId,
    });
    if (res.error || !res.volumeId || !res.questId) {
      if (res.error) setErrorMessage(res.error);
      return;
    }
    if (res.warningCount > 0) {
      notify(`Урок імпортовано (є ${res.warningCount} педагогічних порад у Майстерні уроків).`, 'info');
    }
    setSelectedGradeId(selectedGrade);
    setSelectedSubjectId(res.volumeId);
    if (importMode === 'create_new_book') {
      useProfileStore.getState().setSubjectChapterIndex(res.volumeId, 0, 0);
    }
    setQuest(res.questId, blocks as any);
    clearPasteDraftAfterCommit();
    notify(`Урок «${title}» інтегровано!`, 'success');
    setActiveView('subject_hub');
    onClose();
  };

  const registerBookFromRawText = async (
    lessons: Array<{
      id?: string;
      title: string;
      description?: string;
      blocks: StoryBlockZod[];
    }>,
    bookCourseTitle?: string
  ) => {
    if (lessons.length === 0) return;
    if (importMode !== 'create_new_book' && !targetSubjectId) {
      setErrorMessage('Оберіть книгу / предмет у вибраному класі або перемкніться на «Новий предмет / книга».');
      return;
    }
    const queueItems: ExtractedLessonItem[] = lessons.map((l, idx) => ({
      fileName: `pasted_${String(idx + 1).padStart(2, '0')}.yaml`,
      id: l.id || `lesson_${Date.now()}_${idx + 1}`,
      title: l.title || `Урок ${idx + 1}`,
      description: l.description,
      fileType: 'lesson',
      pipeline: l.blocks,
    }));
    const validationErr = validateLessonQueueItems(queueItems);
    if (validationErr) {
      setErrorMessage(validationErr);
      return;
    }
    const result = await commitImportedQueue({
      itemsToProcess: queueItems,
      selectedGrade,
      selectedSubjectCategory,
      subjectDomain,
      bookTitle: bookTitle.trim() || bookCourseTitle || '',
      authorLabel,
      importMode,
      targetSubjectId,
      targetChapterId,
    });
    if (!result.volumeId) return;
    setSelectedGradeId(selectedGrade);
    setSelectedSubjectId(result.volumeId);
    if (importMode === 'create_new_book') {
      useProfileStore.getState().setSubjectChapterIndex(result.volumeId, 0, 0);
    }
    if (result.firstQuestId) setQuest(result.firstQuestId, result.firstBlocks as any);
    clearPasteDraftAfterCommit();
    notify(`Книгу / серію з ${result.lessonCount} уроків інтегровано!`, 'success');
    setActiveView('subject_hub');
    onClose();
  };

  const handleRegisterCustomDevPack = (rawText: string, title: string, itemCount: number) => {
    DevelopmentalContentService.registerCustomPack(rawText, 'pasted_developmental.yaml');
    setDevPacksTick((t) => t + 1);
    clearPasteDraftAfterCommit();
    notify(`Розвивальний пакет «${title}» (${itemCount} вправ/кейсів) збережено поза предметами!`, 'success');
    onClose();
  };

  const handleRemoveDevPack = (packId: string, packTitle: string) => {
    DevelopmentalContentService.removeCustomPack(packId);
    setDevPacksTick((t) => t + 1);
    notify(`Пакет «${packTitle}» вилучено.`, 'info');
  };

  return {
    availableGrades,
    currentGrade,
    availableChapters,
    activeTab,
    setActiveTab,
    isDragging,
    setIsDragging,
    isProcessing,
    fileQueue,
    setFileQueue,
    rawPasteText,
    setRawPasteText,
    restoredDraftAt,
    errorMessage,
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
    importMode,
    setImportMode,
    targetSubjectId,
    setTargetSubjectId,
    targetChapterId,
    setTargetChapterId,
    customDevPacks,
    notify,
    flushImporterDraftNow,
    handleClearAllImporterDrafts,
    processFiles,
    handleDeduplicate,
    handleAppendToQueue,
    handleClearQueue,
    handleDownloadItemYaml,
    handleDownloadAllYaml,
    handleUpdateFileType,
    handleImportExecute,
    registerFromRawText,
    registerBookFromRawText,
    handleRegisterCustomDevPack,
    handleRemoveDevPack,
  };
}

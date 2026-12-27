import React from 'react';
import { ExtractedLessonItem } from '../../../core/ingestion/archive-extractor';
import { DevelopmentalContentService } from '../../../services/developmentalContentService';
import { useProfileStore } from '../../../core/state/useProfileStore';
import { StoryBlockZod } from '../../../core/contracts/blocks.schema';
import type { QuestStep } from '../../../core/contracts/campaign.contract';
import type { ActiveView } from '../../../app/appTypes';
import type { ContentAttribution } from '../../../core/contracts/attribution.contract';
import { mergeContentAttributions } from '../../../core/curriculum/attributionHelper';
import type { EducationDomainId } from '../../../core/curriculum/educationSubjectCatalog';
import {
  clearImporterDraft,
  ImporterDraft,
  ImporterMode,
  saveImporterDraft,
} from '../../../core/storage/workshopDraftCache';
import { commitImportedQueue } from '../zipCurriculumScanner';
import { persistRawTextLesson, validateLessonQueueItems } from '../importerQueueHelpers';
import { useImportQueueActions } from './useImportQueueActions';

interface UseImportCommitParams {
  onClose: () => void;
  fileQueue: ExtractedLessonItem[];
  setFileQueue: React.Dispatch<React.SetStateAction<ExtractedLessonItem[]>>;
  setRawPasteText: React.Dispatch<React.SetStateAction<string>>;
  setIsProcessing: React.Dispatch<React.SetStateAction<boolean>>;
  setErrorMessage: React.Dispatch<React.SetStateAction<string | null>>;
  selectedGrade: string;
  selectedSubjectCategory: string;
  subjectDomain: EducationDomainId | undefined;
  bookTitle: string;
  authorLabel: string;
  attribution: ContentAttribution | undefined;
  importMode: ImporterMode;
  setImportMode: React.Dispatch<React.SetStateAction<ImporterMode>>;
  targetSubjectId: string;
  setTargetSubjectId: React.Dispatch<React.SetStateAction<string>>;
  targetChapterId: string;
  latestDraftSnapshotRef: React.MutableRefObject<Omit<ImporterDraft, 'version' | 'updatedAt'>>;
  clearQueueDraftAfterCommit: () => void;
  clearPasteDraftAfterCommit: () => void;
  setQuest: (questId: string, blocks: QuestStep[]) => void;
  setSelectedGradeId: (gradeId: string) => void;
  setSelectedSubjectId: (subjectId: string) => void;
  setActiveView: (view: ActiveView) => void;
  notify: (msg: string, type?: 'success' | 'info' | 'error') => void;
  setDevPacksTick: React.Dispatch<React.SetStateAction<number>>;
}

export function useImportCommit(params: UseImportCommitParams) {
  const {
    onClose,
    fileQueue,
    setFileQueue,
    setRawPasteText,
    setIsProcessing,
    setErrorMessage,
    selectedGrade,
    selectedSubjectCategory,
    subjectDomain,
    bookTitle,
    authorLabel,
    attribution,
    importMode,
    setImportMode,
    targetSubjectId,
    setTargetSubjectId,
    targetChapterId,
    latestDraftSnapshotRef,
    clearQueueDraftAfterCommit,
    clearPasteDraftAfterCommit,
    setQuest,
    setSelectedGradeId,
    setSelectedSubjectId,
    setActiveView,
    notify,
    setDevPacksTick,
  } = params;

  const queueActions = useImportQueueActions({
    fileQueue,
    setFileQueue,
    setRawPasteText,
    setIsProcessing,
    setErrorMessage,
    bookTitle,
    latestDraftSnapshotRef,
    notify,
  });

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

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const result = await commitImportedQueue({
        itemsToProcess,
        selectedGrade,
        selectedSubjectCategory,
        subjectDomain,
        bookTitle,
        authorLabel,
        attribution,
        importMode,
        targetSubjectId,
        targetChapterId,
      });

      const gamesCount = result.canvasGameCount || 0;
      const gameSuffix = gamesCount > 0 ? ` Canvas-ігор додано: ${gamesCount}.` : '';

      if ((result.developmentalCount > 0 || gamesCount > 0) && !result.volumeId) {
        if (result.developmentalCount > 0) setDevPacksTick((t) => t + 1);
        if (singleItem) setFileQueue((prev) => prev.filter((item) => item !== singleItem));
        else clearQueueDraftAfterCommit();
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
        if (result.firstQuestId) setQuest(result.firstQuestId, result.firstBlocks as unknown as QuestStep[]);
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
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Сталася непередбачена помилка під час імпорту.';
      setErrorMessage(`Помилка імпорту: ${msg}`);
      notify(`Не вдалося завершити імпорт: ${msg}`, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const registerFromRawText = (
    blocks: StoryBlockZod[],
    title: string,
    description?: string,
    customQuestId?: string,
    parsedMeta?: { authorLabel?: string; attribution?: ContentAttribution }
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
      attribution,
      parsedAuthorLabel: parsedMeta?.authorLabel,
      parsedAttribution: parsedMeta?.attribution,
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
    setQuest(res.questId, blocks as unknown as QuestStep[]);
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
      authorLabel?: string;
      attribution?: ContentAttribution;
    }>,
    bookCourseTitle?: string,
    courseMeta?: { authorLabel?: string; attribution?: ContentAttribution; description?: string }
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
      authorLabel: l.authorLabel,
      attribution: l.attribution,
    }));
    const validationErr = validateLessonQueueItems(queueItems);
    if (validationErr) {
      setErrorMessage(validationErr);
      return;
    }
    const mergedBookAttribution = mergeContentAttributions(courseMeta?.attribution, attribution);
    const resolvedBookAuthor =
      authorLabel.trim() ||
      courseMeta?.authorLabel?.trim() ||
      mergedBookAttribution?.authorLabel ||
      '';
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const result = await commitImportedQueue({
        itemsToProcess: queueItems,
        selectedGrade,
        selectedSubjectCategory,
        subjectDomain,
        bookTitle: bookTitle.trim() || bookCourseTitle || '',
        authorLabel: resolvedBookAuthor,
        attribution: mergedBookAttribution,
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
      if (result.firstQuestId) setQuest(result.firstQuestId, result.firstBlocks as unknown as QuestStep[]);
      clearPasteDraftAfterCommit();
      notify(`Книгу / серію з ${result.lessonCount} уроків інтегровано!`, 'success');
      setActiveView('subject_hub');
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Сталася непередбачена помилка під час збереження книги.';
      setErrorMessage(`Помилка імпорту книги: ${msg}`);
      notify(`Не вдалося імпортувати книгу: ${msg}`, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRegisterCustomDevPack = (rawText: string, title: string, itemCount: number) => {
    DevelopmentalContentService.registerCustomPack(rawText, 'pasted_developmental.yaml');
    setDevPacksTick((t) => t + 1);
    clearPasteDraftAfterCommit();
    notify(
      `Розвивальний пакет «${title}» (${itemCount} вправ/кейсів) збережено поза предметами!`,
      'success'
    );
    onClose();
  };

  const handleRemoveDevPack = (packId: string, packTitle: string) => {
    DevelopmentalContentService.removeCustomPack(packId);
    setDevPacksTick((t) => t + 1);
    notify(`Пакет «${packTitle}» вилучено.`, 'info');
  };

  return {
    ...queueActions,
    handleImportExecute,
    registerFromRawText,
    registerBookFromRawText,
    handleRegisterCustomDevPack,
    handleRemoveDevPack,
  };
}

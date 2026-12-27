import React from 'react';
import { ExtractedLessonItem } from '../../../core/ingestion/archive-extractor';
import {
  clearImporterDraft,
  ImporterDraft,
  saveImporterDraft,
} from '../../../core/storage/workshopDraftCache';
import { scanUploadedFiles } from '../zipCurriculumScanner';
import {
  deduplicateQueueItems,
  resolveUpdatedQueueItem,
  serializeLessonItemToYaml,
  serializeQueueLessonsToYaml,
} from '../importerQueueHelpers';
import { downloadTextFile } from '../../../core/export/course-exporter';

interface UseImportQueueActionsParams {
  fileQueue: ExtractedLessonItem[];
  setFileQueue: React.Dispatch<React.SetStateAction<ExtractedLessonItem[]>>;
  setRawPasteText: React.Dispatch<React.SetStateAction<string>>;
  setIsProcessing: React.Dispatch<React.SetStateAction<boolean>>;
  setErrorMessage: React.Dispatch<React.SetStateAction<string | null>>;
  bookTitle: string;
  latestDraftSnapshotRef: React.MutableRefObject<Omit<ImporterDraft, 'version' | 'updatedAt'>>;
  notify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const sanitizeExportBaseName = (raw: string): string =>
  raw
    .toLowerCase()
    .replace(/[^a-z0-9а-яіїєґ_-]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'curriculum_export';

export function useImportQueueActions({
  fileQueue,
  setFileQueue,
  setRawPasteText,
  setIsProcessing,
  setErrorMessage,
  bookTitle,
  latestDraftSnapshotRef,
  notify,
}: UseImportQueueActionsParams) {
  const processFiles = async (files: File[]) => {
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const { collected, errors } = await scanUploadedFiles(files);
      if (collected.length > 0) setFileQueue((prev) => [...prev, ...collected]);
      if (errors.length > 0) setErrorMessage(errors.join(' '));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Не вдалося обробити вибрані файли.'
      );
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
    const base =
      bookTitle.trim() || fileQueue.find((i) => i.fileType === 'lesson')?.title || 'course_bundle';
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

  return {
    processFiles,
    handleDeduplicate,
    handleAppendToQueue,
    handleClearQueue,
    handleDownloadItemYaml,
    handleDownloadAllYaml,
    handleUpdateFileType,
  };
}

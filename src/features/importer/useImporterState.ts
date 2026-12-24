import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { useImportDraft } from './state/useImportDraft';
import { useImportCommit } from './state/useImportCommit';

export function useImporterState(
  onClose: () => void,
  initialGradeId?: string,
  initialSubjectId?: string
) {
  const { setQuest, setSelectedGradeId, setSelectedSubjectId, setActiveView } = useSessionStore(
    useShallow((s) => ({
      setQuest: s.setQuest,
      setSelectedGradeId: s.setSelectedGradeId,
      setSelectedSubjectId: s.setSelectedSubjectId,
      setActiveView: s.setActiveView,
    }))
  );
  const { notify } = useFeedbackStore();
  const [devPacksTick, setDevPacksTick] = useState(0);
  const customDevPacks = DevelopmentalContentService.getCustomPacksSummary();
  void devPacksTick;

  const draft = useImportDraft(initialGradeId, initialSubjectId, notify);
  const commit = useImportCommit({
    onClose,
    fileQueue: draft.fileQueue,
    setFileQueue: draft.setFileQueue,
    setRawPasteText: draft.setRawPasteText,
    setIsProcessing: draft.setIsProcessing,
    setErrorMessage: draft.setErrorMessage,
    selectedGrade: draft.selectedGrade,
    selectedSubjectCategory: draft.selectedSubjectCategory,
    subjectDomain: draft.subjectDomain,
    bookTitle: draft.bookTitle,
    authorLabel: draft.authorLabel,
    attribution: draft.attribution,
    importMode: draft.importMode,
    setImportMode: draft.setImportMode,
    targetSubjectId: draft.targetSubjectId,
    setTargetSubjectId: draft.setTargetSubjectId,
    targetChapterId: draft.targetChapterId,
    latestDraftSnapshotRef: draft.latestDraftSnapshotRef,
    clearQueueDraftAfterCommit: draft.clearQueueDraftAfterCommit,
    clearPasteDraftAfterCommit: draft.clearPasteDraftAfterCommit,
    setQuest,
    setSelectedGradeId,
    setSelectedSubjectId,
    setActiveView,
    notify,
    setDevPacksTick,
  });

  return {
    availableGrades: draft.availableGrades,
    currentGrade: draft.currentGrade,
    availableChapters: draft.availableChapters,
    activeTab: draft.activeTab,
    setActiveTab: draft.setActiveTab,
    isDragging: draft.isDragging,
    setIsDragging: draft.setIsDragging,
    isProcessing: draft.isProcessing,
    fileQueue: draft.fileQueue,
    setFileQueue: draft.setFileQueue,
    rawPasteText: draft.rawPasteText,
    setRawPasteText: draft.setRawPasteText,
    restoredDraftAt: draft.restoredDraftAt,
    errorMessage: draft.errorMessage,
    fileInputRef: draft.fileInputRef,
    selectedGrade: draft.selectedGrade,
    setSelectedGrade: draft.setSelectedGrade,
    selectedSubjectCategory: draft.selectedSubjectCategory,
    setSelectedSubjectCategory: draft.setSelectedSubjectCategory,
    subjectDomain: draft.subjectDomain,
    setSubjectDomain: draft.setSubjectDomain,
    bookTitle: draft.bookTitle,
    setBookTitle: draft.setBookTitle,
    authorLabel: draft.authorLabel,
    setAuthorLabel: draft.setAuthorLabel,
    attribution: draft.attribution,
    setAttribution: draft.setAttribution,
    importMode: draft.importMode,
    setImportMode: draft.setImportMode,
    targetSubjectId: draft.targetSubjectId,
    setTargetSubjectId: draft.setTargetSubjectId,
    targetChapterId: draft.targetChapterId,
    setTargetChapterId: draft.setTargetChapterId,
    customDevPacks,
    notify,
    flushImporterDraftNow: draft.flushImporterDraftNow,
    handleClearAllImporterDrafts: draft.handleClearAllImporterDrafts,
    ...commit,
  };
}

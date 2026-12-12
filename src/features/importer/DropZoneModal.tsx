import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { RawTextPasteTab } from './RawTextPasteTab';
import { ExtractedLessonItem } from '../../core/ingestion/archive-extractor';
import { YamlBlueprintParser, YamlCurriculumParser } from '../../services/yamlCurriculumParser';
import { YamlDevelopmentalParser } from '../../services/yaml/yamlDevelopmentalParser';
import { TextShorthandParser } from '../../core/ingestion/text-shorthand-parser';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { useSessionStore } from '../../core/state/useSessionStore';
import { useProfileStore } from '../../core/state/useProfileStore';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { StoryBlockZod } from '../../core/contracts/blocks.schema';
import { ScenarioContractValidator } from '../../core/ingestion/scenario-contract-validator';
import {
  clearImporterDraft,
  formatDraftTime,
  hasImporterWorkInProgress,
  ImporterDraft,
  ImporterMode,
  ImporterTabMode,
  loadImporterDraft,
  saveImporterDraft,
} from '../../core/storage/workshopDraftCache';
import { AiYamlPromptGuide } from './AiYamlPromptGuide';
import { ImportDestinationForm } from './ImportDestinationForm';
import { ImportQueuePanel } from './ImportQueuePanel';
import { commitImportedQueue, scanUploadedFiles } from './zipCurriculumScanner';

interface DropZoneModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DropZoneModal: React.FC<DropZoneModalProps> = ({ isOpen, onClose }) => {
  const initialDraft = useMemo(() => loadImporterDraft(), []);
  const availableGrades = ContentLoaderService.getGrades();

  const [activeTab, setActiveTab] = useState<ImporterTabMode>(initialDraft?.activeTab || 'upload');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [fileQueue, setFileQueue] = useState<ExtractedLessonItem[]>(
    () => initialDraft?.fileQueue || []
  );
  const [rawPasteText, setRawPasteText] = useState<string>(
    () => initialDraft?.rawPasteText || ''
  );
  const [restoredDraftAt, setRestoredDraftAt] = useState<number | null>(() =>
    hasImporterWorkInProgress(initialDraft) ? initialDraft?.updatedAt || Date.now() : null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedGrade, setSelectedGrade] = useState(initialDraft?.selectedGrade || 'grade_5');
  const [selectedSubjectCategory, setSelectedSubjectCategory] = useState(
    initialDraft?.selectedSubjectCategory || 'math'
  );
  const [bookTitle, setBookTitle] = useState(
    initialDraft?.bookTitle || 'Авторський навчальний курс'
  );
  const [authorLabel, setAuthorLabel] = useState(
    initialDraft?.authorLabel || 'Авторський курс вчителя'
  );
  const [importMode, setImportMode] = useState<ImporterMode>(
    initialDraft?.importMode || 'create_new_book'
  );

  const currentGrade =
    availableGrades.find((g) => g.id === selectedGrade) || availableGrades[4] || availableGrades[0];

  const [targetSubjectId, setTargetSubjectId] = useState(() => {
    const draftSubj = initialDraft?.targetSubjectId;
    if (draftSubj && currentGrade.subjects.some((s) => s.id === draftSubj)) {
      return draftSubj;
    }
    return currentGrade.subjects[0]?.id || '';
  });
  const [targetChapterId, setTargetChapterId] = useState(() => {
    const subj =
      currentGrade.subjects.find((s) => s.id === (initialDraft?.targetSubjectId || '')) ||
      currentGrade.subjects[0];
    const draftChapter = initialDraft?.targetChapterId;
    if (draftChapter && subj?.chapters.some((c) => c.id === draftChapter)) {
      return draftChapter;
    }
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
    if (hasImporterWorkInProgress(snap)) {
      saveImporterDraft(snap);
    }
  }, []);

  // Ensure targetSubjectId / targetChapterId stay valid if current grade subjects change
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

  // Debounced autosave while unfinished import work exists, or clear when emptied
  useEffect(() => {
    const snapshot = latestDraftSnapshotRef.current;
    if (!hasImporterWorkInProgress(snapshot)) {
      clearImporterDraft();
      setRestoredDraftAt(null);
      return;
    }
    const timer = window.setTimeout(() => {
      saveImporterDraft(snapshot);
    }, 300);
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
    const nextSnap: Omit<ImporterDraft, 'version' | 'updatedAt'> = {
      ...latestDraftSnapshotRef.current,
      fileQueue: [],
    };
    latestDraftSnapshotRef.current = nextSnap;
    setFileQueue([]);
    setRestoredDraftAt(null);
    if (remaining) {
      saveImporterDraft(nextSnap);
    } else {
      clearImporterDraft();
    }
  };

  const clearPasteDraftAfterCommit = () => {
    const hasRemainingQueue = latestDraftSnapshotRef.current.fileQueue.length > 0;
    const nextSnap: Omit<ImporterDraft, 'version' | 'updatedAt'> = {
      ...latestDraftSnapshotRef.current,
      rawPasteText: '',
    };
    latestDraftSnapshotRef.current = nextSnap;
    setRawPasteText('');
    setRestoredDraftAt(null);
    if (hasRemainingQueue) {
      saveImporterDraft(nextSnap);
    } else {
      clearImporterDraft();
    }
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
      if (collected.length > 0) {
        setFileQueue((prev) => [...prev, ...collected]);
      }
      if (errors.length > 0) {
        setErrorMessage(errors.join(' '));
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeduplicate = () => {
    const seenIds = new Set<string>();
    setFileQueue((prev) =>
      prev.filter((item) => {
        const key = `${item.fileType}::${item.id || item.fileName}`;
        if (seenIds.has(key)) return false;
        seenIds.add(key);
        return true;
      })
    );
  };

  const handleUpdateFileType = (index: number, newType: ExtractedLessonItem['fileType']) => {
    setFileQueue((prev) => {
      const copy = [...prev];
      const item = copy[index];
      let { mapData, blueprintData, characterData, developmentalMeta } = item;

      if (newType === 'world_map' && !mapData && item.textContent) {
        mapData = YamlCurriculumParser.parseWorldMapContent(item.textContent, item.title);
      }
      if (newType === 'blueprint' && !blueprintData && item.textContent) {
        blueprintData = YamlBlueprintParser.parseBlueprintContent(item.textContent, item.fileName);
      }
      if ((newType === 'avatar' || newType === 'voice_config') && !characterData && item.textContent) {
        characterData = YamlCurriculumParser.parseCharacterYaml(item.textContent);
      }
      if (newType === 'developmental_pack' && !developmentalMeta && item.textContent) {
        try {
          const parsedDev = YamlDevelopmentalParser.parseCustomPack(item.textContent, item.fileName);
          developmentalMeta = {
            packId: parsedDev.packId,
            packTitle: parsedDev.packTitle,
            packType: parsedDev.packType,
            itemCount: parsedDev.itemCount,
          };
        } catch (err) {
          setErrorMessage((err as Error).message || 'Помилка розбору розвивального YAML.');
        }
      }

      copy[index] = { ...item, fileType: newType, mapData, blueprintData, characterData, developmentalMeta };
      return copy;
    });
  };

  const handleImportExecute = async (singleItem?: ExtractedLessonItem) => {
    const itemsToProcess = singleItem ? [singleItem] : fileQueue;
    if (itemsToProcess.length === 0) return;

    const brokenLessons = itemsToProcess
      .filter((item) => item.fileType === 'lesson')
      .map((item) => ({
        title: item.title,
        result: ScenarioContractValidator.validateLessonContract({
          blocks: item.pipeline || [],
          title: item.title,
        }),
      }))
      .filter((entry) => entry.result.errors.length > 0);

    if (brokenLessons.length > 0) {
      const firstErr = brokenLessons[0].result.errors[0];
      setErrorMessage(
        `Критична помилка контракту в «${brokenLessons[0].title}»: ${firstErr.message}`
      );
      return;
    }

    const result = await commitImportedQueue({
      itemsToProcess,
      selectedGrade,
      selectedSubjectCategory,
      bookTitle,
      authorLabel,
      importMode,
      targetSubjectId,
      targetChapterId,
    });

    if (result.developmentalCount > 0 && !result.volumeId) {
      setDevPacksTick((t) => t + 1);
      clearQueueDraftAfterCommit();
      notify(
        `Розвивальні пакети (${result.developmentalCount}) збережено у контур пауз, мовлення та картриджів (поза предметами).`,
        'success'
      );
      onClose();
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
        `Матеріали пакета (${itemsToProcess.length} файлів) успішно додано до предмета.${devSuffix}`,
        'success'
      );
    } else {
      if (importMode === 'create_new_book') {
        useProfileStore.getState().setSubjectChapterIndex(result.volumeId, 0, 0);
      }
      if (result.firstQuestId) {
        setQuest(result.firstQuestId, result.firstBlocks as any);
      }
      notify(`Імпортовано уроків: ${result.lessonCount}.${devSuffix}`, 'success');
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
    const contractCheck = ScenarioContractValidator.validateLessonContract({
      blocks,
      title,
      subjectId: selectedSubjectCategory,
      gradeId: selectedGrade,
    });
    if (contractCheck.errors.length > 0) {
      setErrorMessage(
        `Помилка контракту сценарію «${title}»: ${contractCheck.errors[0].message}`
      );
      return;
    }
    if (contractCheck.warnings.length > 0) {
      notify(
        `Урок імпортовано (є ${contractCheck.warnings.length} педагогічних порад у Майстерні уроків).`,
        'info'
      );
    }
    const questId = customQuestId || `quest_${Date.now()}`;
    const res = ContentLoaderService.registerCustomVolume({
      gradeId: selectedGrade,
      subjectCategory: selectedSubjectCategory,
      bookTitle: bookTitle.trim() || title,
      authorLabel,
      description,
      quest: {
        id: questId,
        title,
        description: description || 'Навчальний урок із практичними вправами.',
        pipeline: blocks as any,
      },
      mode: importMode,
      targetSubjectId: importMode !== 'create_new_book' ? targetSubjectId : undefined,
      targetChapterId: importMode === 'extend_lesson' ? targetChapterId : undefined,
    });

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

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        flushImporterDraftNow();
        onClose();
      }}
      title="Імпорт навчальних матеріалів (YAML / ZIP / Текст)"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        {restoredDraftAt && (fileQueue.length > 0 || rawPasteText.trim().length > 0) && (
          <div className="status-panel status-panel--success flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold">
              💾 Відновлено незавершений імпорт ({formatDraftTime(restoredDraftAt)})
              {fileQueue.length > 0 ? ` · файлів у черзі: ${fileQueue.length}` : ''}
              {rawPasteText.trim().length > 0 ? ' · вставлений текст' : ''}.
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleClearAllImporterDrafts}
            >
              🗑️ Очистити чернетку
            </Button>
          </div>
        )}

        <AiYamlPromptGuide
          initialGradeId={selectedGrade}
          initialSubjectCategory={selectedSubjectCategory}
          onCopied={() => notify('Градований промт YAML скопійовано!', 'success')}
        />

        <ImportDestinationForm
          availableGrades={availableGrades}
          currentGrade={currentGrade}
          availableChapters={availableChapters}
          selectedGrade={selectedGrade}
          selectedSubjectCategory={selectedSubjectCategory}
          bookTitle={bookTitle}
          authorLabel={authorLabel}
          importMode={importMode}
          targetSubjectId={targetSubjectId}
          targetChapterId={targetChapterId}
          onChangeGrade={(nextGradeId) => {
            setSelectedGrade(nextGradeId);
            const nextGrade = availableGrades.find((g) => g.id === nextGradeId);
            const firstSubj = nextGrade?.subjects[0];
            setTargetSubjectId(firstSubj?.id || '');
            setTargetChapterId(firstSubj?.chapters[0]?.id || '');
          }}
          onChangeSubjectCategory={setSelectedSubjectCategory}
          onChangeBookTitle={setBookTitle}
          onChangeAuthorLabel={setAuthorLabel}
          onChangeImportMode={setImportMode}
          onChangeTargetSubjectId={(subjId, firstChId) => {
            setTargetSubjectId(subjId);
            setTargetChapterId(firstChId);
          }}
          onChangeTargetChapterId={setTargetChapterId}
        />

        <div className="flex border-b border-[var(--color-border)] gap-2 text-xs font-extrabold pt-1 uppercase tracking-wide">
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`pb-2 px-4 transition-colors border-b-2 cursor-pointer ${
              activeTab === 'upload'
                ? 'border-[var(--color-primary)] text-[var(--color-primary-dark)]'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            📁 Завантаження файлів / ZIP
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('paste')}
            className={`pb-2 px-4 transition-colors border-b-2 cursor-pointer ${
              activeTab === 'paste'
                ? 'border-[var(--color-primary)] text-[var(--color-primary-dark)]'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            📝 Вставити текстом
          </button>
        </div>

        {activeTab === 'upload' ? (
          <div className="space-y-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDragging(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length > 0) {
                  processFiles(Array.from(e.dataTransfer.files));
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-[var(--radius-md)] p-6 text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-[var(--color-primary)] bg-[var(--color-bg)] scale-[1.01]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary-light)]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".zip,.edupack,.yaml,.yml,.json,.txt,.md,.png,.jpg,.jpeg,.webp,.svg,.mp3,.wav,.ogg"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    processFiles(Array.from(e.target.files));
                    e.target.value = '';
                  }
                }}
                className="hidden"
              />

              <div className="space-y-2">
                <span className="text-4xl block">📦</span>
                <h3 className="font-extrabold text-xs text-[var(--color-text)]">
                  Перетягніть архів (.zip/.edupack) або кілька файлів (.yaml, .txt, блупрінти, медіа)
                </h3>
                <p className="text-[11px] text-[var(--color-muted)] max-w-sm mx-auto leading-relaxed">
                  Файли будуть розпізнані за типом та додані у «{currentGrade.name}».
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="mt-2 font-bold text-xs"
                >
                  📂 Обрати файли з диска
                </Button>
              </div>
            </div>

            {isProcessing && (
              <div className="p-3 bg-[var(--color-guidance-bg)] border border-[var(--color-guidance-border)] rounded-[var(--radius-sm)] flex items-center gap-2 font-bold text-[var(--color-guidance-text)]">
                <span className="animate-spin text-lg">⏳</span>
                Обробка та розпізнавання файлів...
              </div>
            )}

            {errorMessage && <div className="status-panel status-panel--danger">{errorMessage}</div>}

            <ImportQueuePanel
              fileQueue={fileQueue}
              currentGradeName={currentGrade.name}
              onDeduplicate={handleDeduplicate}
              onUpdateFileType={handleUpdateFileType}
              onMoveUp={(idx) => {
                if (idx === 0) return;
                setFileQueue((prev) => {
                  const copy = [...prev];
                  [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                  return copy;
                });
              }}
              onMoveDown={(idx) => {
                setFileQueue((prev) => {
                  if (idx >= prev.length - 1) return prev;
                  const copy = [...prev];
                  [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                  return copy;
                });
              }}
              onRemoveItem={(idx) => setFileQueue((prev) => prev.filter((_, i) => i !== idx))}
              onUpdateItemId={(idx, newId) =>
                setFileQueue((prev) => {
                  const copy = [...prev];
                  copy[idx] = { ...copy[idx], id: TextShorthandParser.sanitizeId(newId) };
                  return copy;
                })
              }
              onExecuteImport={() => handleImportExecute()}
            />
          </div>
        ) : (
          <RawTextPasteTab
            selectedGradeId={selectedGrade}
            selectedSubjectCategory={selectedSubjectCategory}
            rawText={rawPasteText}
            onChangeRawText={setRawPasteText}
            onSuccess={(blocks, title, desc, customQuestId) => {
              registerFromRawText(blocks, title, desc, customQuestId);
            }}
            onSuccessDevelopmental={(rawText, title, itemCount) => {
              DevelopmentalContentService.registerCustomPack(rawText, 'pasted_developmental.yaml');
              setDevPacksTick((t) => t + 1);
              clearPasteDraftAfterCommit();
              notify(
                `Розвивальний пакет «${title}» (${itemCount} вправ/кейсів) збережено поза предметами!`,
                'success'
              );
              onClose();
            }}
          />
        )}

        {customDevPacks.length > 0 && (
          <div className="p-3 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-[var(--radius-sm)] space-y-2">
            <div className="font-extrabold text-[var(--color-primary-dark)] text-xs">
              🌿 Імпортовані розвивальні пакети (поза шкільними предметами):
            </div>
            <div className="space-y-1.5">
              {customDevPacks.map((pack) => (
                <div
                  key={pack.packId}
                  className="flex items-center justify-between gap-2 p-2 rounded bg-[var(--color-surface)] border border-[var(--color-border)]"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[var(--color-text)] block truncate">
                      {pack.packTitle}
                    </span>
                    <span className="text-[10px] text-[var(--color-muted)]">
                      {pack.packType === 'life_cartridge' ? 'Життєвий картридж' : 'Розвивальний набір'}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      DevelopmentalContentService.removeCustomPack(pack.packId);
                      setDevPacksTick((t) => t + 1);
                      notify(`Пакет «${pack.packTitle}» вилучено.`, 'info');
                    }}
                  >
                    Вилучити
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

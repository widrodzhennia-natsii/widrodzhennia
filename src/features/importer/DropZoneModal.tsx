import React, { useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { RawTextPasteTab } from './RawTextPasteTab';
import { formatDraftTime } from '../../core/storage/workshopDraftCache';
import { ImportDestinationForm } from './ImportDestinationForm';
import { CustomDevPacksList } from './components/CustomDevPacksList';
import { ImportFileUploadArea } from './components/ImportFileUploadArea';
import { ImportQueuePanel } from './ImportQueuePanel';
import { TieredPromptBuilder } from './TieredPromptBuilder';
import { TextShorthandParser } from '../../core/ingestion/text-shorthand-parser';
import { useImporterState } from './useImporterState';
import { downloadSubjectScaffoldZip } from './subjectScaffoldZip';
import { IMPORT_PIPELINE_COPY } from './importPipelineCopy';

interface DropZoneModalProps {
  isOpen: boolean;
  initialGradeId?: string;
  initialSubjectId?: string;
  onClose: () => void;
}

export const DropZoneModal: React.FC<DropZoneModalProps> = ({
  isOpen,
  initialGradeId,
  initialSubjectId,
  onClose,
}) => {
  const imp = useImporterState(onClose, initialGradeId, initialSubjectId);
  const [isPromptBuilderOpen, setIsPromptBuilderOpen] = useState(false);

  if (isPromptBuilderOpen) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={() => setIsPromptBuilderOpen(false)}
        title={IMPORT_PIPELINE_COPY.promptBuilderModalTitle}
        maxWidthClass="max-w-[95vw]"
      >
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--color-border)]">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setIsPromptBuilderOpen(false)}
              className="font-bold"
            >
              ← Повернутися до імпорту
            </Button>
            <span className="text-[11px] text-[var(--color-muted)]">
              {IMPORT_PIPELINE_COPY.promptBuilderReturnHint}
            </span>
          </div>

          <TieredPromptBuilder
            initialGradeId={imp.selectedGrade}
            initialSubjectCategory={imp.selectedSubjectCategory}
            initialSubjectDomain={imp.subjectDomain}
            initialBookTitle={imp.bookTitle}
            initialAuthorLabel={imp.authorLabel}
            initialOutputFormat="json"
            hideDestinationMetaFields={true}
            defaultExpanded={true}
            compactHeaderTitle={IMPORT_PIPELINE_COPY.promptBuilderCompactTitle}
            onCopied={() =>
              imp.notify(
                'Промт для ШІ скопійовано! Поверніться до імпорту та вставте JSON-відповідь у список.',
                'success'
              )
            }
          />
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        imp.flushImporterDraftNow();
        onClose();
      }}
      title={IMPORT_PIPELINE_COPY.modalTitle}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 min-w-0">
          <div className="flex-prose-safe text-[11px] text-[var(--color-muted)] space-y-0.5">
            <p className="font-semibold text-[var(--color-text)]">
              {IMPORT_PIPELINE_COPY.pipelineFlowLine}
            </p>
            <p>
              {IMPORT_PIPELINE_COPY.roles.howSystemStores}{' '}
              Усе, що додаєте нижче, накопичується в одному списку перед імпортом.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                downloadSubjectScaffoldZip({
                  gradeId: imp.selectedGrade,
                  subjectId: imp.selectedSubjectCategory,
                  subjectTitle: imp.bookTitle.trim() || imp.selectedSubjectCategory,
                  authorLabel: imp.authorLabel,
                });
                imp.notify(
                  'Завантажено шаблон папок предмета (subject.yaml, chapters, blueprints, assets, games).',
                  'success'
                );
              }}
              className="font-bold"
              title="Завантажити готову структуру папок предмета у .zip для наповнення"
            >
              📁 Шаблон предмета (.zip)
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setIsPromptBuilderOpen(true)}
              className="font-bold"
            >
              🤖 Конструктор промтів
            </Button>
          </div>
        </div>

        {imp.restoredDraftAt &&
          (imp.fileQueue.length > 0 || imp.rawPasteText.trim().length > 0) && (
            <div className="status-panel status-panel--success flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold">
                💾 Відновлено незавершений імпорт ({formatDraftTime(imp.restoredDraftAt)})
                {imp.fileQueue.length > 0 ? ` · у списку: ${imp.fileQueue.length}` : ''}
                {imp.rawPasteText.trim().length > 0 ? ' · вставлений текст' : ''}.
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={imp.handleClearAllImporterDrafts}
              >
                🗑️ Очистити чернетку
              </Button>
            </div>
          )}

        <ImportDestinationForm
          availableGrades={imp.availableGrades}
          currentGrade={imp.currentGrade}
          availableChapters={imp.availableChapters}
          selectedGrade={imp.selectedGrade}
          selectedSubjectCategory={imp.selectedSubjectCategory}
          subjectDomain={imp.subjectDomain}
          bookTitle={imp.bookTitle}
          authorLabel={imp.authorLabel}
          attribution={imp.attribution}
          importMode={imp.importMode}
          targetSubjectId={imp.targetSubjectId}
          targetChapterId={imp.targetChapterId}
          onChangeGrade={(nextGradeId) => {
            imp.setSelectedGrade(nextGradeId);
            const nextGrade = imp.availableGrades.find((g) => g.id === nextGradeId);
            const firstSubj = nextGrade?.subjects[0];
            imp.setTargetSubjectId(firstSubj?.id || '');
            imp.setTargetChapterId(firstSubj?.chapters[0]?.id || '');
          }}
          onChangeSubjectCategory={imp.setSelectedSubjectCategory}
          onChangeSubjectDomain={imp.setSubjectDomain}
          onChangeBookTitle={imp.setBookTitle}
          onChangeAuthorLabel={imp.setAuthorLabel}
          onChangeAttribution={imp.setAttribution}
          onChangeImportMode={imp.setImportMode}
          onChangeTargetSubjectId={(subjId, firstChId) => {
            imp.setTargetSubjectId(subjId);
            imp.setTargetChapterId(firstChId);
          }}
          onChangeTargetChapterId={imp.setTargetChapterId}
        />

        <div className="flex border-b border-[var(--color-border)] gap-2 text-xs font-extrabold pt-1 uppercase tracking-wide">
          <button
            type="button"
            onClick={() => imp.setActiveTab('upload')}
            className={`pb-2 px-4 transition-colors border-b-2 cursor-pointer ${
              imp.activeTab === 'upload'
                ? 'border-[var(--color-primary)] text-[var(--color-primary-dark)]'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            📁 Завантаження файлів / ZIP
          </button>
          <button
            type="button"
            onClick={() => imp.setActiveTab('paste')}
            className={`pb-2 px-4 transition-colors border-b-2 cursor-pointer ${
              imp.activeTab === 'paste'
                ? 'border-[var(--color-primary)] text-[var(--color-primary-dark)]'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            📝 Вставити текстом (накопичення)
          </button>
        </div>

        {imp.activeTab === 'upload' ? (
          <ImportFileUploadArea
            currentGradeName={imp.currentGrade.name}
            isDragging={imp.isDragging}
            isProcessing={imp.isProcessing}
            errorMessage={imp.errorMessage}
            fileQueue={imp.fileQueue}
            fileInputRef={imp.fileInputRef}
            onDragStateChange={imp.setIsDragging}
            onProcessFiles={imp.processFiles}
            onDeduplicate={imp.handleDeduplicate}
            onUpdateFileType={imp.handleUpdateFileType}
            onSetFileQueue={imp.setFileQueue}
            onExecuteImport={() => imp.handleImportExecute()}
            hideQueue={true}
          />
        ) : (
          <RawTextPasteTab
            rawText={imp.rawPasteText}
            onChangeRawText={imp.setRawPasteText}
            queuedCount={imp.fileQueue.length}
            onAddToQueue={imp.handleAppendToQueue}
            onOpenPromptBuilder={() => setIsPromptBuilderOpen(true)}
            onSuccess={(blocks, title, desc, customQuestId, meta) => {
              imp.registerFromRawText(blocks, title, desc, customQuestId, meta);
            }}
            onSuccessBook={(lessons, courseTitle, courseMeta) => {
              void imp.registerBookFromRawText(lessons, courseTitle, courseMeta);
            }}
            onSuccessDevelopmental={imp.handleRegisterCustomDevPack}
          />
        )}

        <ImportQueuePanel
          fileQueue={imp.fileQueue}
          currentGradeName={imp.currentGrade.name}
          onDeduplicate={imp.handleDeduplicate}
          onUpdateFileType={imp.handleUpdateFileType}
          onMoveUp={(idx) => {
            if (idx === 0) return;
            imp.setFileQueue((prev) => {
              const copy = [...prev];
              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
              return copy;
            });
          }}
          onMoveDown={(idx) => {
            imp.setFileQueue((prev) => {
              if (idx >= prev.length - 1) return prev;
              const copy = [...prev];
              [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
              return copy;
            });
          }}
          onRemoveItem={(idx) => imp.setFileQueue((prev) => prev.filter((_, i) => i !== idx))}
          onUpdateItemId={(idx, newId) =>
            imp.setFileQueue((prev) => {
              const copy = [...prev];
              copy[idx] = { ...copy[idx], id: TextShorthandParser.sanitizeId(newId) };
              return copy;
            })
          }
          onDownloadItemYaml={imp.handleDownloadItemYaml}
          onDownloadAllYaml={imp.handleDownloadAllYaml}
          onClearQueue={imp.handleClearQueue}
          onExecuteImport={() => imp.handleImportExecute()}
        />

        <CustomDevPacksList
          packs={imp.customDevPacks}
          onRemovePack={(pack) => imp.handleRemoveDevPack(pack.packId, pack.packTitle)}
        />
      </div>
    </Modal>
  );
};

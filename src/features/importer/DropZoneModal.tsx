import React from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { RawTextPasteTab } from './RawTextPasteTab';
import { formatDraftTime } from '../../core/storage/workshopDraftCache';
import { AiYamlPromptGuide } from './AiYamlPromptGuide';
import { ImportDestinationForm } from './ImportDestinationForm';
import { CustomDevPacksList } from './components/CustomDevPacksList';
import { ImportFileUploadArea } from './components/ImportFileUploadArea';
import { useImporterState } from './useImporterState';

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

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        imp.flushImporterDraftNow();
        onClose();
      }}
      title="Імпорт навчальних матеріалів (YAML / ZIP / Текст)"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        {imp.restoredDraftAt &&
          (imp.fileQueue.length > 0 || imp.rawPasteText.trim().length > 0) && (
            <div className="status-panel status-panel--success flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold">
                💾 Відновлено незавершений імпорт ({formatDraftTime(imp.restoredDraftAt)})
                {imp.fileQueue.length > 0 ? ` · файлів у черзі: ${imp.fileQueue.length}` : ''}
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
          onChangeImportMode={imp.setImportMode}
          onChangeTargetSubjectId={(subjId, firstChId) => {
            imp.setTargetSubjectId(subjId);
            imp.setTargetChapterId(firstChId);
          }}
          onChangeTargetChapterId={imp.setTargetChapterId}
        />

        <div id="dropzone-prompt-section">
          <AiYamlPromptGuide
            initialGradeId={imp.selectedGrade}
            initialSubjectCategory={imp.selectedSubjectCategory}
            initialSubjectDomain={imp.subjectDomain}
            initialBookTitle={imp.bookTitle}
            initialAuthorLabel={imp.authorLabel}
            initialOutputFormat="json"
            hideDestinationMetaFields={true}
            onCopied={() => imp.notify('Промт для ШІ скопійовано!', 'success')}
          />
        </div>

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
            📝 Вставити текстом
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
          />
        ) : (
          <RawTextPasteTab
            rawText={imp.rawPasteText}
            onChangeRawText={imp.setRawPasteText}
            onScrollToPrompt={() => {
              document
                .getElementById('dropzone-prompt-section')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            onSuccess={(blocks, title, desc, customQuestId) => {
              imp.registerFromRawText(blocks, title, desc, customQuestId);
            }}
            onSuccessBook={(lessons, courseTitle) => {
              void imp.registerBookFromRawText(lessons, courseTitle);
            }}
            onSuccessDevelopmental={imp.handleRegisterCustomDevPack}
          />
        )}

        <CustomDevPacksList
          packs={imp.customDevPacks}
          onRemovePack={(pack) => imp.handleRemoveDevPack(pack.packId, pack.packTitle)}
        />
      </div>
    </Modal>
  );
};

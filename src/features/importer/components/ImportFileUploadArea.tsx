import React from 'react';
import { Button } from '../../../components/ui/Button';
import { ExtractedLessonItem } from '../../../core/ingestion/archive-extractor';
import { TextShorthandParser } from '../../../core/ingestion/text-shorthand-parser';
import { ImportQueuePanel } from '../ImportQueuePanel';
import { IMPORT_PIPELINE_COPY } from '../importPipelineCopy';

interface ImportFileUploadAreaProps {
  currentGradeName: string;
  isDragging: boolean;
  isProcessing: boolean;
  errorMessage: string | null;
  fileQueue: ExtractedLessonItem[];
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onDragStateChange: (dragging: boolean) => void;
  onProcessFiles: (files: File[]) => void;
  onDeduplicate: () => void;
  onUpdateFileType: (idx: number, newType: ExtractedLessonItem['fileType']) => void;
  onSetFileQueue: React.Dispatch<React.SetStateAction<ExtractedLessonItem[]>>;
  onExecuteImport: () => void;
  hideQueue?: boolean;
}

export const ImportFileUploadArea: React.FC<ImportFileUploadAreaProps> = ({
  currentGradeName,
  isDragging,
  isProcessing,
  errorMessage,
  fileQueue,
  fileInputRef,
  onDragStateChange,
  onProcessFiles,
  onDeduplicate,
  onUpdateFileType,
  onSetFileQueue,
  onExecuteImport,
  hideQueue = false,
}) => {
  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          onDragStateChange(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          onDragStateChange(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          onDragStateChange(false);
          if (e.dataTransfer.files?.length > 0) {
            onProcessFiles(Array.from(e.dataTransfer.files));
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
              onProcessFiles(Array.from(e.target.files));
              e.target.value = '';
            }
          }}
          className="hidden"
        />

        <div className="space-y-2">
          <span className="text-4xl block">📦</span>
          <h3 className="font-extrabold text-xs text-[var(--color-text)]">
            Перетягніть архів (.zip/.edupack) або кілька файлів (.json, .yaml, .txt, блупрінти, медіа)
          </h3>
          <p className="text-[11px] text-[var(--color-muted)] max-w-md mx-auto leading-relaxed">
            {IMPORT_PIPELINE_COPY.uploadHint(currentGradeName)}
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

      <p className="text-[11px] text-[var(--color-muted)] px-1 leading-relaxed">
        📦 {IMPORT_PIPELINE_COPY.wholeSubjectZipHint}
      </p>

      {isProcessing && (
        <div className="p-3 bg-[var(--color-guidance-bg)] border border-[var(--color-guidance-border)] rounded-[var(--radius-sm)] flex items-center gap-2 font-bold text-[var(--color-guidance-text)]">
          <span className="animate-spin text-lg">⏳</span>
          Обробка та розпізнавання файлів...
        </div>
      )}

      {errorMessage && <div className="status-panel status-panel--danger">{errorMessage}</div>}

      {!hideQueue && (
        <ImportQueuePanel
          fileQueue={fileQueue}
          currentGradeName={currentGradeName}
          onDeduplicate={onDeduplicate}
          onUpdateFileType={onUpdateFileType}
          onMoveUp={(idx) => {
            if (idx === 0) return;
            onSetFileQueue((prev) => {
              const copy = [...prev];
              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
              return copy;
            });
          }}
          onMoveDown={(idx) => {
            onSetFileQueue((prev) => {
              if (idx >= prev.length - 1) return prev;
              const copy = [...prev];
              [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
              return copy;
            });
          }}
          onRemoveItem={(idx) => onSetFileQueue((prev) => prev.filter((_, i) => i !== idx))}
          onUpdateItemId={(idx, newId) =>
            onSetFileQueue((prev) => {
              const copy = [...prev];
              copy[idx] = { ...copy[idx], id: TextShorthandParser.sanitizeId(newId) };
              return copy;
            })
          }
          onExecuteImport={onExecuteImport}
        />
      )}
    </div>
  );
};

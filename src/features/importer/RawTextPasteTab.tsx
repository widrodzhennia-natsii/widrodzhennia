import React from 'react';
import { Button } from '../../components/ui/Button';
import { StoryBlockZod } from '../../core/contracts/blocks.schema';
import { ExtractedLessonItem } from '../../core/ingestion/archive-extractor';
import type { ContentAttribution } from '../../core/contracts/attribution.contract';
import { IMPORT_PIPELINE_COPY } from './importPipelineCopy';
import { ImportValidationReport } from './paste/ImportValidationReport';
import {
  ParsedLessonDraftMeta,
  SAMPLE_SHORTHAND,
  useImportParser,
} from './paste/useImportParser';

export type { ParsedLessonDraftMeta };

interface RawTextPasteTabProps {
  onSuccess: (
    blocks: StoryBlockZod[],
    title: string,
    description: string,
    customQuestId?: string,
    meta?: { authorLabel?: string; attribution?: ContentAttribution }
  ) => void;
  onSuccessBook?: (
    lessons: ParsedLessonDraftMeta[],
    courseTitle?: string,
    courseMeta?: { authorLabel?: string; attribution?: ContentAttribution; description?: string }
  ) => void;
  onSuccessDevelopmental?: (rawText: string, title: string, itemCount: number) => void;
  onAddToQueue?: (items: ExtractedLessonItem[]) => void;
  queuedCount?: number;
  onOpenPromptBuilder?: () => void;
  rawText?: string;
  onChangeRawText?: (nextText: string) => void;
}

export const RawTextPasteTab: React.FC<RawTextPasteTabProps> = ({
  onSuccess,
  onSuccessBook,
  onSuccessDevelopmental,
  onAddToQueue,
  queuedCount = 0,
  onOpenPromptBuilder,
  rawText: controlledRawText,
  onChangeRawText,
}) => {
  const parser = useImportParser({
    controlledRawText,
    onChangeRawText,
    queuedCount,
    onAddToQueue,
    onSuccess,
    onSuccessBook,
    onSuccessDevelopmental,
  });

  return (
    <div className="space-y-4 text-xs">
      <div className="status-panel status-panel--success space-y-1">
        <span className="font-bold block">{IMPORT_PIPELINE_COPY.rawPasteHeader}</span>
        <p className="text-[11px] leading-relaxed font-medium">
          {IMPORT_PIPELINE_COPY.rawPasteBody}
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <label className="font-bold text-[var(--color-text)]">
            {IMPORT_PIPELINE_COPY.rawPasteLabel}
          </label>
          <div className="flex flex-wrap gap-2">
            {onOpenPromptBuilder && (
              <button
                type="button"
                onClick={onOpenPromptBuilder}
                className="btn btn-outline text-[11px] font-bold px-2.5 py-1"
              >
                🤖 Конструктор промтів
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                parser.setRawText(SAMPLE_SHORTHAND);
                parser.setConvertedYaml('');
                parser.setConversionNotice('');
                parser.setIsCompiled(false);
              }}
              className="text-[11px] text-[var(--color-primary-dark)] hover:underline font-bold cursor-pointer"
            >
              📋 Вставити приклад чернетки
            </button>
            {parser.rawText.trim().length > 0 && (
              <button
                type="button"
                onClick={() => {
                  parser.setRawText('');
                  parser.setConvertedYaml('');
                  parser.setConversionNotice('');
                  parser.setIsCompiled(false);
                  parser.setIssues([]);
                }}
                className="text-[11px] text-[var(--color-danger-text)] hover:underline font-bold cursor-pointer"
              >
                🗑️ Очистити
              </button>
            )}
          </div>
        </div>

        <textarea
          rows={8}
          value={parser.rawText}
          onChange={(e) => {
            parser.setRawText(e.target.value);
            parser.setConvertedYaml('');
            parser.setConversionNotice('');
            parser.setIsCompiled(false);
          }}
          placeholder={IMPORT_PIPELINE_COPY.rawPastePlaceholder}
          className="input-field font-mono text-xs p-3 leading-relaxed w-full"
        />
      </div>

      {parser.inputLooksLikeJson && !parser.conversionNotice && (
        <div className="status-panel status-panel--neutral text-[11px] font-bold">
          🔄 {IMPORT_PIPELINE_COPY.jsonDetectedBadge}
        </div>
      )}

      {parser.conversionNotice && (
        <div className="status-panel status-panel--success text-[11px] font-semibold">
          {parser.conversionNotice}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={parser.handleCompile} className="flex-1 min-w-[220px] font-bold">
          ⚙️ Скомпілювати та перевірити структуру
        </Button>
        {parser.inputLooksLikeJson && (
          <Button variant="outline" onClick={parser.handleConvertJsonToYaml} className="font-bold">
            🔄 JSON → YAML
          </Button>
        )}
      </div>

      {parser.isCompiled && (
        <ImportValidationReport
          issues={parser.issues}
          parsedDevPack={parser.parsedDevPack}
          parsedBookLessons={parser.parsedBookLessons}
          parsedBlocks={parser.parsedBlocks}
          parsedTitle={parser.parsedTitle}
          parsedDesc={parser.parsedDesc}
          parsedSourceFormat={parser.parsedSourceFormat}
          parsedAttribution={parser.parsedAttribution}
          parsedCourseAttribution={parser.parsedCourseAttribution}
          convertedYaml={parser.convertedYaml}
          detectedVerificationSummary={parser.detectedVerificationSummary}
          canAddToQueue={Boolean(onAddToQueue)}
          onAddCompiledToQueue={parser.handleAddCompiledToQueue}
          onDownloadConvertedYaml={parser.handleDownloadConvertedYaml}
          onLaunch={parser.handleLaunch}
        />
      )}
    </div>
  );
};

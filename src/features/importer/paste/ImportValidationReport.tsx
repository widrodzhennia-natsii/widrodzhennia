import React from 'react';
import { Button } from '../../../components/ui/Button';
import { ValidationIssue } from '../../../core/ingestion/content-validator';
import { StoryBlockZod } from '../../../core/contracts/blocks.schema';
import type { ContentAttribution } from '../../../core/contracts/attribution.contract';
import { resolveVerificationDetails } from '../../../core/curriculum/attributionHelper';
import { IMPORT_PIPELINE_COPY } from '../importPipelineCopy';
import type { ParsedDevPackMeta, ParsedLessonDraftMeta } from './useImportParser';

const getHumanBlockTypeLabel = (type: string): string => {
  switch (type) {
    case 'block_dialogue':
    case 'dialogue':
      return '💬 Діалог';
    case 'block_anchor_fact':
      return '📜 Контекст / Факт';
    case 'block_theory_rule':
      return '📖 Теорія / Приклад';
    case 'block_recognition_quiz':
      return '🎯 Тест';
    case 'block_notebook_task':
      return '📝 Практика у чернетці';
    case 'block_interactive_sandbox':
    case 'sandbox':
      return '⚙️ Інтерактивний симулятор';
    case 'block_boss_challenge':
      return '🏆 Самостійне завдання';
    case 'block_somatic_pause':
    case 'somatic_break':
      return '🧘 Пауза';
    default:
      return '📌 Етап уроку';
  }
};

const PREVIEW_TEXT_KEYS = [
  'text',
  'ruleSummary',
  'contentSummary',
  'headline',
  'question',
  'notebookPrompt',
  'instruction',
  'title',
] as const;

const getBlockPreviewText = (block: StoryBlockZod): string => {
  const rec = block as unknown as Record<string, unknown>;
  for (const key of PREVIEW_TEXT_KEYS) {
    const val = rec[key];
    if (typeof val === 'string' && val.trim()) return val;
  }
  return 'Етап сценарію';
};

interface ImportValidationReportProps {
  issues: ValidationIssue[];
  parsedDevPack: ParsedDevPackMeta | null;
  parsedBookLessons: ParsedLessonDraftMeta[];
  parsedBlocks: StoryBlockZod[];
  parsedTitle: string;
  parsedDesc: string;
  parsedSourceFormat: 'json' | 'yaml' | 'shorthand';
  parsedAttribution?: ContentAttribution;
  parsedCourseAttribution?: ContentAttribution;
  convertedYaml: string;
  detectedVerificationSummary: ReturnType<typeof resolveVerificationDetails> | null;
  canAddToQueue: boolean;
  onAddCompiledToQueue: () => void;
  onDownloadConvertedYaml: () => void;
  onLaunch: () => void;
}

export const ImportValidationReport: React.FC<ImportValidationReportProps> = ({
  issues,
  parsedDevPack,
  parsedBookLessons,
  parsedBlocks,
  parsedTitle,
  parsedDesc,
  parsedSourceFormat,
  parsedAttribution,
  parsedCourseAttribution,
  convertedYaml,
  detectedVerificationSummary,
  canAddToQueue,
  onAddCompiledToQueue,
  onDownloadConvertedYaml,
  onLaunch,
}) => (
  <div className="space-y-3 pt-2">
    {issues.length > 0 ? (
      <div className="status-panel status-panel--danger space-y-2">
        <span className="font-bold flex items-center gap-1">
          ⚠️ Виявлено зауваження до структури ({issues.length}):
        </span>
        <ul className="space-y-1 text-[11px]">
          {issues.map((iss, idx) => (
            <li
              key={idx}
              className="p-2 rounded bg-[var(--color-surface)] border border-[var(--color-danger-border)]"
            >
              <strong>{iss.path}:</strong> {iss.message}
              {iss.suggestion && (
                <span className="block italic mt-0.5">💡 Підказка: {iss.suggestion}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    ) : parsedDevPack ? (
      <div className="status-panel status-panel--success space-y-2">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div>
            <span className="font-bold block">
              🌿 Розвивальний пакет &quot;{parsedDevPack.packTitle}&quot; готовий (
              {parsedDevPack.itemCount} вправ/кейсів)
            </span>
            <span className="text-[11px] opacity-90">{parsedDesc}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {canAddToQueue && (
              <Button variant="accent" size="sm" onClick={onAddCompiledToQueue} className="font-bold">
                ➕ Додати до списку
              </Button>
            )}
            {convertedYaml && (
              <Button variant="outline" size="sm" onClick={onDownloadConvertedYaml} className="font-bold">
                💾 Завантажити .yaml
              </Button>
            )}
            <Button
              variant={canAddToQueue ? 'outline' : 'accent'}
              size="sm"
              onClick={onLaunch}
              className="font-bold"
            >
              🌿 Зберегти поза предметами
            </Button>
          </div>
        </div>
        {parsedSourceFormat === 'json' && (
          <div className="text-[11px] font-semibold px-2 py-1 rounded bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-primary-dark)]">
            {IMPORT_PIPELINE_COPY.jsonConvertedPreviewBadge}
          </div>
        )}
      </div>
    ) : parsedBookLessons.length > 1 ? (
      <div className="status-panel status-panel--success space-y-2">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <span className="font-bold">
            📚 Знайдено уроків: {parsedBookLessons.length} («{parsedTitle}»)
          </span>
          <div className="flex flex-wrap gap-2">
            {canAddToQueue && (
              <Button variant="accent" size="sm" onClick={onAddCompiledToQueue} className="font-bold">
                ➕ Додати до списку ({parsedBookLessons.length})
              </Button>
            )}
            {convertedYaml && (
              <Button variant="outline" size="sm" onClick={onDownloadConvertedYaml} className="font-bold">
                💾 Завантажити .yaml
              </Button>
            )}
            <Button
              variant={canAddToQueue ? 'outline' : 'accent'}
              size="sm"
              onClick={onLaunch}
              className="font-bold"
            >
              🚀 Імпортувати одразу
            </Button>
          </div>
        </div>
        {parsedSourceFormat === 'json' && (
          <div className="text-[11px] font-semibold px-2 py-1 rounded bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-primary-dark)]">
            {IMPORT_PIPELINE_COPY.jsonConvertedPreviewBadge}
          </div>
        )}
        {detectedVerificationSummary && (
          <div className="text-[11px] px-2 py-1 rounded bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)]">
            🏷️ Метадані походження/перевірки: {detectedVerificationSummary.meta.icon}{' '}
            <strong>{detectedVerificationSummary.meta.shortLabel}</strong>
            {(parsedCourseAttribution || parsedAttribution)?.aiSharePercent !== undefined && (
              <span className="tabular-nums">
                {' '}
                · ШІ {(parsedCourseAttribution || parsedAttribution)?.aiSharePercent}% / Людина{' '}
                {(parsedCourseAttribution || parsedAttribution)?.humanSharePercent}%
              </span>
            )}
          </div>
        )}
        <div className="grid grid-cols-1 gap-1.5 pt-1 max-h-48 overflow-y-auto">
          {parsedBookLessons.map((ch, idx) => (
            <div
              key={ch.id || idx}
              className="p-2 bg-[var(--color-surface)] border border-[var(--color-border)] rounded text-[11px] flex justify-between items-center gap-2"
            >
              <span className="flex-prose-safe font-bold text-[var(--color-primary-dark)]">
                Урок {idx + 1}: {ch.title}
              </span>
              <span className="text-[var(--color-muted)] shrink-0 tabular-nums">
                {ch.blocks.length} етапів
              </span>
            </div>
          ))}
        </div>
      </div>
    ) : (
      <div className="status-panel status-panel--success space-y-2">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <span className="font-bold">
            ✅ Урок «{parsedTitle}» готовий ({parsedBlocks.length} етапів)
          </span>
          <div className="flex flex-wrap gap-2">
            {canAddToQueue && (
              <Button variant="accent" size="sm" onClick={onAddCompiledToQueue} className="font-bold">
                ➕ Додати до списку
              </Button>
            )}
            {convertedYaml && (
              <Button variant="outline" size="sm" onClick={onDownloadConvertedYaml} className="font-bold">
                💾 Завантажити .yaml
              </Button>
            )}
            <Button
              variant={canAddToQueue ? 'outline' : 'accent'}
              size="sm"
              onClick={onLaunch}
              className="font-bold"
            >
              🚀 Імпортувати одразу
            </Button>
          </div>
        </div>
        {parsedSourceFormat === 'json' && (
          <div className="text-[11px] font-semibold px-2 py-1 rounded bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-primary-dark)]">
            {IMPORT_PIPELINE_COPY.jsonConvertedPreviewBadge}
          </div>
        )}
        {detectedVerificationSummary && (
          <div className="text-[11px] px-2 py-1 rounded bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)]">
            🏷️ Метадані походження/перевірки: {detectedVerificationSummary.meta.icon}{' '}
            <strong>{detectedVerificationSummary.meta.shortLabel}</strong>
            {parsedAttribution?.aiSharePercent !== undefined && (
              <span className="tabular-nums">
                {' '}
                · ШІ {parsedAttribution.aiSharePercent}% / Людина {parsedAttribution.humanSharePercent}%
              </span>
            )}
          </div>
        )}
        <div className="grid grid-cols-1 gap-1.5 pt-1 max-h-48 overflow-y-auto">
          {parsedBlocks.map((b, idx) => (
            <div
              key={idx}
              className="p-2 bg-[var(--color-surface)] border border-[var(--color-border)] rounded text-[11px] flex justify-between items-center gap-2"
            >
              <span className="font-bold text-[var(--color-primary-dark)] shrink-0">
                #{idx + 1} {getHumanBlockTypeLabel(b.type)}
              </span>
              <span className="text-[var(--color-muted)] truncate max-w-xs">
                {getBlockPreviewText(b)}
              </span>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);

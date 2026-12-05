import React, { useEffect, useState } from 'react';
import { StoryBlock } from '../../core/contracts/campaign.contract';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import {
  buildBookExportHtml,
  buildBookExportMarkdown,
  buildLessonExportHtml,
  buildLessonExportMarkdown,
  downloadTextFile,
  printHtmlDocument,
} from './lessonBookExporter';
import {
  buildCurrentLessonExportEntry,
  buildSubjectBookExportInput,
} from './exportDataLoader';
import { captureLiveLessonSnapshots } from './exportSvgSnapshotters';
import { exportHtmlToPdfDownload } from './exportPdfGenerator';

export type ExportScope = 'lesson' | 'book';
export type ExportFormat = 'pdf' | 'html' | 'markdown' | 'print';

export interface CurrentLessonExportContext {
  questId: string;
  questTitle?: string;
  description?: string;
  storyText?: string;
  steps: StoryBlock[];
}

interface LessonBookExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultScope?: ExportScope;
  currentLesson?: CurrentLessonExportContext;
  subjectId?: string;
  gradeId?: string;
  subjectTitle?: string;
}

function slugifyExportName(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 64) || 'material';
}

export const LessonBookExportModal: React.FC<LessonBookExportModalProps> = ({
  isOpen,
  onClose,
  defaultScope,
  currentLesson,
  subjectId,
  gradeId,
  subjectTitle,
}) => {
  const { notify } = useFeedbackStore();
  const canExportLesson = Boolean(currentLesson);
  const canExportBook = Boolean(subjectId);

  const resolvedInitialScope: ExportScope =
    defaultScope === 'book' && canExportBook
      ? 'book'
      : canExportLesson
      ? 'lesson'
      : 'book';

  const [scope, setScope] = useState<ExportScope>(resolvedInitialScope);
  const [includeStudentNotes, setIncludeStudentNotes] = useState(true);
  // Hidden by default so quiz/task answers are never spoiled inline inside exercises
  const [includeAnswerKeys, setIncludeAnswerKeys] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setScope(resolvedInitialScope);
    }
  }, [isOpen, resolvedInitialScope]);

  const handleExport = async (format: ExportFormat) => {
    if (isExporting) return;
    setIsExporting(true);

    try {
      const options = { includeStudentNotes, includeAnswerKeys };

      if (scope === 'lesson' && currentLesson) {
        const liveSnapshots = captureLiveLessonSnapshots(currentLesson.steps.length);
        const entry = await buildCurrentLessonExportEntry({
          ...currentLesson,
          includeStudentNotes,
          stepSnapshots: liveSnapshots,
        });
        const baseName = `urok_${slugifyExportName(entry.title || entry.lessonId)}`;

        if (format === 'markdown') {
          const md = buildLessonExportMarkdown(entry, options);
          await downloadTextFile(`${baseName}.md`, md, 'text/markdown;charset=utf-8');
          notify('📝 Конспект уроку збережено у Markdown (.md)', 'success');
          onClose();
          return;
        }

        const html = buildLessonExportHtml(entry, options);
        if (format === 'html') {
          await downloadTextFile(`${baseName}.html`, html, 'text/html;charset=utf-8');
          notify('🌐 Урок збережено як автономну HTML-сторінку', 'success');
          onClose();
          return;
        }

        if (format === 'pdf') {
          await exportHtmlToPdfDownload(html, `${baseName}.pdf`);
          notify('📥 PDF-файл уроку успішно завантажено', 'success');
          onClose();
          return;
        }

        const printed = printHtmlDocument(html);
        if (!printed) {
          await downloadTextFile(`${baseName}.html`, html, 'text/html;charset=utf-8');
          notify('📄 Системний друк заблоковано — збережено готовий HTML-файл', 'info');
        } else {
          notify('🖨️ Відкрито вікно друку', 'info');
        }
        onClose();
        return;
      }

      if (scope === 'book' && subjectId) {
        const bookInput = await buildSubjectBookExportInput({
          gradeId,
          subjectId,
          includeStudentNotes,
        });
        if (bookInput.lessons.length === 0) {
          notify('Для цього предмета ще немає тем для експорту.', 'info');
          setIsExporting(false);
          return;
        }
        const baseName = `knyga_${slugifyExportName(bookInput.bookTitle || subjectTitle || subjectId)}`;

        if (format === 'markdown') {
          const md = buildBookExportMarkdown(bookInput, options);
          await downloadTextFile(`${baseName}.md`, md, 'text/markdown;charset=utf-8');
          notify(`📝 Книгу (${bookInput.lessons.length} тем) збережено у Markdown (.md)`, 'success');
          onClose();
          return;
        }

        const html = buildBookExportHtml(bookInput, options);
        if (format === 'html') {
          await downloadTextFile(`${baseName}.html`, html, 'text/html;charset=utf-8');
          notify(`🌐 Книгу (${bookInput.lessons.length} тем) збережено у HTML`, 'success');
          onClose();
          return;
        }

        if (format === 'pdf') {
          await exportHtmlToPdfDownload(html, `${baseName}.pdf`);
          notify(`📥 PDF-книгу (${bookInput.lessons.length} тем) успішно завантажено`, 'success');
          onClose();
          return;
        }

        const printed = printHtmlDocument(html);
        if (!printed) {
          await downloadTextFile(`${baseName}.html`, html, 'text/html;charset=utf-8');
          notify('📄 Системний друк заблоковано — збережено HTML-книгу', 'info');
        } else {
          notify(`🖨️ Відкрито друк книги (${bookInput.lessons.length} тем)`, 'info');
        }
        onClose();
      }
    } catch {
      notify('Не вдалося сформувати файл експорту. Спробуйте ще раз або оберіть HTML/Markdown.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="📥 Експорт уроку або книги"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-xs text-[var(--text)]">
        <p className="leading-relaxed text-[var(--text-muted)] font-medium">
          Повний матеріал (теорія, діалоги, формули, схеми, знімки канвасу, морфеми, «До / Після»
          та нотатки) експортується з усіма окремими розгортками. Правильні відповіді до тестів
          не показуються біля запитань.
        </p>

        {canExportLesson && canExportBook && (
          <div className="space-y-1.5">
            <div className="font-extrabold text-[var(--primary-dark)] uppercase tracking-wide text-[11px]">
              Що експортувати
            </div>
            <div className="combined-block-grid">
              <Button
                type="button"
                variant={scope === 'lesson' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setScope('lesson')}
                className="w-full"
              >
                📖 Поточний урок
              </Button>
              <Button
                type="button"
                variant={scope === 'book' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setScope('book')}
                className="w-full"
              >
                📚 Уся книга предмета
              </Button>
            </div>
          </div>
        )}

        {!canExportLesson && subjectTitle && (
          <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] font-bold">
            📚 Експорт повної книги предмета: {subjectTitle}
          </div>
        )}

        <div className="space-y-2 p-3 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)]">
          <div className="font-extrabold text-[var(--primary-dark)] uppercase tracking-wide text-[11px]">
            Параметри вмісту
          </div>
          <label className="flex items-start gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeStudentNotes}
              onChange={(e) => setIncludeStudentNotes(e.target.checked)}
              className="mt-0.5 shrink-0"
            />
            <span className="flex-prose-safe leading-snug font-semibold">
              Додати мої закладки, виділення маркером, нотатки на полях і записи з записника
            </span>
          </label>
          <label className="flex items-start gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeAnswerKeys}
              onChange={(e) => setIncludeAnswerKeys(e.target.checked)}
              className="mt-0.5 shrink-0"
            />
            <span className="flex-prose-safe leading-snug font-semibold">
              Додати окремий ключ відповідей наприкінці документа (не показувати біля питань)
            </span>
          </label>
        </div>

        <div className="space-y-2">
          <div className="font-extrabold text-[var(--primary-dark)] uppercase tracking-wide text-[11px]">
            Формат експорту
          </div>
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={isExporting}
              onClick={() => void handleExport('pdf')}
              className="flex-prose-safe"
            >
              {isExporting ? '⏳ Формується PDF…' : '📥 Завантажити PDF (.pdf)'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={isExporting}
              onClick={() => void handleExport('html')}
              className="flex-prose-safe"
            >
              🌐 Книга HTML (.html)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={isExporting}
              onClick={() => void handleExport('markdown')}
              className="flex-prose-safe"
            >
              📝 Конспект (.md)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={isExporting}
              onClick={() => void handleExport('print')}
              className="flex-prose-safe"
            >
              🖨️ Друк
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

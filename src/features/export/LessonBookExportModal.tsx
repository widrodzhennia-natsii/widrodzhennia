import React, { useEffect, useState } from 'react';
import { StoryBlock } from '../../core/contracts/campaign.contract';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import { useComfortStore, FontScale, TextAiriness } from '../../core/state/useComfortStore';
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
  slugifyExportFilePart,
} from './exportDataLoader';
import { captureLiveLessonSnapshots } from './exportSvgSnapshotters';
import { exportHtmlToPdfDownload } from './exportPdfGenerator';
import { ExportColorTheme, resolveExportThemePalette } from './exportThemeStyles';
import { useSolutionLogStore } from '../../core/state/useSolutionLogStore';
import { useNotebookStore } from '../notebook/useNotebookStore';
import { useKeepsakeStore } from '../../core/state/useKeepsakeStore';
import {
  SOLUTION_NOTEBOOK_STYLE_META,
  type SolutionNotebookStyle,
  buildSolutionNotebookExportHtml,
  buildSolutionNotebookExportMarkdown,
} from './solutionNotebookExporter';

const EXPORT_FONT_SCALES: Array<{ value: FontScale; label: string }> = [
  { value: 1, label: '100%' },
  { value: 1.15, label: '115%' },
  { value: 1.3, label: '130%' },
  { value: 1.5, label: '150%' },
];

export type ExportScope = 'lesson' | 'book' | 'solution_notebook';
export type ExportFormat = 'pdf' | 'epub' | 'html' | 'markdown' | 'print';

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
  const comfortFontScale = useComfortStore((s) => s.fontScale);
  const comfortEasyFont = useComfortStore((s) => s.easyReadingFont);
  const comfortAiriness = useComfortStore((s) => s.textAiriness);
  const canExportLesson = Boolean(currentLesson);
  const canExportBook = Boolean(subjectId);

  const resolvedInitialScope: ExportScope =
    defaultScope === 'solution_notebook'
      ? 'solution_notebook'
      : defaultScope === 'book' && canExportBook
      ? 'book'
      : canExportLesson
      ? 'lesson'
      : 'book';

  const [scope, setScope] = useState<ExportScope>(resolvedInitialScope);
  const [notebookStyle, setNotebookStyle] = useState<SolutionNotebookStyle>('illustrated');
  const [notebookSubjectOnly, setNotebookSubjectOnly] = useState<boolean>(Boolean(subjectId));
  const [colorTheme, setColorTheme] = useState<ExportColorTheme>('active');
  const [preserveFontSettings, setPreserveFontSettings] = useState(true);
  const [exportFontScale, setExportFontScale] = useState<FontScale>(comfortFontScale);
  const [exportEasyFont, setExportEasyFont] = useState<boolean>(comfortEasyFont);
  const [exportTextAiriness, setExportTextAiriness] = useState<TextAiriness>(comfortAiriness);
  const [includeStudentNotes, setIncludeStudentNotes] = useState(true);
  const [includeWidgetStoryboards, setIncludeWidgetStoryboards] = useState(true);
  // Hidden by default so quiz/task answers are never spoiled inline inside exercises
  const [includeAnswerKeys, setIncludeAnswerKeys] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [pdfProgressLabel, setPdfProgressLabel] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setScope(resolvedInitialScope);
      setExportFontScale(comfortFontScale);
      setExportEasyFont(comfortEasyFont);
      setExportTextAiriness(comfortAiriness);
    }
  }, [isOpen, resolvedInitialScope, comfortFontScale, comfortEasyFont, comfortAiriness]);

  const isExporting = exportingFormat !== null;

  const handleExport = async (format: ExportFormat) => {
    if (isExporting) return;
    setExportingFormat(format);
    setPdfProgressLabel(null);

    try {
      const typographyOptions = {
        preserveFontSettings,
        fontScale: exportFontScale,
        easyReadingFont: exportEasyFont,
        textAiriness: exportTextAiriness,
      };
      const resolvedPalette = resolveExportThemePalette(colorTheme, undefined, typographyOptions);
      const options = {
        includeStudentNotes,
        includeAnswerKeys,
        includeWidgetStoryboards,
        colorTheme,
        paletteOverride: resolvedPalette,
        ...typographyOptions,
      };

      if (scope === 'lesson' && currentLesson) {
        const liveSnapshots = captureLiveLessonSnapshots(
          currentLesson.steps.length,
          resolvedPalette
        );
        const entry = await buildCurrentLessonExportEntry({
          ...currentLesson,
          includeStudentNotes,
          stepSnapshots: liveSnapshots,
          subjectId,
          gradeId,
          subjectTitle,
        });
        const lessonFileLabel = [entry.gradeLabel, entry.subjectLabel, entry.title || entry.lessonId]
          .filter(Boolean)
          .join(' ');
        const baseName = `urok_${slugifyExportFilePart(lessonFileLabel)}`;

        if (format === 'markdown') {
          const md = buildLessonExportMarkdown(entry, options);
          await downloadTextFile(`${baseName}.md`, md, 'text/markdown;charset=utf-8');
          notify('📝 Конспект уроку збережено у Markdown (.md)', 'success');
          onClose();
          return;
        }

        if (format === 'epub') {
          const { downloadLessonEpubFile } = await import('./exportEpubGenerator');
          await downloadLessonEpubFile(entry, options, `${baseName}.epub`);
          notify('📱 Книгу для читалки (.epub) успішно збережено', 'success');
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
          await exportHtmlToPdfDownload(html, `${baseName}.pdf`, {
            onProgress: (info) =>
              setPdfProgressLabel(
                `${info.currentSection}/${info.totalSections}`
              ),
          });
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
          setExportingFormat(null);
          return;
        }
        const baseName =
          bookInput.suggestedFilenameBase ||
          `knyga_${slugifyExportFilePart(bookInput.bookTitle || subjectTitle || subjectId)}`;

        if (format === 'markdown') {
          const md = buildBookExportMarkdown(bookInput, options);
          await downloadTextFile(`${baseName}.md`, md, 'text/markdown;charset=utf-8');
          notify(`📝 Книгу (${bookInput.lessons.length} тем) збережено у Markdown (.md)`, 'success');
          onClose();
          return;
        }

        if (format === 'epub') {
          const { downloadBookEpubFile } = await import('./exportEpubGenerator');
          await downloadBookEpubFile(bookInput, options, `${baseName}.epub`);
          notify(`📱 EPUB-книгу (${bookInput.lessons.length} тем) збережено для читалки`, 'success');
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
          await exportHtmlToPdfDownload(html, `${baseName}.pdf`, {
            onProgress: (info) =>
              setPdfProgressLabel(
                `${info.currentSection}/${info.totalSections}${info.pagesRendered > 0 ? ` · ${info.pagesRendered} стор.` : ''}`
              ),
          });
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
        return;
      }

      if (scope === 'solution_notebook') {
        const nbState = useNotebookStore.getState();
        if (!nbState.isLoaded) {
          await nbState.loadNotes();
        }
        const allEntries = useSolutionLogStore.getState().entries;
        const allNotes = useNotebookStore.getState().notes;
        const filterBySubj = Boolean(notebookSubjectOnly && subjectId);
        const filteredEntries = filterBySubj
          ? allEntries.filter((e) => e.subjectId === subjectId)
          : allEntries;
        const filteredNotes = filterBySubj
          ? allNotes.filter((n) => n.contextRef.subjectId === subjectId)
          : allNotes;
        const keepsakesList = filterBySubj
          ? useKeepsakeStore.getState().getBySubject(subjectId)
          : useKeepsakeStore.getState().records;

        const nbInput = {
          title:
            filterBySubj && subjectTitle
              ? `Мій зошит розв’язків — ${subjectTitle}`
              : 'Мій зошит виконаних вправ',
          subjectLabel: filterBySubj ? subjectTitle || subjectId : 'Усі предмети',
          gradeLabel: gradeId,
          style: notebookStyle,
          entries: filteredEntries,
          notes: filteredNotes,
          keepsakes: keepsakesList,
        };
        const baseName = `zoshyt_${slugifyExportFilePart(
          `${notebookStyle}_${nbInput.subjectLabel || 'all'}`
        )}`;

        if (format === 'markdown') {
          const md = buildSolutionNotebookExportMarkdown(nbInput, includeStudentNotes);
          await downloadTextFile(`${baseName}.md`, md, 'text/markdown;charset=utf-8');
          notify('📝 Зошит розв’язків збережено у Markdown (.md)', 'success');
          onClose();
          return;
        }

        if (format === 'epub') {
          const { downloadSolutionNotebookEpubFile } = await import('./exportEpubGenerator');
          await downloadSolutionNotebookEpubFile(nbInput, options, `${baseName}.epub`);
          notify('📱 Зошит розв’язків збережено у EPUB (.epub)', 'success');
          onClose();
          return;
        }

        const html = buildSolutionNotebookExportHtml(nbInput, options);
        if (format === 'html') {
          await downloadTextFile(`${baseName}.html`, html, 'text/html;charset=utf-8');
          notify('🌐 Зошит розв’язків збережено у HTML (.html)', 'success');
          onClose();
          return;
        }

        if (format === 'pdf') {
          await exportHtmlToPdfDownload(html, `${baseName}.pdf`, {
            onProgress: (info) =>
              setPdfProgressLabel(
                `${info.currentSection}/${info.totalSections}`
              ),
          });
          notify('📥 PDF-зошит розв’язків успішно завантажено', 'success');
          onClose();
          return;
        }

        const printed = printHtmlDocument(html);
        if (!printed) {
          await downloadTextFile(`${baseName}.html`, html, 'text/html;charset=utf-8');
          notify('📄 Системний друк заблоковано — збережено HTML-зошит', 'info');
        } else {
          notify('🖨️ Відкрито вікно друку зошита', 'info');
        }
        onClose();
      }
    } catch {
      notify('Не вдалося сформувати файл експорту. Спробуйте ще раз або оберіть EPUB / HTML.', 'error');
    } finally {
      setExportingFormat(null);
      setPdfProgressLabel(null);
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
          та нотатки) формується цілими нерозривними блоками з усіма розгортками. Правильні
          відповіді не підказуються біля запитань.
        </p>

        <div className="space-y-1.5">
          <div className="font-extrabold text-[var(--primary-dark)] uppercase tracking-wide text-[11px]">
            Що експортувати
          </div>
          <div className="flex flex-wrap gap-1.5 min-w-0">
            {canExportLesson && (
              <Button
                type="button"
                variant={scope === 'lesson' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setScope('lesson')}
                className="flex-1 min-w-[140px]"
              >
                📖 Поточний урок
              </Button>
            )}
            {canExportBook && (
              <Button
                type="button"
                variant={scope === 'book' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setScope('book')}
                className="flex-1 min-w-[140px]"
              >
                📚 Уся книга предмета
              </Button>
            )}
            <Button
              type="button"
              variant={scope === 'solution_notebook' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setScope('solution_notebook')}
              className="flex-1 min-w-[160px]"
            >
              📓 Мій зошит виконаних вправ
            </Button>
          </div>
        </div>

        {scope === 'solution_notebook' && (
          <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
            <div className="font-extrabold text-[var(--primary-dark)] uppercase tracking-wide text-[11px]">
              Стиль оформлення зошита
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {(Object.keys(SOLUTION_NOTEBOOK_STYLE_META) as SolutionNotebookStyle[]).map((stKey) => {
                const meta = SOLUTION_NOTEBOOK_STYLE_META[stKey];
                const active = notebookStyle === stKey;
                return (
                  <button
                    key={stKey}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setNotebookStyle(stKey)}
                    className={`p-2 rounded-[var(--radius-sm)] border text-left transition-colors cursor-pointer space-y-0.5 ${
                      active
                        ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                        : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <div className="font-extrabold text-[11px]">
                      {meta.icon} {meta.title}
                    </div>
                    <div className="text-[10px] font-medium opacity-85 leading-snug">
                      {meta.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
            {subjectId && (
              <label className="flex items-start gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={notebookSubjectOnly}
                  onChange={(e) => setNotebookSubjectOnly(e.target.checked)}
                  className="mt-0.5"
                />
                <span className="flex-prose-safe leading-snug font-semibold">
                  Лише за предметом «{subjectTitle || subjectId}»
                </span>
              </label>
            )}
          </div>
        )}

        {scope !== 'solution_notebook' && !canExportLesson && subjectTitle && (
          <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] text-[var(--hl-text)] font-bold">
            📚 Експорт книги: {subjectTitle}
          </div>
        )}

        <div className="space-y-2">
          <div className="font-extrabold text-[var(--primary-dark)] uppercase tracking-wide text-[11px]">
            Оформлення та шрифт (PDF / EPUB / HTML)
          </div>
          <div className="combined-block-grid">
            <Button
              type="button"
              variant={colorTheme === 'active' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setColorTheme('active')}
              className="w-full"
            >
              🎨 Як у застосунку (активна тема)
            </Button>
            <Button
              type="button"
              variant={colorTheme === 'bw' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setColorTheme('bw')}
              className="w-full"
            >
              🖨️ Чорно-білий (для друку)
            </Button>
          </div>

          <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2">
            <label className="flex items-start gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={preserveFontSettings}
                onChange={(e) => setPreserveFontSettings(e.target.checked)}
                className="mt-0.5 shrink-0"
              />
              <span className="flex-prose-safe leading-snug font-semibold">
                Зберегти налаштування шрифту та розміру тексту ({Math.round(exportFontScale * 100)}%
                {exportEasyFont ? ' · Andika' : ' · Noto Sans'}
                {exportTextAiriness === 'relaxed' ? ' · збільшений інтервал' : ''})
              </span>
            </label>

            {preserveFontSettings ? (
              <div className="space-y-2 pt-1 border-t border-[var(--border)]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[var(--text-muted)] mr-1">
                    Розмір літер:
                  </span>
                  {EXPORT_FONT_SCALES.map((sc) => (
                    <button
                      key={sc.value}
                      type="button"
                      onClick={() => setExportFontScale(sc.value)}
                      aria-pressed={exportFontScale === sc.value}
                      className={`px-2 py-1 rounded-[var(--radius-sm)] text-[11px] font-bold border transition-colors cursor-pointer ${
                        exportFontScale === sc.value
                          ? 'bg-[var(--primary)] text-[var(--accent-text)] border-[var(--primary)]'
                          : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--primary)]'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExportEasyFont((v) => !v)}
                    aria-pressed={exportEasyFont}
                    className={`px-2.5 py-1 rounded-[var(--radius-sm)] text-[11px] font-bold border transition-colors cursor-pointer ${
                      exportEasyFont
                        ? 'bg-[var(--hl-bg)] text-[var(--hl-text)] border-[var(--hl-border)]'
                        : 'bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--primary)]'
                    }`}
                  >
                    🔤 Легкочитабельний шрифт (Andika)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setExportTextAiriness((v) => (v === 'relaxed' ? 'normal' : 'relaxed'))
                    }
                    aria-pressed={exportTextAiriness === 'relaxed'}
                    className={`px-2.5 py-1 rounded-[var(--radius-sm)] text-[11px] font-bold border transition-colors cursor-pointer ${
                      exportTextAiriness === 'relaxed'
                        ? 'bg-[var(--hl-bg)] text-[var(--hl-text)] border-[var(--hl-border)]'
                        : 'bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--primary)]'
                    }`}
                  >
                    ↕️ Ширший міжрядковий інтервал
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-[var(--text-muted)] leading-snug pl-5">
                Використовуватиметься компактний шрифт за замовчуванням (Noto Sans · 100%).
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2 p-3 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)]">
          <div className="font-extrabold text-[var(--primary-dark)] uppercase tracking-wide text-[11px]">
            Параметри вмісту
          </div>
          <label className="flex items-start gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeWidgetStoryboards}
              onChange={(e) => setIncludeWidgetStoryboards(e.target.checked)}
              className="mt-0.5 shrink-0"
            />
            <span className="flex-prose-safe leading-snug font-semibold">
              Додати розкадровку станів моделей (типи кутів, дроби, електричне коло, терези, шкали)
            </span>
          </label>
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
              {exportingFormat === 'pdf'
                ? pdfProgressLabel
                  ? `⏳ Формується PDF (${pdfProgressLabel})…`
                  : '⏳ Формується PDF…'
                : '📥 Завантажити PDF (.pdf)'}
            </Button>
            <Button
              type="button"
              variant="accent"
              size="md"
              disabled={isExporting}
              onClick={() => void handleExport('epub')}
              className="flex-prose-safe"
            >
              {exportingFormat === 'epub' ? '⏳ Пакується EPUB…' : '📱 Читалка EPUB (.epub)'}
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

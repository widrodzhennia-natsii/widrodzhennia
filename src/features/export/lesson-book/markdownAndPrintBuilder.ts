import { saveExportFileAcrossRuntimes } from '../../../core/runtime/platformBridge';
import { renderExportRichMarkdown } from '../rich-text';
import { renderStudentAppendixMarkdown } from './appendixBuilder';
import { renderStepMarkdown } from './stepMarkdownRenderer';
import type {
  ExportAnswerKeyEntry,
  ExportBookInput,
  ExportLessonEntry,
  LessonBookExportOptions,
} from './types';

export function buildLessonExportMarkdown(
  lesson: ExportLessonEntry,
  options: LessonBookExportOptions
): string {
  const includeStoryboards = Boolean(options.includeWidgetStoryboards);
  const metaLine = [
    lesson.gradeLabel,
    lesson.subjectLabel,
    `Експортовано: ${new Date().toLocaleString('uk-UA')}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const lines: string[] = [
    `# ${lesson.title}`,
    `_${metaLine}_`,
    '',
  ];
  if (lesson.description) lines.push(renderExportRichMarkdown(lesson.description, undefined, undefined, includeStoryboards), '');
  if (lesson.storyText) lines.push(`> ${renderExportRichMarkdown(lesson.storyText, undefined, undefined, includeStoryboards)}`, '');

  const collectedAnswers: ExportAnswerKeyEntry[] = [];
  lesson.steps.forEach((st, idx) => {
    const stepMd = renderStepMarkdown(st, idx, lesson.lessonId, collectedAnswers, includeStoryboards);
    if (stepMd) lines.push(stepMd, '');
  });

  if (options.includeStudentNotes) {
    const appendix = renderStudentAppendixMarkdown(lesson);
    if (appendix) lines.push('---', appendix, '');
  }

  if (options.includeAnswerKeys && collectedAnswers.length > 0) {
    lines.push('---', '## 🔑 Ключ відповідей для самоперевірки', '');
    collectedAnswers.forEach((a) => {
      lines.push(`- **Крок ${a.stepNumber} (${a.questionLabel}):** ${a.answerText}${a.explanation ? ` — ${a.explanation}` : ''}`);
    });
    lines.push('');
  }

  return lines.join('\n');
}

export function buildBookExportMarkdown(
  book: ExportBookInput,
  options: LessonBookExportOptions
): string {
  const includeStoryboards = Boolean(options.includeWidgetStoryboards);
  const lines: string[] = [
    `# 📚 ${book.bookTitle}`,
    `_${Array.from(
      new Set([
        book.gradeLabel,
        ...(book.courseTraits || []),
        book.authorLabel,
        `Експортовано: ${new Date().toLocaleString('uk-UA')}`,
      ].filter(Boolean))
    ).join(' · ')}_`,
    '',
  ];
  if (book.description) lines.push(renderExportRichMarkdown(book.description, undefined, undefined, includeStoryboards), '');

  lines.push('## Зміст книги');
  book.lessons.forEach((l, idx) => lines.push(`${idx + 1}. ${l.title}`));
  lines.push('');

  const bookAnswers: Array<{ title: string; answers: ExportAnswerKeyEntry[] }> = [];

  book.lessons.forEach((lesson, idx) => {
    lines.push('---', '', `## Розділ ${idx + 1}. ${lesson.title}`, '');
    if (lesson.description) lines.push(renderExportRichMarkdown(lesson.description, undefined, undefined, includeStoryboards), '');
    if (lesson.storyText) lines.push(`> ${renderExportRichMarkdown(lesson.storyText, undefined, undefined, includeStoryboards)}`, '');
    const chAnswers: ExportAnswerKeyEntry[] = [];
    lesson.steps.forEach((st, sIdx) => {
      const stepMd = renderStepMarkdown(st, sIdx, lesson.lessonId, chAnswers, includeStoryboards);
      if (stepMd) lines.push(stepMd, '');
    });
    bookAnswers.push({ title: `Розділ ${idx + 1}. ${lesson.title}`, answers: chAnswers });
    if (options.includeStudentNotes) {
      const appendix = renderStudentAppendixMarkdown(lesson);
      if (appendix) lines.push(appendix, '');
    }
  });

  if (options.includeAnswerKeys && bookAnswers.some((c) => c.answers.length > 0)) {
    lines.push('---', '## 🔑 Ключ відповідей для самоперевірки', '');
    bookAnswers.forEach((ch) => {
      if (ch.answers.length === 0) return;
      lines.push(`### ${ch.title}`);
      ch.answers.forEach((a) => {
        lines.push(`- **Крок ${a.stepNumber} (${a.questionLabel}):** ${a.answerText}${a.explanation ? ` — ${a.explanation}` : ''}`);
      });
      lines.push('');
    });
  }

  return lines.join('\n');
}

export async function downloadTextFile(filename: string, content: string, mimeType: string): Promise<void> {
  await saveExportFileAcrossRuntimes(filename, content, mimeType);
}

/**
 * Attempts standalone iframe print only when browser supports it; prefer download PDF / HTML in embedded iframes.
 */
export function printHtmlDocument(html: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();

    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1200);
      }
    }, 120);
    return true;
  } catch {
    return false;
  }
}

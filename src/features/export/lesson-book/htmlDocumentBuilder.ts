import { buildExportDocumentCss } from '../exportThemeStyles';
import { escapeHtml, renderExportRichHtml } from '../rich-text';
import {
  renderAnswerKeysAppendixHtml,
  renderStudentAppendixHtml,
} from './appendixBuilder';
import { renderStepHtml } from './stepInteractiveAndReviewHtml';
import {
  ExportAnswerKeyEntry,
  ExportBookInput,
  ExportLessonEntry,
  ExportRenderedChapterFragment,
  LessonBookExportOptions,
  resolvePaletteFromExportOptions,
} from './types';

function wrapStandaloneHtmlDocument(
  title: string,
  bodyHtml: string,
  options?: Partial<LessonBookExportOptions>
): string {
  const palette = resolvePaletteFromExportOptions(options);
  const css = buildExportDocumentCss(palette, false);
  return `<!DOCTYPE html>
<html lang="uk" data-export-theme="${escapeHtml(palette.mode)}" data-export-theme-id="${escapeHtml(palette.themeId)}" data-export-font-scale="${escapeHtml(palette.fontScale)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>${css}</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

export function buildLessonBodyFragment(
  lesson: ExportLessonEntry,
  options: LessonBookExportOptions
): {
  headerHtml: string;
  stepsHtml: string;
  studentAppendixHtml: string;
  answersHtml: string;
  collectedAnswers: ExportAnswerKeyEntry[];
} {
  const palette = resolvePaletteFromExportOptions(options);
  const includeStoryboards = Boolean(options.includeWidgetStoryboards);
  const dateText = escapeHtml(new Date().toLocaleString('uk-UA'));
  const collectedAnswers: ExportAnswerKeyEntry[] = [];
  const stepsHtml = lesson.steps
    .map((st, idx) =>
      renderStepHtml(
        st,
        idx,
        lesson.lessonId,
        lesson.stepSnapshots?.[idx],
        collectedAnswers,
        palette,
        includeStoryboards
      )
    )
    .join('\n');

  const headerChips = [
    lesson.gradeLabel,
    lesson.subjectLabel,
    'Навчальний конспект уроку',
    `Сформовано: ${dateText}`,
  ].filter(Boolean);

  const headerHtml = `
    <header class="export-doc-header">
      <h1>${escapeHtml(lesson.title)}</h1>
      <div class="export-chip-list">
        ${headerChips.map((chip) => `<span class="export-chip-item">${escapeHtml(chip)}</span>`).join('')}
      </div>
      ${lesson.description ? `<div class="export-meta-line">${renderExportRichHtml(lesson.description, undefined, undefined, palette, includeStoryboards)}</div>` : ''}
      ${lesson.storyText ? `<div class="export-callout">${renderExportRichHtml(lesson.storyText, undefined, undefined, palette, includeStoryboards)}</div>` : ''}
    </header>`;

  const studentAppendixHtml = options.includeStudentNotes ? renderStudentAppendixHtml(lesson) : '';
  const answersHtml = options.includeAnswerKeys
    ? renderAnswerKeysAppendixHtml([{ title: lesson.title, answers: collectedAnswers }], palette)
    : '';

  return {
    headerHtml,
    stepsHtml,
    studentAppendixHtml,
    answersHtml,
    collectedAnswers,
  };
}

export function buildLessonExportHtml(
  lesson: ExportLessonEntry,
  options: LessonBookExportOptions
): string {
  const { headerHtml, stepsHtml, studentAppendixHtml, answersHtml } = buildLessonBodyFragment(
    lesson,
    options
  );
  const body = `
    ${headerHtml}
    ${stepsHtml}
    ${studentAppendixHtml}
    ${answersHtml}
  `;
  const docTitle = [lesson.title, lesson.subjectLabel, lesson.gradeLabel].filter(Boolean).join(' · ');
  return wrapStandaloneHtmlDocument(docTitle, body, options);
}

export function buildBookChapterFragments(
  book: ExportBookInput,
  options: LessonBookExportOptions
): {
  coverHeaderHtml: string;
  chapters: ExportRenderedChapterFragment[];
  answersHtml: string;
} {
  const palette = resolvePaletteFromExportOptions(options);
  const includeStoryboards = Boolean(options.includeWidgetStoryboards);
  const dateText = escapeHtml(new Date().toLocaleString('uk-UA'));
  const rawMetaParts = [
    book.gradeLabel,
    book.subjectCategory && !book.bookTitle.toLowerCase().includes(book.subjectCategory.toLowerCase())
      ? book.subjectCategory
      : undefined,
    ...(book.courseTraits || []),
    book.authorLabel && !(book.courseTraits || []).includes(book.authorLabel) ? book.authorLabel : undefined,
    `Сформовано: ${dateText}`,
  ].filter((x): x is string => Boolean(x && x.trim()));
  const metaParts = Array.from(new Set(rawMetaParts));

  const coverHeaderHtml = `
    <header class="export-doc-header">
      <h1>${escapeHtml(book.bookTitle)}</h1>
      <div class="export-chip-list">${metaParts
        .map((part) => `<span class="export-chip-item">${escapeHtml(part)}</span>`)
        .join('')}</div>
      ${book.description ? `<div class="export-meta-line">${renderExportRichHtml(book.description, undefined, undefined, palette, includeStoryboards)}</div>` : ''}
    </header>`;

  const bookAnswers: Array<{ title: string; answers: ExportAnswerKeyEntry[] }> = [];
  const chapters: ExportRenderedChapterFragment[] = book.lessons.map((lesson, idx) => {
    const chAnswers: ExportAnswerKeyEntry[] = [];
    const stepsHtml = lesson.steps
      .map((st, sIdx) =>
        renderStepHtml(
          st,
          sIdx,
          lesson.lessonId,
          lesson.stepSnapshots?.[sIdx],
          chAnswers,
          palette,
          includeStoryboards
        )
      )
      .join('\n');
    const chapterTitle = `Розділ ${idx + 1}. ${lesson.title}`;
    bookAnswers.push({ title: chapterTitle, answers: chAnswers });
    const bodyHtml = `
      <article id="chapter-${idx + 1}" class="export-chapter ${idx > 0 ? 'export-chapter--break' : ''}">
        <h2>${escapeHtml(chapterTitle)}</h2>
        ${lesson.description ? `<div class="export-meta-line">${renderExportRichHtml(lesson.description, undefined, undefined, palette, includeStoryboards)}</div>` : ''}
        ${lesson.storyText ? `<div class="export-callout">${renderExportRichHtml(lesson.storyText, undefined, undefined, palette, includeStoryboards)}</div>` : ''}
        ${stepsHtml || '<p class="export-meta-line">Матеріали цього розділу ще готуються.</p>'}
        ${options.includeStudentNotes ? renderStudentAppendixHtml(lesson) : ''}
      </article>`;
    return {
      id: `chapter-${idx + 1}`,
      title: chapterTitle,
      bodyHtml,
      answers: chAnswers,
    };
  });

  const answersHtml = options.includeAnswerKeys ? renderAnswerKeysAppendixHtml(bookAnswers, palette) : '';
  return { coverHeaderHtml, chapters, answersHtml };
}

export function buildBookExportHtml(
  book: ExportBookInput,
  options: LessonBookExportOptions
): string {
  const { coverHeaderHtml, chapters, answersHtml } = buildBookChapterFragments(book, options);
  const tocHtml = `
    <nav class="export-toc">
      <h3>📑 Зміст книги (${book.lessons.length} тем)</h3>
      <ol>
        ${book.lessons
          .map(
            (l, idx) =>
              `<li><a href="#chapter-${idx + 1}">${escapeHtml(l.title)}</a></li>`
          )
          .join('')}
      </ol>
    </nav>`;

  const body = `
    ${coverHeaderHtml}
    ${tocHtml}
    ${chapters.map((c) => c.bodyHtml).join('\n')}
    ${answersHtml}
  `;
  return wrapStandaloneHtmlDocument(book.bookTitle, body, options);
}

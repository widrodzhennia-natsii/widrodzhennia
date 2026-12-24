import { ExportThemePalette } from '../exportThemeStyles';
import { escapeHtml, renderExportRichHtml } from '../rich-text';
import { NOTE_TYPE_NAMES } from './stepExportHelpers';
import type { ExportAnswerKeyEntry, ExportLessonEntry } from './types';

export function renderAnswerKeysAppendixHtml(
  chapters: Array<{ title: string; answers: ExportAnswerKeyEntry[] }>,
  palette: ExportThemePalette
): string {
  const nonEmpty = chapters.filter((c) => c.answers.length > 0);
  if (nonEmpty.length === 0) return '';

  return `
    <aside class="export-answer-appendix">
      <h2>🔑 Ключ відповідей для самоперевірки</h2>
      <p class="export-meta-line">Винесено наприкінці документа, щоб не підказувати відповідь під час розв’язування вправ.</p>
      ${nonEmpty
        .map(
          (ch) => `
        <div class="export-layer-window">
          ${nonEmpty.length > 1 ? `<div class="export-layer-badge">${escapeHtml(ch.title)}</div>` : ''}
          <ol>
            ${ch.answers
              .map(
                (a) => `
              <li>
                <strong>Крок ${a.stepNumber} (${escapeHtml(a.questionLabel)}):</strong>
                ${escapeHtml(a.answerText)}
                ${a.explanation ? `<div class="export-meta-line">${renderExportRichHtml(a.explanation, undefined, undefined, palette)}</div>` : ''}
              </li>`
              )
              .join('')}
          </ol>
        </div>`
        )
        .join('')}
    </aside>`;
}

export function renderStudentAppendixHtml(lesson: ExportLessonEntry): string {
  const marks = lesson.readerMarks || [];
  const notes = lesson.studentNotes || [];
  if (marks.length === 0 && notes.length === 0) return '';

  const bookmarks = marks.filter((m) => m.kind === 'bookmark');
  const highlights = marks.filter((m) => m.kind === 'highlight');
  const margins = marks.filter((m) => m.kind === 'margin_note');

  return `
    <aside class="export-student-appendix">
      <h3>📓 Нотатки, виділення та закладки учня</h3>
      ${
        bookmarks.length > 0
          ? `<p><strong>Закладки:</strong> ${bookmarks.map((b) => `Абзац ${b.stepIndex + 1}`).join(', ')}</p>`
          : ''
      }
      ${
        highlights.length > 0
          ? `<div><strong>Виділені фрагменти:</strong><ul>${highlights
              .map((h) => `<li>[Абзац ${h.stepIndex + 1}] «${escapeHtml(h.highlightText || '')}»</li>`)
              .join('')}</ul></div>`
          : ''
      }
      ${
        margins.length > 0
          ? `<div><strong>Коментарі на полях:</strong><ul>${margins
              .map((m) => `<li>[Абзац ${m.stepIndex + 1}] ${escapeHtml(m.noteText || '')}</li>`)
              .join('')}</ul></div>`
          : ''
      }
      ${
        notes.length > 0
          ? `<div><strong>Записничок учня:</strong><ul>${notes
              .map(
                (n) =>
                  `<li><strong>${escapeHtml(NOTE_TYPE_NAMES[n.noteType] || 'Нотатка')}:</strong> ${escapeHtml(
                    n.text
                  )}</li>`
              )
              .join('')}</ul></div>`
          : ''
      }
    </aside>`;
}

export function renderStudentAppendixMarkdown(lesson: ExportLessonEntry): string {
  const marks = lesson.readerMarks || [];
  const notes = lesson.studentNotes || [];
  if (marks.length === 0 && notes.length === 0) return '';
  const lines: string[] = ['#### 📓 Нотатки, маркери та закладки учня'];
  const bookmarks = marks.filter((m) => m.kind === 'bookmark');
  const highlights = marks.filter((m) => m.kind === 'highlight');
  const margins = marks.filter((m) => m.kind === 'margin_note');

  if (bookmarks.length > 0) lines.push(`- **Закладки:** ${bookmarks.map((b) => `Абзац ${b.stepIndex + 1}`).join(', ')}`);
  highlights.forEach((h) => lines.push(`- 🖍️ [Абзац ${h.stepIndex + 1}] «${h.highlightText || ''}»`));
  margins.forEach((m) => lines.push(`- 📝 [Абзац ${m.stepIndex + 1}] ${m.noteText || ''}`));
  notes.forEach((n) => lines.push(`- **${NOTE_TYPE_NAMES[n.noteType] || 'Нотатка'}:** ${n.text}`));
  return lines.join('\n');
}

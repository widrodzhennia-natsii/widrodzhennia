import type { ReflectionSummarySpec } from '../../core/contracts/canvasGame.contract';
import type { EarnedKeepsakeRecord } from '../../core/contracts/keepsake.contract';
import type { SolutionLogEntry } from '../../core/contracts/solutionLog.contract';
import type { StoredStudentNote } from '../../core/storage/db';
import { resolveDisplaySubjectTitle } from '../../core/pedagogy/microFeedDisplayLabels';
import { buildKeepsakeExportHtml } from '../../core/keepsakes/keepsakeSvgBuilder';
import { buildTaskIllustrationExportHtml } from '../story-player/diagrams/taskIllustrationSvg';
import {
  escapeHtml,
  renderExportRichHtml,
  renderExportRichMarkdown,
} from './exportRichTextUnroller';
import {
  ExportThemePalette,
  buildExportDocumentCss,
} from './exportThemeStyles';
import {
  LessonBookExportOptions,
  resolvePaletteFromExportOptions,
} from './lessonBookExporter';
import {
  buildRoundInfoMap,
  isSeriesRestartEntry,
} from '../notebook/solutionLogGrouping';

export type SolutionNotebookStyle = 'classic' | 'illustrated' | 'adventure';

export const SOLUTION_NOTEBOOK_STYLE_META: Record<
  SolutionNotebookStyle,
  { title: string; subtitle: string; icon: string }
> = {
  classic: {
    icon: '📓',
    title: 'Класичний зошит',
    subtitle: 'Стриманий формат для друку й перевірки вчителем',
  },
  illustrated: {
    icon: '📐',
    title: 'Ілюстрований конспект',
    subtitle: 'Із сюжетними мітками, формулами та SVG-схемами',
  },
  adventure: {
    icon: '🧭',
    title: 'Книга пригод',
    subtitle: 'Тепла оповідь, підсумкові чеки й особисті роздуми',
  },
};

export interface SolutionNotebookExportInput {
  title?: string;
  subjectLabel?: string;
  gradeLabel?: string;
  style: SolutionNotebookStyle;
  entries: SolutionLogEntry[];
  notes?: StoredStudentNote[];
  keepsakes?: EarnedKeepsakeRecord[];
}

export interface SolutionNotebookChapterFragment {
  id: string;
  title: string;
  bodyHtml: string;
}

const SOURCE_LABELS: Record<SolutionLogEntry['sourceKind'], string> = {
  story_task: 'Задача уроку',
  mini_game_round: 'Раунд міні-гри',
  generated_variant: 'Згенерований варіант',
  arena_round: 'Раунд Арени',
};

const NOTE_TYPE_LABELS: Record<string, string> = {
  thought: 'Думка',
  rule: 'Правило своїми словами',
  question: 'Запитання',
  conclusion: 'Висновок',
  oral: 'Усна практика',
};

interface QuestGroup {
  questId: string;
  questTitle: string;
  subjectLabel: string;
  entries: SolutionLogEntry[];
  notes: StoredStudentNote[];
}

function groupEntriesByQuest(
  entries: SolutionLogEntry[],
  notes: StoredStudentNote[]
): { groups: QuestGroup[]; orphanNotes: StoredStudentNote[] } {
  const ordered = [...entries].sort((a, b) => a.timestamp - b.timestamp);
  const groupMap = new Map<string, QuestGroup>();
  const usedNoteIds = new Set<string>();

  ordered.forEach((entry) => {
    const key = entry.questId || entry.questTitle || 'general';
    let grp = groupMap.get(key);
    if (!grp) {
      grp = {
        questId: entry.questId,
        questTitle: entry.questTitle || 'Навчальна тема',
        subjectLabel: entry.subjectId
          ? resolveDisplaySubjectTitle(entry.subjectId)
          : 'Загальний курс',
        entries: [],
        notes: [],
      };
      groupMap.set(key, grp);
    }
    grp.entries.push(entry);
  });

  notes.forEach((note) => {
    const lessonKey = note.contextRef.lessonId || note.contextRef.chapterId;
    if (lessonKey && groupMap.has(lessonKey)) {
      groupMap.get(lessonKey)!.notes.push(note);
      usedNoteIds.add(note.id);
    }
  });

  const orphanNotes = notes.filter((n) => !usedNoteIds.has(n.id));
  return { groups: Array.from(groupMap.values()), orphanNotes };
}

function renderReflectionSummaryHtml(
  reflection: ReflectionSummarySpec | undefined,
  palette: ExportThemePalette,
  style: SolutionNotebookStyle
): string {
  if (!reflection) return '';
  const parts: string[] = [];

  if (reflection.summaryTable) {
    const tbl = reflection.summaryTable;
    parts.push(`
      <div class="export-layer-window">
        <div class="export-layer-badge">📊 ${escapeHtml(tbl.title)}</div>
        <table class="export-table" style="font-variant-numeric: tabular-nums;">
          <thead>
            <tr>${tbl.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${tbl.rows
              .map(
                (r) =>
                  `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`
              )
              .join('')}
          </tbody>
          ${
            tbl.totalsRow && tbl.totalsRow.length > 0
              ? `<tfoot><tr>${tbl.totalsRow
                  .map((cell) => `<td><strong>${escapeHtml(cell)}</strong></td>`)
                  .join('')}</tr></tfoot>`
              : ''
          }
        </table>
      </div>`);
  }

  if (style !== 'classic' && reflection.needVsWantComparison) {
    const nw = reflection.needVsWantComparison;
    parts.push(`
      <div class="export-layer-window">
        <div class="export-layer-badge">🧭 Потрібно vs Хочу</div>
        <div class="export-layer-windows">
          <div>
            <strong>Потрібно:</strong>
            <ul>${(nw.needItems.length ? nw.needItems : ['—'])
              .map((it) => `<li>${escapeHtml(it)}</li>`)
              .join('')}</ul>
          </div>
          <div>
            <strong>Хочу:</strong>
            <ul>${(nw.wantItems.length ? nw.wantItems : ['—'])
              .map((it) => `<li>${escapeHtml(it)}</li>`)
              .join('')}</ul>
          </div>
        </div>
        ${
          nw.takeaway
            ? `<p class="export-meta-line">${renderExportRichHtml(
                nw.takeaway,
                undefined,
                undefined,
                palette
              )}</p>`
            : ''
        }
      </div>`);
  }

  if (reflection.thinkPrompt) {
    parts.push(`
      <div class="export-callout">
        <strong>💭 Питання на подумати:</strong> ${renderExportRichHtml(
          reflection.thinkPrompt.question,
          undefined,
          undefined,
          palette
        )}
      </div>`);
  }

  return parts.join('\n');
}

function renderEntryHtml(
  entry: SolutionLogEntry,
  idx: number,
  style: SolutionNotebookStyle,
  palette: ExportThemePalette,
  roundLabel?: string
): string {
  const promptHtml = renderExportRichHtml(entry.promptText, undefined, undefined, palette);
  const userAnsHtml = renderExportRichHtml(entry.userAnswer, undefined, undefined, palette);
  const expectedHtml = renderExportRichHtml(entry.expectedAnswer, undefined, undefined, palette);
  const restartedSeries = isSeriesRestartEntry(entry);
  const restartBadgeHtml = restartedSeries
    ? ' <span class="export-chip-item">↺ Після повтору серії</span>'
    : '';
  const wrongAttemptsHtml =
    entry.wrongAttempts.length > 0
      ? `<p class="export-meta-line">Попередні спроби: ${entry.wrongAttempts
          .map((w) => escapeHtml(w))
          .join(', ')}${restartedSeries ? ' · ↺ Після повтору серії' : ''}</p>`
      : restartedSeries
      ? `<p class="export-meta-line">↺ Після повтору серії</p>`
      : '';
  const attemptBadge = entry.firstTry
    ? '✓ З першої спроби'
    : `↺ Спроб: ${entry.attempts}`;
  const roundPrefix = roundLabel ? ` · ${escapeHtml(roundLabel)}` : '';
  const totalsHtml =
    entry.practicalTotals && Object.keys(entry.practicalTotals).length > 0
      ? `<div class="export-chip-list">${Object.entries(entry.practicalTotals)
          .map(
            ([k, v]) =>
              `<span class="export-chip-item"><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</span>`
          )
          .join('')}</div>`
      : '';
  const reflectionHtml = renderReflectionSummaryHtml(entry.reflectionSummary, palette, style);

  if (style === 'classic') {
    return `
      <section class="export-step">
        <div class="export-step-tag">Вправа №${idx + 1}${roundPrefix} · ${escapeHtml(SOURCE_LABELS[entry.sourceKind])} · ${escapeHtml(attemptBadge)}${restartBadgeHtml}</div>
        <div class="export-step-body">${promptHtml}</div>
        <p style="font-variant-numeric: tabular-nums;">
          <strong>Відповідь учня:</strong> ${userAnsHtml}
          &nbsp;|&nbsp;
          <strong>Еталон:</strong> ${expectedHtml}
          ${entry.practicalOutcome ? `&nbsp;|&nbsp; <em>${escapeHtml(entry.practicalOutcome)}</em>` : ''}
        </p>
        ${wrongAttemptsHtml}
        ${totalsHtml}
        ${reflectionHtml}
      </section>`;
  }

  const illustrationHtml = entry.storyContext?.illustration
    ? buildTaskIllustrationExportHtml(entry.storyContext.illustration, palette)
    : '';

  if (style === 'illustrated') {
    const locationMeta = [
      entry.storyContext?.location,
      entry.storyContext?.characterName,
    ]
      .filter(Boolean)
      .join(' · ');
    return `
      <section class="export-step export-step--theory">
        <div class="export-step-tag">📐 Завдання ${idx + 1}${roundPrefix} · ${escapeHtml(SOURCE_LABELS[entry.sourceKind])}${locationMeta ? ` · ${escapeHtml(locationMeta)}` : ''}${restartBadgeHtml}</div>
        <div class="export-step-body">${promptHtml}</div>
        ${illustrationHtml}
        <div class="export-layer-window">
          <strong>Розв’язання:</strong> ${userAnsHtml}
          <span class="export-meta-line"> (Перевірка: ${expectedHtml} · ${escapeHtml(attemptBadge)})</span>
          ${entry.practicalOutcome ? `<div class="export-meta-line">Результат: ${escapeHtml(entry.practicalOutcome)}</div>` : ''}
        </div>
        ${wrongAttemptsHtml}
        ${totalsHtml}
        ${reflectionHtml}
      </section>`;
  }

  // style === 'adventure'
  const episodeLoc = entry.storyContext?.location || entry.questTitle || 'Епізод подорожі';
  const roleLine =
    entry.storyContext?.roleLine ||
    (entry.storyContext?.characterName
      ? `Спільне завдання з ${entry.storyContext.characterName}`
      : 'Новий виклик на маршруті');

  return `
    <section class="export-step export-step--dialogue">
      <div class="export-step-tag">✨ Епізод ${idx + 1}${roundPrefix} · ${escapeHtml(episodeLoc)}${restartBadgeHtml}</div>
      <p class="export-meta-line">${escapeHtml(roleLine)}</p>
      <div class="export-step-body">${promptHtml}</div>
      ${illustrationHtml}
      <div class="export-callout" style="font-variant-numeric: tabular-nums;">
        <strong>Внесок учня:</strong> ${userAnsHtml}
        ${entry.practicalOutcome ? ` — ${escapeHtml(entry.practicalOutcome)}` : ''}
        <span class="export-meta-line"> (${escapeHtml(attemptBadge)})</span>
      </div>
      ${wrongAttemptsHtml}
      ${totalsHtml}
      ${reflectionHtml}
    </section>`;
}

function renderNotesSectionHtml(
  notes: StoredStudentNote[],
  title: string,
  palette: ExportThemePalette
): string {
  if (notes.length === 0) return '';
  return `
    <aside class="export-student-appendix">
      <h4>${escapeHtml(title)}</h4>
      <ul>
        ${notes
          .map((n) => {
            const label = NOTE_TYPE_LABELS[n.noteType] || 'Нотатка';
            const ctx = [
              n.contextRef.subjectTitle ||
                (n.contextRef.subjectId ? resolveDisplaySubjectTitle(n.contextRef.subjectId) : undefined),
              n.contextRef.lessonTitle,
            ]
              .filter(Boolean)
              .join(' · ');
            return `<li><strong>${escapeHtml(label)}${ctx ? ` (${escapeHtml(ctx)})` : ''}:</strong> ${renderExportRichHtml(n.text, undefined, undefined, palette)}</li>`;
          })
          .join('')}
      </ul>
    </aside>`;
}

export function buildSolutionNotebookChapterFragments(
  input: SolutionNotebookExportInput,
  options: LessonBookExportOptions
): {
  docTitle: string;
  description: string;
  coverHeaderHtml: string;
  chapters: SolutionNotebookChapterFragment[];
} {
  const palette = resolvePaletteFromExportOptions(options);
  const styleMeta = SOLUTION_NOTEBOOK_STYLE_META[input.style];
  const docTitle = input.title || 'Мій зошит виконаних вправ';
  const notes = options.includeStudentNotes ? input.notes || [] : [];
  const { groups, orphanNotes } = groupEntriesByQuest(input.entries, notes);

  const totalEntries = input.entries.length;
  const firstTryTotal = input.entries.filter((e) => e.firstTry).length;
  const dateText = escapeHtml(new Date().toLocaleString('uk-UA'));
  const chips = [
    input.gradeLabel,
    input.subjectLabel,
    `${styleMeta.icon} ${styleMeta.title}`,
    `Записів: ${totalEntries}`,
    `З першої спроби: ${firstTryTotal}`,
    `Сформовано: ${dateText}`,
  ].filter((x): x is string => Boolean(x));

  const coverHeaderHtml = `
    <header class="export-doc-header">
      <h1>${escapeHtml(docTitle)}</h1>
      <div class="export-chip-list">
        ${chips.map((c) => `<span class="export-chip-item">${escapeHtml(c)}</span>`).join('')}
      </div>
      <p class="export-meta-line">${escapeHtml(styleMeta.subtitle)}</p>
    </header>`;

  const allKeepsakes = input.keepsakes || [];
  const usedKeepsakeIds = new Set<string>();
  const roundInfoMap = buildRoundInfoMap(input.entries);

  const chapters: SolutionNotebookChapterFragment[] = groups.map((grp, gIdx) => {
    const entriesHtml = grp.entries
      .map((entry, eIdx) =>
        renderEntryHtml(entry, eIdx, input.style, palette, roundInfoMap.get(entry.id)?.label)
      )
      .join('\n');
    const notesHtml = renderNotesSectionHtml(
      grp.notes,
      '✍️ Особисті висновки й нотатки до теми',
      palette
    );
    const matchedKeepsakes =
      input.style === 'classic'
        ? []
        : allKeepsakes.filter(
            (k) => k.chapterId === grp.questId || k.sourceQuestId === grp.questId
          );
    matchedKeepsakes.forEach((k) => usedKeepsakeIds.add(k.relicId));
    const keepsakesHtml =
      matchedKeepsakes.length > 0
        ? `<aside class="export-student-appendix">
            <h4>🏛️ Пам’ятки цього розділу</h4>
            ${matchedKeepsakes.map((k) => buildKeepsakeExportHtml(k, palette)).join('\n')}
          </aside>`
        : '';
    const chapterTitle = `${grp.questTitle}`;
    const bodyHtml = `
      <article id="nb-chapter-${gIdx + 1}" class="export-chapter ${gIdx > 0 ? 'export-chapter--break' : ''}">
        <h2>${escapeHtml(chapterTitle)}</h2>
        <p class="export-meta-line">${escapeHtml(grp.subjectLabel)} · Виконано завдань: ${grp.entries.length}</p>
        ${entriesHtml}
        ${keepsakesHtml}
        ${notesHtml}
      </article>`;
    return {
      id: `nb_chapter_${gIdx + 1}`,
      title: chapterTitle,
      bodyHtml,
    };
  });

  if (orphanNotes.length > 0) {
    chapters.push({
      id: 'nb_notes_appendix',
      title: 'Особистий записничок та роздуми',
      bodyHtml: `
        <article id="nb-notes" class="export-chapter ${chapters.length > 0 ? 'export-chapter--break' : ''}">
          <h2>✍️ Особистий записничок та роздуми</h2>
          ${renderNotesSectionHtml(orphanNotes, 'Збережені думки й висновки', palette)}
        </article>`,
    });
  }

  const remainingKeepsakes =
    input.style === 'classic'
      ? []
      : allKeepsakes.filter((k) => !usedKeepsakeIds.has(k.relicId));
  if (remainingKeepsakes.length > 0) {
    chapters.push({
      id: 'nb_keepsakes_hall',
      title: 'Зала пам’яток і знахідок',
      bodyHtml: `
        <article id="nb-keepsakes" class="export-chapter ${chapters.length > 0 ? 'export-chapter--break' : ''}">
          <h2>🏛️ Зала пам’яток і знахідок</h2>
          ${remainingKeepsakes.map((k) => buildKeepsakeExportHtml(k, palette)).join('\n')}
        </article>`,
    });
  }

  if (chapters.length === 0) {
    chapters.push({
      id: 'nb_empty',
      title: docTitle,
      bodyHtml: `
        <section class="export-step">
          <p>У зошиті ще немає розв’язаних вправ або збережених нотаток. Виконайте завдання в уроці — і вони з’являться тут автоматично.</p>
        </section>`,
    });
  }

  return {
    docTitle,
    description: styleMeta.subtitle,
    coverHeaderHtml,
    chapters,
  };
}

export function buildSolutionNotebookExportHtml(
  input: SolutionNotebookExportInput,
  options: LessonBookExportOptions
): string {
  const palette = resolvePaletteFromExportOptions(options);
  const css = buildExportDocumentCss(palette, false);
  const { docTitle, coverHeaderHtml, chapters } = buildSolutionNotebookChapterFragments(
    input,
    options
  );
  const tocHtml =
    chapters.length > 1
      ? `<nav class="export-toc">
          <h3>📑 Зміст зошита (${chapters.length})</h3>
          <ol>${chapters.map((c) => `<li>${escapeHtml(c.title)}</li>`).join('')}</ol>
        </nav>`
      : '';

  return `<!DOCTYPE html>
<html lang="uk" data-export-theme="${escapeHtml(palette.mode)}" data-notebook-style="${escapeHtml(input.style)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(docTitle)}</title>
  <style>${css}</style>
</head>
<body>
  ${coverHeaderHtml}
  ${tocHtml}
  ${chapters.map((c) => c.bodyHtml).join('\n')}
</body>
</html>`;
}

export function buildSolutionNotebookExportMarkdown(
  input: SolutionNotebookExportInput,
  includeStudentNotes = true
): string {
  const styleMeta = SOLUTION_NOTEBOOK_STYLE_META[input.style];
  const notes = includeStudentNotes ? input.notes || [] : [];
  const { groups, orphanNotes } = groupEntriesByQuest(input.entries, notes);
  const lines: string[] = [
    `# ${styleMeta.icon} ${input.title || 'Мій зошит виконаних вправ'}`,
    `_${[
      input.gradeLabel,
      input.subjectLabel,
      styleMeta.title,
      `Записів: ${input.entries.length}`,
      new Date().toLocaleString('uk-UA'),
    ]
      .filter(Boolean)
      .join(' · ')}_`,
    '',
  ];

  const roundInfoMap = buildRoundInfoMap(input.entries);

  groups.forEach((grp, gIdx) => {
    lines.push(`## ${gIdx + 1}. ${grp.questTitle}`, `_${grp.subjectLabel}_`, '');
    grp.entries.forEach((entry, eIdx) => {
      const roundBadge = roundInfoMap.get(entry.id)?.label;
      const roundSuffix = roundBadge ? ` · ${roundBadge}` : '';
      const restartNote = isSeriesRestartEntry(entry) ? ' · ↺ Після повтору серії' : '';
      const prefix =
        input.style === 'adventure'
          ? `### ✨ Епізод ${eIdx + 1}${roundSuffix}${entry.storyContext?.location ? `: ${entry.storyContext.location}` : ''}${restartNote}`
          : input.style === 'illustrated'
          ? `### 📐 Завдання ${eIdx + 1}${roundSuffix} (${SOURCE_LABELS[entry.sourceKind]})${restartNote}`
          : `### ${eIdx + 1}. ${roundBadge || SOURCE_LABELS[entry.sourceKind]}${restartNote}`;
      lines.push(prefix);
      if (input.style === 'adventure' && entry.storyContext?.roleLine) {
        lines.push(`_${entry.storyContext.roleLine}_`);
      }
      lines.push(renderExportRichMarkdown(entry.promptText));
      lines.push(`- **Відповідь:** ${renderExportRichMarkdown(entry.userAnswer)}`);
      lines.push(`- **Правильно:** ${renderExportRichMarkdown(entry.expectedAnswer)}`);
      if (entry.wrongAttempts.length > 0) {
        lines.push(`- **Попередні спроби / помилки:** ${entry.wrongAttempts.join(', ')}`);
      } else if (isSeriesRestartEntry(entry)) {
        lines.push(`- **Статус серії:** ↺ Після повтору серії`);
      }
      if (entry.practicalOutcome) {
        lines.push(`- **Підсумок:** ${entry.practicalOutcome}`);
      }
      if (entry.reflectionSummary?.summaryTable) {
        const tbl = entry.reflectionSummary.summaryTable;
        lines.push('', `**${tbl.title}**`);
        lines.push(`| ${tbl.columns.join(' | ')} |`);
        lines.push(`| ${tbl.columns.map(() => '---').join(' | ')} |`);
        tbl.rows.forEach((r) => lines.push(`| ${r.join(' | ')} |`));
        if (tbl.totalsRow) lines.push(`| ${tbl.totalsRow.map((c) => `**${c}**`).join(' | ')} |`);
      }
      if (entry.reflectionSummary?.thinkPrompt) {
        lines.push('', `> 💭 **Питання на подумати:** ${entry.reflectionSummary.thinkPrompt.question}`);
      }
      lines.push('');
    });

    if (grp.notes.length > 0) {
      lines.push('#### ✍️ Нотатки до теми');
      grp.notes.forEach((n) => {
        lines.push(`- **${NOTE_TYPE_LABELS[n.noteType] || 'Нотатка'}:** ${n.text}`);
      });
      lines.push('');
    }
  });

  if (orphanNotes.length > 0) {
    lines.push('## ✍️ Особистий записничок');
    orphanNotes.forEach((n) => {
      lines.push(`- **${NOTE_TYPE_LABELS[n.noteType] || 'Нотатка'}:** ${n.text}`);
    });
    lines.push('');
  }

  const keepsakesMd = input.style === 'classic' ? [] : input.keepsakes || [];
  if (keepsakesMd.length > 0) {
    lines.push('## 🏛️ Пам’ятки та підписи');
    keepsakesMd.forEach((k) => {
      lines.push(`- **${k.title}** — _${k.memoryRuleLine}_${k.userNote ? ` («${k.userNote}»)` : ''}`);
    });
    lines.push('');
  }

  return lines.join('\n');
}

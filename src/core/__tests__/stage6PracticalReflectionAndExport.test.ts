import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReflectionSummarySpec } from '../contracts/canvasGame.contract';
import { BlockSchema } from '../contracts/blocks.schema';
import { sanitizeReflectionSummary } from '../pedagogy/reflectionSummarySanitizer';
import { buildMiniGameRoundEntries } from '../state/useSolutionLogStore';
import type { SolutionLogEntry } from '../contracts/solutionLog.contract';
import type { StoredStudentNote } from '../storage/db';
import { PracticalReflectionCard } from '../../features/story-player/components/PracticalReflectionCard';
import {
  buildSolutionNotebookExportHtml,
  buildSolutionNotebookExportMarkdown,
  type SolutionNotebookStyle,
} from '../../features/export/solutionNotebookExporter';
import { buildSolutionNotebookEpubBytes } from '../../features/export/exportEpubGenerator';

const SAMPLE_REFLECTION: ReflectionSummarySpec = {
  summaryTable: {
    title: 'Чек покупок (4 товари)',
    columns: ['Товар', 'Було', 'Знижка', 'До сплати', 'Зекономлено'],
    rows: [
      ['Шкільний рюкзак', '400 грн', '25%', '300 грн', '100 грн'],
      ['Набір зошитів', '200 грн', '10%', '180 грн', '20 грн'],
      ['Світний брелок', '120 грн', '50%', '60 грн', '60 грн'],
      ['Колекційні наліпки', '80 грн', '20%', '64 грн', '16 грн'],
    ],
    totalsRow: ['Разом', '800 грн', '—', '604 грн', '196 грн'],
  },
  bonusQuestion: {
    prompt: 'Скільки всього грн зекономлено за всі 4 покупки?',
    expectedAnswer: 196,
    unit: 'грн',
  },
  needVsWantComparison: {
    needItems: ['Шкільний рюкзак (300 грн)', 'Набір зошитів (180 грн)'],
    wantItems: ['Світний брелок (60 грн)', 'Колекційні наліпки (64 грн)'],
    takeaway: 'Без спонтанних покупок у резерві залишиться ще 124 грн.',
    potentialReserveAmount: 124,
    unit: 'грн',
  },
  thinkPrompt: {
    question:
      'Чи дійсно це економія, якщо річ купили лише через знижку? Чи справді всі ці товари були потрібні?',
    discussionHint: 'Порівняйте покупки «Потрібно» і «Хочу» разом із батьками або класом.',
    linkedLifeSkill: 'financial_literacy',
    noteTemplate: 'Мій висновок про знижки: ',
  },
};

describe('Stage 6: Practical Reflection, Notebook Linking & Solution Export', () => {
  it('percent-shop game HTML emits summary table, need/want, thinkPrompt, and reflectionSummary', () => {
    const shopPath = path.resolve(
      process.cwd(),
      'content/grades/grade-05/subjects/math-meridian/games/percent-shop/index.html'
    );
    const html = fs.readFileSync(shopPath, 'utf-8');
    expect(html).toContain('resultSummary');
    expect(html).toContain('buildShopReflectionSummary');
    expect(html).toContain('Потрібно vs Хочу');
    expect(html).toContain('Чи дійсно це економія, якщо річ купили лише через знижку?');
    expect(html).toContain('reflectionSummary');
  });

  it('sanitizes ReflectionSummarySpec and validates BlockSchema + buildMiniGameRoundEntries', () => {
    const cleaned = sanitizeReflectionSummary(SAMPLE_REFLECTION);
    expect(cleaned?.summaryTable?.totalsRow?.[4]).toBe('196 грн');
    expect(cleaned?.bonusQuestion?.expectedAnswer).toBe(196);
    expect(cleaned?.thinkPrompt?.linkedLifeSkill).toBe('financial_literacy');
    expect(sanitizeReflectionSummary({ thinkPrompt: { question: '' } })).toBeUndefined();

    const parsedBlock = BlockSchema.safeParse({
      type: 'block_interactive_sandbox',
      engineId: 'percent-shop',
      instruction: 'Обчисли знижки',
      reflectionSummary: SAMPLE_REFLECTION,
    });
    expect(parsedBlock.success).toBe(true);

    const logEntries = buildMiniGameRoundEntries({
      gradeId: 'grade_5',
      subjectId: 'math-meridian',
      questId: 'q_percent',
      questTitle: 'Магазин знижок',
      stepId: 'step_shop',
      variantNonce: 0,
      fallbackPrompt: 'Порахуй знижки',
      roundsLog: [
        {
          roundIndex: 0,
          promptText: 'Рюкзак 400 грн, знижка 25%',
          userAnswer: '300 грн',
          expectedAnswer: '300 грн',
          attempts: 1,
          firstTry: true,
        },
        {
          roundIndex: 1,
          promptText: 'Зошити 200 грн, знижка 10%',
          userAnswer: '180 грн',
          expectedAnswer: '180 грн',
          attempts: 1,
          firstTry: true,
        },
      ],
      reflectionSummary: SAMPLE_REFLECTION,
    });
    expect(logEntries).toHaveLength(2);
    expect(logEntries[0].reflectionSummary).toBeUndefined();
    expect(logEntries[1].reflectionSummary?.summaryTable?.title).toBe('Чек покупок (4 товари)');
  });

  it('renders PracticalReflectionCard with tabular-nums table, Need vs Want, bonus check, and notebook actions', () => {
    const markup = renderToStaticMarkup(
      React.createElement(PracticalReflectionCard, {
        reflection: SAMPLE_REFLECTION,
        questId: 'q_percent',
        questTitle: 'Відсотки в житті',
        subjectId: 'math-meridian',
        stepIndex: 3,
      })
    );
    expect(markup).toContain('Чек покупок (4 товари)');
    expect(markup).toContain('tabular-nums');
    expect(markup).toContain('196 грн');
    expect(markup).toContain('Потрібно vs Хочу');
    expect(markup).toContain('Чи дійсно це економія, якщо річ купили лише через знижку?');
    expect(markup).toContain('Записати думку в нотатки');
    expect(markup).toContain('Обговорити');
    expect(markup).toContain('не оцінюється');
  });

  it('generates all 3 Solution Notebook export templates, offline math/SVG, notes, B/W CSS, Markdown & EPUB', () => {
    const entries: SolutionLogEntry[] = [
      {
        id: 'e1',
        timestamp: 1_700_000_001_000,
        gradeId: 'grade_5',
        subjectId: 'math-meridian',
        questId: 'q_percent',
        questTitle: 'Відсотки та покупки',
        stepId: 's1',
        stepIndex: 0,
        variantKey: 'q_percent::s1::v0',
        sourceKind: 'story_task',
        promptText: 'Знайдіть значення виразу $x = \\frac{3}{4} \\cdot 100$',
        userAnswer: '75',
        wrongAttempts: [],
        expectedAnswer: '75',
        attempts: 1,
        firstTry: true,
        storyContext: {
          location: 'Ярмарок Мерідіану',
          characterName: 'Румб',
          roleLine: 'Перевірка цінника на вході',
          illustration: {
            kind: 'svg_preset',
            preset: 'fraction_circle',
            params: { numerator: 3, denominator: 4 },
            caption: 'Частина від цілого',
          },
        },
        reflectionSummary: SAMPLE_REFLECTION,
      },
    ];
    const notes: StoredStudentNote[] = [
      {
        id: 'n1',
        text: 'Знижка не є вигідною, якщо товар не потрібен насправді.',
        noteType: 'conclusion',
        contextRef: {
          subjectId: 'math-meridian',
          lessonId: 'q_percent',
          lessonTitle: 'Відсотки та покупки',
          stepIndex: 0,
        },
        createdAt: 1_700_000_002_000,
        updatedAt: 1_700_000_002_000,
      },
    ];

    const styles: SolutionNotebookStyle[] = ['classic', 'illustrated', 'adventure'];
    styles.forEach((style) => {
      const html = buildSolutionNotebookExportHtml(
        {
          style,
          entries,
          notes,
          subjectLabel: 'Математика',
          gradeLabel: '5 клас',
        },
        {
          includeStudentNotes: true,
          includeAnswerKeys: false,
          colorTheme: 'bw',
        }
      );
      expect(html).toContain(`data-notebook-style="${style}"`);
      expect(html).toContain('data-export-theme="bw"');
      expect(html).toContain('Чек покупок (4 товари)');
      expect(html).toContain('Знижка не є вигідною');
      expect(html).toContain('export-frac'); // offline math rendered cleanly
      if (style !== 'classic') {
        expect(html).toContain('<svg'); // SVG illustration included
        expect(html).toContain('Потрібно vs Хочу');
      }

      const md = buildSolutionNotebookExportMarkdown({
        style,
        entries,
        notes,
        subjectLabel: 'Математика',
      });
      expect(md).toContain('Відсотки та покупки');
      expect(md).toContain('Чек покупок (4 товари)');
      expect(md).toContain('Знижка не є вигідною');
    });

    const epubBytes = buildSolutionNotebookEpubBytes(
      {
        style: 'adventure',
        entries,
        notes,
      },
      {
        includeStudentNotes: true,
        includeAnswerKeys: false,
        colorTheme: 'bw',
      }
    );
    expect(epubBytes.byteLength).toBeGreaterThan(500);
    // ZIP signature "PK"
    expect(epubBytes[0]).toBe(0x50);
    expect(epubBytes[1]).toBe(0x4b);
  });

  it('exports multi-round mini-game entries with round numbering, wrongAttempts, and restart markers into HTML and Markdown', () => {
    const roundEntries: SolutionLogEntry[] = buildMiniGameRoundEntries({
      gradeId: 'grade_5',
      subjectId: 'math-meridian',
      questId: 'q_percent',
      questTitle: 'Магазин знижок',
      stepId: 'step_shop',
      variantNonce: 0,
      fallbackPrompt: 'Порахуй знижки',
      roundsLog: [
        {
          roundIndex: 0,
          promptText: 'Рюкзак 400 грн, знижка 25%',
          userAnswer: '300 грн',
          expectedAnswer: '300 грн',
          wrongAttempts: ['320 грн'],
          attempts: 2,
          firstTry: false,
          storyNote: 'Успішно після повернення серії на початок',
        },
        {
          roundIndex: 1,
          promptText: 'Зошити 200 грн, знижка 10%',
          userAnswer: '180 грн',
          expectedAnswer: '180 грн',
          wrongAttempts: [],
          attempts: 1,
          firstTry: true,
        },
      ],
    }).map((item, idx) => ({
      ...item,
      id: `round_${idx}`,
      timestamp: 1_700_000_000_000 + idx * 1000,
    }));

    const styles: SolutionNotebookStyle[] = ['classic', 'illustrated', 'adventure'];
    styles.forEach((style) => {
      const html = buildSolutionNotebookExportHtml(
        {
          style,
          entries: roundEntries,
          subjectLabel: 'Математика',
        },
        {
          includeStudentNotes: false,
          includeAnswerKeys: true,
          colorTheme: 'bw',
        }
      );
      expect(html).toContain('Раунд 1/2');
      expect(html).toContain('Раунд 2/2');
      expect(html).toContain('320 грн');
      expect(html).toContain('↺ Після повтору серії');

      const md = buildSolutionNotebookExportMarkdown({
        style,
        entries: roundEntries,
        subjectLabel: 'Математика',
      });
      expect(md).toContain('Раунд 1/2');
      expect(md).toContain('Раунд 2/2');
      expect(md).toContain('320 грн');
      expect(md).toContain('↺ Після повтору серії');
    });
  });
});

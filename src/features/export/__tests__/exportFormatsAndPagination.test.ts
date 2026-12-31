import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import {
  buildBookExportHtml,
  buildLessonExportHtml,
  buildLessonExportMarkdown,
  ExportBookInput,
  ExportLessonEntry,
} from '../lessonBookExporter';
import { formatLatexMathToExportHtml } from '../exportRichTextUnroller';
import { buildBookEpubBytes, buildLessonEpubBytes } from '../exportEpubGenerator';
import { buildWidgetStoryboardFrames } from '../exportSvgSnapshotters';
import {
  buildSubjectBookExportInput,
  composeDescriptiveBookTitle,
  slugifyExportFilePart,
} from '../exportDataLoader';
import { BW_PRINT_PALETTE } from '../exportThemeStyles';
import {
  groupPdfSlicesIntoRenderBatches,
  planSafePdfPageSlices,
  resolvePdfRenderProfile,
  splitExportBodyIntoSections,
  splitOversizedSectionHtml,
} from '../pdfPaginationPlanner';

function makeFixtureLesson(longQuizOption = false): ExportLessonEntry {
  return {
    lessonId: 'geo_export_test',
    title: 'Теорема Піфагора та площі',
    description: 'Перевірка формул $c^2 = a^2 + b^2$ і тесту.',
    steps: [
      {
        id: 'th_1',
        type: 'block_theory_rule',
        title: 'Співвідношення сторін',
        summary: 'Прямий кут дорівнює $90^\\circ$, а площа $S = \\frac{a \\cdot b}{2}$.',
        formulaText: 'c^2 = a^2 + b^2',
      } as any,
      {
        id: 'sb_1',
        type: 'block_interactive_sandbox',
        title: 'Модель',
        instruction: 'Дослідіть трикутник.',
        engineId: 'pythagoras_sandbox',
      } as any,
      {
        id: 'qz_1',
        type: 'block_recognition_quiz',
        question: 'Оберіть правильне значення гіпотенузи:',
        options: longQuizOption
          ? [
              {
                text: 'Це дуже довгий розгорнутий опис варіанта відповіді, який перевищує стандартну ширину колонки та потребує однієї широкої смуги',
                isCorrect: true,
              },
              {
                text: 'Другий довгий варіант',
                isCorrect: false,
              },
            ]
          : [
              { text: '5 см', isCorrect: true },
              { text: '7 см', isCorrect: false },
              { text: '9 см', isCorrect: false },
              { text: '12 см', isCorrect: false },
            ],
        explanation: '3² + 4² = 25 = 5².',
      } as any,
    ],
    stepSnapshots: {
      1: [
        {
          kind: 'canvas',
          dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABJzQnCgAAAABJRU5ErkJggg==',
          caption: 'Знімок канвасу',
        },
      ],
    },
  };
}

describe('Export themes, balanced quiz grid, math formatting, PDF pagination, and EPUB 3', () => {
  it('supports selectable active app theme vs standard B&W print theme', () => {
    const lesson = makeFixtureLesson();

    const activeHtml = buildLessonExportHtml(lesson, {
      includeStudentNotes: false,
      includeAnswerKeys: false,
      colorTheme: 'active',
      paletteOverride: {
        themeId: 'sage',
        bg: '#e6eee8',
        surface: '#f7faf8',
        accent: '#1d6146',
      },
    });
    const bwHtml = buildLessonExportHtml(lesson, {
      includeStudentNotes: false,
      includeAnswerKeys: false,
      colorTheme: 'bw',
    });

    expect(activeHtml).toContain('data-export-theme="active"');
    expect(activeHtml).toContain('data-export-theme-id="sage"');
    expect(activeHtml).toContain('--exp-bg: #e6eee8');
    expect(activeHtml).toContain('--exp-accent: #1d6146');

    expect(bwHtml).toContain('data-export-theme="bw"');
    expect(bwHtml).toContain('--exp-bg: #ffffff');
    expect(bwHtml).toContain('.export-options-grid--2col');
  });

  it('lays out short quiz options in balanced 2-column grid and long options in 1 column', () => {
    const shortQuizHtml = buildLessonExportHtml(makeFixtureLesson(false), {
      includeStudentNotes: false,
      includeAnswerKeys: false,
    });
    expect(shortQuizHtml).toContain('export-options-grid--2col');
    expect(shortQuizHtml).toContain('export-option-card');

    const longQuizHtml = buildLessonExportHtml(makeFixtureLesson(true), {
      includeStudentNotes: false,
      includeAnswerKeys: false,
    });
    expect(longQuizHtml).toContain('export-options-grid--1col');
  });

  it('formats LaTeX math into crisp readable HTML symbols and fractions', () => {
    const formatted = formatLatexMathToExportHtml('S = \\frac{a \\cdot b}{2}, \\alpha = 90^\\circ, c^2');
    expect(formatted).toContain('·');
    expect(formatted).toContain('α = 90°');
    expect(formatted).toContain('c<sup>2</sup>');
    expect(formatted).toContain('export-frac-num');
    expect(formatted).not.toContain('\\frac');
    expect(formatted).not.toContain('\\circ');
  });

  it('never slices indivisible cards or inner lines across PDF page breaks and honors chapter breaks', () => {
    const slices = planSafePdfPageSlices({
      totalHeightPx: 2500,
      pageContentHeightPx: 1000,
      forcedBreakYs: [1850],
      blocks: [
        // Card 1 ends comfortably inside page 1
        { top: 40, bottom: 520, priority: 'card' },
        // Card 2 straddles boundary 1000 (920..1240) -> should move intact to page 2!
        { top: 920, bottom: 1240, priority: 'card' },
        // Oversized giant card spanning 1260..2400 with inner items around forced break
        { top: 1260, bottom: 2450, priority: 'card' },
        { top: 1300, bottom: 1800, priority: 'item' },
        { top: 1860, bottom: 2400, priority: 'item' },
      ],
    });

    // First page must end cleanly before Card 2 (around 916), NOT at 1000!
    expect(slices[0].startY).toBe(0);
    expect(slices[0].endY).toBeLessThanOrEqual(920);
    expect(slices[0].endY).toBeGreaterThan(800);

    // Second page starts right where page 1 ended and hits forced chapter break cleanly at 1850
    expect(slices[1].startY).toBe(slices[0].endY);
    expect(slices[1].endY).toBe(1850);

    // Last page finishes cleanly to totalHeightPx
    expect(slices[slices.length - 1].endY).toBe(2500);

    const batches = groupPdfSlicesIntoRenderBatches(slices, 1600);
    expect(batches.length).toBeGreaterThanOrEqual(2);
    expect(batches[0].endY).toBe(batches[1].startY);
  });

  it('splits oversized cards cleanly between inner paragraphs/items when taller than a full page', () => {
    const slices = planSafePdfPageSlices({
      totalHeightPx: 1700,
      pageContentHeightPx: 900,
      blocks: [
        { top: 20, bottom: 1680, priority: 'card' },
        { top: 50, bottom: 820, priority: 'item' },
        // Item straddles 900 -> should push page cut before 850
        { top: 850, bottom: 1200, priority: 'item' },
        { top: 1220, bottom: 1660, priority: 'item' },
      ],
    });

    expect(slices[0].endY).toBeLessThanOrEqual(850);
    expect(slices[1].startY).toBe(slices[0].endY);
    expect(slices[1].endY).toBe(1700);
  });

  it('builds valid offline EPUB 3 archive with mimetype, container.xml, OPF, nav, NCX, XHTML chapters, extracted PNG, and separated answers', () => {
    const lesson = makeFixtureLesson();
    const book: ExportBookInput = {
      bookTitle: 'Геометрія · Книга',
      gradeLabel: '8 клас',
      authorLabel: 'Авторська редакція',
      lessons: [lesson],
    };

    const epubBytes = buildBookEpubBytes(book, {
      includeStudentNotes: false,
      includeAnswerKeys: true,
      colorTheme: 'active',
    });

    const files = unzipSync(epubBytes);
    expect(strFromU8(files['mimetype'])).toBe('application/epub+zip');
    expect(strFromU8(files['META-INF/container.xml'])).toContain('OEBPS/content.opf');
    expect(strFromU8(files['OEBPS/content.opf'])).toContain('<dc:language>uk</dc:language>');
    expect(strFromU8(files['OEBPS/nav.xhtml'])).toContain('epub:type="toc"');
    expect(strFromU8(files['OEBPS/toc.ncx'])).toContain('Геометрія · Книга');
    expect(strFromU8(files['OEBPS/styles/book.css'])).toContain('export-options-grid--2col');

    // Embedded canvas snapshot extracted into OEBPS/images/fig_1.png
    expect(files['OEBPS/images/fig_1.png']).toBeDefined();
    expect(files['OEBPS/images/fig_1.png'].length).toBeGreaterThan(20);

    const ch1 = strFromU8(files['OEBPS/chapters/chapter_1.xhtml']);
    expect(ch1).toContain('src="../images/fig_1.png"');
    expect(ch1).not.toContain('&nbsp;');
    // Quiz answers must NOT appear inline in chapter 1
    expect(ch1).not.toContain('3² + 4² = 25');

    // Answer key separated cleanly into its own EPUB chapter
    const ans = strFromU8(files['OEBPS/chapters/answers.xhtml']);
    expect(ans).toContain('Ключ відповідей для самоперевірки');
    expect(ans).toContain('3² + 4² = 25');

    // Also verify single-lesson EPUB hides answers when includeAnswerKeys = false
    const lessonNoAnsFiles = unzipSync(
      buildLessonEpubBytes(lesson, {
        includeStudentNotes: false,
        includeAnswerKeys: false,
        colorTheme: 'bw',
      })
    );
    expect(lessonNoAnsFiles['OEBPS/chapters/answers.xhtml']).toBeUndefined();
    expect(buildBookExportHtml(book, { includeStudentNotes: false, includeAnswerKeys: false, colorTheme: 'bw' })).toContain('Геометрія · Книга');
  });

  it('preserves high-contrast solid hex SVG colors for dark Comfort theme in HTML and EPUB and splits multi-part formulaText chips', () => {
    const darkPaletteOverride = {
      themeId: 'comfort-dark',
      bg: '#181a1b',
      surface: '#212529',
      surfaceAlt: '#2b3035',
      border: '#3e444a',
      text: '#e6dfd3',
      textMuted: '#a6a095',
      primaryDark: '#f2ece1',
      accent: '#7ec4a8',
      accentText: '#181a1b',
      hlBg: 'rgba(224, 178, 95, 0.16)',
      hlBorder: '#e0b25f',
      hlText: '#f0ce8c',
      okBg: 'rgba(126, 196, 168, 0.16)',
      okBorder: '#7ec4a8',
      okText: '#a5dbc4',
    };

    const angleLesson: ExportLessonEntry = {
      lessonId: 'angles_comfort_dark',
      title: 'Види кутів і транспортир',
      steps: [
        {
          id: 'th_angles',
          type: 'block_theory_rule',
          title: 'Шкала видів кутів',
          summary: 'Дослідіть тупий кут: {{angle:deg=120}} та частку {{fraction_bar:num=3;den=4}}.',
          formulaText: '0° < гострий < 90°  |  прямий = 90°  |  90° < тупий < 180°  |  розгорнутий = 180°',
        } as any,
      ],
    };

    const html = buildLessonExportHtml(angleLesson, {
      includeStudentNotes: false,
      includeAnswerKeys: false,
      colorTheme: 'active',
      paletteOverride: darkPaletteOverride,
    });

    // Multi-part formula splits into separate crisp chips instead of raw inline pipe string
    expect(html).toContain('export-formula-grid');
    expect(html).toContain('<span class="export-formula-chip">0° &lt; гострий &lt; 90°</span>');
    expect(html).toContain('<span class="export-formula-chip">прямий = 90°</span>');
    expect(html).toContain('<span class="export-formula-chip">розгорнутий = 180°</span>');

    // RGBA tokens composited into solid hex & dark SVG strokes use light text/accent colors
    expect(html).not.toContain('rgba(224, 178, 95');
    expect(html).toContain('color-scheme: dark');
    expect(html).toContain('stroke="#e6dfd3"');
    expect(html).toContain('stroke="#7ec4a8"');
    expect(html).not.toContain('stroke="#0f172a"');
    expect(html).not.toContain('stroke="#1e293b"');

    const epubFiles = unzipSync(
      buildLessonEpubBytes(angleLesson, {
        includeStudentNotes: false,
        includeAnswerKeys: false,
        colorTheme: 'active',
        paletteOverride: darkPaletteOverride,
      })
    );
    const epubCss = strFromU8(epubFiles['OEBPS/styles/book.css']);
    const epubCh1 = strFromU8(epubFiles['OEBPS/chapters/chapter_1.xhtml']);

    expect(epubCss).toContain('.export-svg-box');
    expect(epubCss).toContain('background-color: var(--exp-surface)');
    expect(epubCh1).toContain('stroke="#e6dfd3"');
    expect(epubCh1).toContain('stroke="#7ec4a8"');
    expect(epubCh1).not.toContain('rgba(');
  });

  it('renders optional multi-state widget storyboard presets for angles, circuits, vectors, balances, and fractions across HTML, EPUB, and Markdown', () => {
    const angleFrames = buildWidgetStoryboardFrames('angle', 'deg=45', BW_PRINT_PALETTE);
    expect(angleFrames).toHaveLength(4);
    expect(angleFrames.map((f) => f.title)).toEqual([
      'Гострий (45°)',
      'Прямий (90°)',
      'Тупий (135°)',
      'Розгорнутий (180°)',
    ]);

    const circuitFrames = buildWidgetStoryboardFrames('circuit', 'voltage=12;resistance=4;closed=1', BW_PRINT_PALETTE);
    expect(circuitFrames).toHaveLength(2);
    expect(circuitFrames[0].note).toContain('I = 0 А');
    expect(circuitFrames[1].note).toContain('I = 12 / 4 = 3 А');
    expect(circuitFrames[1].svgMarkup).toContain('I = 3 А');

    const vectorFrames = buildWidgetStoryboardFrames('vectors', 'f1=16;f2=7;dir="opposite"', BW_PRINT_PALETTE);
    expect(vectorFrames).toHaveLength(2);

    const lessonWithWidgets: ExportLessonEntry = {
      lessonId: 'storyboard_demo',
      title: 'Кути та електричне коло',
      subjectLabel: 'Фізика',
      gradeLabel: '7 клас',
      steps: [
        {
          id: 'st_1',
          type: 'block_theory_rule',
          title: 'Приклади кутів і кола',
          summary: 'Дослідіть {{angle:deg=45}} та {{circuit:voltage=12;resistance=4;closed=1}}.',
        } as any,
      ],
    };

    const htmlNoStoryboard = buildLessonExportHtml(lessonWithWidgets, {
      includeStudentNotes: false,
      includeAnswerKeys: false,
      includeWidgetStoryboards: false,
    });
    expect(htmlNoStoryboard).not.toContain('class="export-storyboard-grid"');

    const htmlWithStoryboard = buildLessonExportHtml(lessonWithWidgets, {
      includeStudentNotes: false,
      includeAnswerKeys: false,
      includeWidgetStoryboards: true,
    });
    expect(htmlWithStoryboard).toContain('class="export-storyboard-grid"');
    expect(htmlWithStoryboard).toContain('Гострий (45°)');
    expect(htmlWithStoryboard).toContain('Прямий (90°)');
    expect(htmlWithStoryboard).toContain('Тупий (135°)');
    expect(htmlWithStoryboard).toContain('Розгорнутий (180°)');
    expect(htmlWithStoryboard).toContain('Стан 1: Ключ розімкнуто');
    expect(htmlWithStoryboard).toContain('Стан 2: Ключ замкнуто');
    expect(htmlWithStoryboard).toContain('7 клас');
    expect(htmlWithStoryboard).toContain('Фізика');

    const mdWithStoryboard = buildLessonExportMarkdown(lessonWithWidgets, {
      includeStudentNotes: false,
      includeAnswerKeys: false,
      includeWidgetStoryboards: true,
    });
    expect(mdWithStoryboard).toContain('Розкадровка станів моделі');
    expect(mdWithStoryboard).toContain('Тупий (135°)');

    const epubWithStoryboard = unzipSync(
      buildLessonEpubBytes(lessonWithWidgets, {
        includeStudentNotes: false,
        includeAnswerKeys: false,
        includeWidgetStoryboards: true,
      })
    );
    expect(strFromU8(epubWithStoryboard['OEBPS/styles/book.css'])).toContain('.export-storyboard-grid');
    expect(strFromU8(epubWithStoryboard['OEBPS/chapters/chapter_1.xhtml'])).toContain('export-storyboard-card');
  });

  it('builds exact descriptive book titles, grade/course traits, and clean filenames without subject duplication', async () => {
    const stdPhysics5 = composeDescriptiveBookTitle({
      subjectCategoryName: 'Фізика',
      subjectName: 'Фізика',
      gradeLabel: '5 клас',
      isCustom: false,
    });
    expect(stdPhysics5.bookTitle).toBe('Фізика · 5 клас');
    expect(slugifyExportFilePart(stdPhysics5.bookTitle)).toBe('фізика_5_клас');

    const dedupPhysics7 = composeDescriptiveBookTitle({
      subjectCategoryName: 'Фізика',
      subjectName: 'Фізика (7 клас)',
      gradeLabel: '7 клас',
      isCustom: false,
    });
    expect(dedupPhysics7.bookTitle).toBe('Фізика · 7 клас');

    const customAlgebra8 = composeDescriptiveBookTitle({
      subjectCategoryName: 'Математика',
      subjectName: 'Поглиблена алгебра',
      gradeLabel: '8 клас',
      isCustom: true,
    });
    expect(customAlgebra8.bookTitle).toBe('Математика — Поглиблена алгебра · 8 клас · Авторський курс');

    const realBook7 = await buildSubjectBookExportInput({
      gradeId: 'grade-07',
      subjectId: 'physics',
      includeStudentNotes: false,
    });
    expect(realBook7.bookTitle).toBe('Фізика · 7 клас');
    expect(realBook7.gradeLabel).toBe('7 клас');
    expect(realBook7.suggestedFilenameBase).toBe('knyga_фізика_7_клас');
    expect(realBook7.courseTraits?.some((t) => /\d+\s+тем/.test(t))).toBe(true);
  });

  it('exports inline SVG schematics for diagram widgets, technical blueprints, and offline sandboxes in Book HTML and EPUB without НУШ labels', () => {
    const diagramBook: ExportBookInput = {
      bookTitle: 'Наочні схеми та моделі',
      gradeLabel: '6 клас',
      lessons: [
        {
          lessonId: 'all_diagrams_lesson',
          title: 'Схеми та конструкції',
          steps: [
            {
              id: 'th_schemes',
              type: 'block_theory_rule',
              title: 'Набір схем',
              summary: [
                'Перспектива: {{perspective_guide:horizon=42;vanishing=55}}',
                'Хронологія: {{timeline:events="988:Хрещення|1556:Січ|1991:Незалежність"}}',
                'Ієрархія: {{tree:root="Фігури";children="Коло|Квадрат|Трикутник"}}',
                'Блок-схема: {{flow_diagram:spec="Умова -> Пошук формули -> Відповідь"}}',
                'Цикл: {{cycle_diagram:title="Кругообіг";nodes="Випаровування|Хмари|Опади|Стік"}}',
                'Аргументи: {{arg_map:thesis="Читання розвиває";evidence="Словник|Уява";conclusion="Висновок"}}',
                'Мітки: {{hotspot_diagram:kind="cell";points="105,72,Ядро:Керує клітиною|176,84,Мітохондрія:Енергія"}}',
                'Вісь і сітка: {{axis:min=0;max=10;start=2;jump=4}} {{grid:rows=3;cols=4}}',
                'Годинник і стрічка: {{clock_face:hour=10;minute=15}} {{tape:parts=2|3;total=5}}',
                'Машина, коло, графік: {{machine:in=5;op="× 3";out=15}} {{circle_theorem:deg=80}} {{express_graph:k=2;b=-1}}',
                'Ритм і біти: {{music_rhythm:pattern="2|1|3|0";bpm=100}} {{binary_bits:value=13}}',
              ].join('\n\n'),
              blueprint: {
                kind: 'gate',
                title: 'Брама замку',
                specs: { totalWidthCm: 480, archHeightCm: 540 },
              },
            } as any,
            {
              id: 'sb_offline_1',
              type: 'block_interactive_sandbox',
              title: 'Координатна площина',
              instruction: 'Позначте точку A.',
              engineId: 'coordinate-plane',
              engineConfig: { targetPoint: { x: 3, y: 2 } },
            } as any,
            {
              id: 'sb_offline_2',
              type: 'block_interactive_sandbox',
              title: 'Збиральна лінза',
              instruction: 'Перевірте хід променів.',
              engineId: 'optics-lens-lab',
              engineConfig: { focalLengthCm: 15, objectDistanceCm: 30 },
            } as any,
          ],
        },
      ],
    };

    const bookHtml = buildBookExportHtml(diagramBook, {
      includeStudentNotes: false,
      includeAnswerKeys: false,
      colorTheme: 'bw',
    });

    const svgMatches = bookHtml.match(/<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g) || [];
    expect(svgMatches.length).toBeGreaterThanOrEqual(17);
    expect(bookHtml).toContain('Точка сходу F');
    expect(bookHtml).toContain('Хрещення');
    expect(bookHtml).toContain('Ширина: 480 см');
    expect(bookHtml).toContain('(3; 2)');
    expect(bookHtml).toContain('Збиральна лінза');
    expect(bookHtml).not.toMatch(/НУШ/);

    const epubFiles = unzipSync(
      buildBookEpubBytes(diagramBook, {
        includeStudentNotes: false,
        includeAnswerKeys: false,
        colorTheme: 'bw',
      })
    );
    const opf = strFromU8(epubFiles['OEBPS/content.opf']);
    const ch1 = strFromU8(epubFiles['OEBPS/chapters/chapter_1.xhtml']);
    expect(opf).not.toMatch(/НУШ/);
    expect(ch1).not.toMatch(/НУШ/);
    expect((ch1.match(/<svg\b/g) || []).length).toBeGreaterThanOrEqual(17);
    expect(ch1).not.toContain('rgba(');
  });

  it('preserves user typography settings (large font scale, Andika, relaxed spacing) when enabled and falls back cleanly when disabled', () => {
    const lesson = makeFixtureLesson();

    const largeHtml = buildLessonExportHtml(lesson, {
      includeStudentNotes: false,
      includeAnswerKeys: false,
      colorTheme: 'active',
      preserveFontSettings: true,
      fontScale: 1.5,
      easyReadingFont: true,
      textAiriness: 'relaxed',
    });

    expect(largeHtml).toContain('data-export-font-scale="1.5"');
    expect(largeHtml).toContain("font-family: 'Andika'");
    expect(largeHtml).toContain('font-size: 21px;');
    expect(largeHtml).toContain('line-height: 1.76;');
    expect(largeHtml).toContain('letter-spacing: 0.035em;');
    expect(largeHtml).toContain('word-spacing: 0.12em;');
    expect(largeHtml).toContain('font-size: 16.5pt;');

    const compactHtml = buildLessonExportHtml(lesson, {
      includeStudentNotes: false,
      includeAnswerKeys: false,
      colorTheme: 'bw',
      preserveFontSettings: false,
      fontScale: 1.5,
      easyReadingFont: true,
      textAiriness: 'relaxed',
    });

    expect(compactHtml).toContain('data-export-font-scale="1"');
    expect(compactHtml).toContain("font-family: 'Noto Sans'");
    expect(compactHtml).toContain('font-size: 14px;');
    expect(compactHtml).toContain('line-height: 1.62;');
    expect(compactHtml).toContain('font-size: 11pt;');

    const largeEpubFiles = unzipSync(
      buildLessonEpubBytes(lesson, {
        includeStudentNotes: false,
        includeAnswerKeys: false,
        colorTheme: 'active',
        preserveFontSettings: true,
        fontScale: 1.5,
        easyReadingFont: true,
        textAiriness: 'relaxed',
      })
    );
    const epubCss = strFromU8(largeEpubFiles['OEBPS/styles/book.css']);
    expect(epubCss).toContain("font-family: 'Andika'");
    expect(epubCss).toContain('font-size: 1.50em;');
    expect(epubCss).toContain('line-height: 1.76;');
  });

  it('exports all curriculum books to HTML and strict well-formed EPUB XHTML without XML or runtime errors', async () => {
    const { ContentLoaderService } = await import('../../../services/contentLoaderService');
    const grades = ContentLoaderService.getGrades();
    expect(grades.length).toBeGreaterThan(0);

    const issues: string[] = [];
    let auditedBooks = 0;

    for (const g of grades) {
      await ContentLoaderService.loadGradeContent(g.id);
      const reloaded = ContentLoaderService.getGrades().find((gr) => gr.id === g.id) || g;
      const subjects = reloaded.subjects || [];
      for (const s of subjects) {
        auditedBooks += 1;
        try {
          const bookInput = await buildSubjectBookExportInput({
            gradeId: g.id,
            subjectId: s.id,
            includeStudentNotes: false,
          });
          const html = buildBookExportHtml(bookInput, {
            includeStudentNotes: false,
            includeAnswerKeys: true,
            includeWidgetStoryboards: true,
            preserveFontSettings: true,
          });
          expect(html.length).toBeGreaterThan(200);

          const epub = buildBookEpubBytes(bookInput, {
            includeStudentNotes: false,
            includeAnswerKeys: true,
            includeWidgetStoryboards: true,
            preserveFontSettings: true,
          });
          const files = unzipSync(epub);
          for (const [fname, bytes] of Object.entries(files)) {
            if (
              !fname.endsWith('.xhtml') &&
              !fname.endsWith('.opf') &&
              !fname.endsWith('.ncx') &&
              !fname.endsWith('.xml')
            ) {
              continue;
            }
            const xml = strFromU8(bytes);
            const stripped = xml
              .replace(/<!DOCTYPE[^>]*>/g, '')
              .replace(/<\?[\s\S]*?\?>/g, '')
              .replace(/<!--[\s\S]*?-->/g, '');

            const badAmp = stripped.match(
              /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)[a-zA-Z0-9_#]*/g
            );
            if (badAmp && badAmp.length > 0) {
              issues.push(`${g.id}/${s.id} ${fname}: invalid XML entity ${badAmp.slice(0, 3).join(', ')}`);
            }

            const tagRegex = /<\/?([a-zA-Z][a-zA-Z0-9:-]*)(?:\s[^>]*?)?>/g;
            const stack: string[] = [];
            let m: RegExpExecArray | null;
            let lastIdx = 0;
            while ((m = tagRegex.exec(stripped)) !== null) {
              const textBetween = stripped.slice(lastIdx, m.index);
              if (textBetween.includes('<') || textBetween.includes('>')) {
                issues.push(
                  `${g.id}/${s.id} ${fname}: unescaped < or > in text node near "${textBetween.trim().slice(0, 60)}"`
                );
              }
              lastIdx = tagRegex.lastIndex;
              const full = m[0];
              const tag = m[1];
              const selfClose = full.endsWith('/>');
              if (full.startsWith('</')) {
                const top = stack.pop();
                if (top !== tag) {
                  issues.push(
                    `${g.id}/${s.id} ${fname}: XML tag mismatch expected </${top}> got </${tag}>`
                  );
                  break;
                }
              } else if (!selfClose) {
                if ((tag === 'div' || tag === 'p') && stack[stack.length - 1] === 'p') {
                  issues.push(
                    `${g.id}/${s.id} ${fname}: invalid <${tag}> nested inside <p>`
                  );
                }
                stack.push(tag);
              }
            }
            if (stack.length > 0) {
              issues.push(`${g.id}/${s.id} ${fname}: unclosed XML tags ${stack.join(',')}`);
            }
          }
        } catch (err) {
          issues.push(`${g.id}/${s.id}: runtime error ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }

    expect(auditedBooks).toBeGreaterThan(0);
    expect(issues).toEqual([]);
  });

  it('selects low-memory PDF render profiles for Linux Tauri AppImage, Android, and large multi-chapter books', () => {
    const linuxTauriLarge = resolvePdfRenderProfile(
      'tauri',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15',
      18
    );
    expect(linuxTauriLarge.isConstrainedRuntime).toBe(true);
    expect(linuxTauriLarge.renderScale).toBeLessThanOrEqual(1.25);
    expect(linuxTauriLarge.maxBatchHeightPx).toBeLessThanOrEqual(1800);
    expect(linuxTauriLarge.maxStepsPerSubChunk).toBeLessThanOrEqual(6);

    const androidSmall = resolvePdfRenderProfile(
      'android',
      'Mozilla/5.0 (Linux; Android 14)',
      2
    );
    expect(androidSmall.isConstrainedRuntime).toBe(true);
    expect(androidSmall.renderScale).toBeLessThanOrEqual(1.5);

    const desktopSmall = resolvePdfRenderProfile(
      'web',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      2
    );
    expect(desktopSmall.isConstrainedRuntime).toBe(false);
    expect(desktopSmall.renderScale).toBe(2);

    const fallbackSections = splitExportBodyIntoSections('<article class="export-chapter"><h2>Тест</h2></article>');
    expect(fallbackSections).toHaveLength(1);
    const fallbackChunks = splitOversizedSectionHtml('<article class="export-chapter"><h2>Тест</h2></article>', 6);
    expect(fallbackChunks).toHaveLength(1);
  });
});



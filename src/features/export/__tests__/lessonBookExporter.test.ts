import { describe, expect, it } from 'vitest';
import {
  buildBookExportHtml,
  buildBookExportMarkdown,
  buildLessonExportHtml,
  buildLessonExportMarkdown,
  ExportBookInput,
  ExportLessonEntry,
} from '../lessonBookExporter';

function createSampleLesson(): ExportLessonEntry {
  return {
    lessonId: 'lesson_geo_1',
    title: 'Прямокутний трикутник та вимірювання',
    description: 'Розбір ключових властивостей і прикладів.',
    storyText: 'Інженери проєктують міст над річкою.',
    steps: [
      {
        id: 'step_dialogue',
        type: 'block_dialogue',
        speaker: 'Майстер Артем',
        text: 'Зверніть увагу на **головний кут** рівний $90^\\circ$.',
      } as any,
      {
        id: 'step_theory',
        type: 'block_theory_rule',
        title: 'Теорема і порівняння',
        summary: [
          'Гіпотенуза — найдовша сторона.',
          '{{before_after:title="Порівняння методу";beforeLabel="Без формули";beforeText="Вимірювали приблизно";afterLabel="З формулою";afterText="Точний розрахунок за c² = a² + b²"}}',
          '{{hotspot_diagram:title="Схема вузла";points="40,50,Точка А:Опора мосту|120,80,Точка Б:Точка натягу"}}',
          '{{deep_dive:title="Детальніше про похибку";body="Заокруглення до сотих зменшує похибку до 0.5%."}}',
          '{{arg_map:title="Дерево аргументів";thesis="Теза";evidence="Точність|Похибка менша";conclusion="Швидкість"}}',
        ].join('\n'),
        formulaText: 'c^2 = a^2 + b^2',
        blueprint: {
          title: 'Трикутний кронштейн',
          specs: {
            shape: 'triangle',
            widthCm: 300,
            heightCm: 400,
          },
        },
        stepByStepBreakdown: ['Піднести катети до квадрата.', 'Знайти корінь із суми.'],
      } as any,
      {
        id: 'step_branch',
        type: 'block_branching_decision',
        title: 'Вибір балки',
        scenarioPrompt: 'Яку конструкцію обрати?',
        choices: [
          { label: 'Сталева ферма', outcomeText: 'Висока міцність при меншій вазі.' },
          { label: 'Суцільна плита', outcomeText: 'Важча, але простіша у монтажі.' },
        ],
      } as any,
      {
        id: 'step_quiz',
        type: 'block_recognition_quiz',
        question: 'Чому дорівнює гіпотенуза при катетах 3 і 4?',
        options: [
          { text: '5', isCorrect: true },
          { text: '7', isCorrect: false },
        ],
        explanation: 'Оскільки 9 + 16 = 25, корінь дорівнює 5.',
      } as any,
    ],
    readerMarks: [
      {
        id: 'm1',
        lessonId: 'lesson_geo_1',
        stepId: 'step_theory',
        stepIndex: 1,
        kind: 'bookmark',
        createdAt: 1000,
        updatedAt: 1000,
      },
      {
        id: 'm2',
        lessonId: 'lesson_geo_1',
        stepId: 'step_theory',
        stepIndex: 1,
        kind: 'highlight',
        highlightText: 'Гіпотенуза — найдовша сторона.',
        createdAt: 1100,
        updatedAt: 1100,
      },
      {
        id: 'm3',
        lessonId: 'lesson_geo_1',
        stepId: 'step_theory',
        stepIndex: 1,
        kind: 'margin_note',
        noteText: 'Перевірити одиниці вимірювання',
        createdAt: 1200,
        updatedAt: 1200,
      },
    ],
    studentNotes: [
      {
        id: 'n1',
        text: 'Єгипетський трикутник: 3-4-5',
        noteType: 'rule',
        contextRef: { lessonId: 'lesson_geo_1' },
        createdAt: 1300,
        updatedAt: 1300,
      },
    ],
  };
}

describe('lessonBookExporter', () => {
  it('exports full lesson HTML with unrolled multi-layer windows, human-readable blueprint specs, and student notes', () => {
    const lesson = createSampleLesson();
    const html = buildLessonExportHtml(lesson, {
      includeStudentNotes: true,
      includeAnswerKeys: true,
    });

    expect(html).toContain('Прямокутний трикутник та вимірювання');
    expect(html).toContain('Майстер Артем');
    expect(html).toContain('c^2 = a^2 + b^2');

    // Blueprint keys resolved to Ukrainian labels instead of raw technical keys
    expect(html).not.toContain('widthCm');
    expect(html).not.toContain('triangle');
    expect(html).toContain('Ширина');
    expect(html).toContain('300 см');
    expect(html).toContain('Трикутний кронштейн');

    // Multi-layer widgets unrolled into separate boxes
    expect(html).toContain('export-layer-window--before');
    expect(html).toContain('export-layer-window--after');
    expect(html).toContain('Без формули');
    expect(html).toContain('Вимірювали приблизно');
    expect(html).toContain('З формулою');
    expect(html).toContain('Точний розрахунок');
    expect(html).toContain('Точка 1: Точка А');
    expect(html).toContain('Опора мосту');
    expect(html).toContain('Точка 2: Точка Б');
    expect(html).toContain('Детальніше про похибку');
    expect(html).toContain('Аргументи та докази');
    expect(html).toContain('Сталева ферма');
    expect(html).toContain('Суцільна плита');

    // Student notes & marks included
    expect(html).toContain('Гіпотенуза — найдовша сторона.');
    expect(html).toContain('Перевірити одиниці вимірювання');
    expect(html).toContain('Єгипетський трикутник: 3-4-5');
    expect(html).toContain('✓');
  });

  it('omits answer keys and student appendix when disabled', () => {
    const lesson = createSampleLesson();
    const html = buildLessonExportHtml(lesson, {
      includeStudentNotes: false,
      includeAnswerKeys: false,
    });
    const md = buildLessonExportMarkdown(lesson, {
      includeStudentNotes: false,
      includeAnswerKeys: false,
    });

    expect(html).toContain('Чому дорівнює гіпотенуза при катетах 3 і 4?');
    expect(html).not.toContain('Оскільки 9 + 16 = 25');
    expect(html).not.toContain('Єгипетський трикутник: 3-4-5');
    expect(html).not.toContain('✓');

    expect(md).toContain('Чому дорівнює гіпотенуза при катетах 3 і 4?');
    expect(md).not.toContain('Оскільки 9 + 16 = 25');
    expect(md).not.toContain('Єгипетський трикутник: 3-4-5');
    expect(md).not.toContain(' ✓');
  });

  it('exports a whole subject book with table of contents and all chapters in HTML and Markdown', () => {
    const lesson1 = createSampleLesson();
    const lesson2: ExportLessonEntry = {
      lessonId: 'lesson_geo_2',
      title: 'Площі фігур на площині',
      steps: [
        {
          id: 's2_1',
          type: 'block_anchor_fact',
          headline: 'Площа прямокутника',
          factText: 'Площа дорівнює добутку сусідніх сторін: $S = a \\cdot b$.',
        } as any,
      ],
    };

    const book: ExportBookInput = {
      bookTitle: 'Геометрія · Базовий курс',
      gradeLabel: '8 Клас',
      authorLabel: 'Редакція курсу',
      description: 'Повний збірник уроків і задач.',
      lessons: [lesson1, lesson2],
    };

    const bookHtml = buildBookExportHtml(book, {
      includeStudentNotes: true,
      includeAnswerKeys: true,
    });
    const bookMd = buildBookExportMarkdown(book, {
      includeStudentNotes: true,
      includeAnswerKeys: true,
    });

    expect(bookHtml).toContain('Зміст книги (2 тем)');
    expect(bookHtml).toContain('Розділ 1. Прямокутний трикутник та вимірювання');
    expect(bookHtml).toContain('Розділ 2. Площі фігур на площині');
    expect(bookHtml).toContain('Площа дорівнює добутку сусідніх сторін');

    expect(bookMd).toContain('# 📚 Геометрія · Базовий курс');
    expect(bookMd).toContain('## Зміст книги');
    expect(bookMd).toContain('## Розділ 1. Прямокутний трикутник та вимірювання');
    expect(bookMd).toContain('## Розділ 2. Площі фігур на площині');
  });
});

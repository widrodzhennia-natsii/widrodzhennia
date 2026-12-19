import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  convertJsonToYaml,
  extractAllJsonChunks,
  safeLoadAllJson,
} from '../../../services/yaml/yamlSyntaxSanitizer';
import { YamlCurriculumParser } from '../../../services/yamlCurriculumParser';
import {
  serializeLessonItemToYaml,
  serializeQueueLessonsToYaml,
} from '../importerQueueHelpers';
import { ImportQueuePanel } from '../ImportQueuePanel';
import type { ExtractedLessonItem } from '../../../core/ingestion/archive-extractor';

describe('Multi-JSON conversion, queue accumulation, and YAML export', () => {
  it('extracts multiple fenced JSON blocks and consecutive JSON lesson objects', () => {
    const multiFenced = [
      'Ось два уроки:',
      '```json',
      '{"id":"t1","title":"Тема 1","blocks":[{"type":"block_theory_rule","ruleSummary":"Правило 1"}]}',
      '```',
      '```json',
      '{"id":"t2","title":"Тема 2","blocks":[{"type":"block_theory_rule","ruleSummary":"Правило 2"}]}',
      '```',
    ].join('\n');

    expect(extractAllJsonChunks(multiFenced)).toHaveLength(2);
    const loaded = safeLoadAllJson(multiFenced);
    expect(loaded.error).toBeUndefined();
    expect(loaded.items).toHaveLength(2);

    const parsedBook = YamlCurriculumParser.parseBookLessonsYaml(multiFenced, 'multi.json');
    expect(parsedBook.lessons).toHaveLength(2);
    expect(parsedBook.lessons[0].title).toBe('Тема 1');
    expect(parsedBook.lessons[1].title).toBe('Тема 2');

    const conv = convertJsonToYaml(multiFenced);
    expect(conv.error).toBeUndefined();
    expect(conv.yaml).toContain('chapters:');
    expect(conv.yaml).toContain('Тема 1');
    expect(conv.yaml).toContain('Тема 2');
  });

  it('parses a raw JSON array of lesson objects as multiple lessons rather than blocks', () => {
    const jsonArray = JSON.stringify([
      {
        id: 'arr_1',
        title: 'Дроби. Основи',
        blocks: [{ type: 'block_theory_rule', ruleSummary: 'Чисельник і знаменник' }],
      },
      {
        id: 'arr_2',
        title: 'Порівняння дробів',
        blocks: [{ type: 'block_theory_rule', ruleSummary: 'Однакові знаменники' }],
      },
    ]);

    const parsed = YamlCurriculumParser.parseBookLessonsYaml(jsonArray, 'series.json');
    expect(parsed.lessons).toHaveLength(2);
    expect(parsed.lessons.map((l) => l.title)).toEqual(['Дроби. Основи', 'Порівняння дробів']);
  });

  it('handles consecutive bare JSON objects with braces inside string literals', () => {
    const raw = `{"id":"b1","title":"Множина {1, 2}","blocks":[{"type":"block_theory_rule","ruleSummary":"Елементи {a, b}"}]}\n{"id":"b2","title":"Підмножина","blocks":[{"type":"block_theory_rule","ruleSummary":"A ⊂ B"}]}`;
    const chunks = extractAllJsonChunks(raw);
    expect(chunks).toHaveLength(2);

    const parsed = YamlCurriculumParser.parseBookLessonsYaml(raw, 'concat.json');
    expect(parsed.lessons).toHaveLength(2);
    expect(parsed.lessons[0].title).toBe('Множина {1, 2}');
    expect(parsed.lessons[1].title).toBe('Підмножина');
  });

  it('serializes accumulated queue lessons into a single unified YAML book', () => {
    const items: ExtractedLessonItem[] = [
      {
        fileName: 'pasted_01.json',
        id: 'topic_1',
        title: 'Натуральні числа',
        fileType: 'lesson',
        sourceFormat: 'json',
        pipeline: [
          {
            id: 'r1',
            type: 'block_theory_rule',
            ruleSummary: '1, 2, 3, ...',
          } as any,
        ],
      },
      {
        fileName: 'pasted_02.yaml',
        id: 'topic_2',
        title: 'Додавання чисел',
        fileType: 'lesson',
        sourceFormat: 'yaml',
        pipeline: [
          {
            id: 'r2',
            type: 'block_theory_rule',
            ruleSummary: 'a + b = b + a',
          } as any,
        ],
      },
    ];

    const singleYaml = serializeLessonItemToYaml(items[0]);
    expect(singleYaml).toContain('id: topic_1');
    expect(singleYaml).toContain('Натуральні числа');

    const bookYaml = serializeQueueLessonsToYaml(items, 'Математика 5 клас');
    expect(bookYaml).toContain('title: Математика 5 клас');
    expect(bookYaml).toContain('chapters:');
    expect(bookYaml).toContain('topic_1');
    expect(bookYaml).toContain('topic_2');
  });

  it('renders JSON→YAML badge and YAML export actions in ImportQueuePanel', () => {
    const items: ExtractedLessonItem[] = [
      {
        fileName: 'topic_1.json',
        id: 'topic_1',
        title: 'Тема з JSON',
        fileType: 'lesson',
        sourceFormat: 'json',
        pipeline: [
          {
            id: 'q1',
            type: 'block_recognition_quiz',
            question: '2 + 2 = ?',
            options: [
              { text: '3', isCorrect: false },
              { text: '4', isCorrect: true },
            ],
          } as any,
        ],
      },
      {
        fileName: 'topic_2.yaml',
        id: 'topic_2',
        title: 'Тема з YAML',
        fileType: 'lesson',
        sourceFormat: 'yaml',
        pipeline: [
          {
            id: 'q2',
            type: 'block_recognition_quiz',
            question: '3 + 3 = ?',
            options: [
              { text: '5', isCorrect: false },
              { text: '6', isCorrect: true },
            ],
          } as any,
        ],
      },
    ];

    const html = renderToStaticMarkup(
      React.createElement(ImportQueuePanel, {
        fileQueue: items,
        currentGradeName: '5 клас',
        onDeduplicate: () => {},
        onUpdateFileType: () => {},
        onMoveUp: () => {},
        onMoveDown: () => {},
        onRemoveItem: () => {},
        onUpdateItemId: () => {},
        onExecuteImport: () => {},
        onDownloadItemYaml: () => {},
        onDownloadAllYaml: () => {},
        onClearQueue: () => {},
      })
    );

    expect(html).toContain('JSON→YAML');
    expect(html).toContain('Зберегти все (.yaml)');
    expect(html).toContain('.yaml');
  });
});

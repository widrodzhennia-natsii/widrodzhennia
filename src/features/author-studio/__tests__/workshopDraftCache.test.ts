import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AUTHOR_DRAFT_STORAGE_KEY,
  clearAuthorStudioDraft,
  clearImporterDraft,
  hasImporterWorkInProgress,
  IMPORTER_DRAFT_STORAGE_KEY,
  loadAuthorStudioDraft,
  loadImporterDraft,
  saveAuthorStudioDraft,
  saveImporterDraft,
} from '../../../core/storage/workshopDraftCache';
import type { ExtractedLessonItem } from '../../../core/ingestion/archive-extractor';

function createMemoryStorage(maxChars = Number.POSITIVE_INFINITY): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      if (value.length > maxChars) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      store.set(key, value);
    },
  };
}

describe('workshopDraftCache', () => {
  const originalLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;

  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = createMemoryStorage();
  });

  afterEach(() => {
    if (originalLocalStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = originalLocalStorage;
    }
  });

  it('saves, loads, and clears Author Studio lesson drafts with YAML and micro-anchors', () => {
    const saved = saveAuthorStudioDraft({
      gradeId: 'grade_5',
      subjectId: 'custom_ukrainian_1',
      chapterId: 'lesson_42',
      lessonId: 'lesson_42',
      lessonTitle: 'Чернетка про іменник',
      lessonDesc: 'Незавершений опис',
      lessonStage: 'Острів Слів',
      lessonEstimatedMinutes: 25,
      lessonTeacherHook: 'Чому це корисно',
      lessonFamilyMission: 'Домашнє спостереження',
      lessonMicroAnchors: [
        {
          id: 'anchor_1',
          title: 'Хто? Що?',
          estimatedSec: 15,
          associativeHook: 'Питання істот і неістот',
          explanation: 'Коротке правило',
        },
      ],
      draftBlocks: [{ type: 'block_dialogue', id: 'b1', speaker: 'Бот', text: 'Привіт' }],
      selectedBlockIdx: 0,
      editorMode: 'yaml',
      yamlCodeText: 'title: Чернетка про іменник\nblocks: []',
    });

    expect(saved).toBe(true);
    const loaded = loadAuthorStudioDraft();
    expect(loaded).not.toBeNull();
    expect(loaded?.chapterId).toBe('lesson_42');
    expect(loaded?.lessonTitle).toBe('Чернетка про іменник');
    expect(loaded?.editorMode).toBe('yaml');
    expect(loaded?.yamlCodeText).toContain('Чернетка про іменник');
    expect(loaded?.lessonMicroAnchors).toHaveLength(1);

    clearAuthorStudioDraft();
    expect(loadAuthorStudioDraft()).toBeNull();
    expect(globalThis.localStorage.getItem(AUTHOR_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('falls back to compact Author draft without yamlCodeText when quota is exceeded', () => {
    (globalThis as { localStorage?: Storage }).localStorage = createMemoryStorage(700);
    const hugeYaml = 'x'.repeat(2000);
    const ok = saveAuthorStudioDraft({
      gradeId: 'grade_5',
      subjectId: 'math',
      chapterId: 'ch1',
      lessonId: 'ch1',
      lessonTitle: 'Дроби',
      lessonDesc: 'Опис',
      lessonStage: '',
      lessonTeacherHook: '',
      lessonFamilyMission: '',
      lessonMicroAnchors: [],
      draftBlocks: [{ type: 'block_anchor_fact', id: 'b1', text: 'Факт' }],
      selectedBlockIdx: 0,
      editorMode: 'yaml',
      yamlCodeText: hugeYaml,
    });

    expect(ok).toBe(true);
    const loaded = loadAuthorStudioDraft();
    expect(loaded?.lessonTitle).toBe('Дроби');
    expect(loaded?.yamlCodeText).toBe('');
    expect(loaded?.draftBlocks).toHaveLength(1);
  });

  it('persists Importer queue, strips mediaBlob, and preserves pasted text + target destination', () => {
    const mockMediaItem: ExtractedLessonItem = {
      fileName: 'diagram.png',
      id: 'diagram_png',
      title: 'diagram.png',
      fileType: 'media',
      pipeline: [],
      mediaBlob: { size: 12 } as unknown as Blob,
      mediaMimeType: 'image/png',
    };
    const mockLessonItem: ExtractedLessonItem = {
      fileName: 'u1.yaml',
      id: 'u1',
      title: 'Урок 1',
      fileType: 'lesson',
      pipeline: [{ type: 'block_dialogue', id: 'd1', speaker: 'Гід', text: 'Старт' } as any],
      textContent: 'title: Урок 1',
    };

    const res = saveImporterDraft({
      activeTab: 'paste',
      selectedGrade: 'grade_6',
      selectedSubjectCategory: 'physics',
      bookTitle: 'Механіка в дії',
      authorLabel: 'Авторський курс вчителя',
      importMode: 'append',
      targetSubjectId: 'phys_6',
      targetChapterId: 'phys_ch2',
      fileQueue: [mockLessonItem, mockMediaItem],
      rawPasteText: '> Чернетка вставленого уроку',
    });

    expect(res.saved).toBe(true);
    expect(res.trimmed).toBe(false);

    const loaded = loadImporterDraft();
    expect(loaded).not.toBeNull();
    expect(hasImporterWorkInProgress(loaded)).toBe(true);
    expect(loaded?.selectedGrade).toBe('grade_6');
    expect(loaded?.targetSubjectId).toBe('phys_6');
    expect(loaded?.targetChapterId).toBe('phys_ch2');
    expect(loaded?.rawPasteText).toBe('> Чернетка вставленого уроку');
    expect(loaded?.fileQueue).toHaveLength(2);
    expect((loaded?.fileQueue[1] as ExtractedLessonItem).mediaBlob).toBeUndefined();

    clearImporterDraft();
    expect(loadImporterDraft()).toBeNull();
    expect(globalThis.localStorage.getItem(IMPORTER_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('trims redundant textContent in Importer draft when storage quota is tight', () => {
    (globalThis as { localStorage?: Storage }).localStorage = createMemoryStorage(900);
    const largeLesson: ExtractedLessonItem = {
      fileName: 'big.yaml',
      id: 'big',
      title: 'Великий урок',
      fileType: 'lesson',
      pipeline: [{ type: 'block_anchor_fact', id: 'f1', text: 'Теза' } as any],
      textContent: 'y'.repeat(1500),
    };
    const devItem: ExtractedLessonItem = {
      fileName: 'dev.yaml',
      id: 'dev_1',
      title: 'Пакет дикції',
      fileType: 'developmental_pack',
      pipeline: [],
      textContent: 'packType: developmental',
    };

    const res = saveImporterDraft({
      activeTab: 'upload',
      selectedGrade: 'grade_5',
      selectedSubjectCategory: 'ukrainian',
      bookTitle: 'Курс',
      authorLabel: 'Авторський курс вчителя',
      importMode: 'create_new_book',
      targetSubjectId: '',
      targetChapterId: '',
      fileQueue: [largeLesson, devItem],
      rawPasteText: 'Чернетка тексту',
    });

    expect(res.saved).toBe(true);
    expect(res.trimmed).toBe(true);

    const loaded = loadImporterDraft();
    expect(loaded?.fileQueue).toHaveLength(2);
    expect(loaded?.fileQueue[0].textContent).toBeUndefined();
    expect(loaded?.fileQueue[0].pipeline).toHaveLength(1);
    expect(loaded?.fileQueue[1].textContent).toBe('packType: developmental');
    expect(loaded?.rawPasteText).toBe('Чернетка тексту');
  });

  it('reports hasImporterWorkInProgress accurately', () => {
    expect(hasImporterWorkInProgress(null)).toBe(false);
    expect(hasImporterWorkInProgress({ fileQueue: [], rawPasteText: '   \n ' })).toBe(false);
    expect(hasImporterWorkInProgress({ fileQueue: [], rawPasteText: '> Факт' })).toBe(true);
  });
});

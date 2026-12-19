import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getStoredCustomVolumes,
  getSubjectOverlays,
  invalidateCustomStorageCache,
  registerCustomVolumeRecord,
} from '../customStorageRepository';
import { commitImportedQueue } from '../../../features/importer/zipCurriculumCommitter';
import { ContentLoaderService } from '../../contentLoaderService';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
  };
}

const sampleBlock = (id: string, text: string) => ({
  id,
  type: 'block_theory_rule' as const,
  title: text,
  ruleSummary: text,
});

describe('lesson import into books & duplicate prevention', () => {
  const mem = createMemoryStorage();

  beforeEach(() => {
    mem.clear();
    vi.stubGlobal('localStorage', mem);
    invalidateCustomStorageCache();
  });

  it('appends new lesson into an existing custom book and updates its mapSchema immediately', () => {
    const first = registerCustomVolumeRecord(
      {
        gradeId: 'grade_5',
        subjectCategory: 'math',
        bookTitle: 'Моя книга з математики',
        authorLabel: 'Вчитель',
        mode: 'create_new_book',
        quest: {
          id: 'ch_1',
          title: 'Урок 1. Дроби',
          description: 'Перший урок',
          pipeline: [sampleBlock('b1', 'Теорія дробів')],
        },
        mapSchema: {
          mapTitle: 'Мапа',
          nodes: [{ id: 'ch_1', label: 'Урок 1', x: 100, y: 100 }],
        } as any,
      },
      {
        getSubjectById: () => undefined,
        getPipelineForChapter: () => null,
      }
    );

    const second = registerCustomVolumeRecord(
      {
        gradeId: 'grade_5',
        subjectCategory: 'math',
        bookTitle: 'Моя книга з математики',
        mode: 'append',
        targetSubjectId: first.volumeId,
        quest: {
          id: 'ch_2',
          title: 'Урок 2. Відсотки',
          description: 'Другий урок',
          pipeline: [sampleBlock('b2', 'Теорія відсотків')],
        },
      },
      {
        getSubjectById: () => undefined,
        getPipelineForChapter: () => null,
      }
    );

    expect(second.volumeId).toBe(first.volumeId);
    const volumes = getStoredCustomVolumes();
    expect(volumes).toHaveLength(1);
    expect(volumes[0].chapters.map((c) => c.id)).toEqual(['ch_1', 'ch_2']);
    // mapSchema must now include BOTH lessons so the newly imported lesson is visible on the map
    expect(volumes[0].mapSchema?.nodes.length).toBe(2);
  });

  it('reuses existing custom book by same grade & title in append mode instead of creating a duplicate book', () => {
    const created = registerCustomVolumeRecord(
      {
        gradeId: 'grade_6',
        subjectCategory: 'physics',
        bookTitle: 'Фізика 6 (Автор)',
        mode: 'create_new_book',
        quest: {
          id: 'p_1',
          title: 'Урок 1. Сила',
          description: 'Опис',
          pipeline: [sampleBlock('bp1', 'Сила')],
        },
      },
      {
        getSubjectById: () => undefined,
        getPipelineForChapter: () => null,
      }
    );

    const appended = registerCustomVolumeRecord(
      {
        gradeId: 'grade_6',
        subjectCategory: 'physics',
        bookTitle: '  фізика 6 (автор)  ',
        mode: 'append',
        targetSubjectId: 'stale_deleted_id',
        quest: {
          id: 'p_2',
          title: 'Урок 2. Тиск',
          description: 'Опис 2',
          pipeline: [sampleBlock('bp2', 'Тиск')],
        },
      },
      {
        getSubjectById: () => undefined,
        getPipelineForChapter: () => null,
      }
    );

    expect(appended.volumeId).toBe(created.volumeId);
    expect(getStoredCustomVolumes()).toHaveLength(1);
    expect(getStoredCustomVolumes()[0].chapters).toHaveLength(2);
  });

  it('updates an existing chapter instead of duplicating when re-imported with same auto-generated-style ID/title', () => {
    const first = registerCustomVolumeRecord(
      {
        gradeId: 'grade_5',
        subjectCategory: 'history',
        bookTitle: 'Історія 5',
        mode: 'create_new_book',
        quest: {
          id: 'lesson_1730000000001_1',
          title: 'Урок 1. Княжа доба',
          description: 'Стара версія',
          pipeline: [sampleBlock('h1', 'Старий текст')],
        },
      },
      {
        getSubjectById: () => undefined,
        getPipelineForChapter: () => null,
      }
    );

    const reimported = registerCustomVolumeRecord(
      {
        gradeId: 'grade_5',
        subjectCategory: 'history',
        bookTitle: 'Історія 5',
        mode: 'append',
        targetSubjectId: first.volumeId,
        quest: {
          id: 'lesson_1739999999999_1',
          title: '  Урок 1. Княжа доба ',
          description: 'Нова версія',
          pipeline: [sampleBlock('h2', 'Оновлений текст')],
        },
      },
      {
        getSubjectById: () => undefined,
        getPipelineForChapter: () => null,
      }
    );

    expect(reimported.questId).toBe('lesson_1730000000001_1');
    const vol = getStoredCustomVolumes()[0];
    expect(vol.chapters).toHaveLength(1);
    expect(vol.chapters[0].description).toBe('Нова версія');
    expect((vol.pipelines['lesson_1730000000001_1'][0] as any).title).toBe('Оновлений текст');
  });

  it('clears stale overlay mapSchema when appending a new lesson to a bundled subject and ignores wrong-grade match', () => {
    const bundledG5Math = {
      id: 'grade_5_math',
      subjectCategory: 'math',
      gradeId: 'grade_5',
      name: 'Математика 5',
      description: '',
      iconName: 'Calculator',
      isAvailable: true,
      isCustom: false,
      chapters: [{ id: 'base_1', title: 'Базовий урок', description: '', lesson: {} as any }],
    };

    const res = registerCustomVolumeRecord(
      {
        gradeId: 'grade_5',
        subjectCategory: 'math',
        bookTitle: 'Математика 5',
        mode: 'append',
        targetSubjectId: 'grade_5_math',
        quest: {
          id: 'extra_1',
          title: 'Додатковий урок',
          description: 'Нова тема',
          pipeline: [sampleBlock('e1', 'Додаток')],
        },
      },
      {
        getSubjectById: (id, g) => (id === 'grade_5_math' && g === 'grade_5' ? bundledG5Math : undefined),
        getPipelineForChapter: () => null,
      }
    );

    expect(res.volumeId).toBe('grade_5_math');
    const ov = getSubjectOverlays()['grade_5::math'];
    expect(ov.appendedChapters.map((c) => c.id)).toEqual(['extra_1']);
    expect(ov.mapSchema).toBeUndefined();

    // Cross-grade mismatch with category shorthand must NOT write into grade_5_math when grade is grade_8
    const mismatchRes = registerCustomVolumeRecord(
      {
        gradeId: 'grade_8',
        subjectCategory: 'math',
        bookTitle: 'Математика 8 (Нова)',
        mode: 'append',
        targetSubjectId: 'math',
        quest: {
          id: 'g8_1',
          title: 'Квадратні корені',
          description: '',
          pipeline: [sampleBlock('g8b', 'Корені')],
        },
      },
      {
        // Simulates old fallback lookup returning grade_5_math for shorthand "math"
        getSubjectById: () => bundledG5Math,
        getPipelineForChapter: () => null,
      }
    );

    expect(mismatchRes.volumeId).not.toBe('grade_5_math');
    expect(getSubjectOverlays()['grade_5::math'].appendedChapters.map((c) => c.id)).toEqual(['extra_1']);
  });

  it('deduplicates repeated lesson items within a single commitImportedQueue batch', async () => {
    const result = await commitImportedQueue({
      itemsToProcess: [
        {
          fileName: 'l1.yaml',
          id: 'dup_lesson_1',
          title: 'Урок 1',
          fileType: 'lesson',
          pipeline: [sampleBlock('b1', 'Блок 1')] as any,
        },
        {
          fileName: 'l1_copy.yaml',
          id: 'dup_lesson_1',
          title: 'Урок 1',
          fileType: 'lesson',
          pipeline: [sampleBlock('b1', 'Блок 1')] as any,
        },
        {
          fileName: 'l2.yaml',
          id: 'unique_lesson_2',
          title: 'Урок 2',
          fileType: 'lesson',
          pipeline: [sampleBlock('b2', 'Блок 2')] as any,
        },
      ],
      selectedGrade: 'grade_5',
      selectedSubjectCategory: 'math',
      bookTitle: 'Пакет без дублів',
      authorLabel: 'Тест',
      importMode: 'create_new_book',
      targetSubjectId: '',
      targetChapterId: '',
    });

    expect(result.lessonCount).toBe(2);
    const vol = ContentLoaderService.getStoredCustomVolumes().find((v) => v.id === result.volumeId);
    expect(vol?.chapters.map((c) => c.id)).toEqual(['dup_lesson_1', 'unique_lesson_2']);
  });
});

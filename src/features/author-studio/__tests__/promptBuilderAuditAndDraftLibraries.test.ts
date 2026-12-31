import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AUTHOR_DRAFT_LIBRARY_KEY,
  PROMPT_DRAFT_LIBRARY_KEY,
  deleteAuthorSavedDraft,
  deletePromptSavedDraft,
  listAuthorSavedDrafts,
  listPromptSavedDrafts,
  renameAuthorSavedDraft,
  upsertAuthorSavedDraft,
  upsertPromptSavedDraft,
} from '../../../core/storage/draftLibraryStore';
import { ProgressBar } from '../../../components/layout/ProgressBar';
import { PromptCombinatorialPalette } from '../../importer/PromptCombinatorialPalette';
import { PromptContextSelectors } from '../../importer/PromptContextSelectors';
import { TieredPromptBuilder } from '../../importer/TieredPromptBuilder';
import {
  PROMPT_PRESETS,
  PromptComposeOptions,
  composeTieredPrompt,
} from '../presets/promptSpecComposer';

const baseOptions: PromptComposeOptions = {
  promptScope: 'lesson',
  outputPipelineStage: 'standard',
  gradeBand: '5-6',
  exactGrade: 6,
  curriculumProfile: 'stem',
  subject: 'math',
  outputFormat: 'json',
  selectedEngineIds: [],
  engineSelectionMode: 'manual',
  includeVarsAndProfiles: false,
  includeAntiGuessing: false,
  includePedagogicalBridge: true,
  developmentalMode: 'none',
  includeFewShot: false,
};

function createMemoryStorage(): Storage {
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
      store.set(key, String(value));
    },
  };
}

describe('Prompt builder audit fixes, wellbeing modes, ProgressBar & separate draft libraries', () => {
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('keeps Author Studio editor drafts and Prompt Builder drafts strictly isolated', () => {
    expect(AUTHOR_DRAFT_LIBRARY_KEY).not.toBe(PROMPT_DRAFT_LIBRARY_KEY);

    const edRes = upsertAuthorSavedDraft({
      title: 'Урок: Світло і тінь',
      kind: 'lesson',
      subjectLabel: 'Образотворче мистецтво',
      snapshot: {
        gradeId: 'grade-05',
        subjectId: 'art',
        chapterId: 'ch-1',
        lessonId: 'l-1',
        lessonTitle: 'Світло і тінь',
        lessonDesc: 'Опис',
        lessonStage: 'base',
        lessonEstimatedMinutes: 20,
        lessonTeacherHook: '',
        lessonFamilyMission: '',
        lessonMicroAnchors: [],
        draftBlocks: [{ id: 'b1', type: 'block_anchor_fact', headline: 'Факт', contentSummary: 'Текст' }],
        selectedBlockIdx: 0,
        editorMode: 'form',
        yamlCodeText: '',
      },
    });
    expect(edRes.saved).toBe(true);

    const prRes = upsertPromptSavedDraft({
      title: 'Промт: Дроби 6 клас',
      gradeLabel: '6 клас',
      subjectLabel: 'Математика',
      activePresetId: 'basic_no_engines',
      editedPromptText: null,
      options: baseOptions,
    });
    expect(prRes.saved).toBe(true);

    expect(listAuthorSavedDrafts()).toHaveLength(1);
    expect(listPromptSavedDrafts()).toHaveLength(1);

    renameAuthorSavedDraft(edRes.entry.id, 'Урок: Світло і тінь (v2)');
    expect(listAuthorSavedDrafts()[0].title).toBe('Урок: Світло і тінь (v2)');
    expect(listPromptSavedDrafts()[0].title).toBe('Промт: Дроби 6 клас');

    deleteAuthorSavedDraft(edRes.entry.id);
    expect(listAuthorSavedDrafts()).toHaveLength(0);
    expect(listPromptSavedDrafts()).toHaveLength(1);

    deletePromptSavedDraft(prRes.entry.id);
    expect(listPromptSavedDrafts()).toHaveLength(0);
  });

  it('applies exactGrade (1-12) and curriculumProfile in composed prompt output', () => {
    const res = composeTieredPrompt(baseOptions);
    expect(res.promptText).toContain('6 клас');
    expect(res.promptText).toContain('"gradeId":"grade-06"');
    expect(res.promptText).toContain('Профіль навчання');
  });

  it('supports all three wellbeing pause modes cleanly', () => {
    const inScenario = composeTieredPrompt({
      ...baseOptions,
      wellbeingMode: 'in_scenario',
    });
    expect(inScenario.promptText).toContain('- block_somatic_pause:');

    const tagged = composeTieredPrompt({
      ...baseOptions,
      wellbeingMode: 'tagged_companion',
      emitCompanionDevPack: true,
    });
    expect(tagged.promptText).toContain('лише тег `block_somatic_pause`');
    expect(tagged.promptText).toContain('COMPANION-WELLBEING-PACK');

    const systemAuto = composeTieredPrompt({
      ...baseOptions,
      wellbeingMode: 'system_auto',
    });
    expect(systemAuto.promptText).not.toContain('- block_somatic_pause:');
    expect(systemAuto.promptText).toContain('Паузи: НЕ додавай (авто)');
  });

  it('resets optional full_book_stream modules when switching to basic_no_engines', () => {
    const fullBook = PROMPT_PRESETS.find((p) => p.id === 'full_book_stream')!;
    const basic = PROMPT_PRESETS.find((p) => p.id === 'basic_no_engines')!;
    const afterFull = fullBook.apply(baseOptions);
    expect(afterFull.includePlatformConceptIntro).toBe(true);
    expect(afterFull.includeDetailedPsychology).toBe(true);
    expect(afterFull.includeOutputSequenceGuide).toBe(true);

    const afterBasic = basic.apply(afterFull);
    expect(afterBasic.includePlatformConceptIntro).toBe(false);
    expect(afterBasic.includeDetailedPsychology).toBe(false);
    expect(afterBasic.includeOutputSequenceGuide).toBe(false);
    expect(afterBasic.includeCourseBlueprintSection).toBe(false);
    expect(afterBasic.includeVisualTaxonomyGuide).toBe(false);
    expect(afterBasic.includeCastProfile).toBe(false);
    expect(afterBasic.includeRelicsModule).toBe(false);
    expect(afterBasic.includeMinigameBible).toBe(false);
  });

  it('renders deferred amber marker, aria-current, and full-step drawer toggle in ProgressBar', () => {
    const steps = Array.from({ length: 15 }, (_, idx) => ({
      id: `b_${idx + 1}`,
      title: `Крок ${idx + 1}`,
    }));
    const html = renderToStaticMarkup(
      React.createElement(ProgressBar, {
        currentStep: 2,
        totalSteps: 15,
        chapterTitle: 'Тестовий урок',
        steps,
        completedBlockIds: ['b_1'],
        deferredBlockIds: ['b_2'],
        onSelectStep: () => undefined,
      })
    );
    expect(html).toContain('⏳');
    expect(html).toContain('aria-current="step"');
    expect(html).toContain('Показати всі кроки уроку (15)');
    expect(html).toContain('<svg');
  });

  it('renders combinable multi-select learning profiles, 6 human-logical sections, ambients, and merge/replace mode toggle', () => {
    const selectorsHtml = renderToStaticMarkup(
      React.createElement(PromptContextSelectors, {
        options: {
          ...baseOptions,
          promptScope: 'book',
          curriculumProfiles: ['standard', 'stem'],
        },
        onUpdateOptions: () => undefined,
      })
    );
    expect(selectorsHtml).toContain('Профілі навчання (можна комбінувати декілька):');
    expect(selectorsHtml).toContain('type="checkbox"');
    expect(selectorsHtml).toContain('Обрано: 2');

    const paletteHtml = renderToStaticMarkup(
      React.createElement(PromptCombinatorialPalette, {
        options: {
          ...baseOptions,
          promptScope: 'book',
          preferredAmbientPresetIds: ['rain'],
        },
        onUpdateOptions: () => undefined,
      })
    );
    expect(paletteHtml).toContain('1. Філософія, концепція і психологія');
    expect(paletteHtml).toContain('2. Форматування, сценарій і обгортання (для плеєра)');
    expect(paletteHtml).toContain('3. Рушії, симулятори та інтерактивні схеми');
    expect(paletteHtml).toContain('4. Ілюстративність і візуальні асети');
    expect(paletteHtml).toContain('5. Ключі й інтеграція мініігор');
    expect(paletteHtml).toContain('6. Додаткові опції, пам’ятки та звукові ембієнти предмета');
    expect(paletteHtml).toContain('Тихий дощ');
    expect(paletteHtml).toContain('Океан');

    const builderHtml = renderToStaticMarkup(
      React.createElement(TieredPromptBuilder, {
        initialGradeId: 'grade-06',
        initialSubjectCategory: 'physics',
        initialPromptScope: 'book',
        defaultExpanded: true,
      })
    );
    expect(builderHtml).toContain('➕ Доповнювати поточний набір');
    expect(builderHtml).toContain('↻ Замінити повним шаблоном');
  });

  it('does not leak editor book/lesson titles into the prompt builder panel or draft title suggestion, sanitizes stale saved meta, and renders Copy beside preview', () => {
    const freshHtml = renderToStaticMarkup(
      React.createElement(TieredPromptBuilder, {
        initialGradeId: 'grade-05',
        initialSubjectCategory: 'art',
        initialBookTitle: 'Образотворче мистецтво',
        initialLessonTitle: 'Коло Іттена, лінійна перспектива та світлотінь',
        hideDestinationMetaFields: true,
        defaultExpanded: true,
      })
    );
    expect(freshHtml).not.toContain('Книга: «Образотворче мистецтво»');
    expect(freshHtml).not.toContain('Коло Іттена, лінійна перспектива та світлотінь');
    expect(freshHtml).toContain('Копіювати промт');
    expect((freshHtml.match(/Копіювати/g) || []).length).toBeGreaterThanOrEqual(3);

    // Simulate stale localStorage draft pairing Ukrainian subject with leftover Art editor book/lesson
    localStorage.setItem(
      'nush_prompt_builder_draft_v1',
      JSON.stringify({
        version: 1,
        updatedAt: Date.now(),
        value: {
          options: {
            ...baseOptions,
            subject: 'ukrainian',
            bookTitle: 'Образотворче мистецтво',
            lessonTitle: 'Коло Іттена, лінійна перспектива та світлотінь',
          },
          activePresetId: 'custom',
          isExpanded: true,
          showPreview: true,
          editedPromptText: null,
        },
      })
    );

    const restoredHtml = renderToStaticMarkup(
      React.createElement(TieredPromptBuilder, {
        initialGradeId: 'grade-05',
        initialSubjectCategory: 'art',
        initialBookTitle: 'Образотворче мистецтво',
        initialLessonTitle: 'Коло Іттена, лінійна перспектива та світлотінь',
        hideDestinationMetaFields: true,
        defaultExpanded: true,
      })
    );
    expect(restoredHtml).toContain('Українська мова');
    expect(restoredHtml).not.toContain('Книга: «Образотворче мистецтво»');
    expect(restoredHtml).not.toContain('Коло Іттена, лінійна перспектива та світлотінь');
  });
});

import { describe, expect, it } from 'vitest';
import { buildMicroFeedDeck } from '../microFeedDeckBuilder';
import {
  BUILTIN_MICRO_FEED_PRESETS,
  inferMicroFrameCategory,
} from '../microFeedPresets';
import { useMicroFeedStore } from '../../state/useMicroFeedStore';
import {
  extractStressIndicesFromText,
  microPackItemToFrame,
  packToDictionaryEntries,
  parseMicroPackText,
  serializeMicroPackToCsv,
} from '../../ingestion/microPackParser';
import { dictionaryEntriesToMicroFrames } from '../dictionaryService';
import {
  buildBatchMicroCardTimeline,
  buildMicroCardExportTimeline,
  evaluateBatchTimelineAt,
  resolveExportDimensions,
} from '../../export/microCardCanvasRenderer';
import { MicroFrame } from '../../contracts/microFeed.contract';

describe('Micro-Feed Workshop 2.0: FSRS self-recall, presets, vocabulary packs & batch export', () => {
  it('hides fsrs_due feynmanNote upfront and puts it in interaction.revealText instead of leaking in bodyText', async () => {
    const dueCard = {
      id: 'srs_secret_test',
      termId: 'term_rect_area',
      termTitle: 'Площа прямокутника',
      feynmanNote: 'Секретна підказка: множимо довжину на ширину (S = a * b).',
      gradeId: 'grade_5',
      subjectId: 'grade_5_math',
      nextReviewAt: Date.now() - 5000,
      intervalDays: 1,
      repetitions: 1,
      checklistDoneCount: 0,
      state: 'review' as const,
      lastReviewedAt: Date.now() - 86400000,
    };

    const deck = await buildMicroFeedDeck(
      {
        targetGradeIds: ['grade_5'],
        focusMode: 'fsrs_review',
        count: 3,
        preferSystemicChains: false,
        includeSeedsFallback: false,
        nowMs: Date.now(),
      },
      {
        loadGradeContent: async () => {},
        getGrades: () => [],
        getPipelineForChapter: () => [],
        getSrsCards: async () => [dueCard],
        getConceptMastery: async () => [],
        getMisconceptions: async () => [],
        getMicroProgress: async () => [],
        getMicroCardPacks: async () => [],
        getCompletedQuestIds: () => [],
      }
    );

    expect(deck.length).toBe(1);
    const frame = deck[0];
    expect(frame.origin).toBe('fsrs_due');
    expect(frame.associativeHook).not.toContain('Секретна підказка');
    expect(frame.bodyText).toBe('');
    expect(frame.interaction.kind).toBe('self_recall');
    if (frame.interaction.kind === 'self_recall') {
      expect(frame.interaction.revealText).toContain('Секретна підказка');
      expect(frame.interaction.actionLabel).toBe('Перевірити свою нотатку');
    }
  });

  it('supports independent mode presets, custom preset creation/deletion, and category filtering', async () => {
    const store = useMicroFeedStore.getState();
    const vocabPreset = BUILTIN_MICRO_FEED_PRESETS.find((p) => p.id === 'preset_vocab_sprint')!;
    expect(vocabPreset).toBeDefined();

    store.applyPreset(vocabPreset.id);
    const state = useMicroFeedStore.getState();
    expect(state.activePresetId).toBe(vocabPreset.id);
    expect(state.selectedCategories).toContain('foreign_vocab');
    expect(state.cardsPerLaunchSession).toBe(vocabPreset.config.cardsPerLaunchSession);

    store.setExportResolutionScale('hd');
    expect(useMicroFeedStore.getState().exportResolutionScale).toBe('hd');

    const created = store.saveCurrentAsPreset('Мій тест-пресет');
    expect(created.name).toBe('Мій тест-пресет');
    expect(useMicroFeedStore.getState().customPresets.some((p) => p.id === created.id)).toBe(true);

    store.deleteCustomPreset(created.id);
    expect(useMicroFeedStore.getState().customPresets.some((p) => p.id === created.id)).toBe(false);

    // Promo studio preset applies HD export & disables pace timer cleanly without breaking other presets
    const promoPreset = BUILTIN_MICRO_FEED_PRESETS.find((p) => p.id === 'preset_promo_studio');
    expect(promoPreset).toBeDefined();
    store.applyPreset('preset_promo_studio');
    expect(useMicroFeedStore.getState().exportResolutionScale).toBe('hd');
    expect(useMicroFeedStore.getState().showPaceTimer).toBe(false);

    store.applyPreset('preset_vocab_sprint');
    expect(useMicroFeedStore.getState().exportResolutionScale).toBe('standard');
  });

  it('parses CSV/YAML packs with auto-distractors, filters by category, and builds dictionary frames', async () => {
    const csvText = [
      'слово;значення;приклад;наголос;категорія;мова',
      'resilient;стійкий, витривалий;She is resilient under pressure.;/rɪˈzɪliənt/;foreign_vocab;en',
      'vivid;яскравий, живий;A vivid memory of summer.;/ˈvɪvɪd/;foreign_vocab;en',
    ].join('\n');

    const { pack } = parseMicroPackText(csvText, {
      title: 'Англійські слова B1',
      category: 'foreign_vocab',
      langCode: 'en',
    });

    expect(pack.items.length).toBe(2);
    expect(pack.items[0].vocabulary?.word).toBe('resilient');
    expect(pack.items[0].vocabulary?.langCode).toBe('en');

    // Also test YAML pack with choice_meaning auto-distractors
    const yamlPackText = `
title: Українська лексика
category: uk_vocab
langCode: uk
items:
  - word: філігранний
    meaning: виконаний надзвичайно тонко і майстерно
    practiceMode: choice_meaning
  - word: лаконічний
    meaning: стислий і чіткий у висловленні думок
    practiceMode: choice_meaning
  - word: автентичний
    meaning: справжній, непідробний
    practiceMode: choice_meaning
`;
    const parsedYaml = parseMicroPackText(yamlPackText);
    expect(parsedYaml.pack.items[0].vocabulary?.choiceOptions?.length).toBeGreaterThanOrEqual(2);

    const csvOut = serializeMicroPackToCsv(parsedYaml.pack);
    expect(csvOut).toContain('філігранний');

    const frame = microPackItemToFrame(parsedYaml.pack, parsedYaml.pack.items[0], 0);
    expect(frame.kind).toBe('vocabulary_card');
    expect(inferMicroFrameCategory(frame)).toBe('uk_vocab');

    // Deck filters by categoryFilter cleanly
    const filteredDeck = await buildMicroFeedDeck(
      {
        targetGradeIds: ['grade_5'],
        categoryFilter: ['foreign_vocab'],
        focusMode: 'balanced',
        count: 5,
        preferSystemicChains: false,
        includeSeedsFallback: false,
        customPacks: [pack, parsedYaml.pack],
      },
      {
        loadGradeContent: async () => {},
        getGrades: () => [],
        getPipelineForChapter: () => [],
        getSrsCards: async () => [],
        getConceptMastery: async () => [],
        getMisconceptions: async () => [],
        getMicroProgress: async () => [],
        getMicroCardPacks: async () => [],
        getCompletedQuestIds: () => [],
      }
    );
    expect(filteredDeck.length).toBe(2);
    expect(filteredDeck.every((f) => f.category === 'foreign_vocab')).toBe(true);

    // Dictionary entries mapping
    const dictEntries = packToDictionaryEntries(parsedYaml.pack, 'explanatory');
    expect(dictEntries.length).toBe(3);
    expect(dictEntries[0].normalizedWord).toBe('філігранний');

    const dictFrames = dictionaryEntriesToMicroFrames(dictEntries, 'choice_meaning');
    expect(dictFrames.length).toBe(3);
    expect(dictFrames[0].origin).toBe('dictionary_entry');
    expect(dictFrames[0].interaction.kind).toBe('vocabulary_card');

    // Orthographic stress extraction & touch_micro stress_tap connector
    expect(extractStressIndicesFromText('виразний', 'вирАзний')).toEqual([3]);
    expect(extractStressIndicesFromText('чита́ння')).toEqual([3]);
    const orthoPack = parseMicroPackText(
      [
        'слово;значення;приклад;наголос',
        'виразний;чіткий і яскравий;Виразне мовлення.;вирАзний',
      ].join('\n'),
      { title: 'Орфоепія', category: 'uk_vocab', langCode: 'uk' }
    ).pack;
    const orthoEntries = packToDictionaryEntries(orthoPack, 'orthographic', {
      sourceName: 'Словник UA',
      licenseId: 'CC-BY-4.0',
    });
    expect(orthoEntries[0].stressIndices).toEqual([3]);
    expect(orthoEntries[0].licenseMeta?.licenseId).toBe('CC-BY-4.0');

    const stressTouchFrames = dictionaryEntriesToMicroFrames(orthoEntries, 'flip_reveal', {
      preferStressTap: true,
    });
    expect(stressTouchFrames[0].interaction.kind).toBe('touch_micro');
    if (stressTouchFrames[0].interaction.kind === 'touch_micro') {
      expect(stressTouchFrames[0].interaction.mode).toBe('stress_tap');
      expect(stressTouchFrames[0].interaction.stressWord?.stressCharIndex).toBe(3);
    }
  });

  it('supports compact/standard/hd export dimensions, recorded action replay timelines, and combined batch timelines', () => {
    const compact9x16 = resolveExportDimensions('9:16', 'compact');
    const standard9x16 = resolveExportDimensions('9:16', 'standard');
    const hd9x16 = resolveExportDimensions('9:16', 'hd');

    expect(compact9x16.width).toBeLessThan(standard9x16.width);
    expect(hd9x16.width).toBeGreaterThan(standard9x16.width);
    expect(compact9x16.width % 2).toBe(0);
    expect(hd9x16.height % 2).toBe(0);

    const vocabFrame: MicroFrame = {
      id: 'vocab_export_test',
      kind: 'vocabulary_card',
      origin: 'vocabulary_pack',
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'pack_en',
      subjectTitle: 'Англійська',
      chapterId: 'pack_en',
      chapterIndex: 0,
      chapterTitle: 'Слова',
      estimatedSec: 15,
      headline: 'resilient',
      associativeHook: 'стійкий',
      bodyText: 'She is resilient.',
      category: 'foreign_vocab',
      interaction: {
        kind: 'vocabulary_card',
        vocabulary: {
          word: 'resilient',
          langCode: 'en',
          transcriptionOrStress: '/rɪˈzɪliənt/',
          meaning: 'стійкий, витривалий',
          practiceMode: 'choice_meaning',
        },
      },
    };

    // Recorded actions build step-by-step replay segments
    const recordedTimeline = buildMicroCardExportTimeline(vocabFrame, [
      { offsetMs: 600, actionType: 'vocab_choice', label: 'Обрано: стійкий, витривалий', passed: true },
      { offsetMs: 1400, actionType: 'fsrs_rate', label: 'Оцінка FSRS: 4', value: 4, passed: true },
    ]);
    expect(recordedTimeline.recordedActionCount).toBe(2);
    expect(recordedTimeline.segments.length).toBe(3); // initial prompt + 2 recorded actions

    // Combined multi-card batch timeline
    const batch = buildBatchMicroCardTimeline([
      { frame: vocabFrame },
      {
        frame: vocabFrame,
        recordedActions: [{ offsetMs: 400, actionType: 'vocab_flip', label: 'Картку перевернуто', passed: true }],
      },
    ]);
    expect(batch.frameCount).toBe(2);
    expect(batch.totalDurationMs).toBe(batch.slots[1].endMs);

    const atSecondCard = evaluateBatchTimelineAt(batch, batch.slots[1].startMs + 200);
    expect(atSecondCard.slot.index).toBe(1);
    expect(atSecondCard.state.activeSegment.index).toBe(0);
  });
});

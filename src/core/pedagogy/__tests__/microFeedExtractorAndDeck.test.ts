import { describe, expect, it } from 'vitest';
import { Chapter, SubjectConfig } from '../../../curriculum/types';
import { StoryBlock } from '../../contracts/campaign.contract';
import {
  assignChainOrdering,
  extractMicroFramesFromChapter,
} from '../microFeedExtractor';
import { buildMicroFeedDeck } from '../microFeedDeckBuilder';
import { getInterdisciplinarySeedsForGrade } from '../microFeedSeedPool';

function makeMockChapter(overrides?: Partial<Chapter>): Chapter {
  return {
    id: 'uk_prefixes_5',
    title: 'Префікси з-, с-',
    description: 'Правопис префіксів перед приголосними',
    teacherHook: 'Як кафе «Птах» допомагає не помилятись у префіксах?',
    lesson: {} as any,
    ...overrides,
  };
}

function makeSamplePipeline(): StoryBlock[] {
  return [
    {
      id: 'b_check',
      type: 'block_recognition_quiz',
      conceptId: 'uk.prefixes_zs',
      question: 'Скільки слів на префікс С- у фразі (макс. {{n}})?',
      vars: { n: 'randInt(3, 6)' },
      options: [
        { text: 'Усі {{n}} слів перед К, П, Т, Ф, Х', isCorrect: true },
        { text: 'Жодного слова', isCorrect: false },
      ],
      explanation: 'Перед літерами К, П, Т, Ф, Х завжди пишемо С-.',
    } as any,
    {
      id: 'b_rule',
      type: 'block_theory_rule',
      conceptId: 'uk.prefixes_zs',
      title: 'Правило «КаФе ПТаХ»',
      ruleSummary: '[[ortho:с]] пишемо перед К, П, Т, Ф, Х; перед рештою — [[ortho:з]].',
      formulaText: 'С- \\to К, П, Т, Ф, Х',
    } as any,
    {
      id: 'b_fact',
      type: 'block_anchor_fact',
      conceptId: 'uk.prefixes_zs',
      headline: 'Сизий ПТаХ у КаФе',
      contentSummary: 'У [[ortho:КаФе]] сів [[thesis:Сизий ПТаХ]] — легкий образ для пам’яті.',
      locationLabel: 'Мовна майстерня',
    } as any,
    {
      id: 'b_cloze',
      type: 'block_cloze_fill',
      conceptId: 'uk.prefixes_zs',
      title: 'Пропуск префікса',
      prompt: 'Обери правильну літеру:',
      templateText: 'У слові [[с]]фотографувати пишемо префікс…',
      wordBank: ['с', 'з'],
      explanation: 'Перед «ф» пишемо префікс с-.',
    } as any,
  ];
}

describe('microFeedExtractor & AnchorChainBuilder', () => {
  it('orders extracted frames in pedagogical chain order 1 (anchor) -> 2 (concept) -> 3 (check/cloze)', () => {
    const frames = extractMicroFramesFromChapter({
      chapter: makeMockChapter(),
      pipeline: makeSamplePipeline(),
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'grade_5_ukrainian',
      subjectTitle: 'Українська мова',
      subjectCategory: 'ukrainian',
      chapterIndex: 0,
      variantNonce: 1,
    });

    expect(frames.length).toBe(4);
    expect(frames[0].kind).toBe('associative_anchor');
    expect(frames[1].kind).toBe('express_concept');
    expect(['quick_check', 'micro_cloze_input']).toContain(frames[2].kind);
    expect(['quick_check', 'micro_cloze_input']).toContain(frames[3].kind);
    expect(frames[0].chainOrder).toBe(1);
    expect(frames[0].chainTotal).toBe(4);
    expect(frames[3].chainOrder).toBe(4);
  });

  it('preserves rich inline markup for RichBlockText while interpolating var-engine placeholders and hiding technical block IDs', () => {
    const frames = extractMicroFramesFromChapter({
      chapter: makeMockChapter(),
      pipeline: makeSamplePipeline(),
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'grade_5_ukrainian',
      subjectTitle: 'Українська мова',
      chapterIndex: 0,
      variantNonce: 2,
    });

    const rule = frames.find((f) => f.kind === 'express_concept');
    const anchor = frames.find((f) => f.kind === 'associative_anchor');
    expect(rule?.bodyText).toContain('[[ortho:с]]');
    expect(anchor?.bodyText).toContain('[[ortho:КаФе]]');
    expect(anchor?.bodyText).toContain('[[thesis:Сизий ПТаХ]]');

    for (const f of frames) {
      expect(f.bodyText).not.toContain('{{n}}');
      expect(f.headline).not.toContain('block_');
      expect(f.headline).not.toContain('[[ortho:');
      expect(f.headline).not.toContain('[[thesis:');
    }
  });

  it('prioritizes explicit manual microAnchors ahead of auto-extracted blocks', () => {
    const chapter = makeMockChapter({
      microAnchors: [
        {
          id: 'manual_bird',
          title: 'Авторський якір: Птах',
          estimatedSec: 18,
          associativeHook: 'Сизий птах на даху кав’ярні тримає літеру С.',
          explanation: 'К, Ф, П, Т, Х — префікс С-.',
        },
      ],
    });
    const frames = extractMicroFramesFromChapter({
      chapter,
      pipeline: makeSamplePipeline(),
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'grade_5_ukrainian',
      subjectTitle: 'Українська мова',
      chapterIndex: 0,
    });

    const manual = frames.find((f) => f.origin === 'manual_yaml_anchor');
    expect(manual).toBeDefined();
    expect(manual?.headline).toBe('Авторський якір: Птах');
    expect(assignChainOrdering(frames).every((f) => (f.chainOrder || 0) >= 1)).toBe(true);
  });
});

describe('microFeedDeckBuilder: Cold-Start, FSRS priority & Interleaving', () => {
  const sampleChapter = makeMockChapter();
  const samplePipeline = makeSamplePipeline();
  const mockSubject: SubjectConfig = {
    id: 'grade_7_ukrainian',
    name: 'Українська мова (7 кл)',
    subjectCategory: 'ukrainian',
    description: 'Синтаксис та орфографія',
    iconName: '📖',
    isAvailable: true,
    chapters: [sampleChapter],
  };

  it('builds a complete deck on Cold-Start with zero stats after selecting any grade (e.g. grade_7)', async () => {
    let loadedGrade = '';
    const deck = await buildMicroFeedDeck(
      {
        targetGradeIds: ['grade_7'],
        focusMode: 'balanced',
        count: 5,
        preferSystemicChains: true,
      },
      {
        loadGradeContent: async (g) => {
          loadedGrade = g;
        },
        getGrades: () => [
          {
            id: 'grade_7',
            name: '7 клас',
            gradeNumber: 7,
            isAvailable: true,
            description: '7 клас',
            subjects: [mockSubject],
          },
        ],
        getPipelineForChapter: () => samplePipeline,
        getSrsCards: async () => [],
        getConceptMastery: async () => [],
        getMisconceptions: async () => [],
        getMicroProgress: async () => [],
        getCompletedQuestIds: () => [],
      }
    );

    expect(loadedGrade).toBe('grade_7');
    expect(deck.length).toBe(5);
    expect(new Set(deck.map((f) => f.id)).size).toBe(5);
    expect(deck.some((f) => f.origin === 'extracted_scenario')).toBe(true);
  });

  it('prioritizes unresolved misconceptions & lowest-retrievability SRS cards in fsrs_review mode', async () => {
    const now = 1_750_000_000_000;
    const DAY = 24 * 60 * 60 * 1000;

    const deck = await buildMicroFeedDeck(
      {
        targetGradeIds: ['grade_5'],
        focusMode: 'fsrs_review',
        count: 3,
        preferSystemicChains: true,
        nowMs: now,
      },
      {
        loadGradeContent: async () => {},
        getGrades: () => [],
        getPipelineForChapter: () => [],
        getSrsCards: async () => [
          {
            id: 'srs_fresh',
            termId: 'term_fresh',
            termTitle: 'Свіже поняття',
            subjectId: 'math',
            intervalDays: 14,
            repetitions: 3,
            feynmanNote: 'Запам’ятав добре',
            checklistDoneCount: 3,
            nextReviewAt: now + 10 * DAY,
            lastReviewedAt: now - 1 * DAY,
            stability: 14,
          },
          {
            id: 'srs_overdue',
            termId: 'term_overdue',
            termTitle: 'Забутий дріб',
            subjectId: 'math',
            intervalDays: 2,
            repetitions: 1,
            feynmanNote: 'Знаменник показує частини',
            checklistDoneCount: 1,
            nextReviewAt: now - 5 * DAY,
            lastReviewedAt: now - 12 * DAY,
            stability: 2,
          },
        ],
        getConceptMastery: async () => [],
        getMisconceptions: async () => [
          {
            id: 'misc_1',
            subjectId: 'ukrainian',
            conceptId: 'uk.prefixes_zs',
            misconceptionTag: 'prefixes_confusion',
            title: 'Плутанина з- і с-',
            explanation: 'Перед К, П, Т, Ф, Х завжди С-.',
            resolved: false,
            occurrences: 2,
            lastSeenAt: now - DAY,
          },
        ],
        getMicroProgress: async () => [],
        getCompletedQuestIds: () => [],
      }
    );

    expect(deck.length).toBe(3);
    expect(deck[0].origin).toBe('misconception_repair');
    expect(deck[1].id).toBe('srs::term_overdue');
    expect(deck[2].id).toBe('srs::term_fresh');
  });

  it('backfills smoothly with interdisciplinary seeds when grade has no local scenarios yet', () => {
    const seeds = getInterdisciplinarySeedsForGrade('grade_8', '8 клас');
    expect(seeds.length).toBeGreaterThanOrEqual(4);
    expect(seeds[0].gradeLabel).toBe('8 клас');
    expect(seeds.find((s) => s.id.includes('cafe_ptah'))?.illustrationKind).toBe('bird_cafe');
  });

  it('skips navigation-only micro_sandbox stubs unless includeSandboxStubs is explicitly enabled', () => {
    const pipelineWithSandbox: StoryBlock[] = [
      ...samplePipeline,
      {
        id: 'b_sandbox',
        type: 'block_interactive_sandbox',
        engineId: 'fraction_pie_v1',
        title: 'Симулятор дробів',
        instruction: 'Натисніть та поділіть круг у лабораторії симуляторів.',
      } as any,
    ];

    const defaultFrames = extractMicroFramesFromChapter({
      chapter: sampleChapter,
      pipeline: pipelineWithSandbox,
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'grade_5_math',
      subjectTitle: 'Математика',
      chapterIndex: 0,
    });
    expect(defaultFrames.some((f) => f.kind === 'micro_sandbox')).toBe(false);

    const withSandbox = extractMicroFramesFromChapter({
      chapter: sampleChapter,
      pipeline: pipelineWithSandbox,
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'grade_5_math',
      subjectTitle: 'Математика',
      chapterIndex: 0,
      includeSandboxStubs: true,
    });
    expect(withSandbox.some((f) => f.kind === 'micro_sandbox')).toBe(true);
  });

  it('mixes distinct topics in mixed_topics mode and keeps one topic sequentially only when single_topic_chain or selected_topic is chosen', async () => {
    const chapterB = makeMockChapter({
      id: 'uk_syntax_5',
      title: 'Словосполучення та речення',
    });
    const twoChapterSubject: SubjectConfig = {
      ...mockSubject,
      chapters: [sampleChapter, chapterB],
    };

    const deps = {
      loadGradeContent: async () => {},
      getGrades: () => [
        {
          id: 'grade_5',
          name: '5 клас',
          gradeNumber: 5,
          isAvailable: true,
          description: '5 клас',
          subjects: [twoChapterSubject],
        },
      ],
      getPipelineForChapter: () => samplePipeline,
      getSrsCards: async () => [],
      getConceptMastery: async () => [],
      getMisconceptions: async () => [],
      getMicroProgress: async () => [],
      getCompletedQuestIds: () => [],
    };

    const mixedDeck = await buildMicroFeedDeck(
      {
        targetGradeIds: ['grade_5'],
        focusMode: 'new_systemic',
        topicOrderMode: 'mixed_topics',
        count: 4,
        preferSystemicChains: true,
        includeSeedsFallback: false,
      },
      deps
    );
    expect(mixedDeck.length).toBe(4);
    expect(new Set(mixedDeck.map((f) => f.chapterId)).size).toBe(2);

    const singleTopicDeck = await buildMicroFeedDeck(
      {
        targetGradeIds: ['grade_5'],
        focusMode: 'new_systemic',
        topicOrderMode: 'selected_topic',
        chapterIdFilter: 'uk_syntax_5',
        count: 4,
        preferSystemicChains: true,
        includeSeedsFallback: false,
      },
      deps
    );
    expect(singleTopicDeck.length).toBe(4);
    expect(singleTopicDeck.every((f) => f.chapterId === 'uk_syntax_5')).toBe(true);
  });

  it('includes user customSlides with illustration and miniCheck inside custom_only and mixed decks', async () => {
    const deck = await buildMicroFeedDeck(
      {
        targetGradeIds: ['grade_5'],
        focusMode: 'balanced',
        contentSourceMode: 'custom_only',
        count: 5,
        preferSystemicChains: true,
        customSlides: [
          {
            id: 'cs_1',
            gradeId: 'grade_5',
            gradeLabel: '5 клас',
            subjectTitle: 'Українська мова',
            chapterTitle: 'Префікс с-',
            title: 'Сизий ПТаХ у КаФе',
            associativeHook: 'Птах сидить у кафе з літерами К, Ф, П, Т, Х.',
            explanation: 'Пишемо С- перед глухими К, Ф, П, Т, Х.',
            illustrationKind: 'bird_cafe',
            estimatedSec: 25,
            miniCheck: {
              question: 'Обери префікс для «(_)казати»:',
              options: ['С-', 'З-'],
              correctIndex: 0,
              explanation: '«К» входить у КаФе ПТаХ.',
            },
            createdAt: 1,
            updatedAt: 1,
          },
        ],
      },
      {
        loadGradeContent: async () => {},
        getGrades: () => [],
        getPipelineForChapter: () => [],
        getSrsCards: async () => [],
        getConceptMastery: async () => [],
        getMisconceptions: async () => [],
        getMicroProgress: async () => [],
        getCompletedQuestIds: () => [],
      }
    );

    expect(deck.length).toBe(1);
    expect(deck[0].illustrationKind).toBe('bird_cafe');
    expect(deck[0].interaction.kind).toBe('quick_check');
  });

  it('extracts block_text_marking sentence and morpheme blocks into touch_micro token_mark_tap exercises', () => {
    const pipelineWithMarking: StoryBlock[] = [
      {
        id: 'b_mark_syntax',
        type: 'block_text_marking',
        title: 'Розбір речення',
        prompt: 'Познач підмет і присудок:',
        sentence: '[[attr:Мудрі]] [[subj:козаки]] [[pred:боронили]] [[obj:фортецю]].',
        availableTools: ['subj', 'pred', 'attr', 'obj'],
        explanation: 'Козаки — підмет, боронили — присудок.',
      } as any,
      {
        id: 'b_mark_morph',
        type: 'block_text_marking',
        title: 'Морфеми слова',
        prompt: 'Розбери слово за будовою:',
        sentence: '[[morpheme_parts:prefix:при|root:кордон|suffix:н|ending:ий]]',
        availableTools: ['prefix', 'root', 'suffix', 'ending'],
      } as any,
    ];

    const frames = extractMicroFramesFromChapter({
      chapter: makeMockChapter(),
      pipeline: pipelineWithMarking,
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'grade_5_ukrainian',
      subjectTitle: 'Українська мова',
      chapterIndex: 0,
    });

    expect(frames.length).toBe(2);
    expect(frames[0].kind).toBe('touch_micro');
    if (frames[0].interaction.kind === 'touch_micro') {
      expect(frames[0].interaction.mode).toBe('token_mark_tap');
      expect(frames[0].interaction.tokenMarkingData?.tokens.length).toBe(4);
      expect(frames[0].interaction.tokenMarkingData?.tokens[1].targetRole).toBe('subj');
    }
    if (frames[1].interaction.kind === 'touch_micro') {
      expect(frames[1].interaction.tokenMarkingData?.tokens.map((t) => t.text)).toEqual([
        'при',
        'кордон',
        'н',
        'ий',
      ]);
      expect(frames[1].interaction.tokenMarkingData?.tokens[0].joinWithNext).toBe(true);
    }
  });

  it('provides touch_micro seed drills for stress, punctuation, syntax, orthography, and touch SVGs', () => {
    const elemSeeds = getInterdisciplinarySeedsForGrade('grade_5', '5 клас');
    const modes = elemSeeds
      .map((s) => (s.interaction.kind === 'touch_micro' ? s.interaction.mode : null))
      .filter(Boolean);
    expect(modes).toContain('stress_tap');
    expect(modes).toContain('punctuation_tap');
    expect(modes).toContain('token_mark_tap');
    expect(modes).toContain('ortho_toggle_tap');
    expect(modes).toContain('svg_fraction_tap');

    const midSeeds = getInterdisciplinarySeedsForGrade('grade_7', '7 клас');
    const midModes = midSeeds
      .map((s) => (s.interaction.kind === 'touch_micro' ? s.interaction.mode : null))
      .filter(Boolean);
    expect(midModes).toContain('svg_axis_drag');
  });

  it('builds decks larger than 12 cards and avoids extracting every chapter when only a small batch is needed', async () => {
    const manyChapters = Array.from({ length: 20 }, (_, i) =>
      makeMockChapter({ id: `ch_${i}`, title: `Тема ${i + 1}` })
    );
    const largeSubject: SubjectConfig = {
      ...mockSubject,
      chapters: manyChapters,
    };

    let extractedForSmall = 0;
    const smallDeck = await buildMicroFeedDeck(
      {
        targetGradeIds: ['grade_5'],
        focusMode: 'balanced',
        count: 5,
        preferSystemicChains: true,
        includeSeedsFallback: false,
      },
      {
        loadGradeContent: async () => {},
        getGrades: () => [
          {
            id: 'grade_5',
            name: '5 клас',
            gradeNumber: 5,
            isAvailable: true,
            description: '5 клас',
            subjects: [largeSubject],
          },
        ],
        getPipelineForChapter: () => {
          extractedForSmall += 1;
          return samplePipeline;
        },
        getSrsCards: async () => [],
        getConceptMastery: async () => [],
        getMisconceptions: async () => [],
        getMicroProgress: async () => [],
        getCompletedQuestIds: () => [],
      }
    );

    expect(smallDeck.length).toBe(5);
    expect(extractedForSmall).toBeLessThan(manyChapters.length);

    const bigDeck = await buildMicroFeedDeck(
      {
        targetGradeIds: ['grade_5'],
        focusMode: 'balanced',
        count: 20,
        preferSystemicChains: true,
        includeSeedsFallback: false,
      },
      {
        loadGradeContent: async () => {},
        getGrades: () => [
          {
            id: 'grade_5',
            name: '5 клас',
            gradeNumber: 5,
            isAvailable: true,
            description: '5 клас',
            subjects: [largeSubject],
          },
        ],
        getPipelineForChapter: () => samplePipeline,
        getSrsCards: async () => [],
        getConceptMastery: async () => [],
        getMisconceptions: async () => [],
        getMicroProgress: async () => [],
        getCompletedQuestIds: () => [],
      }
    );

    expect(bigDeck.length).toBe(20);
  });

  it('preserves fullBodyText for long prepared text option and filters animated comic/humor seeds properly', async () => {
    const { resolveInitialNavigation } = await import('../../state/startupNavigationResolver');
    expect(
      resolveInitialNavigation({
        currentGrade: 7,
        startedQuestIds: [],
        completedQuestIds: [],
        completedTaskIds: [],
        selectedSubjectId: '',
        chapterProgressBySubject: {},
      })
    ).toEqual({ activeView: 'doors', selectedGradeId: 'grade_7' });

    expect(
      resolveInitialNavigation({
        currentGrade: 8,
        startedQuestIds: ['alg_8_1'],
        completedQuestIds: [],
        completedTaskIds: [],
        selectedSubjectId: 'grade_8_math',
        chapterProgressBySubject: {},
      })
    ).toEqual({ activeView: 'bookshelf', selectedGradeId: 'grade_8' });

    const longText =
      'Докладний навчальний текст про префікси української мови з кількома прикладами та поясненнями, який перевищує стандартний ліміт у сто п’ятдесят символів для стислої картки і має зберігатися повністю для окремого режиму читання.';
    const frames = extractMicroFramesFromChapter({
      chapter: makeMockChapter(),
      pipeline: [
        {
          id: 'b_long',
          type: 'block_anchor_fact',
          headline: 'Докладний факт',
          contentSummary: longText,
        } as any,
      ],
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'grade_5_ukrainian',
      subjectTitle: 'Українська мова',
      chapterIndex: 0,
    });
    expect(frames[0].bodyText.length).toBeLessThanOrEqual(150);
    expect(frames[0].fullBodyText).toBe(longText);

    const humorSeeds = getInterdisciplinarySeedsForGrade('grade_6', '6 клас', ['math'], {
      enableAnimatedComicCards: true,
      enablePlayfulComicHumor: true,
    });
    expect(humorSeeds.some((s) => s.comicScene?.isPlayfulHumor)).toBe(true);

    const seriousSeeds = getInterdisciplinarySeedsForGrade('grade_6', '6 клас', ['math'], {
      enableAnimatedComicCards: true,
      enablePlayfulComicHumor: false,
    });
    expect(seriousSeeds.some((s) => s.comicScene?.isPlayfulHumor)).toBe(false);

    const staticSeeds = getInterdisciplinarySeedsForGrade('grade_6', '6 клас', ['math'], {
      enableAnimatedComicCards: false,
      enablePlayfulComicHumor: true,
    });
    expect(staticSeeds.some((s) => Boolean(s.comicScene))).toBe(false);
  });

  it('never leaks technical IDs (like grade_5_history or grade 5 history) into visible MicroFrame labels', async () => {
    const now = 1_750_000_000_000;
    const {
      looksLikeTechnicalId,
      resolveDisplayGradeLabel,
      resolveDisplaySubjectTitle,
    } = await import('../microFeedDisplayLabels');

    expect(looksLikeTechnicalId('grade_5_history')).toBe(true);
    expect(looksLikeTechnicalId('grade 5 history')).toBe(true);
    expect(looksLikeTechnicalId('grade-05')).toBe(true);
    expect(looksLikeTechnicalId('uk_prefixes_5')).toBe(true);
    expect(looksLikeTechnicalId('perimeter_instead_area')).toBe(true);
    expect(looksLikeTechnicalId('Історія України')).toBe(false);
    expect(looksLikeTechnicalId('Present Simple: щоденні діалоги')).toBe(false);
    expect(looksLikeTechnicalId('English Vocabulary')).toBe(false);

    expect(resolveDisplayGradeLabel('grade_5', 'grade_5')).toBe('5 клас');
    expect(resolveDisplaySubjectTitle('grade_5_history', 'grade 5 history')).toBe(
      'Історія України'
    );
    expect(resolveDisplaySubjectTitle('unknown_custom_course_42', 'unknown_custom_course_42')).toBe(
      'Навчальний предмет'
    );

    const deck = await buildMicroFeedDeck(
      {
        targetGradeIds: ['grade_5'],
        focusMode: 'fsrs_review',
        count: 4,
        preferSystemicChains: true,
        includeSeedsFallback: false,
        nowMs: now,
      },
      {
        loadGradeContent: async () => {},
        getGrades: () => [],
        getPipelineForChapter: () => [],
        getSrsCards: async () => [
          {
            id: 'srs_hist',
            termId: 'hist_01',
            termTitle: 'grade 5 history',
            subjectId: 'grade_5_history',
            intervalDays: 1,
            repetitions: 1,
            feynmanNote: 'Хронологія подій на стрічці часу.',
            checklistDoneCount: 1,
            nextReviewAt: now - 1000,
            lastReviewedAt: now - 86_400_000,
          },
        ],
        getConceptMastery: async () => [],
        getMisconceptions: async () => [
          {
            id: 'misc_hist',
            subjectId: 'grade 5 history',
            conceptId: 'hist.zero_year',
            misconceptionTag: 'history_zero_year_trap',
            title: 'history_zero_year_trap',
            explanation: 'Між 1 р. до н.е. та 1 р. н.е. нульового року немає.',
            resolved: false,
            occurrences: 1,
            lastSeenAt: now - 1000,
          },
        ],
        getMicroProgress: async () => [],
        getCompletedQuestIds: () => [],
      }
    );

    expect(deck.length).toBe(2);
    for (const f of deck) {
      expect(f.gradeLabel).toBe('5 клас');
      expect(f.subjectTitle).toBe('Історія України');
      expect(f.chapterTitle).not.toMatch(/grade[_ ]5|history_zero_year_trap|hist\.zero_year/i);
      expect(f.headline).not.toMatch(/grade[_ ]5|history_zero_year_trap/i);
    }

    const extracted = extractMicroFramesFromChapter({
      chapter: makeMockChapter({ id: 'ch_eng_1', title: 'Present Simple: daily routines' }),
      pipeline: [
        {
          id: 'b_eng',
          type: 'block_anchor_fact',
          headline: 'Daily Routines in Present Simple',
          contentSummary: 'Використовуємо базову форму дієслова для регулярних дій щодня.',
        } as any,
      ],
      gradeId: 'grade_5',
      gradeLabel: 'grade_5',
      subjectId: 'grade_5_foreign',
      subjectTitle: 'grade 5 foreign',
      chapterIndex: 0,
    });

    expect(extracted[0].gradeLabel).toBe('5 клас');
    expect(extracted[0].subjectTitle).toBe('Англійська мова');
    expect(extracted[0].chapterTitle).toBe('Present Simple: daily routines');
    expect(extracted[0].headline).toBe('Daily Routines in Present Simple');
  });

  it('keeps question->answer cohesion without injecting unrelated chapter.teacherHook and preserves stepHighlights with formulas/widgets', () => {
    const physicsChapter = makeMockChapter({
      id: '02-mass-volume-and-density',
      title: 'Маса, об’єм і густина речовини',
      teacherHook:
        'Чому величезна дерев’яна колода плаває у воді, а маленька залізна монета одразу тоне?',
    });

    const frames = extractMicroFramesFromChapter({
      chapter: physicsChapter,
      pipeline: [
        {
          id: 'phys2-01-fact',
          type: 'block_anchor_fact',
          headline: 'Чи важчий кілограм заліза за кілограм пуху?',
          contentSummary:
            '[[thesis:Їхня маса однакова (1 кг = 1 кг), але через набагато більшу густину 1 кг заліза займає крихітний об’єм порівняно з пухом.]] Густина чистої води дорівнює **1 г/см³** (або 1000 кг/м³). {{compare:a=27;b=10;labelA="Алюміній";labelB="Вода"}}',
          formulaText: 'ρ = m / V   |   m = ρ · V   |   V = m / ρ',
        } as any,
        {
          id: 'phys2-02-theory',
          type: 'block_theory_rule',
          title: 'Формула густини та одиниці вимірювання',
          ruleSummary:
            'Густина показує, яка маса речовини міститься в одиниці об’єму: $$\\rho = \\frac{m}{V}$$ Де $m$ — маса, а $V$ — об’єм.',
          formulaText: 'ρ = m / V  (г/см³)',
          stepByStepBreakdown: [
            'Виміряйте масу тіла на терезах (m, у грамах).',
            'Поділіть масу на об’єм: ρ = m / V.',
          ],
        } as any,
      ],
      gradeId: 'grade_5',
      gradeLabel: '5 клас',
      subjectId: 'grade_5_physics',
      subjectTitle: 'Фізика (вступ)',
      chapterIndex: 1,
    });

    const factFrame = frames.find((f) => f.kind === 'associative_anchor')!;
    expect(factFrame).toBeDefined();
    expect(factFrame.associativeHook).not.toContain('дерев’яна колода');
    expect(factFrame.associativeHook).toContain('Їхня маса однакова');
    expect(factFrame.fullBodyText).toContain('**1 г/см³**');
    expect(factFrame.fullBodyText).toContain('[[thesis:');
    expect(factFrame.fullBodyText).not.toContain('{{compare:');
    expect(factFrame.inlineWidgetMarkup).toContain('{{compare:');

    const ruleFrame = frames.find((f) => f.kind === 'express_concept')!;
    expect(ruleFrame).toBeDefined();
    expect(ruleFrame.associativeHook).not.toContain('дерев’яна колода');
    expect(ruleFrame.stepHighlights).toHaveLength(2);
    expect(ruleFrame.stepHighlights?.[0]).toContain('Виміряйте масу');
  });
});


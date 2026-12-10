import type {
  MicroFeedCategoryId,
  MicroFeedPreset,
  MicroFrame,
} from '../contracts/microFeed.contract';

export const MICRO_FEED_CATEGORIES: Array<{
  id: MicroFeedCategoryId;
  label: string;
  description: string;
}> = [
  {
    id: 'uk_vocab',
    label: 'Українська лексика',
    description: 'Наголоси, орфограми, фразеологізми, пароніми та тлумачення слів',
  },
  {
    id: 'foreign_vocab',
    label: 'Іноземні слова',
    description: 'Слова, переклади, транскрипції та контекстні фрази з озвученням',
  },
  {
    id: 'rule_anchors',
    label: 'Правила й формули',
    description: 'Теорія, закони, математичні формули та візуальні опорні образи',
  },
  {
    id: 'facts_dates',
    label: 'Дати й факти',
    description: 'Історія, хронологія, наукові відкриття та природничі факти',
  },
  {
    id: 'custom_topic',
    label: 'Власні теми',
    description: 'Авторські слайди, персональні набори та нотатки користувача',
  },
];

export const BUILTIN_MICRO_FEED_PRESETS: MicroFeedPreset[] = [
  {
    id: 'preset_balanced_mix',
    name: 'Збалансований мікс',
    description: 'Чергування різних предметів, якорів і легких перевірок (5 карток)',
    isBuiltIn: true,
    config: {
      focusMode: 'balanced',
      topicOrderMode: 'mixed_topics',
      contentSourceMode: 'all',
      selectedRoleTags: [],
      selectedCategories: [],
      cardsPerLaunchSession: 5,
      includeSandboxStubs: false,
      showPaceTimer: true,
      paceSecondsPerSlide: 0,
      exportResolutionScale: 'standard',
      showLongPreparedTexts: false,
      enableAnimatedComicCards: true,
    },
  },
  {
    id: 'preset_vocab_sprint',
    name: 'Тільки слова (10 карток)',
    description: 'Українські та іноземні слова, наголоси й переклади для швидкої серії',
    isBuiltIn: true,
    config: {
      focusMode: 'balanced',
      topicOrderMode: 'mixed_topics',
      contentSourceMode: 'all',
      selectedRoleTags: [],
      selectedCategories: ['uk_vocab', 'foreign_vocab'],
      cardsPerLaunchSession: 10,
      includeSandboxStubs: false,
      showPaceTimer: true,
      paceSecondsPerSlide: 15,
      exportResolutionScale: 'standard',
      showLongPreparedTexts: false,
      enableAnimatedComicCards: true,
    },
  },
  {
    id: 'preset_fsrs_morning',
    name: 'Ранкове повторення FSRS',
    description: 'Пригадування збережених понять та усунення типових помилок',
    isBuiltIn: true,
    config: {
      focusMode: 'fsrs_review',
      topicOrderMode: 'mixed_topics',
      contentSourceMode: 'all',
      selectedRoleTags: [],
      selectedCategories: [],
      cardsPerLaunchSession: 7,
      includeSandboxStubs: false,
      showPaceTimer: false,
      paceSecondsPerSlide: 0,
      exportResolutionScale: 'standard',
      showLongPreparedTexts: false,
      enableAnimatedComicCards: true,
    },
  },
  {
    id: 'preset_visual_anchors',
    name: 'Лише візуальні якорі',
    description: 'Спокійний перегляд образів, формул і фактів без тестів',
    isBuiltIn: true,
    config: {
      focusMode: 'anchors_only',
      topicOrderMode: 'mixed_topics',
      contentSourceMode: 'all',
      selectedRoleTags: ['theory'],
      selectedCategories: ['rule_anchors', 'facts_dates'],
      cardsPerLaunchSession: 6,
      includeSandboxStubs: false,
      showPaceTimer: true,
      paceSecondsPerSlide: 20,
      exportResolutionScale: 'standard',
      showLongPreparedTexts: false,
      enableAnimatedComicCards: true,
    },
  },
  {
    id: 'preset_touch_practice',
    name: 'Швидкі інтерактивні вправи',
    description: 'Тап-вправи, квізи й заповнення пропусків на 5 кроків',
    isBuiltIn: true,
    config: {
      focusMode: 'new_systemic',
      topicOrderMode: 'mixed_topics',
      contentSourceMode: 'all',
      selectedRoleTags: ['practice_task'],
      selectedCategories: [],
      cardsPerLaunchSession: 5,
      includeSandboxStubs: false,
      showPaceTimer: true,
      paceSecondsPerSlide: 0,
      exportResolutionScale: 'standard',
      showLongPreparedTexts: false,
      enableAnimatedComicCards: true,
    },
  },
  {
    id: 'preset_promo_studio',
    name: 'Студія відео / Промо HD',
    description: 'Комікс-картки й сенсорні інтерактиви без авто-переходу з Full HD експортом',
    isBuiltIn: true,
    config: {
      focusMode: 'balanced',
      topicOrderMode: 'mixed_topics',
      contentSourceMode: 'all',
      selectedRoleTags: [],
      selectedCategories: [],
      cardsPerLaunchSession: 10,
      includeSandboxStubs: false,
      showPaceTimer: false,
      paceSecondsPerSlide: 0,
      exportResolutionScale: 'hd',
      showLongPreparedTexts: false,
      enableAnimatedComicCards: true,
    },
  },
];

export function inferMicroFrameCategory(frame: MicroFrame): MicroFeedCategoryId {
  if (frame.category) return frame.category;

  if (frame.interaction.kind === 'vocabulary_card') {
    const lang = (frame.interaction.vocabulary.langCode || 'uk').toLowerCase();
    return lang.startsWith('uk') ? 'uk_vocab' : 'foreign_vocab';
  }

  const subj = `${frame.subjectId || ''} ${frame.subjectCategory || ''} ${frame.subjectTitle || ''}`.toLowerCase();
  const text = `${frame.headline || ''} ${frame.chapterTitle || ''}`.toLowerCase();

  if (
    subj.includes('foreign') ||
    subj.includes('english') ||
    subj.includes('інозем') ||
    subj.includes('англій')
  ) {
    return 'foreign_vocab';
  }

  if (
    frame.interaction.kind === 'touch_micro' &&
    (frame.interaction.mode === 'stress_tap' ||
      frame.interaction.mode === 'ortho_toggle_tap' ||
      frame.interaction.mode === 'punctuation_tap')
  ) {
    return 'uk_vocab';
  }

  if (
    subj.includes('ukrainian') ||
    subj.includes('україн') ||
    text.includes('наголос') ||
    text.includes('правопис') ||
    text.includes('орфограм')
  ) {
    return frame.origin === 'manual_yaml_anchor' ? 'rule_anchors' : 'uk_vocab';
  }

  if (
    subj.includes('history') ||
    subj.includes('істор') ||
    subj.includes('science') ||
    subj.includes('природ') ||
    text.includes('дата') ||
    text.includes('століт')
  ) {
    return 'facts_dates';
  }

  if (frame.id.startsWith('custom::') || subj.includes('custom')) {
    return 'custom_topic';
  }

  return 'rule_anchors';
}

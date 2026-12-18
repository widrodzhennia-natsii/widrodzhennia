import {
  GRADE_BAND_OPTIONS,
  PROMPT_SUBJECT_OPTIONS,
} from './promptTagRegistry';
import {
  ComposedPromptResult,
  PLATFORM_CONCEPT_INTRO_BLOCK,
  PromptComposeOptions,
  estimatePromptTokens,
} from './promptSpecHelpers';

export function composeExternalGamePrompt(
  options: PromptComposeOptions
): ComposedPromptResult {
  const gradeMeta =
    GRADE_BAND_OPTIONS.find((g) => g.id === options.gradeBand) || GRADE_BAND_OPTIONS[1];
  const subjectMeta =
    PROMPT_SUBJECT_OPTIONS.find((s) => s.id === options.subject) || PROMPT_SUBJECT_OPTIONS[0];

  const customSubjectName = options.customSubjectLabel?.trim();
  const isCustomSubject = options.subject === 'custom' || Boolean(customSubjectName);
  const subjectDisplay =
    isCustomSubject && customSubjectName ? `✨ ${customSubjectName}` : subjectMeta.label;
  const isBookScope = options.promptScope === 'book';
  const topicText =
    options.lessonTitle?.trim() ||
    (isBookScope ? 'Рівні під усі розділи курсу/книги' : 'Тема за обраним предметом');
  const bookMeta = options.bookTitle?.trim()
    ? `Підручник/курс: «${options.bookTitle.trim()}»`
    : '';

  const lines: string[] = [
    ...(options.includePlatformConceptIntro ? [PLATFORM_CONCEPT_INTRO_BLOCK, ''] : []),
    isBookScope
      ? `# СПЕЦИФІКАЦІЯ АВТОНОМНОЇ CANVAS-ГРИ (КАМПАНІЯ ДЛЯ ВСЬОГО КУРСУ / КНИГИ)`
      : `# СПЕЦИФІКАЦІЯ АВТОНОМНОЇ CANVAS-ГРИ ДЛЯ ТЕСТУВАННЯ ТА ПОРТУВАННЯ`,
    `Контекст: ${gradeMeta.label} · ${subjectDisplay}${bookMeta ? ` · ${bookMeta}` : ''} · ${isBookScope ? 'Програма рівнів' : 'Тема'}: «${topicText}»`,
    ...(isBookScope
      ? [
          '- Режим повної книги: опиши масив `levels[]` (кожен рівень відповідає розділу/темі курсу, відкривається послідовно або через `GAME_CONFIG.levelId`), щоб ту саму гру можна було вбудовувати і в окремі уроки, і як фінальний челендж книги.',
        ]
      : []),
    '',
    '## 1. Формат розробки (автономний запуск + легке перенесення в проєкт)',
    '- Створи ОДИН самодостатній HTML-файл (`<canvas>` + чистий JS/HUD без CDN, зовнішніх шрифтів, збірників чи мережевих запитів), щоб гру можна було одразу відкрити в браузері, поклацати й протестувати.',
    '- Одразу розділи код усередині файлу на 3 чіткі блоки, які потім без змін переносяться в React/TypeScript-рушій:',
    '  1) `clampConfig(rawConfig)` + чиста модель фізики/логіки `createState(cfg)` та `stepState(state, dt, input)` без DOM і без глобальних змінних.',
    '  2) `resolvePalette(mode)` з перемикачем `combine_theme` (системні CSS-токени) та `game_native` (власні кольори гри).',
    '  3) Canvas-рендерер під логічні координати (напр. 1000×H, адаптація до контейнера через ResizeObserver/parent rect, НЕ `window.innerWidth` і НЕ `position: fixed`).',
    '',
    '## 2. Єдиний контракт теми й палітри (обов’язково)',
    '- Заборонено розкидати hex-кольори по коду малювання! Усі кольори бери з єдиного об’єкта `PALETTE`: `{ bg, surface, surfaceAlt, border, text, textMuted, accent, ok, warn, err, isMono }`.',
    '- У режимі `combine_theme` бери значення через `getComputedStyle(root)` (`--bg`, `--surface`, `--surface-alt`, `--border`, `--text`, `--text-muted`, `--accent`, `--ok-border`, `--warn-border`, `--err-text`), а для `isMono: true` дублюй різницю об’єктів штриховкою або формою (коло/трикутник/квадрат).',
    '- У режимі `game_native` використовуй власну авторську палітру гри, ізольовану всередині кореневого контейнера гри (CSS-змінні не повинні витікати назовні).',
    '',
    '## 3. Адаптивність, безпека й життєвий цикл (готовність до `SafeCanvasStage`)',
    '- Без `window.persistentStorage`, `localStorage`, `cookie`, `eval`, `new Function` та `innerHTML` з текстом. Весь прогрес і налаштування проходять через `GAME_CONFIG` та колбеки `onStateChange`, `onWrongAttempt`, `onSubmitAnswer` (і підтримка `isReadOnly: true`).',
    '- Фізичний крок жорстко обмежуй `dt = Math.min(0.05, rawDt)` і зупиняй `requestAnimationFrame`, коли вкладка/контейнер приховані (`visibilitychange` / sleep). Усі числові поля з `GAME_CONFIG` обмежуй через `Math.min`/`Math.max`.',
    '- Передбач два режими відображення через `GAME_CONFIG.compact`: `true` (компактний швидкий раунд у 1 клік для уроку чи картки, без важкого меню) і `false` (повна гра для вікна чи повноекранного режиму «Розгорнути»).',
    '- Для автономного тестування в браузері додай компактну Dev-панель (показується лише коли немає хоста): перемикач `combine_theme ↔ game_native`, `compact ↔ full`, вибір рівня/скидання й індикатор подій `onSubmitAnswer` / `onWrongAttempt`.',
  ];

  if (options.includeComplexityVariation) {
    lines.push(
      '',
      '## 4. Складність і варіативність (де доречно)',
      '- Заклади 3 рівні складності (`scaffold` / `core` / `extension`) і параметризовані параметри (швидкість, кут, запас ресурсів, `seed`, допуск точності `tolerance`), щоб гру можна було використовувати і як тренажер у темі, і як фінальний челендж.'
    );
  }

  lines.push(
    '',
    '## Паспорт для реєстрації в базі / каталозі проєкту (додай у коментар наприкінці файлу)',
    '- Сформуй короткий JSON/YAML-блок із полями: `engineId` (kebab-case), `title`, `subject`, `gradeBands`, `engineRole: "sandbox_game"`, `sandboxPalette: "combine_theme" | "game_native"`, `supportsCompactCard: true|false`, `accessTier: "free_card" | "lesson_unlock" | "invest_exclusive"`, `unlockCostInvestment` (0 для вільного доступу або ціна в балах «за науку»), `defaultConfig` (мінімальний приклад параметрів).'
  );

  const promptText = lines.join('\n');
  return {
    promptText,
    lineCount: promptText.split('\n').length,
    charCount: promptText.length,
    estimatedTokens: estimatePromptTokens(promptText),
    includedBlockTypes: ['block_interactive_sandbox', 'block_boss_challenge'],
    includedWidgetIds: [],
    includedEngineIds: ['sandbox-game-bridge'],
  };
}

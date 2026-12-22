import {
  GRADE_BAND_OPTIONS,
  PROMPT_SUBJECT_OPTIONS,
} from './promptTagRegistry';
import {
  ComposedPromptResult,
  NARRATIVE_MODE_OPTIONS,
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
  const isFeatured = options.externalGameTier === 'featured_boss';
  const narrativeMeta = options.narrativeMode
    ? NARRATIVE_MODE_OPTIONS.find((n) => n.id === options.narrativeMode)
    : undefined;
  const topicText =
    options.lessonTitle?.trim() ||
    (isBookScope ? 'Серія рівнів під розділи курсу' : 'Тема за обраним предметом');
  const bookMeta = options.bookTitle?.trim()
    ? `Підручник/курс: «${options.bookTitle.trim()}»`
    : '';

  const tierLine = isFeatured
    ? '- Масштаб «Вітринна / фінальна гра (featured)»: 1–2 ключові ігри на предмет, виразний арт, кілька хвиль/рівнів `levels[]` (або фінальний бос курсу).'
    : '- Масштаб «Мікро-аркада під слайд (simple)»: 1 самодостатній `index.html` (бюджет ≤650 рядків, 15–28 КБ), 1 ясна механіка, 3–5 швидких завдань для розширення й закріплення після слайда теорії.';

  const lines: string[] = [
    ...(options.includePlatformConceptIntro ? [PLATFORM_CONCEPT_INTRO_BLOCK, ''] : []),
    isBookScope
      ? '# СПЕЦИФІКАЦІЯ HTML5/CANVAS-ГРИ (РІВНІ ДЛЯ ВСЬОГО КУРСУ)'
      : '# СПЕЦИФІКАЦІЯ АВТОНОМНОЇ CANVAS-МІНІГРИ ДЛЯ УРОКУ',
    `Контекст: ${gradeMeta.label} · ${subjectDisplay}${bookMeta ? ` · ${bookMeta}` : ''} · ${isBookScope ? 'Рівні' : 'Тема'}: «${topicText}»`,
    tierLine,
    ...(narrativeMeta
      ? [
          `- Сюжет (${narrativeMeta.label}): ${
            narrativeMeta.id === 'story_bible'
              ? '1–2 персонажі з BIBLE, короткі 1-рядкові репліки, без перевантажених діалогів.'
              : narrativeMeta.id === 'practical'
              ? 'чистий тренажер без персонажів і зайвої історії — максимум дії по темі.'
              : 'легка обрамлювальна репліка на старті та фокус на дії.'
          }`,
        ]
      : []),
    ...(isBookScope
      ? [
          '- Режим книги: підтримай `levels[]` (вибір за `GAME_CONFIG.levelId`), щоб одну гру підключати і в окремі уроки, і у фінал.',
        ]
      : []),
    '',
    '## 1. Формат, вхідні дані і безпека (`<iframe sandbox="allow-scripts">`)',
    '- ОДИН самодостатній `index.html` (`<canvas>` + компактний DOM HUD без CDN, шрифтів, мережі й `innerHTML` з текстом). БЕЗ `cookie`, `eval`, `new Function` і прямого `localStorage` (`try/catch` лише для рекордів `featured`).',
    '- Чиста модель: `clampConfig(cfg)`, `generateSession()`, `stepState(dt)` (`dt = Math.min(0.05, rawDt)`), пауза на `visibilitychange`. У `COMBINE_INIT.config` підтримай `GAME_CONFIG.compact`, `isReadOnly`, `tasks[]` і `storyContext` (із запасним вбудованим генератором).',
    '- Персонажі: якщо задано `characterId`, бери графіку з `COMBINE_INIT.characters[id]` (окремий ключ на кожного!), fallback — статичний кружечок із літерою.',
    '',
    '## 2. Теми, палітра та гендерна нейтральність',
    '- Усі кольори через CSS-змінні (`--bg`, `--surface`, `--surface-alt`, `--border`, `--text`, `--accent`, `--ok`, `--warn`) і `PALETTE` (без зашитих кольорів). Підтримай `combine_theme` (`isMono: true` → форма/штриховка) і стриману `game_native` (без неону/гіперстимуляції).',
    '- Усі підписи/відзнаки — гендерно-нейтральні (без «дослідник/переможець/упорався»; вживай «Точність», «Витримка», «Вдалося»).',
    '',
    '## 3. Міст `postMessage` + паспорт',
    '- У `<head>` `<script type="application/json" id="game-passport">`: `engineId`, `title`, `subject`, `gradeBands`, `engineRole: "sandbox_game"`, `sandboxPalette: "combine_theme" | "game_native"`, `themePolicy: "user_toggle"`, `supportsCompactCard`, `accessTier`, `unlockCostInvestment`, `defaultConfig`.',
    '- Події: надсилає `GAME_READY`, `GAME_WRONG` (`{ signature, misconceptionHint }`), `GAME_REQUEST_INPUT` (компактний ввід комбайна: `int`|`decimal`|`signed`|`fraction`|`pair`) та `GAME_SUBMIT` (`{ completed, score, missedItems, roundsLog[], reflectionSummary? }`). Слухає `COMBINE_INIT`, `COMBINE_THEME`, `COMBINE_INPUT_VALUE`, `COMBINE_RESET`. Dev-бар (`window.parent === window`) для перемикання тем.',
    '',
    '## 4. Анти-вгадування, `Freeze & Confirm` і ввід',
    '- БЕЗ 2-кнопкового вгадування: 3–4 правдоподібні дистрактори або прямий ввід/перетягування/Canvas (приймай `.`, `,`, `б`/`ю` між цифрами).',
    '- `Freeze & Confirm`: після відповіді ЗАМОРОЗЬ результат і пояснення на екрані до натискання `[Далі →]` (без миттєвого автоскидання!). Закріпи кнопки `Підтвердити` і `Скасувати / Підказка`.',
    '',
    '## 5. Контракт адаптивного масштабування (без фіксованих розмірів)',
    '- ЗАБОРОНЕНО: `max-width: 880px`, `max-width: 1280px`, `min-height: 100dvh`, `calc(100dvh - 185px)`, `100vw` / `100vh`.',
    '- ОБОВ’ЯЗКОВО flex-стовпець: `html, body { height: 100%; overflow: hidden; }`, `[data-combine-root] { height: 100%; width: 100%; display: flex; flex-direction: column; }`, `[data-combine-stage] { flex: 1; min-height: 0; }`.',
    '- ОБОВ’ЯЗКОВО `ResizeObserver` на `[data-combine-stage]` + `scale = Math.min(rect.width / W, rect.height / H)` (чистий fit). Адаптивна сітка варіантів: `1` в ряд (вузький екран), `2×2` (планшет), `4` в ряд (широкий екран).',
    '',
    '## 6. Економний бюджет ефектів',
    '- 600–750 рядків, 1 ясна механіка: ≤15 частинок (краще 0), без `backdrop-filter`/blur і важких `box-shadow` (посилені ефекти — лише у `featured_boss`). Без мерехтіння у спокої.',
  ];

  if (options.includeComplexityVariation) {
    lines.push(
      '',
      '## 7. Складність і варіативність (де доречно)',
      '- 3 рівні (`scaffold`/`core`/`extension`) і параметри (`seed`, швидкість, `tolerance`).'
    );
  }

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

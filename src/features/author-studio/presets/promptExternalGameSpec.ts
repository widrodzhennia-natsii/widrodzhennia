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
    '## 1. Формат і безпека для `<iframe sandbox="allow-scripts">`',
    '- ОДИН самодостатній `index.html` (`<canvas>` + компактний DOM HUD/кнопки без CDN, зовнішніх шрифтів, мережі чи `innerHTML` з текстом).',
    '- Ізольований iframe БЕЗ `allow-same-origin`: ЗАБОРОНЕНО `cookie`, `window.persistentStorage`, `eval`, `new Function` і небезпечний `localStorage` (якщо є рекорди у featured — ЛИШЕ всередині `try { ... } catch {}`).',
    '- Чиста модель без DOM: `clampConfig(cfg)`, `generateSession()`, `stepState(dt)` з `dt = Math.min(0.05, rawDt)`, паузою на `visibilitychange`, Canvas під `ResizeObserver`/container rect (НЕ `100vw` чи `position: fixed`).',
    '- У `COMBINE_INIT.config` підтримай `GAME_CONFIG.compact` (`true` — 1 швидкий раунд у картці уроку; `false` — повна сесія) і `isReadOnly`.',
    '',
    '## 2. Теми, палітра та Ч/Б доступність (обов’язково)',
    '- Без зашитих темних/світлих кольорів у модалках чи кнопках (`#0d3032`, `rgba(...)` тощо): усі кольори бери через CSS-змінні (`--bg`, `--surface`, `--surface-alt`, `--border`, `--text`, `--ink`, `--accent`, `--ok`, `--warn`) та об’єкт `PALETTE`.',
    '- Підтримай обидва режими: `combine_theme` (читає `themeTokens`: `bg, surface, surfaceAlt, border, text, textMuted, accent, ok, warn, err, isMono`; при `isMono: true` дублюй різницю формою або штриховкою) і `game_native` (авторська палітра всередині кореня гри).',
    '',
    '## 3. Протокол мосту `postMessage` + паспорт',
    '- Одразу додай у `<head>` `<script type="application/json" id="game-passport">` з полями: `engineId` (kebab-case), `title`, `subject`, `gradeBands`, `engineRole: "sandbox_game"`, `sandboxPalette: "combine_theme" | "game_native"`, `themePolicy: "user_toggle"`, `supportsCompactCard: true|false`, `accessTier: "free_card" | "lesson_unlock" | "invest_exclusive"`, `unlockCostInvestment` (0 або ціна в балах), `defaultConfig`.',
    '- Міст: при старті шле `GAME_READY` (`{ type: "GAME_READY", supportsThemeBridge: true, version: 1 }`); слухає `COMBINE_INIT` / `COMBINE_THEME` (застосовує `themeTokens` і `sandboxPalette`) та `COMBINE_RESET`; при помилці/завершенні шле `GAME_WRONG` (`{ signature, misconceptionHint }`) і `GAME_SUBMIT` (`{ completed: true, score, missedItems }`).',
    '- Додай компактний Dev-бар (показується лише коли `window.parent === window`) для перемикання `combine_theme ↔ game_native` і тесту в браузері.',
    '',
    '## 4. Анти-вгадування та введення чисел',
    '- ЗАБОРОНЕНО будувати всю гру на виборі з 2 кнопок, де відповідь можна вгадати без обчислень! Давай 3–4 правдоподібні дистрактори з типових помилок АБО пряме числове введення / перетягування / приціл на Canvas у складніших раундах.',
    '- Якщо є поле числового вводу, приймай і `.`, і `,` (включно з випадковими клавішами розкладки `б`/`ю` між цифрами) без відхилення коректної відповіді.',
  ];

  if (options.includeComplexityVariation) {
    lines.push(
      '',
      '## 5. Складність і варіативність (де доречно)',
      '- Заклади 3 рівні (`scaffold` / `core` / `extension`: у фіналі вимагай точне число або 3–4 близькі дистрактори) і параметри (`seed`, швидкість, `tolerance`).'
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

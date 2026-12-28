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
  const hasExplicitNarrativeFlags =
    options.includeStoryFrame !== undefined ||
    options.includeDialogueBlocks !== undefined ||
    options.includeCourseCanon !== undefined ||
    options.purePracticeNoStory !== undefined;
  const narrativeMeta =
    !hasExplicitNarrativeFlags && options.narrativeMode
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
    : '- Масштаб «Мікро-аркада під слайд (simple)»: 1 `index.html` (≤650 рядків, 15–28 КБ), 1 механіка, 3–5 швидких завдань для закріплення після теорії.';

  const composableStoryLine = (() => {
    if (!hasExplicitNarrativeFlags) return '';
    if (options.purePracticeNoStory) {
      return '- Сюжет: чистий тренажер без персонажів і зайвої історії — максимум дії по темі.';
    }
    const parts: string[] = [];
    if (options.includeStoryFrame) parts.push('легка обрамлювальна репліка на старті');
    if (options.includeDialogueBlocks) parts.push('короткі 1-рядкові репліки персонажів');
    if (options.includeCourseCanon) parts.push('узгодження з BIBLE/каноном курсу');
    return parts.length > 0 ? `- Сюжет: ${parts.join(', ')}.` : '';
  })();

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
      : composableStoryLine
      ? [composableStoryLine]
      : []),
    ...(isBookScope
      ? [
          '- Режим книги: підтримай `levels[]` (вибір за `GAME_CONFIG.levelId`), щоб одну гру підключати і в окремі уроки, і у фінал.',
        ]
      : []),
    '',
    '## 1. Формат, сценарій vs оболонка і безпека (`<iframe sandbox="allow-scripts">`)',
    '- ОДИН самодостатній `index.html` (`<canvas>`+HUD без CDN/мережі/`innerHTML` із текстом/`cookie`/`eval`/`new Function`; `localStorage` у `try/catch`).',
    '- **Сценарій задач (`tasks[]`, `storyContext`)** vs **Оболонка гри**: `GAME_CONFIG.compact`, `isReadOnly`, `depthMode` (`COMBINE_INIT.config.depthMode`), `tasks[]` (`{id,prompt,options[],expected,hint,difficulty}`), `storyContext`.',
    '- Модель: `clampConfig(cfg)`, `generateSession()`, `stepState(dt)` (`dt = Math.min(0.05, rawDt)`), пауза на `visibilitychange`.',
    '- Персонажі (`characterId`): `COMBINE_INIT.characters[id]`, fallback — кружечок із літерою.',
    '',
    '## 2. Теми та гендерна нейтральність',
    '- `sandboxPalette`: `"combine_theme"` (CSS `--bg`,`--surface`,`--surface-alt`,`--border`,`--text`,`--accent`,`--ok`,`--warn`; `isMono`→форма/штрих) або `"game_native"` (спокійна `PALETTE`); `themePolicy:"user_toggle"`.',
    '- Мова: гендерно-нейтральні підписи («Точність», «Витримка», «Вдалося»).',
    '',
    '## 3. Міст `postMessage` + паспорт',
    '- `<script type="application/json" id="game-passport">` (`<head>`): `engineId`,`title`,`subject`,`gradeBands`,`engineRole:"sandbox_game"`,`sandboxPalette:"combine_theme"|"game_native"`,`themePolicy:"user_toggle"`,`supportsCompactCard`,`accessTier`,`unlockCostInvestment`,`defaultConfig`,`attribution:{originKind,aiModel,aiSharePercent,humanSharePercent,humanRoles,reviewStatus:"unverified",licenseId}`.',
    '- Вихід: `GAME_READY`, `GAME_WRONG` (`{signature,expected,actual,misconceptionHint}`), `GAME_REQUEST_INPUT` (`int`|`decimal`|`signed`|`fraction`|`pair`), `GAME_SUBMIT` (`{completed:true,score,missedItems[],roundsLog:[{roundIndex,promptText,userAnswer,expectedAnswer,wrongAttempts[],attempts,firstTry,hintUsed?,practicalOutcome?,storyNote?}],practicalTotals?,reflectionSummary?}`). При рестарті в `challenge` `wrongAttempts[]` у `roundsLog[]` накопичується.',
    '- Вхід: `COMBINE_INIT`,`COMBINE_THEME`,`COMBINE_INPUT_VALUE`,`COMBINE_RESET`. Dev-бар (`window.parent===window`). `reflectionSummary`: таблиця+`thinkPrompt`.',
    '- Урок: `block_interactive_sandbox` (`engineId:"<id>"`,`blockRoleTag:"sandbox_game"`,`optional:true`) — тихий пропуск без `games/<id>/index.html`.',
    '',
    '## 4. `Freeze & Confirm`, кнопки і матриця',
    '- БЕЗ 2-кнопкового вгадування: 3–4 опції або ввід/Canvas (`.`,`,`,`б`/`ю`).',
    '- `Freeze & Confirm`: після відповіді заморозь пояснення до `[Далі →]` (БЕЗ `setTimeout(..., 360)` автоскидання!).',
    '- Вікова × предметна матриця кнопок: `Підтвердити` і `Скасувати / Підказка`; прокрутка (4–8 опц.); для `scaffold` — `tasks[].hint`.',
    '',
    '## 5. Контракт адаптивного масштабування',
    '- ЗАБОРОНЕНО: `max-width: 880px`, `1280px`, `min-height: 100dvh`, `calc(100dvh - 185px)`, `100vw`/`100vh`.',
    '- Flex: `html,body{height:100%;overflow:hidden}`, `[data-combine-root]{height:100%;width:100%;display:flex;flex-direction:column}`, `[data-combine-stage]{flex:1;min-height:0}`.',
    '- `ResizeObserver` на `[data-combine-stage]` + `scale = Math.min(rect.width / W, rect.height / H)`. Опції: `1` в ряд (вузький екран), `2×2` (планшет), `4` в ряд (широкий екран).',
    '',
    '## 6. Економний бюджет ефектів',
    '- ≤750 рядків, 1 механіка: ≤15 частинок (краще 0), без `backdrop-filter`/важких `box-shadow` (посилені — лише `featured_boss`), без мерехтіння.',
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

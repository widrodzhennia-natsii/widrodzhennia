# Етап 5: Регресійні тести та ручна перевірка

## Мета
Підтвердити, що всі три проблеми (запуск мініігор, миготіння формул, переформатування та миготіння інлайнів у діалогах) повністю усунені, а наявні контракти безпеки, архітектури та офлайн-роботи збережені.

## 1. Автоматичні тести (Vitest)

### Нові юніт-тести, які треба додати по завершенні Етапів 1–4
1. **Етап 1 (`externalizeInlineScripts.test.ts`):**
   - JS-скрипти без `type`, з `text/javascript`, `application/javascript`, `module` виносяться в `blob:` URL зі збереженням `id`/`type`/`defer`/`async` та порядку.
   - `<script type="application/json" id="game-passport">` і інші не-JS типи лишаються інлайновими незміненими.
   - Зовнішні/вже з `src` скрипти не ламаються.
   - Рядок `"</script>"` всередині JS-літерала чи коментаря не обриває тег передчасно.
   - Cleanup викликає `URL.revokeObjectURL` рівно для кожного створеного URL.
   - Поведінка на великому реальному HTML (`sorting-mayhem-rumb/index.html`, ~175 KB).
2. **Етап 2 (`mathFormulaRendererCache.test.tsx`):**
   - `preloadKatex()` дедуплікує паралельні виклики (один проміс / одне завантаження).
   - Після `await preloadKatex()` новий `<MathFormulaRenderer latex="\frac{1}{3}" />` рендерить KaTeX синхронно на першому кадрі (без появи `plainFallback`).
   - `getCachedKatex()` повертає `null` до завантаження і модуль після.
   - Немає SSR warning при рендері без `window`.
3. **Етап 3 (`dialogueInlineReveal.test.tsx`):**
   - Під час проміжного стану друку текст із `$\frac{1}{3}$` і `[[ortho:...]]` не перетворюється на сирий `1/3` і не втрачає класи підсвічування.
   - Кількість/ідентичність кореневого контейнера не змінюється між `isComplete = false` і `isComplete = true` (немає swap `<p>` → `<RichBlockText>`).
   - `typewriterPlainText` лишається лише в `sr-only` / аудіо / `ReadAloudBar`.
   - При зміні `text` без зміни `key` компонент не мигає старим завершеним станом.
   - Інтерактивний `{{widget:...}}` лишається неактивним під час друку та вмикається по завершенню або при skip.
4. **Етап 4 (`pipelineSanitizerCanonicalTypes.test.ts` та `useResolvedCanvasGame.test.ts`):**
   - Для кожного з 5 типів (`block_cloze_fill`, `block_matching_pairs`, `block_ordering_sequence`, `block_bias_detector`, `block_branching_decision`) санітайзер повертає `changed === false`.
   - `useResolvedCanvasGame` синхронно віддає bundled-гру з `isLoading === false`, але коректно підтримує сценарій суто імпортованої гри з IndexedDB.

### Обов'язковий прогін наявних тестових наборів
```bash
npx vitest run \
  src/engines/external-canvas/__tests__/externalCanvasGameHost.test.ts \
  src/features/story-player/__tests__/slidesViewportAndInlineCallout.test.ts \
  src/core/utils/__tests__/formatMathAndNewlines.test.ts \
  src/core/utils/__tests__/doubleBracketMarkup.test.ts \
  src/core/diagrams/__tests__/readabilityFixes.test.ts \
  src/core/pedagogy/__tests__/microFeedExtractorAndDeck.test.ts \
  src/core/__tests__/stage10HygieneAndSecurity.test.ts
```
- **Відомі pre-existing падіння (не з цього завдання, не плутати з регресіями):**
  1. `src/core/__tests__/stage10HygieneAndSecurity.test.ts:151` — очікує відсутність `bun.lock` (файл уже лежить у корені поряд із `package-lock.json`). CSP-перевірка у цьому ж файлі (рядки 171–179) **має** проходити!
  2. `src/core/__tests__/stage9ModularArchitecture.test.ts:115` — `src/features/story-player/pipeline/useQuestNavigation.ts` має 399 рядків при ліміті 350.

### Збірка та статичні перевірки
- `npm run build` — має пройти чисто, перевірити розмір і склад чанків KaTeX (`.woff2`) та відсутність помилок у Workbox precache.
- Перевірка типів (`tsc --noEmit`) і лінт (якщо налаштовані в `package.json`).

## 2. Матриця ручної перевірки (QA)

Перевірити у **Production build** (`npm run build` + `vite preview`), **Web dev**, та **Tauri WebView** (за наявності збірки).

### A. Мініігри та CSP
- [ ] `fraction-brew`: запускається без CSP-помилок у DevTools Console, надсилає `GAME_READY`, реагує на тему (`COMBINE_THEME`), ігровий цикл працює.
- [ ] `rumb-great-escape`: запускається без CSP-помилок, `<script id="model">` доступний, звук/керування працюють.
- [ ] `sorting-mayhem-rumb`: запускається без CSP-помилок, `localStorage` у `try/catch` не кидає uncaught exception, працює в обох темах.
- [ ] Імпортована користувацька HTML5-гра (якщо є тестовий файл): санітизується, не може завантажити зовнішні ресурси, але виконує власний інлайновий JS.
- [ ] Перемикання між двома іграми підряд: друга гра стартує чисто, немає помилок завантаженого `blob:` (ERR_FILE_NOT_FOUND / revoked prematurely).
- [ ] Перемикання світлої/темної теми під час активної гри миттєво оновлює тему гри.
- [ ] Для вбудованих ігор немає миготіння напису `"Завантаження Canvas-гри…"`.
- [ ] Перевірка в Chromium та Safari/WebKit (критично для поведінки `blob:` у `iframe srcdoc sandbox="allow-scripts"`).

### B. Формули KaTeX
- [ ] Відкрити урок із формулами — на 1-му, 2-му та наступних слайдах формули з'являються одразу у фінальному KaTeX-вигляді (без спалаху `1/3` або сирого LaTeX).
- [ ] Перемикання в режимі «Слайди» та режимі «Документ» — немає FOUC або стрибків висоти формул.
- [ ] Картки `MicroFeedModal` (`AnchorAndConceptFrameBody`) — формули одразу готові при свайпі.
- [ ] `TheoryAndFactBlock`, `MathExpressionInput`, `FractionsAndAlgebraWidgets` — немає миготіння при відкритті/вводі.
- [ ] Офлайн-режим (DevTools → Offline після першого завантаження): формули й шрифти KaTeX рендеряться без помилок.

### C. Діалоги та інлайнове форматування
- [ ] Репліка з дробами `$\frac{1}{3}$` друкується без перетворення `1/3` → горизонтальний дріб.
- [ ] Репліка з `[[ortho:...]]`, `[[subj:...]]`, `[[thesis:...]]`, `**жирним**`, `*курсивом*`, `` `кодом` ``, морфемами та callout-виносками: усі підсвічування з'являються одразу в процесі друку й не «вистрибують» у кінці.
- [ ] Висота картки `DialogueCard` не стрибає в момент завершення анімації.
- [ ] Клік для пропуску анімації миттєво показує всю репліку без блимання.
- [ ] Звук друку та `ReadAloudBar` працюють природно (читають чистий текст, а не LaTeX-розмітку).
- [ ] З `prefers-reduced-motion: reduce` діалог одразу показує повну відформатовану репліку.

### D. Нові типи блоків плеєра сценаріїв
- [ ] Уроки з `block_cloze_fill`, `block_matching_pairs`, `block_ordering_sequence`, `block_bias_detector`, `block_branching_decision` відкриваються, зберігають прогрес і не створюють зайвих перезаписів при санітизації.

## Критерії завершення всього плану
- Усі 5 пунктів у `CHECKLIST.md` позначені `[x]`.
- Усі нові та релевантні наявні тести зелені (окрім двох відомих pre-existing пунктів).
- У ручній QA-матриці не залишилося жодного відкритого блокера для web та Tauri WebView.

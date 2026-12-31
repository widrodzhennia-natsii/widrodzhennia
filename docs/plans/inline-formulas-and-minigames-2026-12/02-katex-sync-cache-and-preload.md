# Етап 2: Синхронний кеш і передзавантаження KaTeX

## Мета
Повністю прибрати миготіння формул (підміну текстового fallback на відрендерений KaTeX після першого кадру) при перемиканні кроків сценарію, карток мікрофіду та інших екранів.

## Діагноз (першопричина)
- У `/src/components/ui/richtext/MathFormulaRenderer.tsx` (рядки 8–17, 42–71) бібліотека `katex` і стилі `katex/dist/katex.min.css` завантажуються асинхронно через `loadKatex()` усередині `useEffect`.
- Завантажений модуль **не кешується синхронно** на рівні модуля.
- Наслідок: навіть після того як KaTeX уже завантажено в пам'ять, **кожен новий** `<MathFormulaRenderer>` під час монтування (наприклад, на наступному кроці слайду або після завершення анімації) на першому кадрі малює `{plainFallback}` (наприклад, `1/3`), і лише в наступному циклі `useEffect` підміняє DOM на KaTeX.
- Усі компоненти, що страждають від цієї проблеми:
  1. `/src/components/ui/RichBlockText.tsx`
  2. `/src/features/story-player/blocks/TheoryAndFactBlock.tsx`
  3. `/src/features/micro-feed/frames/AnchorAndConceptFrameBody.tsx`
  4. `/src/components/learning/MathExpressionInput.tsx`
  5. `/src/components/widgets/stem/FractionsAndAlgebraWidgets.tsx`

## Цільова архітектура

### 1. Синхронний кеш модуля та дедуплікація завантаження в `MathFormulaRenderer.tsx`
- Завести модульні змінні:
  - `cachedKatexModule: KatexLike | null = null`
  - `katexLoadPromise: Promise<KatexLike> | null = null`
  - `isKatexCssReady: boolean = false` (якщо CSS вантажиться динамічно, або гарантувати статичний/попередньо завантажений імпорт CSS).
- Експортувати:
  - `getCachedKatex(): KatexLike | null` — синхронно повертає готовий модуль або `null`.
  - `preloadKatex(): Promise<KatexLike>` — ідемпотентна функція: якщо модуль уже в кеші, одразу повертає `Promise.resolve(cachedKatexModule)`; якщо завантаження вже триває, повертає наявний `katexLoadPromise`; після успіху записує `cachedKatexModule` і лише тоді резолвить проміс.
  - `renderLatexSync(latex: string, displayMode: boolean): string | null` — якщо `cachedKatexModule` готовий, синхронно повертає HTML через `cachedKatexModule.renderToString(latex, { displayMode, throwOnError: false, strict: 'ignore', output: 'htmlAndMathml' })` (уточнити параметри безпеки, які вже використовуються у файлі, наприклад `trust: false`).
- **Важливо щодо безпеки:** перед використанням HTML від KaTeX перевірити поточний спосіб рендеру в `MathFormulaRenderer.tsx`. Якщо зараз використовується `katex.render(latex, containerRef.current, options)` (безпечна пряма побудова DOM без `dangerouslySetInnerHTML`), можна зберегти обидва чисті варіанти:
  - Кешований синхронний `katex.render` всередині `useLayoutEffect` (відбувається **до** paint браузера, тобто без жодного видимого миготіння fallback!) — цей підхід уникає `dangerouslySetInnerHTML` і не створює зауважень лінтера/безпеки.
  - Якщо потрібен SSR або вимір ширини в одному проході — окремо перевірити `useLayoutEffect` (і безпечний fallback `useEffect` у середовищах без DOM / SSR).

### 2. CSS і шрифти KaTeX без FOUC
- Перевірити, як зараз підключається `katex/dist/katex.min.css`:
  - Варіант 1 (найстабільніший для офлайн-платформи): статичний імпорт `katex/dist/katex.min.css` у точці входу або в `MathFormulaRenderer.tsx`, щоб стилі й `@font-face` були готові разом із застосунком. Оцінити приріст бандлу (стилі KaTeX відносно невеликі; головний обсяг — шрифти, які браузер підвантажує ліниво за `@font-face`).
  - Варіант 2 (якщо критично тримати мінімальний початковий CSS): завантажувати `katex/dist/katex.min.css` усередині `preloadKatex()` і вважати `isKatexReady === true` тільки після `Promise.all([import('katex'), import('katex/dist/katex.min.css')])`.
- Перевірити Workbox precache у `/vite.config.ts:73` (`**/*.{js,css,html,woff2,svg}`): чи потрапляють шрифти KaTeX `.woff2` у прекеш для офлайн-режиму та чи не спричиняють затримку на першому показі формули. За потреби обмежити/перевірити підмножину форматів (сучасним браузерам потрібні лише `woff2`).

### 3. Проактивне передзавантаження (`preloadKatex()`)
Викликати `preloadKatex()` заздалегідь (до першого монтування слайдів із формулами):
- При вході в `QuestPipeline` (`/src/features/story-player/QuestPipeline.tsx`), щойно обрано квест або на idle (`requestIdleCallback` із fallback `setTimeout`).
- При відкритті `MicroFeedModal` (`/src/features/micro-feed/...`).
- Опціонально: у `/src/main.tsx` через відкладений `requestIdleCallback`, щоб до першого кліку користувача KaTeX майже гарантовано був у пам'яті.
- **Увага:** не затримувати перший рендер застосунку; `preloadKatex()` завжди викликається fire-and-forget із безпечним `.catch(() => {})`, щоб офлайн/помилка мережі не падала з unhandled rejection.

### 4. Поведінка під час холодного старту (до завершення першого завантаження)
- Якщо формула все ж рендериться в перші мілісекунди до завантаження KaTeX:
  - Рендерити `plainFallback` із акуратним `opacity`/стабільною висотою або плавною заміною через `useLayoutEffect`, щойно `katexLoadPromise` завершиться.
  - Переконатися, що всі 5 місць використання (`RichBlockText`, `TheoryAndFactBlock`, `AnchorAndConceptFrameBody`, `MathExpressionInput`, `FractionsAndAlgebraWidgets`) автоматично отримують прискорення через спільний `MathFormulaRenderer`.
- Окремо перевірити, що `MathFormulaRenderer` у режимі тестування (Vitest / jsdom / SSR) не видає warning про `useLayoutEffect` на сервері (використовувати утиліту `const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect`).

## Файли, які змінюються
- `/src/components/ui/richtext/MathFormulaRenderer.tsx` (синхронний кеш, `preloadKatex`, `getCachedKatex`, `useIsomorphicLayoutEffect`, очікування CSS)
- `/src/features/story-player/QuestPipeline.tsx` (виклик `preloadKatex()` при вході в квест)
- `/src/features/micro-feed/` (точка входу `MicroFeedModal` — перевірити точний файл і додати `preloadKatex()`)
- `/src/main.tsx` (опціональний idle-прогрів `preloadKatex()`)
- За потреби `/vite.config.ts` (лише якщо перевірка покаже проблему з прекешем шрифтів KaTeX `.woff2`)

## Критерії приймання
- Після першого завантаження KaTeX перемикання між кроками з формулами в `QuestPipeline`, `TheoryAndFactBlock`, `AnchorAndConceptFrameBody`, `MathExpressionInput` і `FractionsAndAlgebraWidgets` **ніколи** не показує `plainFallback` на першому кадрі.
- `RichBlockText` і `DialogueCard` (після Етапу 3) одразу отримують синхронно відрендерений KaTeX.
- Немає `dangerouslySetInnerHTML`, нових попереджень у консолі або React SSR hydration warning.
- Тест, який викликає `await preloadKatex()`, а потім монтує `<MathFormulaRenderer latex="\frac{1}{3}" />`, підтверджує наявність розмітки KaTeX (`.katex`) синхронно вже на першому рендері.
- Наявні тести `formatMathAndNewlines.test.ts` та `doubleBracketMarkup.test.ts` лишаються зеленими.

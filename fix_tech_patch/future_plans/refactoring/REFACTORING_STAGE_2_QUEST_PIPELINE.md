# Етап 2 рефакторингу: Плеєр квесту (`QuestPipeline`), діаграми та форматування тексту

> **Належить до:** [`REFACTORING_MASTER_PLAN.md`](./REFACTORING_MASTER_PLAN.md)  
> **Передумова:** Завершено [Етап 1](./REFACTORING_STAGE_1_CONTENT_AND_PARSERS.md) (канонічні поля `StoryBlock`)  
> **Загальний обсяг до розбиття:** `3 911` рядків (`QuestPipeline.tsx` — 2 321, `BlueprintDiagramCard.tsx` — 957, `RichBlockText.tsx` — 633)

---

## 1. Діагноз проблем

1. **`src/features/story-player/QuestPipeline.tsx` (2 321 рядок):**
   - **`resolveBlueprintProgression` (рядки `107–190`):** чиста логіка розрахунку прогресу блупрінта вбудована прямо у файл UI-плеєра.
   - **`StepBlockCard` (рядки `191–1691` — 1 500 рядків у одному компоненті!):**
     - Містить 10 масивних JSX-гілок підряд: `block_dialogue` (`312`), `block_anchor_fact` (`331`), `block_theory_rule` (`427`), `block_interactive_sandbox` (`537`), `block_recognition_quiz` (`594`), `block_notebook_task` (`800` — майже 300 рядків), `block_boss_challenge` (`1099` — ~266 рядків), `block_somatic_pause` (`1365`), `block_text_marking` (`1400`), `block_logic_review` (`1432` — ~210 рядків) + fallback (`1641`).
     - Усередині гілок дублюється обробка підказок (`HintGate`), повернення до теорії (`handleGoToTheory`), розгортання повного конспекту та виклики `RichBlockText` із довгими фолбек-ланцюжками.
     - Компонент неможливо повторно використати у `AuthorStudio` для живого прев’ю кроку, через що в Студії автора написана паралельна копія рендерингу блоків.
   - **`QuestPipeline` (рядки `1693–2321`):** одночасно керує режимами щільності (`slides` / `cascade` / `document`), `ResizeObserver`/скрол-трекером (`docContainerRef` + `requestAnimationFrame`), фільтрацією практичних кроків, інтеграцією `useAttemptTracker` / `useHintGate`, верхнім тулбаром щільності, мобільним мікро-якорем (`~75px`) та фінальною карткою завершення з `RealWorldBridgeCard`.
   - Списки підтримуваних типів блоків продубльовані у 4 місцях файлу (`1646`, `1766`, `1795`, `2038`).

2. **`src/features/story-player/BlueprintDiagramCard.tsx` (957 рядків):**
   - Зберігає 35-ключовий словник `KEY_TRANSLATIONS`, форматувальник одиниць `formatBlueprintSpec`, математичні утиліти та десяток геометричних/фізичних SVG-візуалізацій (трикутники, прямокутники, кола, важелі, координатні осі).

3. **`src/components/ui/RichBlockText.tsx` (633 рядки):**
   - Поєднує ручний сканер збалансованих дужок `findMatchingDoubleBraceClose` / `findMatchingDoubleBracketClose`, токенізатор `scanInlineTokens`, санітайзер тексту, 4 регулярні вирази лінз (`LENS_NUMBER_RE`, `LENS_CAUSE_RE`, `LENS_RULE_RE`, `LENS_FACT_RE`) і React-рендер віджетів, математичних виразів та діаграм.

---

## 2. Цільова структура модулів

### 2.1. Модульні блоки плеєра `src/features/story-player/blocks/`
Спільний набір чистих UI-блоків, придатний і для `QuestPipeline`, і для `AuthorStudio` (`previewMode`):
- `src/features/story-player/blocks/blockCapabilities.ts` (~80 рядків): єдине джерело істини для класифікації типів блоків (`isInteractiveBlock`, `isTheoryOrFactBlock`, `BLOCK_DISPLAY_LABELS`).
- `src/features/story-player/blocks/SharedBlockChrome.tsx` (~140 рядків): спільна обгортка кроку, кнопка озвучення/спікера, блок теорії-повернення та інтеграція `HintGate` / `TheoryPeekDrawer`.
- `src/features/story-player/blocks/TheoryAndFactBlock.tsx` (~170 рядків): `block_anchor_fact` + `block_theory_rule` (кольорові акценти, згортання/розгортання деталей, `BlueprintDiagramCard`, `Tangle` reset).
- `src/features/story-player/blocks/DialogueAndSomaticBlock.tsx` (~120 рядків): `block_dialogue` + `block_somatic_pause`.
- `src/features/story-player/blocks/RecognitionQuizBlock.tsx` (~210 рядків): вибір відповіді, перемішування з `variantNonce`, реакція персонажа, ескалація підказки.
- `src/features/story-player/blocks/NotebookAndBossBlock.tsx` (~320 рядків або 2 файли: `NotebookTaskBlock.tsx` + `BossChallengeBlock.tsx`): перевірка числових/текстових/дробових відповідей, золотий макро-бос, багатокрокові перевірки, `CatchFormulaMiniGame` / інтерактивні вправи.
- `src/features/story-player/blocks/LogicReviewBlock.tsx` (~200 рядків): аргументація/логічна перевірка кроків.
- `src/features/story-player/blocks/InteractiveSandboxBlock.tsx` (~110 рядків): інтеграція `EngineHost` (`var-engine`) + інлайн-текст завдання.
- `src/features/story-player/blocks/StoryBlockRenderer.tsx` (~110 рядків): легкий диспетчер-роутер усіх типів блоків із безпечним fallback-блоком.

### 2.2. Контролери й субкомпоненти `src/features/story-player/`
- `src/features/story-player/blueprintProgression.ts` (~95 рядків): винесена функція `resolveBlueprintProgression`.
- `src/features/story-player/hooks/useDocumentScrollTracker.ts` (~110 рядків): RAF-відстеження активного кроку у режимах `cascade`/`document`, автоскрол до кроку, робота з `docContainerRef`.
- `src/features/story-player/hooks/usePracticeTaskFilter.ts` (~85 рядків): режим «Тільки задачі», перехід до опорної теорії та повернення назад без втрати контексту.
- `src/features/story-player/components/DensityToolbar.tsx` (~120 рядків): перемикач `slides` / `cascade` / `document`, прогрес квесту, лічильник практик.
- `src/features/story-player/components/QuestCompletionSummary.tsx` (~190 рядків): фінальна статистика, XP/монети/значки, `RealWorldBridgeCard`, кнопка нагородної міні-гри / нового квесту.
- `src/features/story-player/QuestPipeline.tsx` (**~260–320 рядків**): чистий оркестратор стану уроку, делегує рендер `StoryBlockRenderer`, `DensityToolbar` та `QuestCompletionSummary`.

### 2.3. Дроблення `BlueprintDiagramCard` та `RichBlockText`
- `src/features/story-player/diagrams/blueprintSpecMeta.ts` (~110 рядків): `KEY_TRANSLATIONS`, `formatBlueprintSpec`, `toFiniteNumber`.
- `src/features/story-player/diagrams/GeometryBlueprintSvg.tsx` (~280 рядків): геометричні фігури, кути, масштабні підписи з anti-overlap.
- `src/features/story-player/diagrams/PhysicsAndMathBlueprintSvg.tsx` (~250 рядків): сили, баланси, графи, діаграми.
- `src/features/story-player/BlueprintDiagramCard.tsx` (~150 рядків): картка-обгортка, таблиця специфікацій + виклик відповідної SVG-сцени.
- `src/components/ui/richtext/inlineTokenScanner.ts` (~220 рядків): `findMatchingDoubleBraceClose`, `findMatchingDoubleBracketClose`, `scanInlineTokens`, `sanitizeProseSegment`.
- `src/components/ui/richtext/textLensHighlighter.tsx` (~110 рядків): регулярні вирази й підсвітка `TextLensMode`.
- `src/components/ui/RichBlockText.tsx` (~220 рядків): чистий компонент рендерингу рядків, віджетів `{{...}}` і словникових термінів `[[...]]`.

---

## 3. Конкретний чекліст робіт

- [x] Винести `resolveBlueprintProgression` і класифікатори блоків у `blueprintProgression.ts` (93 рядки) та `blocks/blockCapabilities.ts` (113 рядків), прибравши 4 дубльовані списки типів.
- [x] Перенести всі 10 гілок `StepBlockCard` до `src/features/story-player/blocks/*` (`StoryBlockRenderer`, `TheoryAndFactBlock`, `DialogueAndSomaticBlock`, `InteractiveSandboxBlock`, `RecognitionQuizBlock`, `NotebookTaskBlock`, `BossChallengeBlock`, `LogicReviewBlock`, `blockProps.ts`), впровадивши опцію `previewMode?: boolean` для Етапу 3.
- [x] Винести `useDocumentScrollTracker` (69), `usePracticeTaskFilter` (47), `DensityToolbar` (146), `DocumentNavigationStrips` (133) і `QuestCompletionSummary` (80), зменшивши `QuestPipeline.tsx` з 2 321 до **340 рядків**.
- [x] Розбити `BlueprintDiagramCard.tsx` (957 → **159 рядків**) на `diagrams/blueprintSpecMeta.ts` (118), `diagrams/BlueprintSvgDefs.tsx` (68), `diagrams/GateElevationSvg.tsx` (293) та `diagrams/BridgeAndGenericSvg.tsx` (149).
- [x] Розбити `RichBlockText.tsx` (633 → **255 рядків**) на `richtext/inlineTokenScanner.ts` (330) і `richtext/textLensHighlighter.tsx` (53).
- [x] Пройти `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`) та `npm run audit:ui` (0 помилок, перевірено всі імпорти у залежних модулях).
- [ ] Додаткова ручна перевірка у браузері: перемикання `slides`/`cascade`/`document`, проходження квесту з підказками, `Tangle`-виразами, `TextMarkingBlock` та фінальним екраном.


# Етап 4 (P1): Вертикальний простір під прогресом і шапки блоків без задавлювання

**Чекліст:** [`CHECKLIST.md`](./CHECKLIST.md) · **Першопричина:** розділи 4 і 5 у [`../AUDIT_REPORT_7_ISSUES.md`](../AUDIT_REPORT_7_ISSUES.md)

## Мета
Звільнити вертикальний простір під лінійним прогрес-баром під саму задачу (≥70% висоти екрана) і глобально прибрати нерівномірне задавлювання тексту зліва кнопками дій.

## Частина А — Вертикальний простір (`QuestPipeline.tsx`, `MainHubRouter.tsx`)
1. Об’єднати десктопні хлібні крихти (`MainHubRouter.tsx:164-180`) і `DensityToolbar` (`QuestPipeline.tsx:527-548`) в одну компактну лінію під `ProgressBar`.
2. **`DualPurposeTopicMapBar.tsx`:** у згорнутому стані не рендерити окрему обведену смугу — замінити на компактний чіп-тригер `🗺️ Карта теми` у верхньому рядку (відкриття у popover/drawer).
3. Прибрати дубльований `DualPurposeAnchorBanner` усередині кожного кроку (`StoryBlockRenderer.tsx:283-289`), коли якір уже доступний через верхній чіп.
4. **`zpd.fastTrackOffer` (`QuestPipeline.tsx:592-628`):** прибрати банер над умовою; перенести компактний чіп `⚡ Перейти до виклику` у нижню панель навігації (поруч із `Далі →`) і показувати лише після завершення кроку з `cooldown` ≥2 кроки.
5. **`zpd.scaffoldSupport`:** за замовчуванням згорнутий у 1 рядок із кнопкою `Показати кроки`.

## Частина Б — Глобальний стандарт шапки блоку (текст + кнопки)
1. **Дворядкова структура:**
   - **Рядок 1 (службова шапка):** коротка мітка типу ліворуч + усі кнопки дій праворуч (`ReadAloudBar`, `Інший варіант`, `Теорія (0 ₴)`, `Підказка`, бали).
   - **Рядок 2 (`w-full`):** умова/питання/інструкція **завжди** займає 100% ширини картки.
2. **Першочергово виправити критичні блоки:**
   - `RecognitionQuizBlock.tsx:89-143`
   - `InteractiveSandboxBlock.tsx:107-131`
   - `DialogueAndSomaticBlock.tsx:92-110`
3. **Уніфікувати решту блоків:** `NotebookTaskBlock`, `ClozeFillBlock`, `MatchingPairsBlock`, `LogicReviewBlock`, `OrderingSequenceBlock`, `BossChallengeBlock`, `BranchingDecisionBlock`, `BiasDetectorBlock`, `TheoryAndFactBlock`, `DialogueCard`.
4. **`.flex-prose-safe` (`src/styles/components/primitives.css:71-76`):** збільшити `flex-basis` із `min(240px, 100%)` до `min(340px, 100%)`.

## Критерій приймання
Під `Header` у режимі уроку — не більше 1–2 компактних рядків (+120–180 px висоти для картки). На 768px і 1024px рядок умови в `RecognitionQuizBlock` і `InteractiveSandboxBlock` займає ≥85–95% ширини картки.

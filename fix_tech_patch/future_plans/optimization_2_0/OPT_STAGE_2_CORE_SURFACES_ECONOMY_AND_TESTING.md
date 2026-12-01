# Етап 2 (`P0`). Відкриття схованих модулів, вхідна діагностика, економіка та тести/CI

> **Пріоритет:** `P0` (Максимальна продуктова віддача без написання десятків нових уроків)  
> **Складність:** Середня · **Ресурсозатратність:** Помірна (**5 підкроків**)  
> **Передумова:** Завершено [Етап 1](./OPT_STAGE_1_STABILIZATION_PWA_AND_BUNDLE.md).  
> **Ціль:** Розблокувати вже існуючі 38 інтерактивних рушіїв для учнів, винести вхідну діагностику на видиме місце, замкнути внутрішню економіку та створити автоматизовану страховку (`Vitest` + GitHub CI).

---

## [x] Підкрок 2.1. Синхронізація реєстрів та педагогічних форм у `AuthorStudio`
* **Файли:**
  * `src/features/author-studio/presets/engineConfigPresets.ts`
  * `src/features/author-studio/presets/authorGuideCatalog.ts`
  * `src/features/author-studio/editors/BlockPropertyEditorSwitch.tsx`
  * `src/features/author-studio/AuthorStudio.tsx`
* **Що робимо:**
  1. Додати 8 відсутніх пресетів у `ENGINE_CONFIG_PRESETS` (`thesis-outline-builder`, `density-mass-lab`, `eco-balance-sim`, `phonetic-transcription`, `matrix-determinant-lab`, `punnett-genetics-lab`, а також посилання/мапінг для legacy-аліасів `measurement-scales`, `khortytsia-cannon`, щоб у Студії було 100% покриття).
  2. Додати 9 відсутніх віджетів у `GUIDE_WIDGET_EXAMPLES` (`before_after`, `arg_map`, `mindmap`, `hotspot_diagram`, `pythagoras_squares`, `circle_theorem`, `express_graph`, `flow_diagram`, `indented_diagram`) — усі 37 віджетів у живій галереї `AuthorGuidePanel`.
  3. Додати у `BlockPropertyEditorSwitch` згортаний блок **«🧠 Педагогіка та ZPD»** (поля `conceptId`, `conceptLabel`, `difficultyTier`: `scaffold | core | extension`, редактор `diagnosticTraps`), а в метадані уроку в `AuthorStudio.tsx` — поля `estimatedMinutes`, `teacherHook`, `familyMission`.

---

## [x] Підкрок 2.2. Студентська «Лабораторія симуляторів» (відкритий доступ до 38 рушіїв)
* **Файли (нові та точки входу):**
  * `src/features/simulator-lab/SimulatorLabView.tsx` *(новий компонент)*
  * `src/features/simulator-lab/simulatorPresetsCatalog.ts` *(каталог за предметом і класом)*
  * `src/components/layout/ClassDoorsHall.tsx` / `BookshelfView.tsx` / `MainHubRouter.tsx`
  * `src/core/state/useSessionStore.ts`
* **Що робимо:**
  1. Додати у `useSessionStore` перегляд `activeView: 'simulator_lab'` та точку входу з `ClassDoorsHall` і `BookshelfView` («🧪 Лабораторія симуляторів»).
  2. Кожен із 38 унікальних рушіїв отримує картку з віковим діапазоном (`1–4`, `5–6`, `7–9`, `10–12`), предметом, коротким поясненням і 2–3 готовими тренувальними пресетами (на базі `ENGINE_CONFIG_PRESETS` + різні складності).
  3. Успішне виконання завдання в Лабораторії може давати невеликий тренувальний досвід без накручування (із захистом `variantNonce` / анти-фармінгом), роблячи 31+ «схованих» рушіїв одразу корисними учню.

---

## [x] Підкрок 2.3. Промоція «Вхідної діагностики прогалин» на рівень предмета
* **Файли:**
  * `src/components/layout/SubjectHubView.tsx`
  * `src/components/layout/WorldMapView.tsx`
  * `src/features/question-bank/InterleavedAndDiagnosticPanel.tsx`
  * `src/core/state/useMasteryStore.ts`
* **Що робимо:**
  1. Винести `DiagnosticCheckInPanel` у перевикористовуваний модальний або вбудований режим, доступний кнопкою **«🧭 Вхідний скринінг знань»** прямо у шапці `SubjectHubView` (а також м’яке запрошення при першому вході в предмет, коли `conceptMastery` по ньому порожній).
  2. Після проходження 4–6 питань скринінгу:
     - `seedDiagnosticMastery` прогріває вектор `conceptMastery`;
     - на `WorldMapView` та `ClassicTopicListView` з’являються чіткі бейджі рекомендацій: «Варто повторити» (`mastery < 0.45`) або «Впевнено — можна прискорити» (`mastery >= 0.85`).

---

## [x] Підкрок 2.4. Замкнений цикл внутрішньої економіки («Інвестиції дослідника»)
* **Файли:**
  * `src/features/economy/useEconomyAccountsStore.ts`
  * `src/components/layout/ProfileModal.tsx`
  * `src/features/economy/WorkshopUnlockModal.tsx` *(або секція у `ProfileModal` / `SimulatorLabView`)*
* **Що робимо:**
  1. Підключити наявний метод `spendInvestmentForUnlock(cost, label)` та витрату `practical.details` / `practical.tokens` до реальних нетоксичних заохочень:
     - відкриття **додаткових дослідницьких челендж-пресетів** у «Лабораторії симуляторів» (наприклад, «Космос-орбіта 2», «Складні матриці», «Секретний рівень балістики»);
     - активація **«Інженерних шаблонів проєктів»** у `PblAndPortfolioModal`;
     - колекційні значки майстерні / наліпки у сертифікат-портфоліо (без pay-to-win і без блокування базової програми).
  2. Додати у `useEconomyAccountsStore` метод `spendPracticalResources({ details, tokens, label })` із записом у журнал транзакцій.

---

## [x] Підкрок 2.5. Базовий пакет тестів `Vitest` + GitHub Actions CI + Ворота Етапу 2
* **Файли (нові):**
  * `package.json` (`"test": "vitest run"`, devDependency `vitest`)
  * `src/core/**/__tests__/*.test.ts` (мінімум 5 тестових наборів)
  * `.github/workflows/ci.yml`
* **Що робимо:**
  1. Написати швидкі детерміновані тести (`>= 25` тест-кейсів) для критичного ядра:
     - `var-engine.test.ts` (`resolveVarsSpec`, порядок оголошення, `Mulberry32` стабільність);
     - `mathEquivalence.test.ts` (`1/2 === 0.5`, коми, вирази, пробіли);
     - `contentValidator.test.ts` (`[[morpheme_parts:...]]`, `multiSelect`, `nextBlockId`);
     - `fsrsScheduler.test.ts` (інтервали для 4 оцінок `Again/Hard/Good/Easy`);
     - `yamlCurriculumParser.test.ts` + автопрогін усіх файлів у `content/grades/**/*.yaml` і `content/developmental/**/*.yaml`.
  2. Налаштувати `.github/workflows/ci.yml` на запуск `npm ci`, `npm run lint`, `npm test`, `npm run audit:ui` та `npm run build` на кожному `push`/`pull_request`.
* **Ворота Етапу 2:**
  * Усі 40 ID рушіїв мають пресети, усі 37 віджетів є в `AuthorGuidePanel`.
  * «Лабораторія симуляторів» відкриває будь-який із 38 рушіїв для учня.
  * `npm test`, `npm run lint`, `npm run audit:ui` та `npm run build` проходять зелено.

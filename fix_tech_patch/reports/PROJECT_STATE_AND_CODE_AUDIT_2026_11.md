# Загальний технічний, скриптований та контентний аудит проєкту (листопад 2026)

> **Дата аудиту:** 2026-11-28  
> **Середовище та обсяг:** 316 файлів `.ts`/`.tsx` у `src/`, 22 YAML-файли у `content/grades/`, 20 файлів у `content/developmental/` та `content/life-cartridges/`.  
> **Мета документа:** зафіксувати реальний поточний стан кодової бази, результати автоматичних перевірок, виявлені баги, неузгодження схем/реєстрів, вузькі місця збірки PWA та розриви між задекларованою і фактично підключеною функціональністю.  
> **Примітка:** попередній звіт `UNFINISHED_PLAN_AND_GAPS_REPORT.md` (від 2026-11-20) значною мірою застарів (із того часу вже реалізовані `vite-plugin-pwa`, ізольований контур `/content/developmental/`, `Modal.tsx` із `max-h-[calc(100dvh-16px)]`, `<button>`-доступність `ClassDoorsHall`, когнітивний FSRS/ZPD-контур та аудіохрестоматія `.ogg`). Поточний звіт повністю базується на фактичному стані файлів і прогонах скриптів.

---

## 1. Результати автоматичних перевірок та збірки

| Перевірка / Команда | Результат | Деталі та метрики |
| :--- | :--- | :--- |
| `npm run lint` (`tsc --noEmit`) | ✅ **PASS** | 0 помилок типізації TypeScript по всій кодовій базі (`316` файлів). |
| `npm run audit:ui` (`scripts/audit-ui-bounds.mjs`) | ✅ **PASS** | 0 ризиків переповнення viewport у кнопкових групах (`shrink-0`), модалках і поповерах. |
| `npm run build` (`vite build` + `VitePWA`) | ⚠️ **PASS із критичними попередженнями** | Зібрано за 2.41 с, але основний JS-чанк **`index-*.js` = 2,926.18 KB** (`756.28 KB` gzip), окремо лише `QuestGraphLazy` = `257.80 KB`. Є попередження `[INEFFECTIVE_DYNAMIC_IMPORT]` та вилучення `"use no memo"`. |
| Валідація `content/grades/**/*.yaml` через `YamlCurriculumParser` + `ContentValidator` | ❌ **FAIL (1/11 уроків)** | `grade-05/subjects/ukrainian/chapters/01-syntax-and-morphemes.yaml` (Блок #4 `block_text_marking`) не проходить валідацію. |
| Пряма валідація сирих блоків `ContentValidator.validateBlocks(rawBlocks)` | ❌ **FAIL (8/11 уроків)** | Сирі YAML використовують legacy-аліаси та `multiSelect`/об’єктні `options` без обов’язкового у Zod `correctIndex`. |
| Перевірка контуру `DevelopmentalContentService` | ✅ **PASS** | Усі 20 файлів контурів `/content/developmental/` та `/content/life-cartridges/` розпарсені без винятків. |
| Юніт- та інтеграційні тести (`*.test.*`, `*.spec.*`) | ❌ **ВІДСУТНІ (0 файлів)** | Жодного автоматизованого тесту для `var-engine`, `mathEquivalence`, `fsrsScheduler`, `ContentValidator`, `YamlCurriculumParser` чи сторів. |
| CI/CD (`.github/workflows/`) | ❌ **ВІДСУТНІЙ** | Каталог `.github/` відсутній; немає автоматичної перевірки PR через `lint`, `build` та валідацію YAML. |
| Пошук небезпечних/заглушкових викликів (`window.alert/confirm/open`, `TODO`, `FIXME`) | ✅ **0 збігів** | У `src/` не виявлено заблокованих браузерних діалогів або незавершених `TODO`. |

---

## 2. Критичні та суттєві баги, виявлені у коді

### 2.1. Баг у валідаторі `ContentValidator.validateTextMarkingParity` (Блокер для української мови)
* **Файл:** `src/core/ingestion/content-validator.ts:41–60`
* **Симптом:** `grade-05/subjects/ukrainian/chapters/01-syntax-and-morphemes.yaml` (блок `#4`, `ukr-03b-morpheme-marking`) провалює `ContentValidator.validateBlocks()` з помилкою:
  > `Блок #4 (block_text_marking): availableTools — В еталоні використано роль «morpheme_parts», якої немає в availableTools. Додайте "morpheme_parts" до масиву availableTools.`
* **Першопричина:** регулярний вираз `\[\[([a-zA-Z_][a-zA-Z0-9_]*):([^\]]+)\]\]` витягує зовнішній префікс `morpheme_parts` із тегу `[[morpheme_parts:prefix:при|root:кордон|suffix:н|ending:ий]]` як одну роль замість того, щоб розбирати внутрішні частини `prefix`, `root`, `suffix`, `ending`.
* **Наслідок:** у `AuthorStudio` кнопка публікації `.yaml` (`AuthorStudio.tsx:209` `disabled={!st.validation.isValid}`) блокується на штатному уроці 5 класу, а при імпорті аналогічного сценарію через `DropZoneModal` автор отримує хибну червону помилку.

### 2.2. Невирішене гілкування квесту: `nextBlockId` і `graphPosition` існують лише у візуальному редакторі
* **Файли:** `src/features/author-studio/QuestGraphLazy.tsx:61,102,156,172`, `src/core/contracts/blocks.schema.ts`, `src/features/story-player/QuestPipeline.tsx:189–223`
* **Суть неузгодження:**
  1. У `AuthorStudio` вкладка **«🕸️ Граф квесту»** (`QuestGraphLazy.tsx`) дозволяє автору з’єднувати довільні блоки стрілками, записуючи в об’єкт блоку `nextBlockId` та координати `graphPosition`.
  2. Однак у `src/core/contracts/blocks.schema.ts` поля `nextBlockId` і `graphPosition` **відсутні в усіх 15 Zod-схемах** (і немає `.passthrough()`). Під час проходження через `ContentValidator.validateBlocks()` (`BlockSchema.safeParse`) ці поля **тихо відкидаються** із `validationResult.data`.
  3. Навіть якщо `nextBlockId` збережеться у сирому YAML, `QuestPipeline.handleAdvanceStep(stepIndex, blockId, targetStepId)` використовує `targetStepId` **тільки** коли його передає `BranchingDecisionBlock` (`choice.nextStepId`). Усі інші блоки (`StoryBlockRenderer.tsx:120` `onStepAdvance: () => onAdvance(stepIndex, blockId)`) ігнорують `step.nextBlockId` і завжди крокують лінійно (`stepIndex + 1`).
* **Наслідок:** візуальний конструктор нелінійних графів у `AuthorStudio` створює ілюзію маршрутизації, яка не працює у плеєрі та зникає після валідації.

### 2.3. Офлайн-PWA не кешує аудіофайли `.ogg` (порушення offline-first для аудіохрестоматії)
* **Файл:** `vite.config.ts:47–50`
* **Симптом:** у `public/audio/` вже додані ліцензійно чисті аудіофайли `shevchenko_dumka.ogg` (120 KB) і `ukrainka_khvylya.ogg` (271 KB), на які посилається `src/features/audiobook/audiobookCatalog.ts`.
* **Першопричина:** у `VitePWA({ workbox: { globPatterns } })` вказано:
  ```ts
  globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,yaml,yml,json}']
  ```
  Розширення `ogg`, `mp3`, `wav`, `webp` відсутні в `globPatterns` та в `includeAssets`. Зібраний `dist/sw.js` (`125 entries / 5507.67 KiB`) **не містить `.ogg` файлів у precache**, тож при повному офлайні аудіозразки Шевченка й Лесі Українки не завантажаться, якщо користувач не відкрив їх заздалегідь онлайн.

### 2.4. Надмірний розмір головного бандла (`2.93 MB`) та зайві іншомовні шрифти (`2.24 MB`)
* **Файли:** `src/main.tsx:2–6`, `src/features/shell/MainHubRouter.tsx`, `src/features/shell/ModalsContainer.tsx`, `src/engines/registry.ts`, `src/services/content/bundledContentCache.ts`
* **Виміряні факти:**
  1. `src/main.tsx` імпортує корневі CSS пакетів `@fontsource/noto-sans/{400,600,700}.css` та `@fontsource/andika/{400,700}.css`. Це тягне у `dist/assets/` **107 шрифтових файлів (2,241,832 байт / 2.14 MB)**, серед яких `noto-sans-devanagari-*` (по ~60 KB × 3), `greek`, `vietnamese` тощо — ці скрипти не використовуються у НУШ, але потрапляють у PWA precache. Перехід на точкові імпорти `@fontsource/*/cyrillic-*.css` і `latin-*.css` миттєво прибере ~1.4–1.6 MB із precache.
  2. `MainHubRouter.tsx` статично імпортує `AuthorStudio`, `QuestionBankView`, `QuestPipeline`, а `ModalsContainer.tsx` статично імпортує всі 12 модальних підсистем (`MusicStudioWorkspace`, `CoopTableView`, `LifeCartridgesModal`, `PblAndPortfolioModal`, `DiaryAndScheduleModal`, `AudiobookLibraryModal`, `DropZoneModal`, `OfflineGlossaryModal`).
  3. `EngineRegistry` статично імпортує всі 38 компонентів STEM-рушіїв у головний бандл.
  4. `bundledContentCache.ts` виконує `import.meta.glob('/content/**/*.yaml', { query: '?raw', eager: true })`, тобто вшиває весь контент у початковий JS (що стане блокером, коли кількість уроків зросте з 11 до 200+ по класах 1–12).
  5. Збірка сигналізує про `[INEFFECTIVE_DYNAMIC_IMPORT]`: `src/core/pedagogy/fsrsScheduler.ts` одночасно імпортується динамічно в `offlineGlossaryService.ts:133` і статично в `OfflineGlossaryModal.tsx`.

### 2.5. Жорстка вимога `correctIndex` для мульти-вибору та застарілі типи блоків у YAML
* **Файли:** `src/core/contracts/blocks.schema.ts:104`, `content/grades/grade-05/subjects/*`
* **Проблема:** `BlockRecognitionQuizSchema` вимагає `correctIndex: z.number().int().nonnegative()`. Проте 6 із 11 уроків 5 класу (наприклад, `art/01`, `informatics/01`, `math/02`, `music/01`, `science/01`, `ukrainian/01`) використовують розширений формат `options: [{ text, isCorrect, feedbackSuccess, feedbackFail }]` без поля `correctIndex`. Рятує лише `YamlCurriculumParser.normalizeBlock()`, який на льоту додає `correctIndex`. Якщо ж перевірити блоки напряму (або при редагуванні нового блоку з `multiSelect: true`), `ContentValidator` падає.
* **Спадкові формати в YAML:**
  * `history/01-khortytsia-defense.yaml` досі містить legacy-типи `fact` та `interactive_engine`.
  * `math/01-numbers-and-operations.yaml` досі містить legacy-типи `fact`, `theory`, `blueprint_task`.

### 2.6. «Щоденник і Розклад» дублює довідник соматичних пауз замість читання з YAML
* **Файл:** `src/features/diary/DiaryAndScheduleModal.tsx:36–41` та `src/features/diary/useDiaryStore.ts:128–133`
* **Проблема:** Попри завершення ізоляції розвивальних вправ у `/content/developmental/`, у `DiaryAndScheduleModal` досі захардкоджено 4 елементи `SOMATIC_OPTIONS` (`eye_eight`, `double_sigh`, `muscle_squeeze`, `vocal_humming`), а `useDiaryStore` циклічно підставляє лише ці 4 ID. Решта сценаріїв із `/content/developmental/somatic-pauses/` та `/content/developmental/voice-and-speech/` не підтягуються у планувальник.

### 2.7. Незамкнений цикл внутрішньої економіки (`investment` та `practical.details`)
* **Файли:** `src/features/economy/useEconomyAccountsStore.ts:34,136,211,340`, `src/components/layout/ProfileModal.tsx:269`
* **Проблема:** учень стабільно заробляє ресурси на 3 рахунки (`operating`, `reserve`, `investment`) і практичні деталі (`practical.details`, `practical.tokens`). Проте витрата існує лише для `operating` (підказки в `HintGate`). Метод `spendInvestmentForUnlock()` реалізований у сторі (`useEconomyAccountsStore.ts:340`), але **ніде в інтерфейсі не викликається** (`grep` показав 0 місць виклику). Аналогічно `practical.details` відображаються у `ProfileModal`, але не витрачаються на жоден крафт, відкриття бонусів чи проєкти.

### 2.8. Ризик передачі змінних `vars` як рядків у числові конфіги рушіїв
* **Файли:** `src/core/vars/var-engine.ts:181–197`, `src/features/story-player/blocks/InteractiveSandboxBlock.tsx:16–20`
* **Проблема:** `StoryBlockRenderer` пропускає весь `rawStep` через `applyVarsToValue(rawStep, resolvedVars)`. Через це вираз `targetDistanceMeters: "{{dist}}"` у `engineConfig` перетворюється на **рядок `"450"`**, а не число `450`. Якщо конкретний рушій виконує суворе порівняння `===` або арифметику `config.min + config.step` без `Number(...)`, можлива тиха конкатенація рядків (`"0" + "20" = "020"`). У `var-engine.ts` не вистачає типобезпечної інтерполяції числових шаблонів (або централізованого приведення числових полів `engineConfig`).

---

## 3. Скриптована інвентаризація реєстрів та прогалини покриття

### 3.1. Класи та навчальні матеріали (`/content/grades/`)
* **Класи 1–4, 6, 8–12:** **0 предметів, 0 уроків**.
* **Клас 7:** є 1 порожня тека предмета з документом (`informatics/github-safety/README.md`), **0 `.yaml` уроків**.
* **Клас 5:** **9 предметів**, **11 уроків** (по 1 уроку на предмет; у `math` і `science` — по 2 уроки) + 1 блупрінт (`timber-gate` у математиці) = **54 блоки**.

### 3.2. Типи блоків (15 канонічних схем)
| Статус у `content/grades` | Типи блоків | К-сть у контенті |
| :--- | :--- | :---: |
| **Використовуються** (10 канонічних + 5 legacy-аліасів) | `block_interactive_sandbox` (14+1), `block_theory_rule` (8+1), `block_dialogue` (6+1), `block_recognition_quiz` (6), `block_somatic_pause` (6), `block_anchor_fact` (1+2), `block_text_marking` (3), `block_notebook_task` (2+1), `block_boss_challenge` (1), `block_logic_review` (1) | **54** |
| **Не використовуються (0 уроків)** | `block_cloze_fill`, `block_matching_pairs`, `block_ordering_sequence`, `block_bias_detector`, `block_branching_decision` | **0** |

*Примітка:* Усі 5 невикористаних типів уже мають Zod-схеми (`blocks.schema.ts`), рендерери (`StoryBlockRenderer.tsx`), шаблони (`blockTemplates.ts`) та редактори форм (`BlockPropertyEditorSwitch.tsx`), але ще не потрапили у жоден реальний урок, а `blockTemplates.ts` має 14 пунктів (один із 15 — `block_logic_review` або поділ — варто звірити при оновленні індексів, фактично в контенті 0 використань саме для зазначених 5 нових механік Етапів 3–4).

### 3.3. Інтерактивні STEM- та предметні рушії (`EngineRegistry`)
* Усього зареєстровано: **40 ID** (38 унікальних рушіїв + 2 legacy-аліаси `measurement-scales`, `khortytsia-cannon`).
* **Використовується у контенті (лише 7 із 40 = 17.5%):** `color-perspective-studio`, `drag-sorter-protocol`, `ballistic-trajectory`, `place-value-abacus`, `balance-physics`, `number-line-scales`, `music-sequencer-ear`.
* **Простаюють у бандлі (33 ID = 82.5%):** `number-line`, `measurement-scales`, `khortytsia-cannon`, `geometry-cannon`, `fraction-slicer`, `protractor-angle`, `coordinate-plane`, `circuit-flashlight`, `timeline-compass-map`, `pixel-embroidery-grid`, `thesis-outline-builder`, `density-mass-lab`, `eco-balance-sim`, `column-arithmetic`, `phonetic-transcription`, `polyhedron-net-3d`, `matrix-determinant-lab`, `optics-lens-lab`, `punnett-genetics-lab`, `logic-gates-tracer`, `morpheme-syntax-builder`, `geoboard-area-lab`, `historical-atlas-bc-ad`, `simple-machines-lab`, `solar-orbit-phases`, `multiplication-array-lab`, `clock-calendar-money-ua`, `blueprint-projection-studio`, `dialogue-phrase-builder`, `story-arc-composer`, `spreadsheet-formula-lab`, `code-runner-lite`, `data-manipulator-xray`.
* **Розбіжність із `AuthorStudio` (`ENGINE_CONFIG_PRESETS`):** покриває 32 із 40 ID. Відсутні **8 пресетів**: `measurement-scales`, `khortytsia-cannon`, `thesis-outline-builder`, `density-mass-lab`, `eco-balance-sim`, `phonetic-transcription`, `matrix-determinant-lab`, `punnett-genetics-lab`.

### 3.4. Вбудовані віджети (`WIDGET_REGISTRY`) та довідник автора
* Усього в `WIDGET_REGISTRY`: **37 віджетів** (`StemWidgets`, `HumanitiesAndSubjectWidgets`, `ReactiveStage2Widgets`, `Stage4Widgets`, `Stage5Widgets`) + 2 інлайн-примітиви в `RichBlockText` (`tangle`, `scope_expr`).
* **Використовується в YAML 5 класу:** 30 віджетів із `WIDGET_REGISTRY` + `tangle`, `scope_expr` (разом 32 `{{...}}` конструкції).
* **Не використовуються в жодному уроці (7 віджетів):** `mindmap`, `hotspot_diagram`, `pythagoras_squares`, `circle_theorem`, `express_graph`, `flow_diagram`, `indented_diagram`.
* **Розбіжність із `AuthorGuidePanel` (`GUIDE_WIDGET_EXAMPLES`):** довідник показує 28 віджетів і **пропускає 9 реальних віджетів** (`before_after`, `arg_map`, `mindmap`, `hotspot_diagram`, `pythagoras_squares`, `circle_theorem`, `express_graph`, `flow_diagram`, `indented_diagram`).

### 3.5. Адаптивна педагогіка та параметризація в контенті (54 блоки)
* Поле `vars` (динамічна генерація чисел): лише **3 / 54** блоки (`math/01`, `informatics/01`, `physics/01`), жодного квіза й жодного симулятора.
* Поле `conceptId`: **0 / 54** блоків (всюди автогенерується fallback `subject.quest.step`).
* Поле `difficultyTier` (`scaffold` | `core` | `extension`): **0 / 54** блоків (ZPD-роутер не може стрибати на `extension` чи повертатися на `scaffold` блок, окрім загальних `block_boss_challenge`).
* Поле `diagnosticTraps`: **0 / 54** блоків (працюють лише захардкоджені евристичні детектори з `conceptMasteryEngine.ts`).
* Контекстні містки в уроці (`teacherHook` / `familyMission`): **0 / 11** уроків.

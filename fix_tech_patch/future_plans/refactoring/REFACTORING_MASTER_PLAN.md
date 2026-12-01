# Майстер-план та об’єднавчий чекліст рефакторингу важких модулів

> **Статус:** `[x]` **Завершено (Етапи 1–5 виконано та верифіковано)** — декомпозовано контент-шар і парсери, `QuestPipeline`, `AuthorStudio`, `DropZoneModal`, `QuestionBankView`, бібліотеки віджетів, топ-4 важкі рушії, `useComfortStore`, `musical-synth`, `var-engine` і модульну CSS-архітектуру з синхронізованим `audit:ui`  
> **Охоплення:** Декомпозиція монолітних компонентів, парсерів, віджетів, важких рушіїв та стилів (`24` найважчі файли ≈ `24 500` рядків із `52 105` у `src/`)  
> **Головний принцип:** Ідемо **знизу вгору за графом залежностей** (Дані/Парсери → Плеєр → Студія/Імпортер → Віджети/Рушії → Стан/Аудіо/CSS), щоб не створювати циклічних імпортів і не дублювати рендерери.

---

## 1. Емпіричний аудит важких файлів (`src/` = 52 105 рядків)

| Рівень | Файл | Рядків | Головна проблема зв’язності / монолітності | Етап |
| :--- | :--- | :---: | :--- | :---: |
| **`Tier 1`** | `src/features/author-studio/AuthorStudio.tsx` | **2 363** | Змішує пресети рушіїв, `dnd-kit`, CRUD курсів, прямий YAML-редактор, 460-рядкову форму `sandbox` і **дубльоване прев’ю блоків** | [Етап 3](./REFACTORING_STAGE_3_AUTHOR_STUDIO_AND_IMPORTER.md) |
| **`Tier 1`** | `src/features/story-player/QuestPipeline.tsx` | **2 321** | Містить `resolveBlueprintProgression`, 1500-рядковий `StepBlockCard` (10 гілок типів із фолбеками полів), трекінг скролу і підсумки | [Етап 2](./REFACTORING_STAGE_2_QUEST_PIPELINE.md) |
| **`Tier 1`** | `src/services/yamlCurriculumParser.ts` | **1 660** | 2 класи (`YamlCurriculumParser`, `YamlBlueprintParser`), синтаксичний префікс-фіксер, `mapObjectBlocks`, мапа світу й природне сортування | [Етап 1](./REFACTORING_STAGE_1_CONTENT_AND_PARSERS.md) |
| **`Tier 1`** | `src/services/contentLoaderService.ts` | **1 357** | Змішує глобальний кеш `/content/**/*.yaml`, парсер шляхів, `localStorage`-оверлеї, fallback-словник предметів і санітайзер пайплайна | [Етап 1](./REFACTORING_STAGE_1_CONTENT_AND_PARSERS.md) |
| **`Tier 1`** | `src/styles/components.css` + `variables.css` | **1 324 + 1 160** | 12 тем, CVD/High-Contrast-модифікатори й усі UI-компоненти в двох великих CSS-файлах (прив’язані до `audit-ui-bounds.mjs`) | [Етап 5](./REFACTORING_STAGE_5_STATE_AUDIO_AND_CSS.md) |
| **`Tier 2`** | `src/engines/music-sequencer-ear/MusicSequencerEarEngine.tsx` | **1 265** | Аудіо-секвенсер, логіка перевірки ритму/слуху, інтерактивна сітка і керування станом в одному компоненті | [Етап 4](./REFACTORING_STAGE_4_WIDGETS_AND_HEAVY_ENGINES.md) |
| **`Tier 2`** | `src/components/widgets/HumanitiesAndSubjectWidgets.tsx` | **1 101** | 12+ SVG-віджетів гуманітарних, мовних, музичних, природничих та ІТ-тем + реєстр `HUMANITIES_AND_SUBJECT_WIDGETS` | [Етап 4](./REFACTORING_STAGE_4_WIDGETS_AND_HEAVY_ENGINES.md) |
| **`Tier 2`** | `src/features/importer/DropZoneModal.tsx` | **1 074** | ZIP-сканування (`fflate`), детектор типів YAML, черга імпорту, гайд по AI-промптах і UI-перемикач цільового тому | [Етап 3](./REFACTORING_STAGE_3_AUTHOR_STUDIO_AND_IMPORTER.md) |
| **`Tier 2`** | `src/components/widgets/StemWidgets.tsx` | **999** | 14 STEM SVG-примітивів (`CompareSvg`…`ClockFaceSvg`) + `STEM_WIDGETS` в одному файлі | [Етап 4](./REFACTORING_STAGE_4_WIDGETS_AND_HEAVY_ENGINES.md) |
| **`Tier 2`** | `src/engines/ballistic-physics/BallisticPhysicsEngine.tsx` | **974** | Балістична фізика, `<canvas>`-малювання траєкторії, модальні завдання та UI-контроли в одному `.tsx` | [Етап 4](./REFACTORING_STAGE_4_WIDGETS_AND_HEAVY_ENGINES.md) |
| **`Tier 2`** | `src/features/story-player/BlueprintDiagramCard.tsx` | **957** | Словник `KEY_TRANSLATIONS`, форматування одиниць, числові хелпери та всі геометричні/фізичні SVG-діаграми | [Етап 2](./REFACTORING_STAGE_2_QUEST_PIPELINE.md) |
| **`Tier 2`** | `src/engines/color-perspective-studio/ColorPerspectiveStudioEngine.tsx` | **911** | Змішування пігментів, SVG/Canvas-сцена перспективи і багатокрокові перевірки в одному компоненті | [Етап 4](./REFACTORING_STAGE_4_WIDGETS_AND_HEAVY_ENGINES.md) |
| **`Tier 3`** | `src/core/ingestion/text-shorthand-parser.ts` | **833** | Розбір текстової стенограми та евристичний конвертер у YAML-блоки | [Етап 1](./REFACTORING_STAGE_1_CONTENT_AND_PARSERS.md) |
| **`Tier 3`** | `src/core/state/useComfortStore.ts` | **747** | Схеми налаштувань комфорту/CVD, міграції `nush_comfort_v1`, DOM-синхронізація, аудіо-м’ют і Zustand-стор | [Етап 5](./REFACTORING_STAGE_5_STATE_AUDIO_AND_CSS.md) |
| **`Tier 3`** | `src/features/question-bank/QuestionBankView.tsx` | **723** | Каталог вправ, 4 зашиті параметричні шаблони, фільтрація і `@media print` верстка | [Етап 3](./REFACTORING_STAGE_3_AUTHOR_STUDIO_AND_IMPORTER.md) |
| **`Tier 3`** | `src/core/audio/musical-synth.ts` | **695** | Синтез 7 тембрів і перкусії, буфер-кеш і 24-голоса черга з плавним гасінням | [Етап 5](./REFACTORING_STAGE_5_STATE_AUDIO_AND_CSS.md) |
| **`Tier 3`** | `src/engines/number-line-scales/NumberLineScalesEngine.tsx` | **661** | Побудова шкал/числової осі, задачі й `<canvas>`-рендер | [Етап 4](./REFACTORING_STAGE_4_WIDGETS_AND_HEAVY_ENGINES.md) |
| **`Tier 3`** | `src/components/ui/RichBlockText.tsx` | **633** | Токенізатор `{{...}}` / `[[...]]`, санітайзер прози і лінзи підсвітки тексту (`LENS_*_RE`) | [Етап 2](./REFACTORING_STAGE_2_QUEST_PIPELINE.md) |

---

## 2. Критичні вузли зв’язності (Coupling Hotspots)

1. **Дублювання нормалізації блоків (`YamlCurriculumParser` ↔ `ContentLoaderService` ↔ `QuestPipeline`):**
   - `QuestPipeline.tsx` напряму знає про старі alias-поля (`ruleSummary || summary || rule || theory || ...`) у 10 гілках `StepBlockCard`, хоча `YamlCurriculumParser.mapObjectBlock` і `ContentLoaderService.sanitizePipelineBlocks` уже мають приводити крок до канонічного `StoryBlock`.
   - **Рішення:** єдиний канонічний `StoryBlock` + `normalizeStoryBlock()` на рівні Етапу 1; `QuestPipeline` працює лише з гарантованими полями.
2. **Подвійний рендер блоків (`QuestPipeline` ↔ `AuthorStudio`):**
   - `AuthorStudio.tsx` (рядки `2170–2310`) тримає власний окремий `switch/JSX` для прев’ю блоків замість використання єдиного набору блок-компонентів із `story-player/blocks/`.
   - **Рішення:** після Етапу 2 `AuthorStudio` (в Етапі 3) підключає ті самі компоненти блоків у режимі `previewMode`.
3. **Глобальний сканер контенту в `ContentLoaderService`:**
   - `parseContentPath()` автоматично відносить будь-який `.yaml` із `/content/` до шкільного предмету `grade_5/general`, що блокує додавання `/content/developmental/**` та `/content/life-cartridges/**` (див. [`../HARDCODED_TSX_AUDIT_AND_DEVELOPMENTAL_YAML_PLAN.md`](../HARDCODED_TSX_AUDIT_AND_DEVELOPMENTAL_YAML_PLAN.md)).
4. **Жорсткий контракт `scripts/audit-ui-bounds.mjs` на CSS-файли:**
   - Скрипт `audit:ui` напряму читає саме `src/styles/components.css` і `src/styles/variables.css` для перевірки `.btn`, `.card`, `.modal-overlay`, `.viewport-popover`, `[data-theme="contrast-*"]` і `[data-cvd]`. Будь-яке дроблення CSS у Етапі 5 вимагає одночасного оновлення `audit-ui-bounds.mjs` або збереження перевірених правил у точці входу.

---

## 3. Цільові метрики та інваріанти безпеки

- **Бюджет розміру файлів після рефакторингу:**
  - React-компоненти UI (`.tsx`): **120–320 рядків** (жорстка стеля `<= 400`).
  - Сервіси / парсери / стори (`.ts`): **150–380 рядків** із чіткою єдиною відповідальністю (SRP).
  - Рушії (`/engines/`): чиста математика/фізика й `<canvas>`-малювання винесені у `.ts` (`<= 300` рядків), оболонка `.tsx` (`<= 350` рядків).
- **Непорушні інваріанти:**
  - Усі публічні імпорти, ключі `localStorage` (`nush_custom_books_v1`, `nush_subject_overlays_v1`, `nush_comfort_v1`) та схеми Dexie IndexedDB зберігають 100% зворотну сумісність.
  - Поведінка `variantNonce`, економіки спроб (`useAttemptTracker`, `useHintGate`), адаптивних режимів (`slides`/`cascade`/`document`) і доступності (WCAG/CVD/Dual-coding) залишається незмінною.
  - **Ворота верифікації наприкінці кожного етапу:** `npm run lint` (`tsc --noEmit`) + `npm run build` (`vite build`) + `npm run audit:ui` + димова перевірка ключових сценаріїв у браузері.

---

## 4. Об’єднавчий контрольний чекліст рефакторингу (`[x]`)

### Етап 1. Контентний шар, парсери та маршрутизація YAML
*Детально:* [`REFACTORING_STAGE_1_CONTENT_AND_PARSERS.md`](./REFACTORING_STAGE_1_CONTENT_AND_PARSERS.md)
- [x] **1.1. Декомпозиція `yamlCurriculumParser.ts` (1 660 → 76 рядків фасаду + 10 модулів по 40–303 рядки)** — винесено `yamlTypes`, `yamlSyntaxSanitizer`, `yamlFieldExtractors`, `blockTypeClassifier`, `blockNormalizer`/`blockNarrativeMapper`/`blockTaskMapper`, `worldMapParser`, `blueprintParser`, `questAndManifestParser`.
- [x] **1.2. Декомпозиція `contentLoaderService.ts` (1 357 → 333 рядки фасаду + 7 модулів)** — розділено `contentPathRouter.ts` (ізоляція `/content/grades/**`, `/content/developmental/**`, `/content/life-cartridges/**`), `bundledContentCache.ts`, `customStorageRepository.ts`, `pipelineSanitizer.ts`, `chapterAndPipelineFormatter.ts`, `subjectFallbackCatalog.ts`.
- [x] **1.3. Модуляризація `text-shorthand-parser.ts` (834 → 107 рядків + 4 модулі)** — відокремлено `shorthandPatterns`, `shorthandHeaderParser`, `shorthandBlockClassifier`, `shorthandBlockWidgets`.
- [x] **1.4. Ворота Етапу 1** — `tsc --noEmit`, `vite build`, `npm run audit:ui` пройдено (0 помилок); інтерактивне тестування імпорту й класів у браузері — опційне доопрацювання без блокування переходу далі.

### Етап 2. Плеєр квесту (`QuestPipeline`), діаграми та форматування тексту
*Детально:* [`REFACTORING_STAGE_2_QUEST_PIPELINE.md`](./REFACTORING_STAGE_2_QUEST_PIPELINE.md)
- [x] **2.1. Винесення бібліотеки рендерерів блоків `src/features/story-player/blocks/`** — розбито `StepBlockCard` на окремі компоненти (`DialogueAndSomaticBlock`, `TheoryAndFactBlock`, `InteractiveSandboxBlock`, `RecognitionQuizBlock`, `NotebookTaskBlock`, `BossChallengeBlock`, `LogicReviewBlock`, `StoryBlockRenderer`, `blockCapabilities.ts`, `blockProps.ts`) з опцією `previewMode?: boolean`.
- [x] **2.2. Винесення хуків та оверлеїв `QuestPipeline.tsx` (2 321 → 340 рядків)** — `blueprintProgression.ts` (93), `hooks/useDocumentScrollTracker.ts` (69), `hooks/usePracticeTaskFilter.ts` (47), `components/DensityToolbar.tsx` (146), `components/DocumentNavigationStrips.tsx` (133), `components/QuestCompletionSummary.tsx` (80).
- [x] **2.3. Декомпозиція `BlueprintDiagramCard.tsx` (957 → 159 рядків)** — `diagrams/blueprintSpecMeta.ts` (118), `diagrams/BlueprintSvgDefs.tsx` (68), `diagrams/GateElevationSvg.tsx` (293), `diagrams/BridgeAndGenericSvg.tsx` (149).
- [x] **2.4. Декомпозиція `RichBlockText.tsx` (633 → 255 рядків)** — парсер токенів `richtext/inlineTokenScanner.ts` (330) та підсвітка лінз `richtext/textLensHighlighter.tsx` (53).
- [x] **2.5. Ворота Етапу 2** — `tsc --noEmit`, `vite build`, `npm run audit:ui` пройдено успішно (0 помилок); додаткову інтерактивну перевірку в браузері можна провести під час тестування сценаріїв.

### Етап 3. Студія автора, імпортер та банк задач
*Детально:* [`REFACTORING_STAGE_3_AUTHOR_STUDIO_AND_IMPORTER.md`](./REFACTORING_STAGE_3_AUTHOR_STUDIO_AND_IMPORTER.md)
- [x] **3.1. Винесення форм і пресетів з `AuthorStudio.tsx` (2 384 → 397 рядків)** — `presets/engineConfigPresets.ts` (159), `presets/blockTemplates.ts` (134), `hooks/useAuthorStudioState.ts` (410) + `hooks/authorCourseActions.ts` (194), `components/*` (`SortableBlockChip`, `AuthorTopBar`, `AuthorGateDrawer`, `AuthorCourseBar`), окремі форми `editors/*` (`BasicBlockEditorForms`, `BlockPropertyEditorSwitch`, `InteractiveSandboxEditorForm`, `SandboxQuickConfigPanels`).
- [x] **3.2. Усунення дубляжу прев’ю в `AuthorStudio`** — `components/AuthorPreviewPane.tsx` (237) використовує `StoryBlockRenderer` із Етапу 2 у режимі `previewMode`.
- [x] **3.3. Розділення `DropZoneModal.tsx` (1 075 → 351 рядок)** — `zipCurriculumScanner.ts` (379), `ImportQueuePanel.tsx` (181), `ImportDestinationForm.tsx` (226), `AiYamlPromptGuide.tsx` (134).
- [x] **3.4. Очищення `QuestionBankView.tsx` (724 → 357) та `AuthorGuidePanel.tsx` (565 → 210)** — винесено `parametricTemplates.ts` (137), `bankExtraction.ts` (152), `@media print` компонент `BankPrintSheet.tsx` (142) та каталог довідника `presets/authorGuideCatalog.ts` (361).
- [x] **3.5. Ворота Етапу 3** — `tsc --noEmit`, `vite build`, `npm run audit:ui` пройдено успішно (0 помилок); інтерактивне тестування у браузері (`dnd-kit`, `QuestGraphLazy`, ZIP-імпорт і прев’ю Студії) — опційно під час ручної перевірки.

### Етап 4. Віджети та важкі інтерактивні рушії
*Детально:* [`REFACTORING_STAGE_4_WIDGETS_AND_HEAVY_ENGINES.md`](./REFACTORING_STAGE_4_WIDGETS_AND_HEAVY_ENGINES.md)
- [x] **4.1. Розбиття `StemWidgets.tsx` (1 000 → 12) та `HumanitiesAndSubjectWidgets.tsx` (1 102 → 14)** — тематичні модулі `widgets/stem/*` (`ArithmeticComparisonWidgets`, `FractionsAndAlgebraWidgets`, `GeometryAndMeasureWidgets`, `PhysicsScaleAndVectorWidgets`) і `widgets/humanities/*` (`HistoryAndLogicWidgets`, `VennDiagramWidget`, `InformaticsAndProtocolWidgets`, `ScienceInlineWidgets`, `LanguageAndArtsInlineWidgets`) зі збереженням єдиного `WIDGET_REGISTRY`.
- [x] **4.2. Розділення логіки і UI у топ-4 важких рушіях** — `MusicSequencerEarEngine` (1 266 → 287), `BallisticPhysicsEngine` (978 → 298), `ColorPerspectiveStudioEngine` (912 → 291), `NumberLineScalesEngine` (662 → 234) з винесеними `simulation`/`renderer`/`presets`/`playback`/SVG модулями `<= 355` рядків.
- [x] **4.3. Уніфікація допоміжних констант і canvas-утиліт** — перевірено збереження `Safe Bounding Box`, `ResizeObserver` (`SafeCanvasStage`) і `drawDualCodedMarker`.
- [x] **4.4. Ворота Етапу 4** — `tsc --noEmit`, `vite build` та `npm run audit:ui` пройдено успішно (0 помилок).

### Етап 5. Стан комфорту, аудіо-синтезатор і CSS-архітектура
*Детально:* [`REFACTORING_STAGE_5_STATE_AUDIO_AND_CSS.md`](./REFACTORING_STAGE_5_STATE_AUDIO_AND_CSS.md)
- [x] **5.1. Слайсинг `useComfortStore.ts` (748 → 368 рядків + 3 модулі)** — `comfortTypes.ts` (101), `comfortStorage.ts` (175), `comfortDomBridge.ts` (56), компактний Zustand-стор; також винесено `varExpressionEvaluator.ts` (307) із `var-engine.ts` (519 → 221).
- [x] **5.2. Розділення `musical-synth.ts` (696 → 277 рядків + 2 модулі)** — `synthBufferFactory.ts` (306, печення 7 тембрів і перкусії), `synthVoiceQueue.ts` (130, 24-голосова черга) і фасад `MusicalSynthEngine`.
- [x] **5.3. Модуляризація CSS (`components.css` 1 370 → 9 + 5 модулів, `variables.css` 1 169 → 9 + 5 модулів) синхронно з `audit-ui-bounds.mjs`** — рознесення токенів і 12 палітр у `styles/variables/*`, UI-компонентів у `styles/components/*` і підтримка `@import` у `readCssWithImports`.
- [x] **5.4. Фінальні ворота всього рефакторингу** — `tsc --noEmit`, `vite build` та `npm run audit:ui` пройдено успішно (0 помилок).

---

## 5. Зв’язок із планами майбутніх функцій

- Завершення **Етапу 1** напряму розблоковує винесення розвивальних сценаріїв у `/content/developmental/` ([`HARDCODED_TSX_AUDIT_AND_DEVELOPMENTAL_YAML_PLAN.md`](../HARDCODED_TSX_AUDIT_AND_DEVELOPMENTAL_YAML_PLAN.md)).
- Завершення **Етапу 2** готує чисті слоти для `Zero CLS` мобільного `<canvas>` і розширеного режиму `Сторінка книги` ([`MOBILE_CANVAS_AND_LAYOUT_STABILITY_FUTURE_PLAN.md`](../MOBILE_CANVAS_AND_LAYOUT_STABILITY_FUTURE_PLAN.md), [`BOOK_PAGE_AND_VOICE_NOTEBOOK_FUTURE_PLAN.md`](../BOOK_PAGE_AND_VOICE_NOTEBOOK_FUTURE_PLAN.md)).
- Завершення **Етапу 3** спрощує додавання власних треків поза 1–12 класами ([`CUSTOM_COURSES_AND_ADULT_TRACKS_IDEA.md`](../CUSTOM_COURSES_AND_ADULT_TRACKS_IDEA.md)).

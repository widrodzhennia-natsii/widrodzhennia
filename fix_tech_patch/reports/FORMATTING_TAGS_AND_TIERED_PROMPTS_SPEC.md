# Аудит тегів форматування та архітектура градованих за класами/рушіями промтів для ШІ

> **Дата:** 2026-11-28  
> **Проаналізовані файли:**  
> - `fix_tech_patch/reports/SCENARIO_TEXT_FORMATTING_TAGS.md` (51.4 KB, 490 рядків)  
> - `src/features/importer/AiYamlPromptGuide.tsx` (85 рядків статичного промту)  
> - `src/features/importer/RawTextPasteTab.tsx` (вбудований другий промт)  
> - `src/features/author-studio/AuthorGuidePanel.tsx` & `presets/authorGuideCatalog.ts`  
> - `src/features/author-studio/TagPalettePanel.tsx`  
> - `src/components/widgets/WidgetRegistry.tsx` (37 віджетів) та `src/engines/registry.ts` (40 ID рушіїв)  
> - `src/core/contracts/blocks.schema.ts` (15 блоків) та `src/core/ingestion/text-shorthand-parser.ts`

---

## 1. Аудит поточного стану тегів форматування, шаблонів і промтів

### 1.1. Головна проблема: розщеплення на 5 несинхронізованих джерел
Наразі в системі відсутнє єдине кероване джерело правди для автора або LLM-моделі:

1. **`SCENARIO_TEXT_FORMATTING_TAGS.md` (51 KB, 490 рядків):** єдиний повний довідник (15 блоків, 37 віджетів, `[[...]]`, `vars`, `LessonScope`, `TextShorthand`, `TextLens`). Однак він занадто великий (~14 000–16 000 токенів): якщо скопіювати його в LLM цілком для створення одного уроку 2-го чи 5-го класу, модель перевантажується зайвими схемами (матриці 10–12 класів, генетика, фішинг, балістика), починає змішувати теги не за віком, витрачає контекст і пропускає ключові поля.
2. **`AiYamlPromptGuide.tsx` (у модальному вікні Імпорту):** містить короткий, але **застарілий** статичний шаблон. У ньому:
   * лише 8 базових блоків із 15 (немає `block_text_marking`, `block_logic_review`, `block_cloze_fill`, `block_matching_pairs`, `block_ordering_sequence`, `block_bias_detector`, `block_branching_decision`);
   * перелічено лише 8 `engineId` у коментарі замість 38 унікальних рушіїв;
   * відсутні `vars`, `tangle`/`scope_expr`, `conceptId`, `difficultyTier`, `diagnosticTraps`, `[[...]]` та `{{...}}` віджети;
   * немає інструкцій для розвивальних/життєвих YAML (`packType: "developmental" | "life_cartridge"`).
3. **`RawTextPasteTab.tsx` (у тому ж вікні Імпорту, на сусідній вкладці):** містить **другий** незалежний захардкоджений промт для 6 блоків + TextShorthand (`# РЕГЛАМЕНТОВАНИЙ ШАБЛОН...`), що дублює й суперечить `AiYamlPromptGuide.tsx`.
4. **`AuthorGuidePanel.tsx` / `authorGuideCatalog.ts`:** якісна жива галерея з фільтром **лише за предметами**, але без фільтра за **класами**, без конструктора промта для ШІ й **пропускає 9 із 37 реальних віджетів** (`before_after`, `arg_map`, `mindmap`, `hotspot_diagram`, `pythagoras_squares`, `circle_theorem`, `express_graph`, `flow_diagram`, `indented_diagram`).
5. **`TagPalettePanel.tsx`:** висипає одразу всі 34+ віджети (`REGISTERED_WIDGET_TYPES.length`) і всі 12 семантичних тегів незалежно від того, який клас (1-й чи 11-й) і який предмет зараз редагується.

### 1.2. Технічні небезпеки синтаксису тегів, які плутають LLM
* **Два способи запису морфем:**
  * `[[morpheme:prefix:при|root:кордон|suffix:н|ending:ий]]` — для **теорії/діалогів** (`RichBlockText`).
  * `[[morpheme_parts:prefix:при|root:кордон|suffix:н|ending:ий]]` — для **інтерактивного розбору** (`block_text_marking`), і водночас цей синтаксис зараз помилково валіться на `ContentValidator` (через regex у `validateTextMarkingParity`).
* **Два рівні `{{...}}`:**
  * `{{varName}}` / `{{= a + b }}` — статична генерація на старті блоку через `vars:`.
  * `{{tangle:...}}` / `{{scope_expr:...}}` — реактивні змінні `LessonScope` під час читання.
  * `{{widget:...}}` — SVG-віджети. Кома без лапок ламає парсер аргументів (`parseWidgetArgString`), тому в усіх промтах потрібно жорстко вимагати розділювач `;` та лапки `"..."`.
* **Послідовність обчислення `vars`:** `resolveVarsSpec` обчислює ключі зверху вниз; посилання на змінну, оголошену рядком нижче, поверне `0` або некоректне значення.

---

## 2. Цільова архітектура: Модульний конструктор промтів (Grade- & Engine-Tiered Prompt Composer)

Замість одного монументального документа або одного захардкодженого тексту потрібен **модульний збирач промтів (`PromptSpecComposer`)**, який видає компактну, точну специфікацію **під конкретний клас (вікову смугу), предмет та обрані рушії** (середній розмір промту — **600–1,400 токенів** замість 15,000).

### 2.1. Чотири вікові рівні (Grade Tiers)

| Рівень (`gradeBand`) | Класи | Допустимі типи блоків | Допустимі віджети `{{...}}` та теги `[[...]]` | Вимоги до `vars` і когнітивної складності |
| :--- | :--- | :--- | :--- | :--- |
| **`elementary` (1–4 кл.)** | `grade-01` .. `grade-04` | Core: `dialogue`, `anchor_fact`, `theory_rule`, `recognition_quiz` (2–3 опції), `notebook_task`, `somatic_pause`, `interactive_sandbox`, `cloze_fill`, `matching_pairs` | Лише наочні: `split`, `rect_geo`, `tape`, `fraction`, `axis`, `scale_gauge`, `clock_face`, `music_rhythm`, `morpheme_builder`, `[[ortho:...]]`, `[[morpheme:...]]` | Прості цілі діапазони `[2, 20]` без формул із дробами; короткі репліки (до 2 речень на екран); обов’язкова пауза кожні 4–5 кроків; **без** `bias_detector` чи складних `LessonScope`. |
| **`adaptation` (5–6 кл. НУШ)** | `grade-05` .. `grade-06` | Усі 1–4 кл. + `text_marking`, `ordering_sequence`, `logic_review`, `boss_challenge`, просте `branching_decision` | + `compare`, `balance`, `angle`, `grid`, `formula`, `timeline`, `venn`, `tree`, `flow`, `deep_dive`, `binary_bits`, `cycle_diagram`, `protocol_steps`, `perspective_guide`, `before_after`, `tangle`/`scope_expr`, синтаксичні `[[subj]]..[[adv]]` | Арифметичні формули в `vars` (`a * b`, `2*(a+b)`), базові `difficultyTier` (`scaffold`/`core`/`extension`), початкові `diagnosticTraps` (плутанина P та S). |
| **`basic_stem` (7–9 кл.)** | `grade-07` .. `grade-09` | Усі 15 канонічних блоків включно з `bias_detector`, `branching_decision`, `logic_review` | + `vectors`, `machine`, `circuit`, `algorithm_trace`, `atom_shell`, `pythagoras_squares`, `circle_theorem`, `express_graph`, `hotspot_diagram`, `arg_map`, `flow_diagram`, `[[thesis]]`, `[[evidence]]`, `[[fine_print]]` | Багатокрокові `calculationSteps`, рівняння та квадратні/лінійні залежності, повний пакет `conceptId` + `diagnosticTraps` + `branching_decision` з метриками. |
| **`profile` (10–12 кл. / Дорослі)** | `grade-10` .. `grade-12` | Усі 15 блоків з фокусом на кейсах, `logic_review`, `bias_detector`, `branching_decision`, `boss_challenge`, `interactive_sandbox` | + `mindmap`, `indented_diagram`, `arg_map`, `hotspot_diagram`, KaTeX LaTeX (`$...$`, `$$...$$`), `codeSnippet` (JS/Python/SQL) | Складні параметричні моделі, поглиблені оптимізаційні задачі (`extension`), мінімум декоративних діалогів, максимум дослідницьких симуляцій. |

---

### 2.2. Профільний розподіл 40 рушіїв (Opt-In Engine Packs)
Замість перерахування всіх 40 рушіїв модель отримує schema-контракт **лише тих 1–3 рушіїв**, які автор обрав чекбоксами (або рекомендованих для пари «Клас + Предмет»):

* **Початкова школа (1–4):** `column-arithmetic`, `multiplication-array-lab`, `clock-calendar-money-ua`, `place-value-abacus`, `number-line`, `number-line-scales`, `fraction-slicer`, `phonetic-transcription`, `morpheme-syntax-builder`.
* **Математика (5–12):**
  * 5–6: `place-value-abacus`, `fraction-slicer`, `protractor-angle`, `geoboard-area-lab`, `balance-physics`, `number-line-scales`, `coordinate-plane`, `pixel-embroidery-grid`.
  * 7–9: `geometry-cannon`, `coordinate-plane`, `balance-physics`, `spreadsheet-formula-lab`.
  * 10–12: `matrix-determinant-lab`, `polyhedron-net-3d`, `data-manipulator-xray`.
* **Фізика та Астрономія:** `ballistic-trajectory`, `simple-machines-lab` (5–7), `density-mass-lab` (7), `circuit-flashlight` (8), `optics-lens-lab` (9), `solar-orbit-phases` (5–6, 11).
* **Природознавство та Біологія:** `number-line-scales`, `eco-balance-sim` (5–9), `punnett-genetics-lab` (9–11).
* **Мови та Література:** `morpheme-syntax-builder`, `phonetic-transcription`, `thesis-outline-builder`, `story-arc-composer`, `dialogue-phrase-builder`.
* **Історія та Громадянська освіта:** `timeline-compass-map`, `historical-atlas-bc-ad`, `drag-sorter-protocol`, `data-manipulator-xray`.
* **Інформатика, Кібербезпека, Технології:** `drag-sorter-protocol`, `logic-gates-tracer`, `code-runner-lite`, `spreadsheet-formula-lab`, `blueprint-projection-studio`, `data-manipulator-xray`.
* **Мистецтво:** `music-sequencer-ear` (`gradeBand: "1-4" | "5-7" | "8-12"`), `color-perspective-studio`, `pixel-embroidery-grid`.

---

### 2.3. Конструкція «Модульного промт-пакета» (4 шари)
У `AiYamlPromptGuide.tsx`, `AuthorStudio` та `RawTextPasteTab.tsx` пропонується замінити жорсткий текст на компонент **`TieredPromptBuilder`**:

1. **Шар 1 — Базовий каркас (Core Envelope, ~350 токенів, завжди):**
   * Формат виводу (YAML або TextShorthand).
   * Правила `id`, `title`, `subjectId`, `gradeId`, Ч/Б-безпеки, заборона сирого HTML (`<font>`, `style=`).
   * Список лише **дозволених для обраного `gradeBand` типів блоків** із короткими мінімальними полями.
2. **Шар 2 — Мовно-предметні теги та віджети (Subject + Grade Pack, ~150–300 токенів):**
   * Лише релевантні `[[...]]` та `{{...}}` приклади з `WIDGET_CATALOG_WITH_TIERS` (наприклад, для 5 кл. української: `[[subj]]..[[adv]]`, `[[ortho]]`, `[[morpheme_parts]]`, `{{morpheme_builder}}`, `{{before_after}}`, `{{tree}}` — без `circuit` чи `pythagoras_squares`).
3. **Шар 3 — Підключені рушії (Opt-In Engine Schemas, ~120 токенів на рушій):**
   * Контракт `engineId` + точний `engineConfig` + опціональні `reactionZones`, підтягнутий прямо з `ENGINE_CONFIG_PRESETS` (після доповнення 8 відсутніх пресетів).
4. **Шар 4 — Педагогічні опції (вмикаються перемикачами, ~150 токенів):**
   * ☑️ `Генерація числових варіантів (vars)` — правила `randInt(...)`, послідовного порядку оголошення і заборони циклів.
   * ☑️ `Адаптивна діагностика (ZPD + омани)` — поля `conceptId`, `difficultyTier` (`scaffold`/`core`/`extension`), `diagnosticTraps`.
   * ☑️ `Місток у реальний світ` — `teacherHook` та `familyMission`.
   * ☑️ `Розвивальний контур (поза предметами)` — перемикає шаблон на `packType: "developmental" | "life_cartridge"` (без змішування з `blocks` шкільних предметів).

---

## 3. План реалізації єдиного реєстру тегів і промтів

1. **Створити `src/features/author-studio/presets/promptTagRegistry.ts`** (єдине джерело правди):
   * Метадані для кожного з 15 блоків (`minGrade`, `maxGrade`, `subjects`, `compactYamlExample`).
   * Метадані для кожного з 37+2 віджетів (`minGrade`, `maxGrade`, `subjects`, `snippet`, `notes`) — синхронізовано на 100% з `WIDGET_REGISTRY`.
   * Метадані для кожного з 38 унікальних рушіїв (`minGrade`, `maxGrade`, `subjects`, `configSchemaComment`, `presetConfig`) — синхронізовано з `EngineRegistry` та `ENGINE_CONFIG_PRESETS`.
   * Вихідний тест-інваріант (або скрипт `scripts/audit-registries.ts`), що падає при розходженні `EngineRegistry ↔ promptTagRegistry` або `WIDGET_REGISTRY ↔ promptTagRegistry`.
2. **Оновити `AuthorGuidePanel.tsx` та `TagPalettePanel.tsx`:**
   * Додати селектор **«Клас / Віковий рівень (1–4 | 5–6 | 7–9 | 10–12)»** поруч із фільтром предметів, щоб у палітрі вставки та довіднику автора показувались релевантні віджети (і всі 37 віджетів нарешті були присутні в галереї).
3. **Замінити статичний текст у `AiYamlPromptGuide.tsx` та `RawTextPasteTab.tsx` на `TieredPromptBuilder`:**
   * Швидкі пресети: *«Швидкий базовий (мінімум токенів)»*, *«З інтерактивним рушієм»*, *«Адаптивний STEM із `vars` і пастками оман»*, *«Розвивальний пакет (паузи/голос/картридж)»*.
   * Відображення оцінки обсягу промту (~XX рядків / ~YYY токенів), щоб користувач бачив економію контексту.
4. **Автогенерація `SCENARIO_TEXT_FORMATTING_TAGS.md` або секцій довідки з `promptTagRegistry.ts`:** щоб документація ніколи не відставала від коду.

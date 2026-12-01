# Етап 6 (`P2` · На останок). Градовані ШІ-промти (`1–4`/`5–6`/`7–9`/`10–12`) та таксономія тегів

> **Пріоритет:** `P2` (Оптимізація створення контенту зовнішніми LLM та узгодження довідників автора)  
> **Складність:** Середня · **Ресурсозатратність:** Помірна (**5 підкроків**)  
> **Чому цей етап стоїть останнім:** На момент завершення Етапів 1–5 вже остаточно зафіксовані всі поля схем (`nextBlockId`, `estimatedMinutes`, `teacherHook`, `familyMission`, `difficultyProfiles`, `generatorSpecs`, `distractorSpecs`) та перевірено десятки реальних YAML-уроків 5 класу. Лише після цього доцільно будувати фінальні модульні ШІ-промти — без ризику переписувати інструкції двічі.  
> **Джерело технічної специфікації:** [`../../reports/FORMATTING_TAGS_AND_TIERED_PROMPTS_SPEC.md`](../../reports/FORMATTING_TAGS_AND_TIERED_PROMPTS_SPEC.md)

---

## Підкрок 6.1. Єдиний типізований реєстр тегів і вікових допусків (`promptTagRegistry.ts`)
* **Файли:**
  * `src/features/author-studio/presets/promptTagRegistry.ts` *(новий, єдине джерело правди)*
* **Що робимо:** Створити структурований TypeScript-реєстр, який класифікує кожен інструмент форматування та інтерактиву:
  1. **15 канонічних типів блоків** із позначками: `gradeBands` (`elementary` `1–4`, `adaptation` `5–6`, `basic_stem` `7–9`, `profile` `10–12`), `category` (`narrative`/`theory`/`practice`/`critical`/`branching`), `complexityTier`.
  2. **37+2 інлайн-віджетів `{{...}}`** та **інлайн-теги тексту `[[...]]`** (`bold`, `term`, `stress`, `ortho`, `morpheme`, `morpheme_parts`, `thesis`, `law_warn`, `rhythm`, `tangle`, `scope_expr`, `blank`) із зазначенням `subjects` та допустимих `gradeBands` (наприклад, `formula_latex`/`chem_equation`/`bias_card`/`matrix` не нав’язуються в 1–4 класах, а `syllables`/`sound_model` — у 10–11).
  3. **38 унікальних рушіїв `EngineRegistry`** із короткими однорядковими сигнатурами `configSchemaSummary` для LLM.
  4. **Модульні прапорці** (`includeVars`, `includeDifficultyProfiles`, `includeDistractorSpecs`, `includeRealWorldBridge`).

---

## Підкрок 6.2. Модульний композитор промтів (`PromptSpecComposer`)
* **Файли:**
  * `src/features/author-studio/presets/promptSpecComposer.ts` *(новий)*
* **Що робимо:** Замінити монолітне «усе й одразу» на 4-шарову збірку компактного системного промпта під конкретне замовлення вчителя/автора:
  1. **Шар 1 — Базова оболонка (`~350` токенів):** завжди включається; описує YAML-корінь уроку (`id`, `title`, `estimatedMinutes`, `subjectId`, `blocks[]`) та базові правила валідності (`ContentValidator`).
  2. **Шар 2 — Предметно-класовий пакет тегів (`~150–300` токенів):** фільтрується через `promptTagRegistry` (наприклад, для `5 клас + Українська мова` віддає лише `block_theory_rule`, `block_text_marking`, `block_cloze_fill`, `block_quiz` і теги `[[ortho:...]]`, `[[morpheme_parts:...]]`, `[[stress:...]]` — без матриць, хімії та KaTeX).
  3. **Шар 3 — Опційні `1–3` рушії (`~120` токенів/рушій):** додаються точні `engineId` + JSON-приклад `engineConfig` лише для тих 1–3 симуляторів, які автор обрав для цього уроку.
  4. **Шар 4 — Розширені пакети (`opt-in`):** підключаються галочками лише за потреби (`vars` + `difficultyProfiles`, `distractorSpecs`, `teacherHook` + `familyMission`).
* **Цільовий обсяг:** типовий згенерований промт займає **`600–1,400` токенів** замість суцільного мега-промпта на `~10–15k` токенів, що радикально знижує галюцинації LLM і покращує валідність першого YAML-виводу.

---

## Підкрок 6.3. Уніфікація інтерфейсу промтів у Імпортері (`AiYamlPromptGuide` + `RawTextPasteTab`)
* **Файли:**
  * `src/features/importer/TieredPromptBuilder.tsx` *(новий спільний компонент)*
  * `src/features/importer/AiYamlPromptGuide.tsx`
  * `src/features/importer/RawTextPasteTab.tsx`
* **Проблема зараз:** `AiYamlPromptGuide.tsx` та `RawTextPasteTab.tsx` містять два окремих жорстко зашитих рядки промптів, які розходяться між собою та не знають про нові типи блоків і класи.
* **Що робимо:**
  1. Замінити обидва жорсткі рядки на спільний `TieredPromptBuilder`:
     - вибір вікової групи (`1–4`, `5–6`, `7–9`, `10–12`) і предмета;
     - швидкі пресети (*«Базовий урок без рушіїв»*, *«STEM-урок із 1 симулятором»*, *«Мовний практикум з орфограмами»*, *«Критичне мислення та дилема»*);
     - галочки для Шару 4 (`vars + 3 рівні складності`, `анти-вгадування`, `містки для вчителя/родини`);
     - живий індикатор розміру промта (рядки + орієнтовна кількість токенів) та кнопка «Копіювати готовий промпт».

---

## Підкрок 6.4. Вікова фільтрація у `AuthorGuidePanel` і `TagPalettePanel` + автоперевірка паритету
* **Файли:**
  * `src/features/author-studio/components/AuthorGuidePanel.tsx`
  * `src/features/author-studio/components/TagPalettePanel.tsx`
  * `src/features/author-studio/__tests__/promptRegistryParity.test.ts` *(новий)*
* **Що робимо:**
  1. Додати фільтр вікової групи (`Усі` / `1–4` / `5–6` / `7–9` / `10–12`) у `AuthorGuidePanel` і `TagPalettePanel`, щоб під час редагування уроку 5 класу автор бачив насамперед релевантні віджети, блоки й теги.
  2. Додати CI-тест `promptRegistryParity.test.ts`, який гарантує 100% синхронність:
     - кожен не-legacy рушій із `EngineRegistry` присутній у `promptTagRegistry` і `ENGINE_CONFIG_PRESETS`;
     - кожен віджет із `WIDGET_REGISTRY` присутній у `promptTagRegistry` та `GUIDE_WIDGET_EXAMPLES`;
     - жоден із зібраних промптів для 4 класових груп не містить вигаданих `block_*` або застарілих аліасів.

---

## Підкрок 6.5. Синхронізація `SCENARIO_TEXT_FORMATTING_TAGS.md` і бібліотека few-shot прикладів + Ворота Етапу 6
* **Файли:**
  * `fix_tech_patch/reports/SCENARIO_TEXT_FORMATTING_TAGS.md`
  * `src/features/author-studio/presets/promptFewShotExamples.ts` *(новий, 4 компактні еталонні YAML-фрагменти)*
* **Що робимо:**
  1. Оновити `SCENARIO_TEXT_FORMATTING_TAGS.md`, прибравши розбіжності зі станом коду після Етапів 1–5 (документувати `[[morpheme_parts:...]]`, 15 канонічних блоків, 37 віджетів, `difficultyProfiles`, `inverseVariants`, `estimatedMinutes`).
  2. Додати по 1 компактному еталонному `few-shot` прикладу YAML для кожної вікової ланки (`1–4`, `5–6`, `7–9`, `10–12`) — кожен із яких проходить `YamlCurriculumParser` + `ContentValidator` у тесті з `0` помилок.
* **Ворота Етапу 6 (Фінальна приймальна перевірка «Оптимізації 2.0»):**
  * [x] `npm test` (включно з `promptRegistryParity.test.ts`, 4 few-shot прикладами та перевіркою `BLOCK_TYPE_TEMPLATES` — **`61/61` тестів у `8` файлах**), `tsc --noEmit`, `npm run lint`, `npm run audit:ui`, `npm run build` — `PASS`.
  * [x] Пробна генерація YAML за промптом із `TieredPromptBuilder` (5 клас) проходить `YamlCurriculumParser` та `ContentValidator` з `0` помилок, а кожен зібраний промпт вкладається у `250–1,500` токенів.

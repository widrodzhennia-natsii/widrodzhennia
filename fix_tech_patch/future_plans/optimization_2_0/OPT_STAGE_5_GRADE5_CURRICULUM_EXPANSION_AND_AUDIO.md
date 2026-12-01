# Етап 5 (`P1–P2`). Наповнення бази 5 класу, покласове завантаження та офлайн-аудіо

> **Пріоритет:** `P1–P2` (Перетворення платформи з демо-прототипу на повноцінне робоче середовище 5 класу)  
> **Складність:** Низька–Середня (технічно) · **Ресурсозатратність:** **Дуже велика** за обсягом контенту та перевірки (**7 підкроків**)  
> **Передумова:** Стабільні схеми [Етапу 1](./OPT_STAGE_1_STABILIZATION_PWA_AND_BUNDLE.md), [Етапу 3](./OPT_STAGE_3_CROSS_MODULE_CURRICULUM_INTEGRATION.md) та опційна підтримка генератора з [Етапу 4](./OPT_STAGE_4_GENERATIVE_TASKS_AND_ANTI_GUESSING.md).  
> **Стратегічна мета:** Довести 5 клас від **11** демо-уроків до **30+ повноцінних модулів**, активувавши **всі 15 канонічних типів блоків** і всі вікові рушії 5 класу, при цьому зменшивши початковий обсяг пам’яті через покласове ліниве завантаження.

---

## Підкрок 5.1. Анотація та приведення до стандарту наявних 11 уроків 5 класу
* **Файли:**
  * Усі `content/grades/grade-05/**/chapters/*.yaml` (`11` файлів) і `subject.yaml`
* **Що робимо:**
  1. Пройти всі 11 наявних уроків 5 класу та додати відсутні метадані:
     - на рівні глави: `estimatedMinutes` (`12–20` хв), `gradeBand: "5-6"`, `teacherHook`, `familyMission`;
     - на рівні практичних блоків: `conceptId`, `difficultyTier` (`foundation`/`standard`/`challenge`), `diagnosticTraps` із посиланням на `theoryRefId` (переважно `block_theory_rule`).
  2. Додати `vars` і `difficultyProfiles` (`scaffold`/`core`/`extension`) до числових/мовних задач там, де це органічно підсилює практику, та розширити `block_recognition_quiz` до 3–4 варіантів із дистракторними поясненнями.

---

## Підкрок 5.2. STEM-пакет 5 класу: Математика, Природознавство, Фізика (`+8` уроків)
* **Файли:**
  * `content/grades/grade-05/math/chapters/03..06-*.yaml` *(+4 уроки)*
  * `content/grades/grade-05/science/chapters/02..03-*.yaml` *(+2 уроки)*
  * `content/grades/grade-05/physics/chapters/02..03-*.yaml` *(+2 уроки)*
* **Що робимо:** Створити уроки за ключовими темами 5 класу НУШ, активуючи незадіяні рушії й `block_anchor_fact`:
  1. **Математика:**
     - *Звичайні дроби й мішані числа* → рушій `fraction-slicer` + віджет `fraction_bar` + `vars`/`distractorSpecs`.
     - *Кути та вимірювання транспортиром* → рушій `protractor-angle` + `angle_wedge`.
     - *Площа й периметр на геоборді* → рушій `geoboard-area-lab` + реактивний `{{tangle:...}}`.
     - *Координатна площина (1 чверть)* → рушій `coordinate-plane` + `coord_grid`.
  2. **Природознавство:**
     - *Місяць, фази та рух Землі* → рушій `solar-orbit-phases` + `scale_gauge`.
     - *Екосистема та ланцюги живлення* → рушій `eco-balance-sim` + `flow_diagram`.
  3. **Фізика (пропедевтика):**
     - *Маса, об’єм і густина тіл* → рушій `density-mass-lab` + інтерактивна формула `KaTeX`.
     - *Прості механізми та електричне коло* → рушії `simple-machines-lab` і `circuit-flashlight`.

---

## Підкрок 5.3. Мовно-літературний пакет 5 класу (`+5` уроків)
* **Файли:**
  * `content/grades/grade-05/ukrainian/chapters/02..03-*.yaml` *(+2 уроки)*
  * `content/grades/grade-05/literature/chapters/02..03-*.yaml` *(+2 уроки)*
  * `content/grades/grade-05/foreign/chapters/02-*.yaml` *(+1 урок)*
* **Що робимо:** Задіяти рушії мови/літератури та невикористані типи блоків `block_cloze_fill` і `block_matching_pairs`:
  1. **Українська мова:**
     - *Фонетика й транскрипція* → рушій `phonetic-transcription` + `[[stress:...]]` / `[[ortho:...]]`.
     - *Будова слова та синтаксис* → рушій `morpheme-syntax-builder` + `block_cloze_fill` (вставка літер/афіксів із пулу `domainGenerators`) + `[[morpheme_parts:...]]`.
  2. **Література:**
     - *Композиція та сюжет казки/оповідання* → рушій `story-arc-composer` + `block_matching_pairs` («Персонаж ↔ Риса / Вчинок»).
     - *Поетична інтонація й аудіохрестоматія* → поєднання `block_reading_aloud` / локальних `.ogg` записів (Шевченко, Леся Українка) із `[[rhythm:...]]` і Фейнманом.
  3. **Іноземна мова (A1–A2):**
     - *Побутовий діалог і базові часи* → рушій `dialogue-phrase-builder` + `block_cloze_fill` + `block_matching_pairs`.

---

## Підкрок 5.4. Гуманітарний пакет і критичне мислення (`+3` уроки)
* **Файли:**
  * `content/grades/grade-05/history/chapters/02..04-*.yaml` *(+3 уроки)*
* **Що робимо:** Активувати невикористані блоки `block_ordering_sequence`, `block_branching_decision` та історичні рушії:
  1. *Лічба часу в історії (до н. е. — н. е.)* → рушій `historical-atlas-bc-ad` + генератор інтервалів з Підкроку 4.5.
  2. *Хронологічна стрічка і джерела* → рушій `timeline-compass-map` + `block_ordering_sequence` (впорядкування історичних епох/подій).
  3. *Громадянська дилема та історичний вибір* → `block_branching_decision` (розгалужене дерево рішень із наслідками) + `block_argument_map`.

---

## Підкрок 5.5. Цифровий, технологічний та мистецький пакет (`+4` уроки)
* **Файли:**
  * `content/grades/grade-05/informatics/chapters/02-*.yaml`
  * `content/grades/grade-05/cybersecurity/chapters/02-*.yaml` *(або розширення модуля інфобезпеки)*
  * `content/grades/grade-05/technology/chapters/02-*.yaml`
  * `content/grades/grade-05/art/chapters/02-*.yaml`
* **Що робимо:** Закрити останні незадіяні блоки (`block_bias_detector`) і рушії технологічного/мистецького циклу:
  1. **Інформатика:** *Алгоритми, цикли і прості таблиці* → рушії `code-runner-lite`, `spreadsheet-formula-lab` та `logic-gates-tracer`.
  2. **Медіаграмотність / Кібербезпека:** *Як розпізнати маніпуляцію у графіках і новинах* → рушій `data-manipulator-xray` + блок `block_bias_detector`.
  3. **Технології:** *Проєкції деталі й креслення* → рушій `blueprint-projection-studio` + `blueprint_card`.
  4. **Мистецтво / Музика:** *Орнамент, симетрія та піксельна вишивка* → рушій `pixel-embroidery-grid` (плюс крос-посилання на `MusicStudioWorkspace`).

---

## Підкрок 5.6. Покласове ліниве завантаження контенту + стартові «маяки» 1–4 та 7–11 класів
* **Файли:**
  * `src/services/content/bundledContentCache.ts`
  * `src/services/contentLoaderService.ts`
  * `content/grades/grade-01..04/*/chapters/01-*.yaml` & `grade-07..11/*/chapters/01-*.yaml` *(по 1–2 показові уроки)*
* **Проблема зараз:** `bundledContentCache.ts` використовує `import.meta.glob(..., { eager: true })`, через що при зростанні бази до 30–100+ уроків усі YAML потраплять у початковий JS-бандл або завантажаться одночасно.
* **Що робимо:**
  1. Перевести `import.meta.glob` у `bundledContentCache.ts` на `{ eager: false, query: '?raw', import: 'default' }` із кешованим завантажувачем `loadGradeContent(gradeId)` (eager-завантаження лише маніфестів предметів `subject.yaml` / метаданих класу, а самі глави — на вимогу або для обраного в профілі класу).
  2. Додати по 1 якісному «стартовому маяку» (щоб порожні двері класів ожили й кожен віковий рушій мав приклад у контенті):
     - `grade-02`/`03`: `column-arithmetic`, `multiplication-array-lab`, `clock-calendar-money-ua`;
     - `grade-08`/`09`: `optics-lens-lab`, `polyhedron-net-3d`;
     - `grade-10`/`11`: `matrix-determinant-lab`, `punnett-genetics-lab`.

---

## Підкрок 5.7. Розширення офлайн-аудіохрестоматії (.ogg) + Ворота Етапу 5
* **Файли:**
  * `public/audio/` *(2–3 нові компактні Opus `.ogg` файли, 16 кбіт/с моно, `~80–220 KB` кожен)*
  * `src/services/audio/audiobookManifest.ts` або YAML-маніфест хрестоматії
  * `src/features/audio/LocalAudioPackExporter.tsx` *(новий, легкий інструмент для вчителя/батьків)*
* **Що робимо:**
  1. Додати 2–3 компактні суспільно-доступні/авторські навчальні аудіодоріжки для 5 класу (короткий диктант з укр. мови з тайм-паузами, аудіодіалог англійською A1, фрагмент прозового твору), тримаючи сумарний розмір `public/audio/` під контролем квоти PWA (`< 1.5 MB` разом із існуючими `shevchenko_dumka.ogg` та `ukrainka_khvylya.ogg`).
  2. Додати для вчителя/батьків утиліту упаковки локальних MP3/OGG-файлів у переносний аудіо-картридж для офлайн-хрестоматії.
* **Ворота Етапу 5 (`[x]` Пройдено):**
  * `[x]` `ContentValidator` (усі 42+ глави у `content/grades` через `yamlCurriculumParser.test.ts`) — `0` помилок.
  * `[x]` Усі `15 / 15` канонічних типів блоків і всі рушії 5 класу мають робочі уроки у `content/grades/grade-05/` (**31 урок**; подальше розширення додатковим контентом перенесено за межі цього етапу за запитом користувача).
  * `[x]` 44 глави винесені в окремі lazy-чанки завдяки покласовому завантаженню (`ContentLoaderService.loadGradeContent`); `index-*.js` (`978.78 KB` / `285.22 KB` gz), `5 / 5` `.ogg` файлів (`488 KB`) у `dist/sw.js` precache, `LocalAudioPackExporter` підключений до `AudiobookLibraryModal`; `npm test` (52/52), `npm run lint`, `npm run audit:ui`, `npm run build` — `PASS`.

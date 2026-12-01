# Майстер-план «Оптимізація 2.0»: стабілізація, інтеграція, генерація та масштабування

> **Статус:** `[x]` **Виконано повністю (`6 / 6` етапів «Оптимізації 2.0» завершено)**  
> **Джерела аналізу:**  
> - [`../../reports/PROJECT_STATE_AND_CODE_AUDIT_2026_11.md`](../../reports/PROJECT_STATE_AND_CODE_AUDIT_2026_11.md)  
> - [`../../reports/GRADE5_READINESS_AND_FEATURE_GAPS.md`](../../reports/GRADE5_READINESS_AND_FEATURE_GAPS.md)  
> - [`../../reports/CURRICULUM_INTEGRATION_AND_GENERATIVE_TASKS_PROPOSAL.md`](../../reports/CURRICULUM_INTEGRATION_AND_GENERATIVE_TASKS_PROPOSAL.md)  
> - [`../../reports/FORMATTING_TAGS_AND_TIERED_PROMPTS_SPEC.md`](../../reports/FORMATTING_TAGS_AND_TIERED_PROMPTS_SPEC.md)  
> **Позначення статусів:** `[x]` Виконано та пройдено ворота · `[~]` У процесі / частково · `[ ]` Заплановано  
> **Принцип декомпозиції:** етапи з вищою технічною складністю або великим ресурсним обсягом розбиті на більшу кількість дрібних підкроків (**4 → 5 → 6 → 6 → 7 → 5 підкроків**, сумарно **33 керовані задачі**).

---

## 1. Ранжування етапів (Важливість × Потреба × Складність × Ресурси)

| Черга | Етап | Пріоритет | Потреба зараз | Тех. складність | Затрати ресурсів | К-сть підкроків | Детальний файл |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **1** | **Етап 1. Стабілізація ядра, PWA та оптимізація бандла** | `P0` Критичний блокер | Негайна | Низька–Середня | Малі (`~1–2 дні`) | **4** | [`OPT_STAGE_1_STABILIZATION_PWA_AND_BUNDLE.md`](./OPT_STAGE_1_STABILIZATION_PWA_AND_BUNDLE.md) |
| **2** | **Етап 2. Розблокування рушіїв (Лабораторія), діагностика, економіка та тести/CI** | `P0` Висока віддача | Висока | Середня | Помірні (`~3–4 дні`) | **5** | [`OPT_STAGE_2_CORE_SURFACES_ECONOMY_AND_TESTING.md`](./OPT_STAGE_2_CORE_SURFACES_ECONOMY_AND_TESTING.md) |
| **3** | **Етап 3. Інтеграція позапрограмних модулів із уроками (`CurriculumContextBridge`)** | `P1` Педагогічна цілісність | Середня–Висока | Середня–Висока | Помірно-великі (`~4–5 днів`) | **6** | [`OPT_STAGE_3_CROSS_MODULE_CURRICULUM_INTEGRATION.md`](./OPT_STAGE_3_CROSS_MODULE_CURRICULUM_INTEGRATION.md) |
| **4** | **Етап 4. Параметричний генератор завдань і контур анти-вгадування** | `P1` Якість навчання | Середня–Висока | Висока | Великі (`~5–6 днів`) | **6** | [`OPT_STAGE_4_GENERATIVE_TASKS_AND_ANTI_GUESSING.md`](./OPT_STAGE_4_GENERATIVE_TASKS_AND_ANTI_GUESSING.md) |
| **5** | **Етап 5. Контентне наповнення бази 5 класу, lazy-каталог і аудіохрестоматія** | `P1–P2` Робоча база | Середня (після стабілізації ядра) | Низька–Середня | **Дуже великі** (контент + аудіо, `~7–10 днів`) | **7** | [`OPT_STAGE_5_GRADE5_CURRICULUM_EXPANSION_AND_AUDIO.md`](./OPT_STAGE_5_GRADE5_CURRICULUM_EXPANSION_AND_AUDIO.md) |
| **6** | **Етап 6. Градовані ШІ-промти (`1–4`/`5–6`/`7–9`/`10–12`), класифікація тегів і довідник** | `P2` Відкладено на останок | Низька зараз → Висока при масштабуванні 1–12 | Середня | Помірні (`~2–3 дні`) | **5** | [`OPT_STAGE_6_TIERED_AI_PROMPTS_AND_TAG_TAXONOMY.md`](./OPT_STAGE_6_TIERED_AI_PROMPTS_AND_TAG_TAXONOMY.md) |

> **Чому Етап 6 винесено на останок:** на етапі стабілізації, інтеграції мосту знань і запуску параметричних генераторів схеми блоків та метаданих (`nextBlockId`, `difficultyProfiles`, `inverseVariants`, `teacherHook`, `estimatedMinutes`) ще доповнюються. Формування фінальних промпт-пакетів і таксономії тегів **після** Етапів 1–5 гарантує, що LLM-промти опишуть стабільний, відтестований стандарт без подвійної переробки.

---

## 2. Граф залежностей і контрольні метрики моніторингу

```text
Етап 1 (Фікс багів + бандл + PWA)
   ├──▶ Етап 2 (Лабораторія 38 рушіїв + Діагностика + Економіка + Vitest/CI)
   │       ├──▶ Етап 3 (CurriculumContextBridge ↔ Модулі)
   │       └──▶ Етап 4 (Генератор vars + DifficultyProfiles + Анти-вгадування)
   │                   │
   └───────────────────┴──▶ Етап 5 (База 5 кл. по предметах + Grade-Lazy + Аудіо)
                                  └──▶ Етап 6 (Градовані ШІ-промти + Єдиний реєстр тегів)
```

### Панель цільових показників (Before → After)

| Метрика системи | Зараз (2026-11-28) | Ціль після Етапу 1–2 | Ціль після Етапу 5–6 |
| :--- | :---: | :---: | :---: |
| Помилки `ContentValidator` у `content/grades` | `1` parsed / `8` raw | **0** | **0** *(факт: 0 across 42+ YAML)* |
| Головний JS-чанк (`index-*.js`) | `2,926 KB` (`756 KB` gz) | `695.71 KB` | `978.78 KB` (`285.22 KB` gz) + `44` lazy YAML-чанки |
| Розмір шрифтів у `dist/assets` | `2,242 KB` (107 файлів) | `< 750 KB` (тільки cyr+latin) | `< 750 KB` (`466 KB`) |
| Офлайн-покриття `.ogg` у `sw.js` | `0 / 2` | `2 / 2` | **`5 / 5` (`488 KB` загалом)** |
| Доступність 38 рушіїв для учня | `7 / 38` (18%) | **`38 / 38` (через Лабораторію)** | `38 / 38` у уроках + Лабораторії |
| Покриття `ENGINE_CONFIG_PRESETS` / `AuthorGuidePanel` | `32/40` і `28/37` | **`40/40` і `37/37`** | **`100%` (38/38 рушіїв, 37/37 віджетів, 15/15 блоків у CI-тесті)** |
| Юніт-тести (`Vitest`) та CI | `0` тестів / немає CI | `>= 25` тестів + GitHub CI | **`61` тест (`8` файлів) + CI** |
| Модулів 5 класу (покриття базової програми) | `11` демо-уроків (`0` нових блоків) | `11` оновлених | **`31` урок (`15/15` блоків)** + `11` маяків 1–4/7–11 кл. |
| Блоків із `vars` / `difficultyTier` / `conceptId` | `3` / `0` / `0` із 54 | Воркфлоу у Студії | `>= 40%` практичних блоків |

---

## 3. Об’єднавчий чекліст і моніторинг виконання (`6 / 6` етапів)

### [x] Етап 1 (`P0`). Стабілізація ядра, фікс валідатора, PWA-офлайн та швидкість збірки
*Детальний план:* [`OPT_STAGE_1_STABILIZATION_PWA_AND_BUNDLE.md`](./OPT_STAGE_1_STABILIZATION_PWA_AND_BUNDLE.md)

- [x] **1.1. Виправлення `ContentValidator` та уніфікація квіз-схеми** — підтримка `[[morpheme_parts:...]]` / `[[morpheme_word:...]]` у `validateTextMarkingParity`, опційний `correctIndex` при `options[].isCorrect` у `BlockRecognitionQuizSchema`, очищення legacy-аліасів у `math/01` та `history/01`. *(Виконано та перевірено: 11/11 уроків 5 кл. — 0 помилок RAW і PARSED.)*
- [x] **1.2. Наскрізна підтримка графових переходів (`nextBlockId`, `graphPosition`)** — збереження полів у `blocks.schema.ts` та реальний перехід за `step.nextBlockId` у `QuestPipeline.handleAdvanceStep` (синхронізація з `QuestGraphLazy`). *(Виконано: схеми, парсер, цикл-захищений роутінг і видалення ребер у графі.)*
- [x] **1.3. Гігієна PWA-кешу й шрифтів (`-1.5 MB`)** — додавання `ogg,mp3,wav,webp` у `workbox.globPatterns` (`vite.config.ts`), перехід на `cyrillic`/`cyrillic-ext`/`latin` підмножини `@fontsource` у `src/main.tsx` (`466 KB`), усунення `[INEFFECTIVE_DYNAMIC_IMPORT]` для `fsrsScheduler.ts` і `DataManipulatorXrayEngine`. *(Виконано: 2/2 `.ogg` у `dist/sw.js`, 0 попереджень.)*
- [x] **1.4. Ліниве завантаження важких маршрутів, модалок та рушіїв + Ворота Етапу 1** — `React.lazy` для `QuestPipeline`, `AuthorStudio`, `QuestionBankView`, модалок у `ModalsContainer`, 38 компонентів `EngineRegistry` та динамічне завантаження `KaTeX`. *(Виконано: `index-*.js` зменшено з `2,926 KB` до `695.71 KB` / `202.66 KB` gz, `tsc`, `audit:ui`, 11/11 YAML = 0 помилок.)*

---

### [x] Етап 2 (`P0`). Відкриття схованих модулів, вхідна діагностика, економіка та тести/CI
*Детальний план:* [`OPT_STAGE_2_CORE_SURFACES_ECONOMY_AND_TESTING.md`](./OPT_STAGE_2_CORE_SURFACES_ECONOMY_AND_TESTING.md)

- [x] **2.1. Синхронізація реєстрів і форм у `AuthorStudio`** — доповнення 8 пресетів у `ENGINE_CONFIG_PRESETS` (`40/40`), 9 віджетів у `GUIDE_WIDGET_EXAMPLES` (`37/37`), додавання UI-редактора `conceptId` / `difficultyTier` / `diagnosticTraps` та метаданих уроку (`estimatedMinutes`, `teacherHook`, `familyMission`). *(Виконано та перевірено: 40/40 пресетів, 37/37 віджетів, round-trip YAML.)*
- [x] **2.2. Студентська «Лабораторія симуляторів» (вільний доступ до 38 рушіїв)** — новий режим пісочниці з фільтром за класом і предметом на базі `ENGINE_CONFIG_PRESETS` (без потреби створювати YAML). *(Виконано та перевірено: 38/38 унікальних рушіїв із пресетами, анти-фармінгом і входом з Дверей/Полиці.)*
- [x] **2.3. Промоція Вхідної діагностики прогалин (`DiagnosticCheckIn`) на рівень предмета** — запуск швидкого 4–6-крокового скринінгу із `SubjectHubView` з прогрівом `useMasteryStore` і підсвіткою на `WorldMapView`. *(Виконано та перевірено: кнопка скринінгу й банер у `SubjectHubView`, модальний чекін, бейджі рекомендацій у `WorldMapView` і `ClassicTopicListView`.)*
- [x] **2.4. Замкнений цикл економіки («Інвестиції дослідника»)** — UI-механіка витрати `investment` (`spendInvestmentForUnlock`) та `practical.details` на розблокування експериментальних пресетів/креслень/бустерів проєктів. *(Виконано та перевірено: `spendPracticalResources`, `unlockWorkshopReward`, `WorkshopUnlockSection`, інженерні PBL-шаблони й відзнаки у сертифікаті портфоліо.)*
- [x] **2.5. Базовий пакет тестів `Vitest` + GitHub Actions CI + Ворота Етапу 2** — юніт-тести для `var-engine`, `mathEquivalence`, `ContentValidator`, `fsrsScheduler`, `YamlCurriculumParser` та workflow `.github/workflows/ci.yml`. *(Виконано та перевірено: 29/29 тестів Vitest, `tsc`, `audit:ui`, `build` + `.github/workflows/ci.yml`.)*

---

### [x] Етап 3 (`P1`). Контекстна інтеграція позапрограмних модулів із навчальним процесом
*Детальний план:* [`OPT_STAGE_3_CROSS_MODULE_CURRICULUM_INTEGRATION.md`](./OPT_STAGE_3_CROSS_MODULE_CURRICULUM_INTEGRATION.md)

- [x] **3.1. Створення адаптера `CurriculumContextBridge` і метаданих уроку** — єдиний сервіс `curriculumContextBridge.ts` + поля `estimatedMinutes`, `teacherHook`, `familyMission`, `gradeBand` у `ChapterManifestSchema`. *(Виконано та перевірено: `CurriculumContextBridge` + Vitest.)*
- [x] **3.2. Повнотекстова індексація глосарія (`OfflineGlossaryService`)** — авто-витягування `[[ortho:...]]`, `[[morpheme:...]]`, `[[thesis:...]]`, `[[law_warn:...]]` та `block_anchor_fact` із активних уроків. *(Виконано та перевірено: індексація маркерів, нормалізація пошуку, тест Vitest.)*
- [x] **3.3. Інтеграція «Щоденника та Розкладу» з `DevelopmentalContentService` і FSRS** — заміна 4 жорстких `SOMATIC_OPTIONS` на YAML-бібліотеку пауз/голосу, вибір наступної незавершеної глави, врахування `estimatedMinutes` і слот повторення FSRS. *(Виконано та перевірено: `getDiarySomaticOptions`, `fsrs_review` слот, перехід у глосарій FSRS.)*
- [x] **3.4. Контекстуалізація `VisualAssociativeCaptcha`** — генерація 3–4 варіантних асоціативних перевірок із правила/формули/омани поточного кроку замість 2-кнопкового вгадування зі статичного банку. *(Виконано та перевірено: `buildContextualCaptchaPuzzle`, 3–4 детерміновано перемішані варіанти, fallback 3 опції.)*
- [x] **3.5. Динамічні навчальні колоди для `CalmMiniGames` і `RewardMiniGameModal`** — формування пар «Термін ↔ Формула / Орфограма / Поняття» з поточного уроку або FSRS-черги учня. *(Виконано та перевірено: `ConceptMatchMiniGame` + перемикач режиму теми у `RewardMiniGameModal`.)*
- [x] **3.6. Тематичні містки для `RealWorldBridgeCard`, `LifeCartridgesModal`, `CoopTableView` і PBL + Ворота Етапу 3** — передача авторських/контекстних містків, рекомендації кейсів під поточний предмет та режим Co-op тренування слабкої теми. *(Виконано та перевірено: 34/34 тестів Vitest, `tsc`, `audit:ui`, `build`.)*

---

### [x] Етап 4 (`P1`). Опціональний генератор завдань під рівень складності й анти-вгадування
*Детальний план:* [`OPT_STAGE_4_GENERATIVE_TASKS_AND_ANTI_GUESSING.md`](./OPT_STAGE_4_GENERATIVE_TASKS_AND_ANTI_GUESSING.md)

- [x] **4.1. Типобезпечне перетворення числових `vars` для рушіїв** — `resolveTypedVarsValue` у `var-engine.ts` та підтримка числових підстановок в `engineConfig` без пошкодження типів рядків. *(Виконано та перевірено: `resolveTypedVarsValue`, `{{expr:...}}`, інтеграція в `InteractiveSandboxBlock` та `BossChallengeBlock`.)*
- [x] **4.2. Трирівневі `difficultyProfiles` (`scaffold` / `core` / `extension`) + зв’язка з `ZpdRouter`** — автоматичне полегшення параметрів при 2+ помилках і ускладнення при впевненій майстерності (`>= 0.85`). *(Виконано та перевірено: схеми блоків, `recommendedDifficultyTier` у `zpdRouter`, `generateVarScope`, інтеграція у `QuestPipeline` і `StoryBlockRenderer`.)*
- [x] **4.3. Декларативні `generatorSpecs` та `inverseVariants` у YAML** — перенесення 4 жорстких шаблонів із `parametricTemplates.ts` у YAML та заміна локального хаку `timber-gate` у `bankExtraction.ts`. *(Виконано та перевірено: `/content/question-bank/parametric-templates.yaml`, `inverseTaskBuilder.ts`, `where`-цикл, `math-03` `inverseVariants`.)*
- [x] **4.4. Движок анти-вгадування для квізів (`Anti-Guessing Distractor Generator`)** — PRNG-перемішані варіанти за `variantNonce` + генерація правдоподібних дистракторів із формул помилок і посилань на `theoryRefId`. *(Виконано та перевірено: `distractorGenerator.ts`, `seededShuffle`, `RecognitionQuizBlock`, `bankExtraction.ts`.)*
- [x] **4.5. Нематематичні генератори (Мова, Інформатика, Історія, Природознавство)** — `pick`-пули орфограм/морфем, трасування циклів/двійкового коду, обчислення інтервалів «до н. е. ↔ н. е.», динамічна ціна поділки шкал. *(Виконано та перевірено: `domainGenerators.ts` + інтеграція в `StoryBlockRenderer` та `bankExtraction`.)*
- [x] **4.6. «Перевірка правила на свіжих числах» (`Regenerate on Retry`) + тести + Ворота Етапу 4** — підвищення `variantNonce` після підказки чи `scaffold`, розширення юніт-тестів генерації. *(Виконано та перевірено: `blockNormalizer.ts`, кнопка свіжих чисел у `NotebookTaskBlock`/`RecognitionQuizBlock`, 50/50 тестів Vitest, `tsc`, `audit:ui`, `build`.)*

---

### [x] Етап 5 (`P1–P2`). Наповнення бази 5 класу, покласове завантаження та офлайн-аудіо
*Детальний план:* [`OPT_STAGE_5_GRADE5_CURRICULUM_EXPANSION_AND_AUDIO.md`](./OPT_STAGE_5_GRADE5_CURRICULUM_EXPANSION_AND_AUDIO.md)

- [x] **5.1. Анотація наявних 11 уроків 5 класу** — приведення до єдиного стандарту з `conceptId`, `difficultyTier`, `diagnosticTraps`, `vars`, `estimatedMinutes`, `teacherHook`, `familyMission`. *(Виконано та перевірено: 11/11 базових уроків збагачено метаданими.)*
- [x] **5.2. STEM-пакет 5 класу (Математика, Природознавство, Фізика)** — +8 уроків, що активують `fraction-slicer`, `protractor-angle`, `geoboard-area-lab`, `coordinate-plane`, `density-mass-lab`, `simple-machines-lab`, `solar-orbit-phases`, `eco-balance-sim`, `circuit-flashlight`. *(Виконано: `math/03..06`, `science/03..04`, `physics/02..03`.)*
- [x] **5.3. Мовно-літературний пакет (Українська мова, Література, Іноземна)** — +5 уроків із активацією `phonetic-transcription`, `morpheme-syntax-builder`, `story-arc-composer`, `dialogue-phrase-builder`, `block_cloze_fill`, `block_matching_pairs`. *(Виконано: `ukrainian/02..03`, `literature/01..02`, `foreign/01`.)*
- [x] **5.4. Гуманітарний пакет і критичне мислення (Історія, Громадянська)** — +3 уроки з `timeline-compass-map`, `historical-atlas-bc-ad`, `block_ordering_sequence`, `block_branching_decision`. *(Виконано: `history/02..04`.)*
- [x] **5.5. Цифровий та мистецький пакет (Інформатика, Кібербезпека, Технології, Мистецтво)** — +4 уроки з `logic-gates-tracer`, `code-runner-lite`, `spreadsheet-formula-lab`, `data-manipulator-xray`, `block_bias_detector`, `blueprint-projection-studio`, `pixel-embroidery-grid`. *(Виконано: `informatics/02`, `cybersecurity/02`, `technology/01`, `art/02`.)*
- [x] **5.6. Покласове ліниве завантаження контенту + стартові маяки 1–4 та 7–11 класів** — заміна `eager: true` у `bundledContentCache.ts` на покласові динамічні імпорти + по 1 опорному демо-уроку для `column-arithmetic`, `multiplication-array-lab`, `clock-calendar-money-ua`, `matrix-determinant-lab`, `punnett-genetics-lab`. *(Виконано та перевірено: 44 lazy-чанки, 11 маяків `grade-01..04` і `grade-07..11`, автотест `ContentLoaderService.loadGradeContent`.)*
- [x] **5.7. Розширення офлайн-аудіохрестоматії (.ogg) + Ворота Етапу 5** — додавання 3 компактних Opus `.ogg` записів (`488 KB` сумарно з 5 доріжками у `dist/sw.js`) та інструмент `LocalAudioPackExporter` у `AudiobookLibraryModal` для пакування `.nush-audio.json`. *(Виконано та перевірено: 31 урок 5 кл., 15/15 канонічних блоків, 52/52 тести Vitest, `tsc`, `audit:ui`, `vite build`.)*

---

### [x] Етап 6 (`P2` · На останок). Градовані ШІ-промти (`1–4`/`5–6`/`7–9`/`10–12`) та таксономія тегів
*Детальний план:* [`OPT_STAGE_6_TIERED_AI_PROMPTS_AND_TAG_TAXONOMY.md`](./OPT_STAGE_6_TIERED_AI_PROMPTS_AND_TAG_TAXONOMY.md)

- [x] **6.1. Єдиний типізований реєстр тегів і вікових допусків (`promptTagRegistry.ts`)** — класифікація усіх 15 блоків, 37+2 віджетів, `[[...]]` маркерів, 38 унікальних рушіїв та опцій генератора за `gradeBand` (`1–4`, `5–6`, `7–9`, `10–12`) і предметом. *(Виконано: `promptTagRegistry.ts` + підтримка українських назв предметів.)*
- [x] **6.2. Модульний композитор промтів (`PromptSpecComposer`)** — 4-шарова збірка (`Core Envelope` → `Subject/Grade Tags` → `Opt-In 1..3 Engines` → `Cognitive/Vars/Developmental` перемикачі) з лімітом ~600–1,400 токенів. *(Виконано: `promptSpecComposer.ts` з 5 пресетами та ізольованим контуром позапрограмних пакетів.)*
- [x] **6.3. Уніфікація інтерфейсу промтів у Імпортері (`AiYamlPromptGuide` + `RawTextPasteTab`)** — заміна двох застарілих жорстких шаблонів на єдиний інтерактивний `TieredPromptBuilder` з пресетами й лічильником токенів. *(Виконано: `TieredPromptBuilder.tsx`, `DropZoneModal.tsx` передає контекст класу і предмета.)*
- [x] **6.4. Вікова фільтрація у `AuthorGuidePanel` і `TagPalettePanel` + автоперевірка паритету** — фільтр класів у Студії автора та CI-тест синхронності `EngineRegistry ↔ WIDGET_REGISTRY ↔ promptTagRegistry ↔ BLOCK_TYPE_TEMPLATES`. *(Виконано: додано шаблон `block_logic_review` у `blockTemplates.ts`, 15/15 блоків, 38/38 рушіїв, 37/37 віджетів.)*
- [x] **6.5. Синхронізація `SCENARIO_TEXT_FORMATTING_TAGS.md` і бібліотека few-shot прикладів + Ворота Етапу 6** — генерація компактних прикладів для кожного класу й фінальний аудит усієї Оптимізації 2.0. *(Виконано та перевірено: 4 few-shot приклади проходять `ContentValidator` з 0 помилок, `61/61` тестів Vitest, `tsc`, `eslint`, `audit:ui`, `vite build`.)*

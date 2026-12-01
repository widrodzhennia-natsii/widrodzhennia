# Етап 1 (`P0`). Стабілізація ядра, фікс валідатора, PWA-офлайн та оптимізація бандла ✅

> **Статус:** `[x]` **Виконано і пройдено Ворота Етапу 1**  
> **Пріоритет:** `P0` (Критичні блокери, найвища швидка віддача)  
> **Складність:** Низька–Середня · **Ресурсозатратність:** Мала (**4 підкроки**)  
> **Ціль:** Усунути підтверджені баги валідації/маршрутизації, полагодити офлайн-кешування `.ogg` аудіо та зменшити стартовий JS+шрифтовий слід із ~5.2 MB до < 1.5 MB перед подальшим розвитком.

---

## [x] Підкрок 1.1. Виправлення `ContentValidator` та уніфікація квіз-схеми
* **Проблемні файли:**
  * `src/core/ingestion/content-validator.ts:31–83` (`validateTextMarkingParity`)
  * `src/core/contracts/blocks.schema.ts:99–120` (`BlockRecognitionQuizSchema`)
  * `content/grades/grade-05/subjects/math/chapters/01-numbers-and-operations.yaml`
  * `content/grades/grade-05/subjects/history/chapters/01-khortytsia-defense.yaml`
* **Що робимо:**
  1. У `validateTextMarkingParity`: при зустрічі зовнішнього тегу `[[morpheme_parts:...]]` або `[[morpheme_word:...]]` розбивати його тіло за `|` і витягувати **внутрішні** ролі морфем (`prefix`, `root`, `suffix`, `ending`), а не вимагати фіктивний інструмент `"morpheme_parts"` у `availableTools`.
  2. У `BlockRecognitionQuizSchema`: зробити `correctIndex` опційним (`.optional()`), додавши `.refine(...)`, який дозволяє або `correctIndex`, або хоча б один елемент у `options` з `isCorrect: true` (або `correctIndices` для `multiSelect: true`).
  3. Оновити `math/01` та `history/01`, замінивши legacy-типи блоків (`fact`, `theory`, `blueprint_task`, `interactive_engine`) на канонічні (`block_anchor_fact`, `block_theory_rule`, `block_notebook_task`, `block_interactive_sandbox`).
* **Критерій приймання:** `ContentValidator.validateBlocks()` на сирих (до парсера) і нормалізованих блоках усіх 11 уроків 5 класу повертає `isValid: true` (`0` зауважень). *(Перевірено: `11/11` RAW + PARSED = `0` помилок.)*

---

## [x] Підкрок 1.2. Наскрізна підтримка графових переходів (`nextBlockId`, `graphPosition`)
* **Проблемні файли:**
  * `src/core/contracts/blocks.schema.ts`
  * `src/features/author-studio/QuestGraphLazy.tsx`
  * `src/features/story-player/QuestPipeline.tsx:189–225`
  * `src/features/story-player/blocks/StoryBlockRenderer.tsx:120`
* **Що робимо:**
  1. Винести спільні мета-поля (`nextBlockId?: string`, `graphPosition?: { x: number; y: number }`) у базовий фрагмент схем у `blocks.schema.ts`, щоб `BlockSchema.safeParse` при імпорті/збереженні не відкидав зв’язки графа.
  2. У `StoryBlockRenderer.tsx` передавати `s.nextBlockId` у `onStepAdvance: () => onAdvance(stepIndex, blockId, s.nextBlockId)`.
  3. У `QuestPipeline.handleAdvanceStep` додати захист від безкінечних циклів (наприклад, ліміт відвідувань / перевірка, що `targetStepId` існує в `activePipelineSteps`, із підказкою на кнопку «Далі», якщо гілка завершена).
* **Критерій приймання:** З’єднання двох блоків у вкладці «🕸️ Граф квесту» в `AuthorStudio` зберігається у YAML, проходить `ContentValidator` і реально спрямовує перехід у `QuestPipeline`. *(Перевірено: round-trip YAML↔Zod↔QuestPipeline + `onEdgesDelete` працює.)*

---

## [x] Підкрок 1.3. Гігієна PWA-кешу, аудіо `.ogg` та оптимізація шрифтів (`-1.5 MB`)
* **Проблемні файли:**
  * `vite.config.ts:47–55`
  * `src/main.tsx:2–6`
  * `src/services/offlineGlossaryService.ts:133` & `src/features/glossary/OfflineGlossaryModal.tsx`
* **Що робимо:**
  1. У `vite.config.ts` розширити `workbox.globPatterns` до:
     `['**/*.{js,css,html,ico,png,svg,woff,woff2,yaml,yml,json,ogg,mp3,wav,webp}']`, щоб `/audio/shevchenko_dumka.ogg` та `ukrainka_khvylya.ogg` гарантовано входили до `dist/sw.js` precache.
  2. У `src/main.tsx` замінити загальні CSS пакетів шрифтів на точкові підмножини:
     - `@fontsource/noto-sans/cyrillic-400.css`, `cyrillic-600.css`, `cyrillic-700.css`, `latin-400.css`, `latin-600.css`, `latin-700.css`;
     - `@fontsource/andika/cyrillic-400.css`, `cyrillic-700.css`, `latin-400.css`, `latin-700.css`.
     Це вилучає ~60+ зайвих файлів `devanagari`/`greek`/`vietnamese`.
  3. Замінити `await import('../core/pedagogy/fsrsScheduler')` у `offlineGlossaryService.ts` на статичний імпорт (або винести обидва в єдиний сервіс), прибравши `[INEFFECTIVE_DYNAMIC_IMPORT]` у Rolldown/Vite.
* **Критерій приймання:** `dist/sw.js` містить `.ogg` файли, загальна вага шрифтів у `dist/assets` падає з `2.24 MB` до `< 800 KB`, попередження `INEFFECTIVE_DYNAMIC_IMPORT` зникає. *(Перевірено: `dist/sw.js` містить обидва `.ogg`, Noto+Andika = `466.0 KB` / 30 файлів, 0 `INEFFECTIVE_DYNAMIC_IMPORT`.)*

---

## [x] Підкрок 1.4. Code-splitting важких модулів та Ворота Етапу 1
* **Проблемні файли:**
  * `src/features/shell/MainHubRouter.tsx`
  * `src/features/shell/ModalsContainer.tsx`
  * `src/engines/registry.ts` & `src/features/story-player/blocks/InteractiveSandboxBlock.tsx`
* **Що робимо:**
  1. Перевести `AuthorStudio` та `QuestionBankView` у `MainHubRouter.tsx` на `React.lazy()` + `<Suspense>`.
  2. Перевести важкі модалки в `ModalsContainer.tsx` (`MusicStudioWorkspace`, `CoopTableView`, `LifeCartridgesModal`, `PblAndPortfolioModal`, `DiaryAndScheduleModal`, `AudiobookLibraryModal`, `DropZoneModal`, `OfflineGlossaryModal`) на `React.lazy()` — вони монтуються лише при `isOpen === true`.
  3. Модернізувати `EngineRegistry`: зберігати метадані (`engineId`, `title`, `description`, `subjects`, `gradeRange`) синхронно, а `component` підключати через `React.lazy(() => import(...))` або згруповані lazy-бандли (наприклад, по 5–8 рушіїв за предметом), щоб учень на головному екрані не качав код усіх 38 симуляторів одразу.
* **Ворота Етапу 1 (Пройдено ✅):**
  * `npm run lint` (`0` помилок).
  * `npm run audit:ui` (`PASS`).
  * `npm run build`: `index-*.js` = `695.71 KB` (`202.66 KB` gzip, ціль `< 750 KB`), `.ogg` у precache manifest, KaTeX і 38 рушіїв у окремих lazy-чанках.
  * Скрипт перевірки всіх 11 уроків 5 класу через `ContentValidator` показує `0` помилок (RAW + PARSED).

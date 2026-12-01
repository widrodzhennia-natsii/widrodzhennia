# [x] Етап 3 (`P1`). Контекстна інтеграція позапрограмних модулів із навчальним процесом

> **Пріоритет:** `P1` (Перетворення ізольованих інструментів на єдину навчальну екосистему)  
> **Складність:** Середня–Висока · **Ресурсозатратність:** Помірно-велика (**6 підкроків**)  
> **Передумова:** Завершено [Етап 1](./OPT_STAGE_1_STABILIZATION_PWA_AND_BUNDLE.md) та базові поверхні [Етапу 2](./OPT_STAGE_2_CORE_SURFACES_ECONOMY_AND_TESTING.md).  
> **Принцип ізоляції:** Файлова структура `/content/developmental/` та `/content/life-cartridges/` залишається відокремленою від шкільних предметів; зв’язок забезпечується виключно через runtime-адаптер `CurriculumContextBridge`.

---

## [x] Підкрок 3.1. Сервіс-адаптер `CurriculumContextBridge` та метадані розділу
* **Файли:**
  * `src/services/pedagogy/curriculumContextBridge.ts` *(новий)*
  * `src/core/contracts/campaign.schema.ts` & `src/services/yaml/questAndManifestParser.ts`
* **Що робимо:**
  1. Розширити `ChapterManifestSchema` опційними полями: `estimatedMinutes?: number`, `gradeBand?: string`, `teacherHook?: string`, `familyMission?: string`, `lifeDomainHint?: 'law' | 'valeology' | 'ecology' | 'diction' | 'resilience'`.
  2. Створити `CurriculumContextBridge` із чистими функціями витягування контексту з активного уроку/предмета/класу:
     - `extractLessonKeyPairs(questId, subjectId)` — пари «Поняття/Термін/Орфограма ↔ Формула/Значення/Приклад»;
     - `extractLessonMisconceptionTargets(questId)` — відомі пастки та правила уроку;
     - `getNextUnfinishedChapter(gradeId, subjectId, completedQuestIds)` — наступна тема предмета.

---

## [x] Підкрок 3.2. Повнотекстова індексація глосарія (`OfflineGlossaryService`)
* **Файли:**
  * `src/services/offlineGlossaryService.ts`
  * `src/components/ui/RichBlockText.tsx:104–117`
* **Що робимо:**
  1. Розширити `extractDynamicCurriculumTerms()` для індексації не лише `block_theory_rule`, а й:
     - `[[ortho:з[е/и]мовий]]` → категорія `orthography` з автоматичним очищеним словом (`зимовий`), формою перевірки та посиланням на урок;
     - `[[morpheme:...]]` / `[[morpheme_parts:...]]` → приклади розбору слів за будовою;
     - `[[thesis:...]]` та `[[law_warn:...]]` → опорні тези та винятки;
     - `block_anchor_fact` із `year` або `formulaText`.
  2. Додати нормалізацію пошуку за очищеним словом, щоб подвійний клік по `[[ortho:...]]` у `RichBlockText` одразу показував точну картку орфограми з уроку.

---

## [x] Підкрок 3.3. Розумний «Щоденник і Розклад» (`DiaryAndScheduleModal` + FSRS + Developmental)
* **Файли:**
  * `src/features/diary/DiaryAndScheduleModal.tsx`
  * `src/features/diary/useDiaryStore.ts`
* **Що робимо:**
  1. Замінити жорсткі 4 елементи `SOMATIC_OPTIONS` у `DiaryAndScheduleModal.tsx:36–41` та `SOMATIC_CYCLE` у `useDiaryStore.ts:128–133` на вибірку з `DevelopmentalContentService.getScenarios()` (`somatic` + `voice_play`) із фільтрацією за класом.
  2. При автоплануванні (`activeSubjectPool` у `DiaryAndScheduleModal`) вибирати **наступну незавершену главу** через `CurriculumContextBridge.getNextUnfinishedChapter()`, а тривалість блоку за замовчуванням узгоджувати з `estimatedMinutes` уроку (якщо задано).
  3. Додати опцію генератора розкладу **«+ Включати вікно повторення (FSRS)»**: якщо у `OfflineGlossaryService.getSrsQueue()` є картки з `nextReviewAt <= Date.now()` або в `useMasteryStore` є невирішені омани, на початок дня автоматично ставиться 10-хвилинний блок закріплення з прямим запуском повторення.

---

## [x] Підкрок 3.4. Контекстуалізація `VisualAssociativeCaptcha` (анти-вгадування при помилках)
* **Файли:**
  * `src/features/captcha/VisualAssociativeCaptcha.tsx`
  * `src/hooks/useHintGate.ts` & `src/features/shell/ModalsContainer.tsx`
* **Що робимо:**
  1. Передавати у `VisualAssociativeCaptcha` активний `questId`, `blockId` і (якщо доступно) заголовок/формулу поточного кроку або найближчої теорії.
  2. Якщо `CurriculumContextBridge` знаходить для поточної глави правило (`formulaText`, `[[thesis:...]]`, пари з теорії чи `diagnosticTraps`), формувати динамічну асоціативну картку з **3–4 перемішаними варіантами** (наприклад, «Яка формула/правило відповідає задачі?» із візуальним SVG-орієнтиром предмета), і лише коли урок не містить опорних тез — використовувати запасний банк `visual-captcha-bank.yaml` (розширивши і в ньому варіанти з 2 до 3–4).

---

## [x] Підкрок 3.5. Навчальні колоди для `CalmMiniGames` та `RewardMiniGameModal`
* **Файли:**
  * `src/components/learning/CalmMiniGames.tsx`
  * `src/features/rewards/RewardMiniGameModal.tsx`
* **Що робимо:**
  1. У `ConceptMatchMiniGame` (`CalmMiniGames`) додати пріоритетну генерацію колоди «Сенсові пари» з `CurriculumContextBridge.extractLessonKeyPairs(questId, subjectId)` або з `FSRS`-карток (мінімум 3–4 пари, якщо знайдено), із плавним fallback на `calm-pairs-decks.yaml`.
  2. У `QuietMemoryGame` та `BudgetBalanceGame` (`RewardMiniGameModal`) додати перемикач режиму: *«Спокійна класика»* (YAML-символи) або *«Закріплення теми (пари з уроку)»*, щоб коротка 3-раундова гра закріплювала щойно пройдені поняття без стресу.

---

## [x] Підкрок 3.6. Тематичні містки (`RealWorldBridgeCard`, `LifeCartridges`, `Coop`, `PBL`) + Ворота Етапу 3
* **Файли:**
  * `src/features/story-player/components/QuestCompletionSummary.tsx` & `QuestPipeline.tsx`
  * `src/features/bridges/RealWorldBridgeCard.tsx`
  * `src/features/life-cartridges/LifeCartridgesModal.tsx`
  * `src/features/coop/CoopTableView.tsx`
  * `src/features/pbl/PblAndPortfolioModal.tsx`
* **Що робимо:**
  1. Прокинути `customTeacherHook` та `customFamilyMission` з метаданих уроку в `RealWorldBridgeCard`, а за їх відсутності підставляти в запитання першу тезу/формулу уроку.
  2. У `LifeCartridgesModal` додати легкий блок **«Актуально до ваших занять»**: якщо останній відкритий предмет — `science` (природа), підсвітити кейс екології; якщо `ukrainian` — скоромовки/артикуляцію; якщо `cybersecurity` — правовий кейс захисту даних.
  3. У `CoopTableView` додати вкладку/режим **«Сімейний тренажер по темі уроку»**: підтягує завдання з низьким `masteryScore` учня (`useMasteryStore`), показуючи Штурману кроки `stepByStepBreakdown`/`hint`, а Пілоту — інтерактивне поле відповіді.
  4. У `PblAndPortfolioModal` додати авто-прикріплення посилань на пройдені тематичні уроки як доказову базу проєкту.
* **Ворота Етапу 3:**
  * `npm test`, `npm run lint`, `npm run audit:ui`, `npm run build` — `PASS`.
  * Клік по `[[ortho:...]]` у тексті уроку відкриває реальну картку у глосарії; у Щоденнику відображаються YAML-паузи й FSRS-слот повторення; капча й міні-ігри будують перевірки на базі активної теми.

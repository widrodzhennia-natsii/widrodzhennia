# Глибокий UX- та функціональний аудит «Майстерні уроків» (`AuthorStudio` + `Importer` + конструктор ШІ-промтів)

> **Версія аудиту:** v0.1.11 · **Обсяг аналізу:** `src/features/author-studio/*` (27 модулів, ~8 400 рядків), `src/features/importer/*` (7 модулів, ~2 400 рядків), `src/engines/registry.ts` (~32+ рушії), `src/components/widgets/WidgetRegistry.tsx`, `src/services/content/*`, `src/core/contracts/campaign.contract.ts`.  
> **Цільова аудиторія звіту:** вчителі-предметники, батьки, методисти та автори курсів без технічної підготовки (програмування, YAML чи JSON).

---

## 1. Виконавче резюме

Поточна «Майстерня уроків» (`AuthorStudio`) функціонально дуже потужна під капотом (15 типів блоків, 38 інлайн-віджетів `WIDGET_REGISTRY`, 32+ інтерактивних рушіїв, граф переходів `@xyflow/react`, мікрострічка та комбінаторний конструктор промтів), але **інтерфейс редагування досі побудований як панель для розробника YAML**, а не як інструмент живого автора:

1. **Сира розмітка всередині текстових полів:** щоб змінити число, колір, слово чи підпис у схемі або завданні з пропусками/розбором, учитель змушений шукати очима рядки на кшталт `{{rect_geo:w=6;h=4;unit="см"}}`, `[[morpheme_parts:prefix:при|root:кордон]]` чи `[[gap:180]]` посеред суцільного `<textarea>`.
2. **Технічний жаргон замість людської педагогічної мови:** на кожному кроці автор бачить назви змінних і внутрішні ключі (`vars`, `conceptId`, `blockRoleTag`, `microEligible`, `estimatedMinutes / teacherHook / familyMission`, `double_sigh`, `engineConfig`, `label | outcomeText | nextStepId`, `block_recognition_quiz`).
3. **Критичні функціональні діри у формах блоків:**
   - У тесті (`QuizEditorForm`) **неможливо редагувати, додавати чи позначати правильні варіанти відповідей (`options[]`)** — форма містить лише поля «Запитання» і «Пояснення».
   - Блок пошуку помилки (`block_logic_review`) **не має жодної форми редагування** у `BlockPropertyEditorSwitch.tsx` (а сам шаблон у `blockTemplates.ts` суперечить контракту `StoryBlockRaw`).
   - Із **32+ інтерактивних рушіїв** візуальні панелі налаштувань (`SandboxQuickConfigPanels.tsx`) є лише для **5 рушіїв** — для решти ~27 учитель мусить правити сирий **JSON** вручну.
4. **Неповний і розсинхронізований каталог предметів + неможливість додати власний предмет чи підручник:**
   - В інтерфейсі створення курсу (`AuthorCourseBar.tsx`) та імпорту (`ImportDestinationForm.tsx`) зашито лише **9 предметів**, у конструкторі промтів (`promptTagRegistry.ts`) — **14**, хоча ядро `subjectFallbackCatalog.ts` вже знає **24+ предметів** (Хімія, Географія, Алгебра, Геометрія, Правознавство, Економіка, Логіка, Громадянська освіта, Етика, Здоров’я і безпека, Астрономія, Екологія тощо), а Зарубіжної літератури, Трудового/Технологій, Природничих/Громадянських інтегрованих курсів, Мов (німецька/французька/польська) чи профілів самоосвіти взагалі немає у випадаючих списках.
   - Відсутнє поле для **власного предмета** і **повноцінного оформлення підручника/книги** (автор/видавництво у `ImportDestinationForm` обмежено випадайкою з 4 фіксованих рядків без вільного введення).
5. **Конструктор ШІ-промтів захований і не описує керовані параметри рушіїв зрозумілою мовою:**
   - `TieredPromptBuilder` заховано в глибині модалки імпорту (`📥 Імпорт → Інструкція / Промт`), а не в самій Майстерні.
   - Користувач не бачить людського пояснення, **які саме параметри рушія можна змінювати** для формування умови задачі або пояснення (замість цього передаються сухі TypeScript-сигнатури на зразок `{ targetDistanceMeters: number, toleranceMeters: number }`), а параметри багатьох рушіїв у `promptTagRegistry.ts` зазначені лише частково.

---

## 2. Проблема №1 — Робота з інлайн-вставками, тегами та форматуванням усередині блоків

### Поточний стан (перевірено в коді)
- У `BasicBlockEditorForms.tsx` і `InteractiveTaskEditorForms.tsx` основні текстові поля (`ruleSummary`, `contentSummary`, `text`, `notebookPrompt`, `sentence`, `templateText`) — це звичайні `<textarea>` з сирим текстом.
- У `TagPalettePanel.tsx` натискання на кнопку палітри просто вставляє у курсор сирий фрагмент на зразок:
  - `{{scale_gauge:type="thermometer";min=-10;max=40;value=22;step=2;unit="°C"}}`
  - `[[morpheme_parts:prefix:при|root:кордон|suffix:н|ending:ий]]`
  - `{{tangle:var="x";min=1;max=12;value=6;unit="см"}}`
- `DiagramBuilderForm.tsx` (151 р.) будує схему зручно, але в підсумку **викидає сирий тег `{{flow_diagram:...}}` у текст**, і **не вміє відкрити вже вставлену схему назад для редагування** (односторонній генератор).
- `RichBlockText.tsx` та `inlineTokenScanner.ts` уже мають надійний детермінований парсер токенів (`widget`, `ortho`, `morpheme`, `syntax`, `callout`, `math`, `bold`, `italic`, `code`), але редактор його ніяк не використовує.

### Наслідки для звичайного користувача
- **Візуальний шум і страх зламати синтаксис:** вчитель бачить кашу зі звичайних слів, `{{...}}`, `;`, лапок `""`, `$...$`, `[[...]]` і боїться випадково стерти крапку з комою чи дужку.
- **Складно знайти потрібне число чи слово для правки:** щоб змінити «40°C» або правильну відповідь у пропуску, доводиться шукати очима ключ `value=22` або `[[gap:180]]` у суцільному тексті.
- **Плутанина тегів:** у палітрі поруч лежать `[[morpheme:...]]` і `[[morpheme_parts:...]]`, але звичайний користувач не знає, що перший працює у теорії, а другий — виключно у `block_text_marking`.
- **Повторне редагування неможливе без видалення:** якщо в діаграмі або в карті аргументів треба додати 1 гілку — доводиться або правити рядок через `|` і `;` вручну, або видаляти і створювати заново.

---

## 3. Проблема №2 — Прогалини, помилки та технічний жаргон у формах блоків

### 3.1. Критичні функціональні прогалини (редагування зламане або відсутнє)

| Де виявлено | Що відбувається зараз | Чому це критично для автора |
| :--- | :--- | :--- |
| `QuizEditorForm` (`BasicBlockEditorForms.tsx:171–197`) | Показує **лише** `question` і `explanation`. Немає UI для `options[]`, `isCorrect`, `correctIndex`, `multiSelect`, `feedbackSuccess`/`feedbackFail`. | Вчитель створює тест і **не може змінити варіанти відповідей чи вказати правильний**, окрім як лізти у «Прямий YAML». |
| `block_logic_review` (`BlockPropertyEditorSwitch.tsx:105–184`) | У `switch` взагалі **відсутня форма редагування** для цього типу блоку. | При виборі «Пошук помилки» показуються тільки технічні `vars` та `Педагогіка та ZPD`. Самого завдання редагувати неможливо. |
| Розбіжність схеми `block_logic_review` | `campaign.contract.ts:279–299` очікує `scenarioPrompt`, `claimedLabel`, `claimedValue`, `expectedVerdict`, `followUpQuestion`; натомість `blockTemplates.ts:180–198` та `promptTagRegistry.ts:350` створюють `steps[{id, text, isFlawed, flawReason}]`. | Блок із шаблону може некоректно поводитися при збереженні/рендері та плутає ШІ при генерації. |
| `NotebookAndBossEditorForm` (`BasicBlockEditorForms.tsx:132–169`) | Приховані поля `unit` (одиниця виміру), `hint` (підказка учню), `answerTolerance` (похибка), `contextStory`, `calculationSteps`. | Вчитель не може задати «см²» чи допуск `±0.1` без YAML. |
| `TheoryAndFactEditorForm` (`BasicBlockEditorForms.tsx:51–84`) | Приховані `formulaText`, `codeSnippet`, `codeLanguage`, `stepByStepBreakdown[]`, `locationLabel`. | Не можна покроково оформити формулу, код чи алгоритм без ручної розмітки у тексті. |
| `DialogueEditorForm` (`BasicBlockEditorForms.tsx:10–49`) | Немає вибору `avatar` (емодзі/персонажа) та людських підписів емоцій (`💡 idea`, `😅 sweat`). | Всі нові репліки прив’язані до одного аватара, а англійські слова емоцій незрозумілі. |
| `MatchingPairsEditorForm` та `BranchingDecisionEditorForm` (`InteractiveTaskEditorForms.tsx`) | Пари редагуються у сирому полі `Ліве = Праве`, а розвилка — у `label \| outcomeText \| nextStepId`, при цьому `initialMetrics`, `metricLabels`, `isOptimal`, `effects` взагалі недоступні у формі. | Складно редагувати довгі тексти, не видно імен наступних кроків, неможливо налаштувати бали наслідків (`safety`, `trust`, `time`). |
| `InteractiveSandboxEditorForm` + `SandboxQuickConfigPanels` | Візуальні поля мають **тільки 5 рушіїв** (`number-line-scales`, `place-value-abacus`, `balance-physics`, `music-sequencer-ear`, `color-perspective-studio`). Решта **~27+ рушіїв** — лише сирий **JSON `<textarea>`**. | Звичайний вчитель фізики, хімії, історії, інформатики чи початкових класів фізично не здатен налаштувати симулятор без знання JSON. |

### 3.2. Таблиця «Технічний жаргон → Зрозуміла людська мова»

| Поточний підпис у UI | Файл | Чому незрозуміло вчителю | Як має бути по-людськи |
| :--- | :--- | :--- | :--- |
| `Редагування блоку #1 (block_interactive_sandbox)` | `BlockPropertyEditorSwitch.tsx:81` | Технічний ідентифікатор `block_*` | `Крок 1 · Інтерактивний тренажер` (людська назва + іконка) |
| `estimatedMinutes / teacherHook / familyMission` | `AuthorStudio.tsx:251` | Англійські ключі YAML у заголовку спойлера | `⏱️ Час уроку та звернення до класу й батьків` |
| `🎲 Змінні блоку (vars)` + JSON `{ "a": 5 }` | `BlockPropertyEditorSwitch.tsx:188` | Концепція програмування (`vars`, `randInt`) | `🔄 Автопідбір різних чисел для варіантів задач` (візуальна таблиця: Назва / Від / До / Формула) |
| `ID поняття (conceptId)` / `conceptLabel` / `difficultyTier` | `BlockPropertyEditorSwitch.tsx:235–263` | Змішування ключів коду і тексту | `Код теми для статистики (необов’язково)` · `Яке вміння тренуємо` · `Рівень складності (Підтримка / Базовий / Поглиблений)` |
| `diagnosticTraps` / `misconceptionTag` | `BlockPropertyEditorSwitch.tsx:287–340` | Внутрішній термін і техтег | `Типові помилки учнів та індивідуальна підказка, якщо учень так відповість` |
| `blockRoleTag` / `microEligible` / `microSummary` / `associativeHook` / `theoryRefId` / `sandboxPalette` | `BlockPropertyEditorSwitch.tsx:408–546` | 6 англійських ключів підряд у звичайній формі | Простий перемикач: «Навіщо цей крок» (Правило / Вправа / Тренажер / Гра), «Показувати у швидких картках», «Стисла теза (1 речення)», «На яке правило спирається» |
| Кнопки `eng.engineId` (`ballistic-trajectory`, `morpheme-syntax-builder`) | `BlockPropertyEditorSwitch.tsx:591` | Сирі slug-и замість назв | Людська назва рушія з короткою підказкою («Будова слова та члени речення») |
| `double_sigh`, `vowel_sound_flow`, `eye_eight` | `BasicBlockEditorForms.tsx:211–215` | Неперекладені англійські ID | `🌬️ Подвійний заспокійливий видих`, `🗣️ Плавне проспівування голосних`, `👀 Вісімка очима (відпочинок зору)`, `💪 М’язове розслаблення`, `🐝 Дзижчання для голосу` |
| `subj, pred, attr, obj, adv, ortho` | `BasicBlockEditorForms.tsx:113` | Введення англійських скорочень вручну через кому | Чекбокси/чіпси українською: `Підмет (═)`, `Присудок (≡)`, `Означення (∿)`, `Додаток (--)`, `Обставина (·-·)`, `Орфограма` |
| `Тільки предмет (activeSubject)` (`ukrainian`) | `TagPalettePanel.tsx:128` | Показує технічний код `ukrainian` | `Тільки для предмета: «Українська мова»` |
| `Шар 3`, `Шар 4`, `few-shot`, `microAnchors`, `vars` | `TieredPromptBuilder.tsx:231–348` | Терміни промпт-інженерії | Людські описи («Змінний набір чисел і 3 рівні складності», «Приклад готового уроку для точності») |

---

## 4. Проблема №3 — Логіка інтерфейсу, навігації та керування уроком

1. **Ефект «панелі керування літаком» (`AuthorStudio.tsx`, 540 р.):**
   - Одночасно на одному екрані вгорі: панель дій (`AuthorTopBar` — 9 кнопок), панель курсу (`AuthorCourseBar` — 3 селекти + 7 кнопок), перемикач режимів (`Блоки / Діаграми / Граф / YAML`), назва/опис уроку, спойлер метаданих, уся `TagPalettePanel`, стрічка чіпів блоків, форма редактора блоку, блок `vars`, 2 спойлери педагогіки/мікрострічки, панель помилок валідатора, і праворуч прев’ю з вибором 12 тем.
   - У результаті вчитель, який просто хоче додати 1 запитання чи поправити слово в тексті, витрачає 15–30 секунд лише на те, щоб знайти, куди дивитися.
2. **Вузькі чіпси блоків (`SortableBlockChip`):** у `AuthorStudio.tsx:425` текст мітки — це `blk.type.replace('block_', '')` (наприклад, `anchor_fact`, `theory_rule`, `interactive_sandbox`). Навіть без змісту: не видно, який саме це блок за заголовком, якщо в уроці 4 тести чи 3 діалоги.
3. **Односторонній `DiagramBuilderForm`:** вкладка «🗺️ Діаграми» не пов’язана з поточним блоком — вставляє текст у поле, де був фокус, і замикається назад на форму, а якщо фокус ще не ставили — вставка відбувається «нікуди» або в останнє запам’ятане місце.
4. **Недостатнє залучення правого вікна прев’ю:** праворуч вже є повноцінний живий плеєр (`StoryBlockRenderer`), але відсутнє швидке «натисни на елемент у прев’ю — перейди до його редагування», а для швидкого додавання або дублювання блоку треба скролити до випадайки «+ Додати блок...» (немає кнопок «Дублювати блок» чи «Вставити після поточного»).
5. **Гігантські монолітні файли (порушення `AGENT.md` §1):**
   - `useAuthorStudioState.ts` — **820 рядків** (уся бізнес-логіка в одному хуку).
   - `DropZoneModal.tsx` — **683 рядки**.
   - `BlockPropertyEditorSwitch.tsx` — **601 рядок**.
   - `AuthorStudio.tsx` — **540 рядків**.
   - `promptTagRegistry.ts` — **1 276 рядків** (змішані предмети, класи, блоки, теги, 38 віджетів і метадані рушіїв).

---

## 5. Проблема №4 — Система освіти України: каталог предметів, власні предмети й книги/підручники

### 5.1. Матриця розсинхронізації каталогів у коді

Зараз у коді існує **чотири незалежні списки предметів**, і кожен показує різне:

| Джерело | Кількість | Що входить | Чого критично не вистачає |
| :--- | :--- | :--- | :--- |
| `AuthorCourseBar.tsx:166–175` | **9** | `ukrainian`, `math`, `informatics`, `cybersecurity`, `physics`, `science`, `history`, `music`, `art` | Немає навіть тих предметів, для яких **вже є рушії**: Література, Іноземна мова, Біологія, Технології! |
| `ImportDestinationForm.tsx:90–99` | **9** | Ті самі 9 фіксованих `<option>` | Те саме + немає Зарубіжної літератури, Хімії, Географії, Алгебри, Геометрії, Правознавства, Економіки, Громадянської освіти тощо. |
| `promptTagRegistry.ts:65–80` | **14** | 9 базових + `literature`, `foreign`, `biology`, `technology`, `all` | Відсутні Хімія, Географія, Алгебра/Геометрія (окремо від 5–6 кл.), Астрономія, Зарубіжна література, Правознавство, Економіка, Громадянська освіта, Етика, Основи здоров’я, Екологія, Дорослі/власні курси. |
| `subjectFallbackCatalog.ts:8–33` | **24+** | Додає `algebra`, `geometry`, `biology`, `chemistry`, `geography`, `technology`, `civic`, `ethics`, `health`, `astronomy`, `ecology`, `law`, `economics`, `logic` + довільну кирилицю | Ці предмети розпізнаються **лише при читанні готового файлу**, але користувач не може обрати їх при створенні курсу, імпорті чи генерації промта! |

### 5.2. Проблеми з власними предметами, книгами та підручниками

1. **Неможливо ввести власний предмет:** у `AuthorCourseBar` та `ImportDestinationForm` категорія предмета — жорсткий `<select>`. Якщо вчитель викладає «Фінансова грамотність», «Робототехніка», «Польська мова», «Зарубіжна література», «Логіка», «Захист України», «Мистецтво» або готує авторський курс «Підготовка до НМТ», він змушений ховати його під чужим предметом (`informatics` чи `science`).
2. **Плутанина між «Предметом» і «Книгою / Підручником»:**
   - У системі `StoredCustomVolume` кожен курс/книга зберігається під `subjectCategory` і `name`, однак у Майстерні («+ Новий курс») немає поля **«Підручник / посібник / видавництво / автор»** та **«Опис / навчальна програма»**.
   - У `ImportDestinationForm.tsx:117–126` поле «Джерело / Автор» — це жорсткий `<select>` лише з 4 пунктів (`Авторський курс вчителя`, `Пояснення від батьків`, `Додатковий посібник`, `Імпортований пакет`) — **вписати реального автора підручника (напр. «Істер О. С.», «Авраменко О.», «Задорожний К. М.») неможливо**.
3. **Недостатнє сортування й рекомендації під обраний предмет і клас:**
   - У `TagPalettePanel.tsx` фільтр за предметом **вимкнений за замовчуванням (`useState(false)`)**, а список 38 віджетів просто висипається скопом; до того ж у `WIDGET_TAG_SPECS` прив’язка жорстка — нові предмети (наприклад, Хімія чи Географія) при ввімкненні фільтра отримають порожній список замість доречних інструментів (`scale_gauge`, `atom_shell`, `formula`, `timeline`, `hotspot_diagram`, `venn`).
   - У `BlockPropertyEditorSwitch.tsx:67–69` рекомендації рушіїв обрізаються до перших 6 (`slice(0, 6)`), без опису, без групування і показують технічний `eng.engineId` на кнопках.
   - При створенні власного предмета (наприклад, «Хімія») система повинна підтримувати **теги спорідненості / освітньої галузі** (STEM / Природнича / Мовно-літературна / Суспільно-історична / Мистецька / Технологічна / Універсальна), щоб одразу підтягувати релевантні віджети, інлайн-теги та рушії.

---

## 6. Проблема №5 — Комбінаторний ШІ-промт і параметричні особливості рушіїв

### 6.1. Що зараз не так із генерацією промтів
1. **Не там знаходиться:** `TieredPromptBuilder.tsx` лежить лише в модалці `📥 Імпорт → Інструкція`. Автор, який працює в Майстерні уроків і хоче швидко згенерувати новий урок, блок або варіант завдання з улюбленим симулятором, змушений виходити в Імпорт.
2. **Немає параметрів конкретного підручника й теми:** конструктор знає лише `Вікову ланку` і `Предмет` (із 14 жорстких опцій). Не можна вказати **власну назву предмета**, **підручник / автора**, **конкретну тему уроку**, **бажаний тип подачі (пояснення / тренажер / контрольна / повторення)** чи **комбінацію конкретних блоків / інлайн-віджетів**.
3. **Непрозорі параметри рушіїв (`configSchemaSummary`):**
   - Зараз для ШІ в `Шар 3` відправляється сухий TypeScript-рядок на кшталт:  
     `{ mode: "meeting"|"opposite"|"catch_up"|"all", initialV1, initialV2, initialDistanceKm, targetTimeH?, targetGapKm? }`
   - Проблема №1: **учитель не розуміє**, що роблять ці поля і чи потрібно їх згадувати в текстовому побажанні до ШІ (напр. «хочу задачу на навздогін за 3 години з похибкою 5 км»).
   - Проблема №2: **ШІ не отримує правил взаємозв’язку параметрів** (які поля фіксують *початковий стан* сцени, які задають *цільову перевірку перемоги*, а які керують *режимом / складністю / похибкою / формулюванням повідомлення*).
   - Проблема №3: у багатьох рушіях код підтримує набагато багатші параметри, ніж зазначено в `promptTagRegistry.ts`!

### 6.2. Виявлена розбіжність між реальним кодом рушіїв і описом у реєстрі промтів

Під час інспекції всіх тек у `src/engines/*` виявлено десятки незадокументованих у `promptTagRegistry.ts` параметрів `engineConfig`, які критично важливі для формування задач і пояснень:

| Рушій | Що реально є в коді `src/engines/` | Чого бракує в `promptTagRegistry` та формах Майстерні |
| :--- | :--- | :--- |
| `ballistic-trajectory` / `geometry-cannon` | `targetDistanceMeters`, `toleranceMeters`, `gravity`, `windSpeedMs`, `airDragCoeff`, `initialAngle`, `initialPower`, `correctAngle`, `correctPower`, `targets[]`, `reactionZones[]`, `stages[]`, `themePreset`, `launcherLabel`, `targetSymbol`, `projectileSymbol`, `customOvershootText`, `customUndershootText` | У реєстрі промтів тільки 3 числа (`targetDistanceMeters`, `toleranceMeters`, `gravity`). Не розписано вітер, опір повітря, початковий кут/заряд, тематичні підписи та мультицілі. |
| `number-line-scales` | `scaleType` (`thermometer` \| `beaker` \| `clock` \| `ruler`), `min`, `max`, `step`, `initialValue`, `targetValue`, `tolerance`, `unit`, `initialHour`, `initialMinute`, `targetHour`, `targetMinute`, `hideDigital` | Реєстр не вказує `clock` / `ruler`, `tolerance` та `hideDigital` (режим без цифрової підказки). |
| `balance-physics` | `mode` (`sums` \| `equation`), `leftConstant`, `unknownValue`, `targetSum`, `targetNumber`, `targetValue`, `initialOnes`, `initialTens`, `unitLabel` | У пресеті лише `equation`, не розписано режим `sums` та початкові гирі. |
| `music-sequencer-ear` | `mode` (`ear_melody` \| `rhythm_grid`), `gradeBand`, `difficulty`, `scale`, `subdivision`, `timeSignature`, `tempoBpm`, `timbre` (`piano` \| `marimba`), `strictSequential`, `allowTempoControl`, `metronomeEnabled`, `beats`, `noteDurationSec`, `targetNotes[]`, `targetPattern[]`, `targetSteps[]` | Реєстр згадує лише 5 параметрів; у `promptTagRegistry` помилково написано `"rhythm"` замість `"rhythm_grid"`. |
| `color-perspective-studio` | `mode` (`color_mix` \| `perspective` \| `shading`), `targetColor`, `availablePigments[]`, `targetHorizon`, `targetVanishing`, `targetLightAngle`, `tolerance`, `toleranceAngle` | У реєстрі відсутній режим `shading` і допуски `tolerance`/`toleranceAngle`. |
| `coordinate-plane` | `targetPoint`, `allowNegative`, `obstacles[]`, `targetLabel`, `vesselSymbol` | У реєстрі лише `targetPoint` — загублено від’ємну чверть `allowNegative` (6+ клас) та перешкоди `obstacles[]`. |
| `geoboard-area-lab` | `cols`, `rows`, `initialVertices[]`, `targetArea`, `targetPerimeter`, `unitLabel` | У реєстрі відсутній `targetPerimeter` і розмір сітки `cols`/`rows`! |
| `blueprint-projection-studio` | `mode`, `initialProfile`, `targetProfile`, `initialL/W/H`, `targetL/W/H`, `initialStepW/H`, `targetFrontArea`, `sheetW/H`, `partW/H`, `initialAllowanceMm`, `targetAllowanceMm`, `minCount`, `targetCount`, `maxWastePct` | Реєстр показує 5 полів замість ~18 (особливо режиму розкрою листа й обмеження відходів `maxWastePct`). |
| `multiplication-array-lab` | `mode`, `initialRows`, `initialCols`, `targetRows`, `targetCols`, `targetProduct`, `initialDividend`, `initialDivisor`, `targetDividend`, `targetDivisor`, `targetQuotient`, `targetRemainder`, `initialSplitCol` | Реєстр упускає весь режим ділення з остачею (`targetDividend`, `targetQuotient`, `targetRemainder`) і `targetRows`/`targetCols`. |
| `clock-calendar-money-ua` | `mode`, `taskKind`, `startHour`, `startMinute`, `targetHour`, `targetMinute`, `targetDurationMinutes`, `year`, `month`, `startDay`, `targetDay`, `targetDaysDelta`, `priceUah`, `paidUah`, `targetAmountUah`, `itemName` | Реєстр бачить лише годинник, ігноруючи весь календар (`year/month/targetDaysDelta`) і грошові задачі з рештою (`priceUah/paidUah`). |
| `circuit-flashlight` | `sourceVoltage` / `voltageV`, `ledDropVoltage` / `ledForwardV`, `resistorOhm`, `maxSafeCurrentMa`, `targetCurrentMinMa`, `targetCurrentMaxMa`, `availableResistorsOhm[]` | Відсутні діапазони цільового струму `[targetCurrentMinMa, targetCurrentMaxMa]` для профільної фізики. |
| `optics-lens-lab` | `lensType`, `focalLengthCm`, `objectDistanceCm`, `targetImageDistCm` | У реєстрі пропущено `lensType` (збиральна/розсіювальна) та `targetImageDistCm`. |
| `polyhedron-net-3d` | `shape`, `mode`, `a`, `b`, `c`, `targetVolume`, `requireSurfaceArea` | У реєстрі зазначено вкладений `dimensions`, тоді як код читає також пласкі `a, b, c` і `requireSurfaceArea`. |
| `dialogue-phrase-builder` | `mode`, `langCode`, `tokens[]`, `targetTokens[]`, `targetSentence`, `translationUa`, `promptQuestion`, `vocabPairs[]`, `verbKey`, `initialSubject/Tense/Form`, `targetSubject/Tense/Form`, `targetAgreementSentence` | У реєстрі 3 поля з ~15 — без них ШІ не може задавати власні репліки чи словникові пари! |
| `story-arc-composer` | `mode`, `storyTitle`, `episodes[]`, `characters[]`, `relations[]`, `excerpts[]` | Пропущені `episodes[]`, `characters[]`, `relations[]` для власних літературних творів. |
| `ortho-punctuation-lab` | `mode`, `orthoItems[]`, `stressItems[]`, `punctuationItem` | У реєстрі вказано `stressWords` і `punctuationItems` (множина), а код перевіряє `stressItems` та `punctuationItem`! |
| `historical-sources-lab` & `historical-atlas` | `mode`, `sources[]`, `statements[]`, `yearChallenge` · `milestones[]`, `kmPerUnit`, `targetDistanceKm` | Не зазначені `milestones` і `targetDistanceKm` у карті, а також структура джерел. |
| `nature-phenomena-lab` | `mode`, `initialTempC`, `targetState`, `targetTempMinC`, `targetTempMaxC`, `mixtures[]` | У реєстрі немає `initialTempC`, температурних меж і структури сумішей. |
| `percent-ratio-balance` | `mode`, `initialPercent`, `targetPercent`, `wholeValue`, `initialValues[]`, `targetAverage` | Пропущені `wholeValue`, `initialValues[]` і `targetAverage`. |
| `pixel-embroidery-grid` | `rows`, `cols`, `symmetry`, `targetMinActiveCells` (vs у пресеті `size`, `enforceSymmetry`) | **Розбіжність імен ключів** між пресетом і рушієм (`size`/`enforceSymmetry` vs `rows`/`cols`/`symmetry`)! |
| `algo-grid-runner` | `cols`, `rows`, `start`, `target`, `walls[]`, `maxCommands` | Пропущено обмеження довжини програми `maxCommands`. |

---

## 7. Пріоритизований висновок для реформування

1. **`P0` (Критично для щоденної роботи):** виправлення дефектів редагування (`QuizEditorForm`, `block_logic_review` + синхронізація контракту, повні поля базових форм) та повний перехід на людську українську термінологію.
2. **`P0–P1` (Головний біль авторів):** заміна «голого копання в тексті» на візуальні інлайн-картки/чіпси всередині блоків (`RichBlockText` + парсер токенів ↔ візуальний інспектор кожного тегу й віджета).
3. **`P1` (Шкільна реальність):** єдиний довідник предметів повної освітньої системи України (1–12 кл. + профільні/дорослі курси) + створення власних предметів та повноцінних книг/підручників (з автором і видавництвом) + розумне сортування інструментів.
4. **`P1` (Могутність симуляторів):** декларативні схеми параметрів для **всіх 32+ рушіїв** (`EngineParameterSchema`), які одночасно:
   - автоматично генерують зручну візуальну форму редактора в Майстерні (замість сирого JSON);
   - автоматично формують зрозумілий комбінаторний опис «що можна змінювати для задачі чи пояснення» у **Генераторі ШІ-промтів** прямо всередині Майстерні.
5. **`P2` (Чистота коду згідно з `AGENT.md`):** декомпозиція `AuthorStudio.tsx`, `useAuthorStudioState.ts`, `BlockPropertyEditorSwitch.tsx`, `DropZoneModal.tsx` та `promptTagRegistry.ts` у модулі `< 350` рядків із покриттям юніт-тестами паритету.

# Зведений контрольний чекліст майбутніх впроваджень

> **Призначення:** Короткий навігаційний реєстр усіх реалізованих, закладених і запланованих напрямів розвитку платформи.
> **Правило двофазного розгортання:** перед наповненням коду етапів спочатку закладається структура директорій і типізовані каркаси з коментарем-посиланням на відповідний файл у `fix_tech_patch/future_plans/`.
> **Позначення статусів:** `[x]` Реалізовано · `[~]` Закладено каркас / частково · `[ ]` Заплановано
> **Пріоритети:** `P0` Критичний UX/фундамент · `P1` Висока цінність · `P2` Професійні/соціальні інструменти · `P3` Відкладено на потім

---

## Фундамент, що вже працює (`[x]`)

- [x] **Базова архітектура і персистенція** — офлайн SPA, Dexie IndexedDB + CrashGuard, 0% клієнтського AI · `Ядро`
- [x] **12 глобальних WCAG-тем** — світлі, темні, 2 спецтеми комфорту (`comfort-light`, `comfort-dark`), 2 спецтеми високого контрасту (`contrast-light`, `contrast-dark`), `mono-light`/`mono-dark` із `grayscale(100%)` і SVG-штрихуванням · `Ядро`
- [x] **Гармонізація соматичних пауз** — керовані секунди вдиху/видиху з YAML у плеєрі й Студії · `Ядро`
- [x] **Аудіо-рушій і нотація (1–12 класи)** — 24-голоса черга, lookahead-секвенсер, UA+Intl ноти, `0.75×/1×/1.25×` · [`MUSIC_STUDIO_FUTURE_PLAN.md`](./MUSIC_STUDIO_FUTURE_PLAN.md)
- [x] **5 клас і базові конструктори** — 9 предметів, 28 інлайн-віджетів `{{...}}`, 12 рушіїв `/engines/`, `var-engine` · `Ядро`

---

## Етап 1 (`P0` · Середня складність): UX, мобільна ергономіка та Canvas-гігієна
*Детальний план:* [`STAGE_1_UX_MOBILE_AND_CANVAS.md`](./STAGE_1_UX_MOBILE_AND_CANVAS.md)

- [x] **Safe Bounding Box і Canvas Auto-Resize** — адаптивні сітки `ResizeObserver` + зовнішній React-overlay поверх `<canvas>`
- [x] **Анти-перекриття підписів та мобільні підказки** — розведення підписів (кораблі/цілі), 1-рядкові підказки та Bottom Sheet
- [x] **Canvas Idle Sleep (0% CPU) та тривалість** — автоматичний сон неактивної сцени + тумблер подовжених анімацій
- [x] **Мобільна компактність і `BottomDock`** — верхня панель ~38px, `BottomDock` зі зникненням при клавіатурі, `clamp()`/`dvh`
- [x] **Радіальне меню тем (4×3)** — компактний вибір усіх 12 палітр з виділенням спецтем комфорту й контрасту замість розтягнутого поповера
- [x] **Режими щільності (`slides`/`cascade`/`document`)** — автовизначення за шириною + ручний перемикач + розширений режим документа
- [x] **«Золота тріада» і мікро-якір** — фіксація умови + віджета + поля вводу (~75px якір на мобільних)
- [x] **Стабільність макета, мобільний `<canvas>` (Fullscreen) і гармонія шапки (`Zero CLS`)** — усунення «підстрибування» кнопок при появі діалогів (`reserveOverlaySpace` + резерв зони кнопок), зменшені мобільні падінги `.main-container`/`.card`, кнопка `⛶ Розгорнути` у `SafeCanvasStage` без перемонтування `<canvas>` та симетрична мобільна шапка в `Header` із виділеною смужкою ресурсів — [`MOBILE_CANVAS_AND_LAYOUT_STABILITY_FUTURE_PLAN.md`](./MOBILE_CANVAS_AND_LAYOUT_STABILITY_FUTURE_PLAN.md)
- [~] **Аудит технічних полів `[x]` + Портретний режим 45+ рушіїв `[x]` + Повний багатошаровий PDF-експорт `[ ]`** — прибирання службових ключів (`type: rectangle_grid`, `*Mm`, `morpheme_builder`, `TextMarkingBlock`, метрики розвилки), реалізований портретний режим (`usePortraitEngineLayout`, `portraitLogicalHeight`, `SafeCanvasStage` для усіх `<canvas>`/`<svg>` рушіїв, `fontSize >= 12`, розширений `audit:ui` — [`PORTRAIT_MODE_ENGINES_OPTIMIZATION_PLAN.md`](./PORTRAIT_MODE_ENGINES_OPTIMIZATION_PLAN.md)), а також теоретичний план експорту сторінки конспекту / цілого уроку у PDF/HTML/MD із розгортанням багатошарових інтерактивів — [`MOBILE_PORTRAIT_EXPORT_AND_FIELD_AUDIT_PLAN.md`](./MOBILE_PORTRAIT_EXPORT_AND_FIELD_AUDIT_PLAN.md)


---

## Етап 2 (`P0–P1` · Висока інженерна цінність): Реактивна педагогіка та офлайн-містки
*Детальний план:* [`STAGE_2_REACTIVE_PEDAGOGY_AND_BRIDGES.md`](./STAGE_2_REACTIVE_PEDAGOGY_AND_BRIDGES.md)

- [x] **Реактивний `LessonScope` (Tangle у Zustand)** — живий зв’язок чисел `{{tangle:...}}`, формул `{{scope_expr:...}}` і SVG-віджетів із кнопкою «Скинути до прикладу»
- [x] **«Лінзи тексту» та «До/Після»** — перемикання фокусів читання (`Факти`, `Причини`, `Правила`, `Числа`) і шторка порівняння `BeforeAfterDrawer`
- [x] **Карти аргументів і інтерактивні інтелект-карти** — візуальне дерево доказів (`Теза → Докази → Контраргумент → Висновок`) та згортання/розгортання вузлів
- [x] **Самостійний банк задач + генератор варіантів** — окремий `QuestionBankView`, обернена логіка задач, генератор числових варіантів та `@media print` Ч/Б А4 шпаргалки
- [x] **Офлайн-довідник орфограм і термінів** — локальний індекс у Dexie IndexedDB, кнопка у шапці й пошук за подвійним кліком без інтернету
- [x] **Фейнман + інтервальне повторення (SRS)** — самоперевірка за чеклістом і черги нагадувань 1–3–7 днів локально в IndexedDB
- [x] **Живі містки (Flipped Classroom та родина)** — конструктор «Запитай у вчителя» + сімейні офлайн-місії в `RealWorldBridgeCard`
- [x] **Когнітивна психологія та адаптивна майстерність (`P0–P1`)** — заміна бінарного статусу `completedTaskIds` на вектор майстерності (`0..1`) з урахуванням першої спроби та підказок; адаптивний роутер Зони найближчого розвитку (`Scaffolding` при серії помилок / швидкий перехід до складніших кейсів при високій впевненості); заміна фіксованих інтервалів SRS `1|3|7` у `IndexedDB` на алгоритм **`FSRS`** (4 оцінки пригадування) + режим змішаної практики (`Interleaving`), вхідний сканер прогалин і банк оман — [`COGNITIVE_MASTERY_AND_FSRS_FUTURE_PLAN.md`](./COGNITIVE_MASTERY_AND_FSRS_FUTURE_PLAN.md)

---

## Етап 3 (`P1` · Висока цінність): Економіка, анти-фармінг і фінансова грамотність
*Детальний план:* [`STAGE_3_ECONOMY_CAPTCHA_AND_FINANCE.md`](./STAGE_3_ECONOMY_CAPTCHA_AND_FINANCE.md) · *Окремий картридж:* [`ECONOMICS_CARTRIDGE_FUTURE_PLAN.md`](./ECONOMICS_CARTRIDGE_FUTURE_PLAN.md)

- [x] **Розширена економіка ресурсів і розділені рахунки** — `useEconomyAccountsStore` (`operating`/`reserve`/`investment`), практичні ресурси (`details`/`tokens`) і анти-фармінг `variantNonce`
- [x] **Платні прямі підказки + безкоштовний конспект** — купівля прямої підказки з операційного бюджету (без витрат резерву) при 0-вартості повернення до теорії
- [x] **Асоціативна 15-сек візуальна когнітивна капча** — `VisualAssociativeCaptcha` з предметними SVG-асоціаціями та параметрами `useSettingsStore`
- [x] **Міні-ігри як нагорода за квест** — скінченний `RewardMiniGameModal` (3 короткі ігри після завершення уроку або з профілю)
- [~] **Автономний картридж Економіки** *(структурна основа зараз, детальна розробка пізніше)* — [`ECONOMICS_CARTRIDGE_FUTURE_PLAN.md`](./ECONOMICS_CARTRIDGE_FUTURE_PLAN.md)

---

## Етап 4 (`P1–P2` · Широкий контентний обсяг): Масштабування 1–12 класів і додаткові картриджі
*Детальні плани:* [`STAGE_4_ENGINES_CURRICULUM_1_12_AND_CARTRIDGES.md`](./STAGE_4_ENGINES_CURRICULUM_1_12_AND_CARTRIDGES.md) · [`MUSIC_STUDIO_FUTURE_PLAN.md`](./MUSIC_STUDIO_FUTURE_PLAN.md)

- [x] **Вільна музична майстерня** — `MusicStudioWorkspace` (Piano Roll 4–16 кроків, 2/4–6/8, 3 лади, живий запис із клавіатури, `localStorage` + YAML-експорт) — [`MUSIC_STUDIO_FUTURE_PLAN.md`](./MUSIC_STUDIO_FUTURE_PLAN.md)
- [x] **Розширені музичні тембри** — активовано всі 7 тембрів (`piano`, `marimba`, `plucked_bandura`, `bass_acoustic`, `bass_synth`, `flute_woodwind`, `brass_horn`) та розширені ударні у `musical-synth.ts`
- [x] **Добудова 18 базових рушіїв 5 класу** — реалізовано й зареєстровано 6 завершальних рушіїв (`circuit-flashlight`, `timeline-compass-map`, `pixel-embroidery-grid`, `thesis-outline-builder`, `density-mass-lab`, `eco-balance-sim`)
- [x] **Предметні модулі 1–12 класів** — 7 предметних рушіїв (`column-arithmetic`, `phonetic-transcription`, `polyhedron-net-3d`, `matrix-determinant-lab`, `optics-lens-lab`, `punnett-genetics-lab`, `logic-gates-tracer`) у `EngineRegistry`
- [x] **Додаткові інлайн-віджети** — `hotspot_diagram`, `pythagoras_squares`, `circle_theorem`, `express_graph` у `WIDGET_REGISTRY`
- [x] **Життєві картриджі та «Арена Стресостійкості»** — `LifeCartridgesModal` (Право, Валеологія, Екологія, Дикція, Арена «Бажаного зусилля» + соматичні паузи) і структурні теки `content/grades/grade-01..12` та `content/life-cartridges/`
- [x] **Міграція зашитих у `.tsx` розвивальних сценаріїв у окремий YAML-контур** — аудит `.tsx` виявив захардкоджені кейси (`LifeCartridgesModal`), вправи пауз (`SomaticPauseModal`), банки капч і міні-ігор (`VisualAssociativeCaptcha`, `CalmMiniGames`, `RewardMiniGameModal`); план ізоляції `/content/developmental/` (соматичні паузи, постановка голосу граючись, розвиток мовлення) та `/content/life-cartridges/` від розділу «Предмети» — [`HARDCODED_TSX_AUDIT_AND_DEVELOPMENTAL_YAML_PLAN.md`](./HARDCODED_TSX_AUDIT_AND_DEVELOPMENTAL_YAML_PLAN.md)
- [x] **Етап А предметних рушіїв: повне покриття 5 класу (9 предметів)** — реалізовано й зареєстровано 5 рушіїв (`morpheme-syntax-builder`, `geoboard-area-lab`, `historical-atlas-bc-ad`, `simple-machines-lab`, `solar-orbit-phases`; разом 23 рушії 5 класу + 7 для 1–12 = 30 рушіїв) — [`ENGINES_ROADMAP_1_12_FUTURE_PLAN.md`](./ENGINES_ROADMAP_1_12_FUTURE_PLAN.md)
- [x] **Етап Б предметних рушіїв: Початкова школа (1–4 кл.), Технології, Іноземні мови та Література** — реалізовано й зареєстровано 5 рушіїв (`multiplication-array-lab`, `clock-calendar-money-ua`, `blueprint-projection-studio`, `dialogue-phrase-builder`, `story-arc-composer`; разом 35 предметних рушіїв / 37 записів з аліасами) — [`ENGINES_ROADMAP_1_12_FUTURE_PLAN.md`](./ENGINES_ROADMAP_1_12_FUTURE_PLAN.md)
- [ ] **Етапи В–Г розширення рушіїв (профільний STEM 7–12 кл. та `Three.js`)** — функції, хімія, хвилі, біологія, алгоритми та ліниві процедурні 3D-сцени `SafeThreeStage` — [`ENGINES_ROADMAP_1_12_FUTURE_PLAN.md`](./ENGINES_ROADMAP_1_12_FUTURE_PLAN.md)


---

## Етап 5 (`P2` · Професійні та соціальні інструменти): Студія автора 2.0 і командний Co-op
*Детальний план:* [`STAGE_5_AUTHOR_STUDIO_AND_TEAM_COOP.md`](./STAGE_5_AUTHOR_STUDIO_AND_TEAM_COOP.md) · *Окремий командний режим:* [`TEAM_COOP_FUTURE_PLAN.md`](./TEAM_COOP_FUTURE_PLAN.md)

- [x] **Текстовий парсер діаграм** — реалізовано `indentedDiagramParser.ts` та `IndentedDiagramSvg.tsx` (відступи, `->`, примітки у дужках, інлайн-віджети `flow_diagram` / `indented_diagram`)
- [x] **Студія автора Етап 1 (`dnd-kit`)** — перетягування кроків уроку (`@dnd-kit`), візуальний конструктор діаграм `DiagramBuilderForm.tsx` і передпублікаційний редактор прямого YAML
- [x] **Студія автора Етап 2 (`@xyflow/react`)** — ліниво завантажуваний вузловий граф `QuestGraphLazy.tsx` через `React.lazy` (без впливу на основний бандл учня)
- [x] **Сімейний Co-op «Пілот і Штурман»** — локальні спільні місії на одному пристрої (`CoopTableView`) із розподілом ролей, ротацією `⇄` та нарахуванням балів співпраці й лідерства
- [~] **Командна гра (2–4 ролі з ротацією)** *(структурна основа зараз, детальна розробка пізніше)* — [`TEAM_COOP_FUTURE_PLAN.md`](./TEAM_COOP_FUTURE_PLAN.md)

---

## Етап 6 (`P3` · Відкладено на потім: структурна основа): Інформатика 7–12 і дистрибуція
*Детальний план:* [`STAGE_6_GITHUB_INFRASTRUCTURE_AND_DISTRIBUTION.md`](./STAGE_6_GITHUB_INFRASTRUCTURE_AND_DISTRIBUTION.md)

- [~] **Трек Інформатики 7–12 (безпечний GitHub для учнів)** *(структурна основа)* — Pages, `github.dev`, `noreply`, GitHub Student Pack
- [~] **Офлайн-дистрибуція (PWA / Desktop)** *(структурна основа)* — автономна збірка та інсталятор без залежності від інтернету

---

## Комфорт читання та Універсальний дизайн (`[x]`)

- [x] **Режим «Особливий комфорт читання» та 12 уніфікованих тем** — перемикач увімк./вимк. (тумблер або кнопка), ортогональна зміна будь-якої з 12 WCAG-тем без виходу з режиму, 2 спецпалітри комфорту (`comfort-light`, `comfort-dark`) із підказкою та опційною автоактивацією, панель швидких наборів під кнопкою (до 10 динамічних слотів, формат «3 з назвами» / «5 нумерованих»), локальні кириличні шрифти (`Noto Sans`, `Andika`), WCAG 1.4.12 інтервали, масштаб `1×–1.5×`, спокійний рух, автотиша з «Пробним тихим звуком», `ReadingRuler`, `ReadAloudBar` (`Web Speech API` + кнопка «Поява з аудіоефектами»), `ariaSummary` SVG-діаграм, `useTapOrDrag` та семантичні кнопки навігації
- [x] **Універсальна кольорова доступність, «Високий контраст» і подвійне кодування** — ортогональна CVD-корекція поверх усіх тем (`Okabe–Ito` для протанопії/дейтеранопії + `tritanopia` + швидкий пресет `🔷 Okabe–Ito`), модифікатор «Високий контраст» із реакцією на системні `@media (prefers-contrast: more)` і `@media (forced-colors: active)`, 2 спецпалітри `contrast-light`/`contrast-dark` (WCAG AAA) з опційною автоактивацією, кероване подвійне кодування (`Авто`/`Увімкнено`/`Вимкнено`) у `<canvas>`-рушіях (`drawDualCodedMarker`, `createCanvasHatchPattern`, `useVisualThemeKey`), SVG, лінгвістичному розборі (`.sem-*`) та дверях класів, плюс м’який неблокуючий відтінковий фільтр `IrlenTintOverlay` (`5%–25%`) при світлочутливості
- [x] **Гармонізація базових розмірів шрифтів і типографіки** — адаптивна шкала `--text-micro..--text-2xl` (`clamp()` / `rem`), нижній поріг читабельності `0.72rem`, незалежний базовий масштаб (`95%` / `100%` / `110%` / `120%`) у `useSettingsStore` + `HeaderSettingsMenu` та `overflow-wrap: anywhere` — [`FONT_SCALING_AND_TYPE_SYSTEM_FUTURE_PLAN.md`](./FONT_SCALING_AND_TYPE_SYSTEM_FUTURE_PLAN.md)
- [x] **Режим «Сторінка книги», Глобальний текстовий/голосовий блокнот і Озвучування набору** — розширення режиму `document` (закладки, маркери, нотатки), глобальний текстовий записничок із прив’язкою до уроку/кроку та використанням записів у наступних темах, перегляд за предметами/хронологією або списком, приватний голосовий блокнот (лише пропозиція локального запису або ручний вибір файлу без запиту до мікрофона) та безпечне озвучування набору для фізичної й сенсорної клавіатур (без перевантаження буферів і роботи у фоні) — [`BOOK_PAGE_AND_VOICE_NOTEBOOK_FUTURE_PLAN.md`](./BOOK_PAGE_AND_VOICE_NOTEBOOK_FUTURE_PLAN.md)
- [x] **«Щоденник учня» та планувальник розкладу** — поєднання авторезультатів пройденого й власних заміток дитини/батьків (як минув урок, рефлексія), гнучкий розклад із тайм-блоками й перервами та прямий запуск сюжетів уроків зі щоденника — [`STUDENT_DIARY_AND_SCHEDULE_FUTURE_PLAN.md`](./STUDENT_DIARY_AND_SCHEDULE_FUTURE_PLAN.md)
- [x] **Офлайн-аудіохрестоматія (ультрастиснуті аудіотвори `P2`)** — модульні аудіо-картриджі на вимогу (`Opus` 12–16 кбіт/с / `HE-AAC`), ручне прикріплення локальних файлів користувача, офлайн-кеш у `CacheStorage`/`IndexedDB`, режим диктанту з паузами та синхронізація таймкодів абзаців зі «Сторінкою книги» й `ReadingRuler` — [`AUDIOBOOK_CHRESTOMATHY_FUTURE_PLAN.md`](./AUDIOBOOK_CHRESTOMATHY_FUTURE_PLAN.md)

---

## Архітектурний рефакторинг та декомпозиція важких модулів (`[x]`)
*Головний об’єднавчий план і чекліст:* [`refactoring/REFACTORING_MASTER_PLAN.md`](./refactoring/REFACTORING_MASTER_PLAN.md)

- [x] **Етап 1 (`P0` · Фундамент даних)** — розбиття `yamlCurriculumParser.ts` (1 660 → 76), `contentLoaderService.ts` (1 357 → 333) та `text-shorthand-parser.ts` (834 → 107) на модулі `yaml/*`, `content/*`, `shorthand/*`, ізоляція контурів `/content/grades/`, `/content/developmental/` і `/content/life-cartridges/`; пройдено `tsc --noEmit`, `vite build` і `audit:ui` — [`REFACTORING_STAGE_1_CONTENT_AND_PARSERS.md`](./refactoring/REFACTORING_STAGE_1_CONTENT_AND_PARSERS.md)
- [x] **Етап 2 (`P0` · Плеєр квесту)** — декомпозиція `QuestPipeline.tsx` (2 321 → 340), `BlueprintDiagramCard.tsx` (957 → 159) та `RichBlockText.tsx` (633 → 255) на спільні рендерери `story-player/blocks/*` (з `previewMode`), хуки й SVG-модулі; пройдено `tsc --noEmit`, `vite build` і `audit:ui` — [`REFACTORING_STAGE_2_QUEST_PIPELINE.md`](./refactoring/REFACTORING_STAGE_2_QUEST_PIPELINE.md)
- [x] **Етап 3 (`P1` · Інструменти автора)** — розбиття `AuthorStudio.tsx` (2 384 → 397), `DropZoneModal.tsx` (1 075 → 351), `QuestionBankView.tsx` (724 → 357) та `AuthorGuidePanel.tsx` (565 → 210), ізоляція форми `sandbox` і заміна дубльованого прев’ю на `StoryBlockRenderer` з Етапу 2; пройдено `tsc --noEmit`, `vite build` і `audit:ui` — [`REFACTORING_STAGE_3_AUTHOR_STUDIO_AND_IMPORTER.md`](./refactoring/REFACTORING_STAGE_3_AUTHOR_STUDIO_AND_IMPORTER.md)
- [x] **Етап 4 (`P1–P2` · Віджети й рушії)** — групування `StemWidgets.tsx` (1 000 → 12) і `HumanitiesAndSubjectWidgets.tsx` (1 102 → 14), відокремлення логіки/`<canvas>`/SVG від UI в `MusicSequencerEarEngine` (1 266 → 287), `BallisticPhysicsEngine` (978 → 298), `ColorPerspectiveStudioEngine` (912 → 291) та `NumberLineScalesEngine` (662 → 234); пройдено `tsc --noEmit`, `vite build` і `audit:ui` — [`REFACTORING_STAGE_4_WIDGETS_AND_HEAVY_ENGINES.md`](./refactoring/REFACTORING_STAGE_4_WIDGETS_AND_HEAVY_ENGINES.md)
- [x] **Етап 5 (`P2` · Стан, аудіо й CSS)** — слайсинг `useComfortStore.ts` (748 → 368 + `comfort/*`), `var-engine.ts` (519 → 221 + `varExpressionEvaluator.ts`), `musical-synth.ts` (696 → 277 + `synth/*`) та модуляризація `components.css` і `variables.css` на `@import`-шари з підтримкою рекурсивного обходу `@import` у `scripts/audit-ui-bounds.mjs`; пройдено `tsc --noEmit`, `vite build` і `audit:ui` — [`REFACTORING_STAGE_5_STATE_AUDIO_AND_CSS.md`](./refactoring/REFACTORING_STAGE_5_STATE_AUDIO_AND_CSS.md)

---

## Сучасні освітні, психологічні та технологічні стандарти (6–60+ років, `[ ]`)
*Головний об’єднавчий план і чекліст:* [`modern_standards/MODERN_STANDARDS_MASTER_PLAN.md`](./modern_standards/MODERN_STANDARDS_MASTER_PLAN.md)  
*(Примітка: базовий етап когнітивної психології, адаптивної майстерності ЗНР та `FSRS`+`Interleaving` підвищено до **Етапу 2 основного плану вище** → [`COGNITIVE_MASTERY_AND_FSRS_FUTURE_PLAN.md`](./COGNITIVE_MASTERY_AND_FSRS_FUTURE_PLAN.md).)*

- [ ] **Етап 2 (`P0–P1` · Метакогніція та андрагогіка — винесено окремо)** — три вікові контури тону й інтерфейсу (`Дослідник` / `Стратег` / `Профі 18+`), подача *Problem-First* для дорослих, калібрування впевненості (`Judgment of Learning`), рубрики самоперевірки відкритих робіт і детектор когнітивного перевантаження *(винесено в окремий план для гнучкого розгляду)* — [`METACOGNITION_ANDRAGOGY_SRL_FUTURE_PLAN.md`](./METACOGNITION_ANDRAGOGY_SRL_FUTURE_PLAN.md)
- [x] **Етап 3 (`P1` · Нотація і нові механіки)** — офлайн-рендер формул (`KaTeX` + MathML), сенсорна наукова/хімічна клавіатура, перевірка алгебраїчної еквівалентності (`1/2 ≡ 0.5`), завдання `Cloze` / `Matching` / `Ordering` і безпечна пісочниця електронних таблиць та коду — [`MODERN_STAGE_3_MATH_LITERACY_AND_INTERACTIVE_TASKS.md`](./modern_standards/MODERN_STAGE_3_MATH_LITERACY_AND_INTERACTIVE_TASKS.md)
- [x] **Етап 4 (`P1–P2` · Навички XXI ст.)** — лабораторія критичного читання графіків, медіаманіпуляцій і логічних хиб, розгалужені дерева рішень із наслідками (`Branching Scenarios`) та проєктне навчання PBL із експортним «Портфоліо компетентностей» — [`MODERN_STAGE_4_CRITICAL_THINKING_BRANCHING_AND_PBL.md`](./modern_standards/MODERN_STAGE_4_CRITICAL_THINKING_BRANCHING_AND_PBL.md)
- [x] **Етап 5 (`P1–P2` · Інклюзія WCAG 2.2 AAA і OER/PWA)** — клавіатурний режим без перетягувань і живий текстовий дублер `<canvas>`, шифровані локальні бекапи (`.edu-backup` через `Web Crypto AES-GCM`), справжній Offline-First PWA із контролем квоти, локальний «Компас ефективності» та імпорт карток `CSV/Anki` — [`MODERN_STAGE_5_INCLUSION_BACKUP_AND_OPEN_STANDARDS.md`](./modern_standards/MODERN_STAGE_5_INCLUSION_BACKUP_AND_OPEN_STANDARDS.md)

---

## Оптимізація 2.0: стабілізація, інтеграція, генератор завдань і градовані промти (`[x]`)
*Головний об’єднавчий план, матриця ранжування та моніторинг:* [`optimization_2_0/OPTIMIZATION_2_0_MASTER_PLAN.md`](./optimization_2_0/OPTIMIZATION_2_0_MASTER_PLAN.md)

- [x] **Етап 1 (`P0` · 4 підкроки): Стабілізація ядра, фікс валідатора, PWA-офлайн та швидкість збірки** — виправлення `ContentValidator` (`[[morpheme_parts:...]]`, `correctIndex`) і графових переходів `nextBlockId`, кешування `.ogg` у `sw.js`, урізання шрифтів (`-1.5 MB`) та `React.lazy` для Студії, модалок і 38 рушіїв (`index-*.js < 750 KB`) — [`OPT_STAGE_1_STABILIZATION_PWA_AND_BUNDLE.md`](./optimization_2_0/OPT_STAGE_1_STABILIZATION_PWA_AND_BUNDLE.md)
- [x] **Етап 2 (`P0` · 5 підкроків): Відкриття 38 рушіїв (Лабораторія), діагностика, економіка та тести** — паритет `ENGINE_CONFIG_PRESETS`/`AuthorGuidePanel`, вільна «Лабораторія симуляторів» для учнів, запуск `DiagnosticCheckIn` з `SubjectHubView`, витрата `investment`/`details` на анлоки, юніт-тести `Vitest` *(workflow `.github/workflows/ci.yml` свідомо пропущено)* — [`OPT_STAGE_2_CORE_SURFACES_ECONOMY_AND_TESTING.md`](./optimization_2_0/OPT_STAGE_2_CORE_SURFACES_ECONOMY_AND_TESTING.md)
- [x] **Етап 3 (`P1` · 6 підкроків): Контекстна інтеграція позапрограмних модулів (`CurriculumContextBridge`)** — повнотекстовий індекс глосарія (`[[ortho]]`, `[[morpheme]]`, `[[thesis]]`), інтеграція Щоденника з `DevelopmentalContentService` і FSRS, контекстуалізація `VisualAssociativeCaptcha`, навчальні колоди міні-ігор та містки для `LifeCartridges`, `Coop` і PBL — [`OPT_STAGE_3_CROSS_MODULE_CURRICULUM_INTEGRATION.md`](./optimization_2_0/OPT_STAGE_3_CROSS_MODULE_CURRICULUM_INTEGRATION.md)
- [x] **Етап 4 (`P1` · 6 підкроків): Опціональний генератор завдань і контур анти-вгадування** — типобезпечні числові `vars`, 3-рівневі `difficultyProfiles` (`scaffold`/`core`/`extension`) у зв’язці з `ZpdRouter`, декларативні `generatorSpecs`/`inverseVariants`, генератор дистракторів із оман, нематематичні пули та «Regenerate on Retry» — [`OPT_STAGE_4_GENERATIVE_TASKS_AND_ANTI_GUESSING.md`](./optimization_2_0/OPT_STAGE_4_GENERATIVE_TASKS_AND_ANTI_GUESSING.md)
- [x] **Етап 5 (`P1–P2` · 7 підкроків): Контентне наповнення бази 5 класу, grade-lazy та офлайн-аудіо** — стандартизація 11 і створення `+20` нових уроків 5 класу (активація `15/15` блоків і всіх рушіїв 5 класу), перехід `bundledContentCache` на покласове ліниве завантаження + стартові маяки `1–4`/`7–11` класів і компактні `.ogg` доріжки — [`OPT_STAGE_5_GRADE5_CURRICULUM_EXPANSION_AND_AUDIO.md`](./optimization_2_0/OPT_STAGE_5_GRADE5_CURRICULUM_EXPANSION_AND_AUDIO.md)
- [x] **Етап 6 (`P2` · 5 підкроків · На останок): Градовані ШІ-промти (`1–4`/`5–6`/`7–9`/`10–12`) і таксономія тегів** — єдиний `promptTagRegistry.ts`, 4-шаровий `PromptSpecComposer` (`~600–1,400` токенів), спільний `TieredPromptBuilder` в Імпортері, вікові фільтри у Студії та автотести паритету реєстрів — [`OPT_STAGE_6_TIERED_AI_PROMPTS_AND_TAG_TAXONOMY.md`](./optimization_2_0/OPT_STAGE_6_TIERED_AI_PROMPTS_AND_TAG_TAXONOMY.md)

---

## Коротка вертикальна стрічка мікронавчання (формат TikTok / Shorts, 5–60 сек, `[x]`)
*Головний об’єднавчий план і чекліст:* [`micro_feed/MICRO_FEED_MASTER_PLAN.md`](./micro_feed/MICRO_FEED_MASTER_PLAN.md)

- [x] **Етап 1 (`P0` · 5 підкроків): Типізовані контракти, налаштування запуску, вибір класів і БД** — моделі `MicroFrame`/`MicroAnchorChain`, опції запуску вручну чи при відкритті/повторному вході в застосунок (`3–10` карток) та вибір класів на «холодному старті» без статистики (`useMicroFeedStore` + Dexie v5 `microFeedProgress`) — [`MF_STAGE_1_CONTRACTS_SETTINGS_AND_COLD_START.md`](./micro_feed/MF_STAGE_1_CONTRACTS_SETTINGS_AND_COLD_START.md)
- [x] **Етап 2 (`P0` · 6 підкроків): Системний авто-екстрактор зі сценаріїв і движок черги** — автоматичне формування нових системних мікроуроків (ланцюжки «Якір → Суть → Міні-дія → Зв'язок») із YAML-уроків (`content/grades/**`) + підтримка авторських `microAnchors`, генератори `var-engine` та 4 стратегії добору (Cold-Start, FSRS, Системне знайомство, Мікс) — [`MF_STAGE_2_SYSTEMIC_EXTRACTOR_AND_DECK_BUILDER.md`](./micro_feed/MF_STAGE_2_SYSTEMIC_EXTRACTOR_AND_DECK_BUILDER.md)
- [x] **Етап 3 (`P0–P1` · 6 підкроків): Повноекранний вертикальний плеєр та 5 типів фреймів** — лінивий `MicroFeedModal` (`scroll-snap`, свайп, клавіатура), 5 типів 5–60 сек взаємодій (`AnchorVisual` з SVG-ілюстраціями, `ExpressConcept`, `QuickCheck`, `MicroClozeInput`, `MicroSandbox`), м'який ритм-таймер, 1-тап оцінка `FSRS` і прямий перехід у повний урок — [`MF_STAGE_3_VERTICAL_PLAYER_AND_INTERACTION_TYPES.md`](./micro_feed/MF_STAGE_3_VERTICAL_PLAYER_AND_INTERACTION_TYPES.md)
- [x] **Етап 4 (`P1` · 6 підкроків): Стартовий гейт повторного входу, піктограма панелі та Студія автора** — тиха готовність контенту після вибору класу (без спливаючих вікон), запуск через піктограму панелі чи при повторному вході в програму, конструктор мікроуроків `MicroFeedAuthorTab` і анти-фармінговий облік — [`MF_STAGE_4_STARTUP_FLOW_AUTHORING_AND_HUB_INTEGRATION.md`](./micro_feed/MF_STAGE_4_STARTUP_FLOW_AUTHORING_AND_HUB_INTEGRATION.md)
- [x] **Етап 5 (`P1–P2` · 5 підкроків): Інклюзія WCAG AAA, аналітика якорів, офлайн і автотести** — адаптація `calmMotion`, `ReadAloud` з автостопом при свайпі, віртуалізація 3 сусідніх слайдів для Android, метрика переходів у повні уроки та набір тестів `Vitest` — [`MF_STAGE_5_ANALYTICS_ACCESSIBILITY_PWA_AND_TESTING.md`](./micro_feed/MF_STAGE_5_ANALYTICS_ACCESSIBILITY_PWA_AND_TESTING.md)

---

## Реформування «Майстерні уроків» (`P0–P1` · Людиноцентричний редактор, предмети/книги, візуальні інлайни та ШІ-промти, `[x]`)
*Звіт аудиту:* [`AUTHOR_STUDIO_UX_DEEP_AUDIT.md`](../reports/AUTHOR_STUDIO_UX_DEEP_AUDIT.md) · *Мультиплан і майстер-чекліст:* [`AUTHOR_STUDIO_UX_REFORM_MULTIPLAN.md`](./AUTHOR_STUDIO_UX_REFORM_MULTIPLAN.md)

- [x] **Етап 1 (`P0–P1`): Єдиний освітній каталог предметів, власні предмети й книги + розумне сортування** — об’єднання всіх списків у 28 предметів української школи (`educationSubjectCatalog.ts`), створення власного предмета (з освітньою галуззю), автор/видавництво підручника і контекстна фільтрація віджетів/рушіїв (`RecommendedEnginesBar`, `SubjectCategoryPicker`, `NewCourseCreatorForm`) + тести паритету
- [x] **Етап 2 (`P0`): Усунення дефектів форм і людиноцентричні підписи** — виправлення `QuizEditorForm` (`options[]`/`isCorrect`), додавання `LogicReviewEditorForm` (та фікс контракту), повні карткові форми для пар/розвилок/теорії/розбору тексту, заміна технічного жаргону (`vars`, `conceptId`, `block_*`, `double_sigh`)
- [x] **Етап 3 (`P0–P1`): Візуальне редагування інлайн-вставок і діаграм** — двосторонній парсер/серіалізатор `{{...}}` / `[[...]]` / `$...$`, інтерактивні плашки замість копання в сирому тексті, поповер-інспектор для 38 віджетів і двостороннє редагування діаграм
- [x] **Етап 4 (`P1`): Візуальні конструктори для всіх 32+ інтерактивних рушіїв** — декларативна база `engineParameterSchemas.ts`, автогенератор форм замість сирого JSON (27+ непокритих рушіїв) і візуальний конструктор змінних `vars`
- [x] **Етап 5 (`P1`): Комбінаторний ШІ-генератор промтів у Майстерні** — доступ прямо з `AuthorTopBar`, вибір власного предмета/книги/теми, наочна пам’ятка керованих параметрів рушіїв для задач/пояснень
- [x] **Етап 6 (`P2`): Ергономіка потоку, декомпозиція монолітів і верифікація** — спрощення компонування Майстерні (`AuthorBlockPipelineBar`, дублювання/вставка поруч, перехід до кроку з прев’ю), розбиття файлів > 350 рядків, round-trip, паритет і UI-тести


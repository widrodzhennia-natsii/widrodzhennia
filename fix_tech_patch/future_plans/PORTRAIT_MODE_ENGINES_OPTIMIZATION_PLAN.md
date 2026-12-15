# План впровадження портретного режиму для неоптимізованих інтерактивних рушіїв (`P0–P2`)

> **Статус:** `[x]` Реалізовано (`Stage 0 + P0 + P1 + P2 + автоперевірка audit:ui і Vitest`) · **Аудит кодової бази:** актуально для **45+ унікальних зареєстрованих рушіїв** у `src/engines/registry.ts`.  
> **Пов’язані документи:** [`MOBILE_PORTRAIT_EXPORT_AND_FIELD_AUDIT_PLAN.md`](./MOBILE_PORTRAIT_EXPORT_AND_FIELD_AUDIT_PLAN.md) · [`MOBILE_CANVAS_AND_LAYOUT_STABILITY_FUTURE_PLAN.md`](./MOBILE_CANVAS_AND_LAYOUT_STABILITY_FUTURE_PLAN.md) · [`AGENT.md`](../../AGENT.md) (Розділ 9).

---

## 1. Мета та актуальний стан покриття (45 рушіїв)

Сенсорні події (`Pointer Events`, `useTapOrDrag`) уже працюють у рушіях, однак на вузьких портретних екранах смартфонів (`360–412 CSS px`) частина сцен має три типи геометричних і ергономічних проблем:
1. **Панорамні пропорції стискають висоту сцени**: `aspect-[20/7]`, `aspect-[26/9]`, `aspect-[3/1]`, `aspect-[23/13]` на ширині `~320 px` дають висоту лише `90–145 px`, де неможливо точно цілитися пальцем або роздивлятися траєкторії/шкали.
2. **Відсутність `SafeCanvasStage` та кнопки `⛶ Розгорнути`**: лише **11 із 45 рушіїв** використовують `SafeCanvasStage` / `CanvasStageShell`; **16 візуальних рушіїв** (`4` на `<canvas>` і `12` на `<svg>`) рендеряться без повноекранного режиму, текстового двійника та `Zero-CLS` слота підказок (`overlaySlot`).
3. **Дрібна SVG-типографіка й жорсткі сітки керування**: шрифти `fontSize="9"–"11"` усередині вузьких `viewBox`, неадаптивні `grid-cols-3` / `grid-cols-4` / `grid-cols-7` та фіксовані `min-w-[200px]` у панелях керування.

### Зведена таблиця аудиту (45 унікальних рушіїв)

| Група | Кількість | Стан на сьогодні | Пріоритет |
| :--- | :---: | :--- | :---: |
| **`<canvas>`-рушії без `SafeCanvasStage` або з панорамним `aspect`** | 5 | 4 без `SafeCanvasStage` (`GeometryCannonEngine`, `FractionSlicerEngine`, `ProtractorAngleEngine`, `CoordinatePlaneEngine`) + `BallisticPhysicsEngine` (`aspect-[20/7]`) | **`P0`** |
| **`<svg>`-рушії без `SafeCanvasStage` і з `fontSize < 12`** | 12 | Усі 12 без `SafeCanvasStage`; `viewBox` `180..440px`, дрібні підписи `9–11px` | **`P1`** |
| **Рушії, що вже мають `SafeCanvasStage` / `CanvasStageShell`** | 11 | Потребують перевірки портретної пропорції (`< 640px`), зовнішніх сіток (`grid-cols-5`/`7`) і `min-w` | **`P2`** |
| **DOM/HTML-рушії (без `<canvas>`/`<svg>`)** | 18 *(з них 11 із сітками/ширинами, 7 чистих)* | Перевірити жорсткі `grid-cols-3`/`12` (`PunnettGeneticsLabEngine`), `min-w-[180..220px]` та `overflow-x-auto` | **`P2`** |

---

## 2. Етап 0 (`P0`): Спільна інфраструктура портретного режиму

Перед міграцією окремих рушіїв додати єдині примітиви у `src/components/canvas/` та `src/styles/`:

1. **Хук / режим орієнтації сцени (`usePortraitEngineLayout` або інтеграція в `SafeCanvasStage` / `CanvasStageShell`)**:
   - Відстежує ширину полотна (`< 520px` / портретний режим контейнера, включаючи прев’ю-режим мобільного в `AuthorStudio`) без перемонтування `<canvas>`.
   - Додає у `CanvasStageShell` та `SafeCanvasStage` опційний проп `portraitAspectRatio` (наприклад, `4 / 3` або `16 / 11`) та `mobileMinHeight` (за замовчуванням `220px` для інтерактивних сцен на `< 640px`).
2. **Геометрична адаптація без спотворення масштабу (`1:1`)**:
   - Для фізичних/геометричних сцен (`BallisticPhysicsEngine`, `GeometryCannonEngine`, `CoordinatePlaneEngine`, `OpticsLensLabEngine`): у портретному режимі змінювати логічну висоту координатної системи (`logicalHeight`) або масштаб одиниці на піксель (`pxPerMeter`), а не розтягувати CSS-рамку з викривленням кіл у овали.
3. **Єдине правило виносу HUD (`External HUD Slot`)**:
   - Усі реакції (`ReactionBubble`), поточні метрики, вибір інструментів і кнопки перевірки тримати поза `<canvas>`/`<svg>` через `overlaySlot` (`reserveOverlaySpace`) або верхню/нижню панель керування з `flex-wrap min-w-0 max-w-full`.
4. **Стандарт тач-мішеней та SVG-типографіки**:
   - Інтерактивні вузли на `<canvas>`/`<svg>` (вершини, повзунки кута, ручки шторки, вузли графа) мають логічний радіус захоплення `≥ 22–24px` (WCAG 2.2 `≥ 44×44px`) та стиль `touch-none`.
   - У `<svg>` із `viewBox` шириною `≤ 440px` мінімальний `fontSize ≥ 12` (або альтернативний компактний перелік розмірів під схемою на `< 480px`).

---

## 3. Черга 1 (`P0` — Критичні `<canvas>`-рушії, 5 модулів)

1. **`GeometryCannonEngine`** (`src/engines/geometry-cannon/GeometryCannonEngine.tsx`)
   - Проблема: без `SafeCanvasStage`, жорсткий `aspect-[26/9]` (на 360px висота ~108px), слабкий огляд балістичної дуги.
   - План: обгорнути в `SafeCanvasStage` (`expandTitle`, `mobileHint`, `liveDescription`, `reserveOverlaySpace`); на `< 640px` перейти на `aspect-[4/3] sm:aspect-[26/9]` із динамічним `logicalHeight` у canvas-малюванні; прибрати `min-w-[200px]` на `min-w-[min(200px,100%)]`.
2. **`FractionSlicerEngine`** (`src/engines/fraction-slicer/FractionSlicerEngine.tsx`)
   - Проблема: без `SafeCanvasStage`, панорамний `aspect-[3/1]` стискає смуги/круги дробів; вузькі зони кліку на телефоні.
   - План: обгорнути в `SafeCanvasStage`; на портреті перевести на `aspect-[4/3] sm:aspect-[3/1]`, розміщувати еталон і робочу фігуру одна під одною (вертикальний стек) замість тісного одного ряду, збільшити висоту смужки до `≥ 44px`.
3. **`CoordinatePlaneEngine`** (`src/engines/coordinate-plane/CoordinatePlaneEngine.tsx`)
   - Проблема: без `SafeCanvasStage`, жорсткий `aspect-[23/13]`; дрібні клітинки координатної сітки важко точно торкнути пальцем.
   - План: обгорнути в `SafeCanvasStage` (кнопка `⛶ Розгорнути` вирішує точне попадання в координату на смартфоні); на `< 640px` перейти на `aspect-[4/3]` або `aspect-square`, додати візуальне підсвічування найближчого перетину під пальцем (`snap preview`).
4. **`ProtractorAngleEngine`** (`src/engines/protractor-angle/ProtractorAngleEngine.tsx`)
   - Проблема: без `SafeCanvasStage`, малий радіус захоплення маркера променя, фіксований `min-w-[200px]`.
   - План: обгорнути в `SafeCanvasStage`, збільшити радіус захоплення ручки променя для `pointerType === 'touch'`, замінити `min-w-[200px]` на `min-w-[min(200px,100%)]`.
5. **`BallisticPhysicsEngine`** (`src/engines/ballistic-physics/BallisticPhysicsEngine.tsx`)
   - Проблема: уже використовує `SafeCanvasStage`, але `<canvas>` досі має жорсткий `aspect-[20/7]`.
   - План: зробити адаптивну висоту малювання `BALLISTIC_BOUNDS` (портретна пропорція `4:3` / `16:10` на `< 640px` із автоматичним масштабуванням `pxPerMeter`, щоб парабола польоту займала всю висоту портретного полотна).

---

## 4. Черга 2 (`P1` — `<svg>`-рушії без `SafeCanvasStage` і з дрібними написами, 12 модулів)

Для кожного з нижченаведених рушіїв виконати 3 кроки: **(а)** обгорнути `<svg>` у `SafeCanvasStage` з `mobileHint` і `liveDescription`; **(б)** підняти дрібний текст із `9–11px` до `≥ 12px` (за потреби розширивши `viewBox` або скоротивши підписи до чітких позначень із легендою нижче); **(в)** виправити вузькі сітки/ширини в панелі керування:

| # | Рушій | Файл | Поточні параметри SVG / сітки | Цільові правки портрету |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `ColorPerspectiveStudioEngine` | `PerspectiveCanvasScene.tsx`, `ColorPerspectiveStudioEngine.tsx` | `viewBox="0 0 440 220"`, `fontSize: 9`, `sm:grid-cols-12` | `SafeCanvasStage`, `viewBox` `4:3` (`400×280`) для ліній перспективи, підняти підписи до `12–13px`, зовнішній HUD вибору шарів |
| 2 | `CircuitFlashlightEngine` | `CircuitFlashlightEngine.tsx` | `viewBox="0 0 360 180"`, `fontSize: 9.5–11` | `SafeCanvasStage`, збільшити номінали елементів до `12px`, тач-перемикач ключа `≥ 44px` |
| 3 | `OpticsLensLabEngine` | `OpticsLensLabEngine.tsx` | `viewBox="0 0 360 180"`, `fontSize: 9.5–10` | `SafeCanvasStage`, підняти підписи `F / 2F / d / f` до `12px`, підказки ходу променів в `overlaySlot` |
| 4 | `HistoricalAtlasBcAdEngine` | `HistoricalAtlasBcAdEngine.tsx` | `viewBox="0 0 340 205"`, `fontSize: 9.5–10` | `SafeCanvasStage` (критично для розглядання контурної карти й шкали дат у повноекранному режимі), `fontSize ≥ 12` |
| 5 | `NumberLineScalesEngine` | `ScaleInstrumentSvg.tsx`, `NumberLineScalesEngine.tsx` | `viewBox="0 0 320 120"`, `fontSize: 9.5`, `min-w-[200px]` | `SafeCanvasStage`, подовжені/крупніші штрихи поділок на лінійці/мензурці (`12px`), `min-w-[min(200px,100%)]` |
| 6 | `SimpleMachinesLabEngine` | `SimpleMachinesLabEngine.tsx` | `viewBox="0 0 360 155"` / `340 150`, `fontSize: 10–11` | `SafeCanvasStage`, збільшити вертикальний запас `viewBox` (`360×220`) для похилої площини й блоків, підписи `12px` |
| 7 | `DataManipulatorXrayEngine` | `DataManipulatorXrayEngine.tsx` | `viewBox="0 0 420 170"`, `fontSize: 10–11`, `min-w-[220px]` | `SafeCanvasStage`, перехід на вертикальніші пропорції `380×220` на вузьких екранах, підписи осей `12px`, `min-w-[min(220px,100%)]` |
| 8 | `ThesisOutlineBuilderEngine` | `BaseExtensionEngines.tsx` | `viewBox="0 0 180 150"`, `fontSize: 10` | `SafeCanvasStage`, підписи вузлів схеми `12px` або короткі мітки + повний текст у картці |
| 9 | `DensityMassLabEngine` | `BaseExtensionEngines.tsx` | `viewBox="0 0 180 150"`, `fontSize: 10` | `SafeCanvasStage`, крупніша шкала мензурки `12px` |
| 10 | `EcoBalanceSimEngine` | `BaseExtensionEngines.tsx` | `viewBox="0 0 180 150"`, `fontSize: 10` | `SafeCanvasStage`, крупніші підписи індикаторів `12px` |
| 11 | `PolyhedronNet3DEngine` | `PolyhedronNet3DEngine.tsx` | `viewBox="0 0 260 190/210"`, `fontSize: 10.5`, голий `grid-cols-3` | `SafeCanvasStage`, `grid-cols-1 sm:grid-cols-3` для параметрів/контролів, підписи вершин/граней `12px` |
| 12 | `TimelineCompassMapEngine` | `TimelineCompassMapEngine.tsx` | `viewBox="0 0 180 180"`, `fontSize: 11`, голий `grid-cols-4` | `SafeCanvasStage`, замінити `grid-cols-4` на `grid-cols-2 sm:grid-cols-4`, румби `N/E/S/W` і підписи `≥ 12px` |

---

## 5. Черга 3 (`P2` — Полірування наявних `SafeCanvasStage` та DOM-сіток)

1. **Рушії на `CanvasStageShell` / `SafeCanvasStage` (10 модулів крім `BallisticPhysicsEngine`)**:
   - `GeoboardAreaLabEngine`, `SolarOrbitPhasesEngine`, `MultiplicationArrayLabEngine`, `ClockCalendarMoneyEngine`, `BlueprintProjectionStudioEngine`, `StoryArcComposerEngine`, `MotionKinematicsLabEngine`, `HistoricalSourcesLabEngine`, `NaturePhenomenaLabEngine`, `AlgoGridRunnerEngine`.
   - Дії:
     - Передати в `CanvasStageShell` портретний режим співвідношення (`portraitAspectRatio`) для `< 640px`, особливо для витягнутих по горизонталі сцен (`MotionKinematicsLabEngine`, `BlueprintProjectionStudioEngine`).
     - У `ClockCalendarMoneyEngine` сітка календаря `grid-cols-7` допустима як календарний тиждень, але перевірити мінімальний розмір клітинки та контраст виділення на `360px` (`text-[11px]`, дотик `min-h-[38px]`).
2. **DOM/HTML-рушії з вузькими сітками й горизонтальним контентом**:
   - `PunnettGeneticsLabEngine`: замінити `grid-cols-3` у шапці/матриці на адаптивну або безпечну компактну сітку, що не обрізає алелі на `320px`.
   - `SpreadsheetFormulaLabEngine`: перевірити горизонтальну прокрутку таблиці `A1:E6` (`overflow-x-auto max-w-full`) + підказку прокрутки; замінити `min-w-[180px]` на `min-w-[min(180px,100%)]`.
   - `PlaceValueAbacusEngine`, `BalancePhysicsEngine`, `DragSorterProtocolEngine`: замінити `min-w-[200px]` на `min-w-[min(200px,100%)]`, переконатися, що перетягувані картки у `DragSorterProtocolEngine` мають зручний тап-перенос без потреби довгого перетягування по вертикалі.
   - `PercentRatioBalanceEngine`, `MusicSequencerEarEngine`: перевірити 10×10 сітку відсотків і кроковий секвенсер 8/16 долей на `360px` (кнопки клітинок мінімум `30×30px` з `touch-manipulation`, без горизонтального виходу за картку).

---

## 6. Критерії приймання та автоперевірка

1. **Розширення `scripts/audit-ui-bounds.mjs` (після впровадження Черг 1–2)**:
   - Додати перевірку для `src/engines/**/*.tsx`:
     - кожен рушій із `<canvas>` або візуальним `<svg>` імпортує та рендерить `SafeCanvasStage` або `CanvasStageShell`;
     - заборонені голі панорамні класи `aspect-[20/7]`, `aspect-[26/9]`, `aspect-[3/1]` без `sm:`/`md:` префікса для мобільних;
     - заборонені неадаптивні `min-w-[2\d\dpx]` у кнопках/інпутах без `min(...,100%)`.
2. **Візуальна перевірка в трьох в’юпортах**:
   - **Смартфон портрет (`360×800`)**: висота сцени `≥ 210 px`, усі підписи читабельні без масштабування сторінки, жодного горизонтального скролу картки.
   - **Планшет (`768×1024`)**: контрол-панелі й кнопки не перекривають полотно і не обрізаються по краях.
   - **ПК (`1280×800`)**: збережено класичну панорамну або двоколонкову ергономіку без роздування по вертикалі.

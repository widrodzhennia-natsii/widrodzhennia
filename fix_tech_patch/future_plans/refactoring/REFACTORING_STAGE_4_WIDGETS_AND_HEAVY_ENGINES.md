# Етап 4 рефакторингу: Бібліотеки віджетів та важкі інтерактивні рушії

> **Належить до:** [`REFACTORING_MASTER_PLAN.md`](./REFACTORING_MASTER_PLAN.md)  
> **Порядок виконання:** Може йти паралельно або одразу після Етапів 2–3 (інтерфейси `WidgetDefinition` і `EngineProps<T>` залишаються незмінними)  
> **Загальний обсяг до розбиття:** `5 911` рядків (`HumanitiesAndSubjectWidgets.tsx` — 1 101, `StemWidgets.tsx` — 999, `MusicSequencerEarEngine.tsx` — 1 265, `BallisticPhysicsEngine.tsx` — 974, `ColorPerspectiveStudioEngine.tsx` — 911, `NumberLineScalesEngine.tsx` — 661)

---

## 1. Діагноз проблем

1. **Мега-файли інлайн-віджетів `{{...}}` (`2 100` рядків на 2 файли):**
   - `src/components/widgets/HumanitiesAndSubjectWidgets.tsx` (**1 101 рядок**): поєднує 12 непов’язаних предметних SVG-компонентів (`TimelineSvg`, `VennSvg`, `TreeSvg`, `FlowChain`, `AlgorithmTraceTable`, `BinaryBitsWidget`, `CircuitSvg`, `CycleDiagramSvg`, `AtomShellSvg`, `MorphemeBuilder`, `MusicRhythmInlineWidget`, `ProtocolStepsCard`) і великий словник `HUMANITIES_AND_SUBJECT_WIDGETS`.
   - `src/components/widgets/StemWidgets.tsx` (**999 рядків**): тримає 14 математичних/фізичних SVG-компонентів (`CompareSvg`, `SplitSvg`, `RectGeoSvg`, `TapeSvg`, `FractionSvg`, `AngleSvg`, `AxisSvg`, `BalanceSvg`, `GridSvg`, `FormulaCard`, `VectorsSvg`, `MachineSvg`, `ScaleGaugeSvg`, `ClockFaceSvg`) + `STEM_WIDGETS`.
   - Будь-яка правка одного віджета (наприклад, `VennSvg` або `ClockFaceSvg`) змушує редагувати тисячорядковий файл.

2. **Топ-4 важкі предметні рушії (`3 811` рядків на 4 файли):**
   - `MusicSequencerEarEngine.tsx` (**1 265 рядків**): змішує типи/конфіги, музичну теорію (інтервали, акорди, ритм-сітку), Web Audio планування з `musicalSynth`, режим диктанту та SVG/кнопковий інтерфейс.
   - `BallisticPhysicsEngine.tsx` (**974 рядки**): балістичні рівняння, `<canvas>`-анімація польоту, вибухи/мішені, перевірка етапних модалей (`BallisticStageModal`) і панель повзунків в одному `.tsx`.
   - `ColorPerspectiveStudioEngine.tsx` (**911 рядків**): модель змішування пігментів (`PIGMENTS`, `resolveColorMix`, `TARGET_COLOR_NAMES`), інтерактивна перспектива та завдання.
   - `NumberLineScalesEngine.tsx` (**661 рядок**): розрахунок поділок шкал/осі, інтерактивне перетягування/кліки та рендер.
   -*(Супутній кандидат: `DragSorterProtocolEngine.tsx` — 538 рядків — за бажанням теж розбивається за тією самою схемою.)*

---

## 2. Цільова структура модулів

### 2.1. Тематичне групування віджетів `src/components/widgets/`
Публічні експорти `STEM_WIDGETS`, `HUMANITIES_AND_SUBJECT_WIDGETS` та `WIDGET_REGISTRY` зберігаються без змін через індексні файли:

- **Для `StemWidgets` (`src/components/widgets/stem/`):**
  - `ArithmeticComparisonWidgets.tsx` (~180 рядків): `CompareSvg`, `SplitSvg`, `TapeSvg`, `MachineSvg`.
  - `GeometryAndMeasureWidgets.tsx` (~260 рядків): `RectGeoSvg`, `AngleSvg`, `GridSvg`, `ClockFaceSvg`.
  - `FractionsAndAlgebraWidgets.tsx` (~220 рядків): `FractionSvg`, `AxisSvg`, `BalanceSvg`, `FormulaCard`.
  - `PhysicsScaleAndVectorWidgets.tsx` (~180 рядків): `VectorsSvg`, `ScaleGaugeSvg`.
  - `src/components/widgets/StemWidgets.tsx` (~90 рядків): чистий реєстр `STEM_WIDGETS` із перенесеними визначеннями.

- **Для `HumanitiesAndSubjectWidgets` (`src/components/widgets/humanities/`):**
  - `HistoryAndLogicWidgets.tsx` (~280 рядків): `TimelineSvg`, `VennCalloutBox`, `VennSvg`, `TreeSvg`, `FlowChain`, `DeepDiveCard`.
  - `InformaticsAndProtocolWidgets.tsx` (~210 рядків): `AlgorithmTraceTable`, `BinaryBitsWidget`, `ProtocolStepsCard`.
  - `ScienceAndMusicInlineWidgets.tsx` (~290 рядків): `CircuitSvg`, `CycleDiagramSvg`, `AtomShellSvg`, `MorphemeBuilder`, `MusicRhythmInlineWidget`.
  - `src/components/widgets/HumanitiesAndSubjectWidgets.tsx` (~110 рядків): реєстр `HUMANITIES_AND_SUBJECT_WIDGETS`.

### 2.2. Відокремлення чистої логіки/рендеру в важких рушіях `src/engines/*/`
Для кожного важкого рушія застосовуємо однаковий тришаровий патерн (за потреби — з оптимізацією `Safe Bounding Box` і `Dual-coding`):

1. **`src/engines/music-sequencer-ear/` (1 265 → 4 файли):**
   - `musicTheoryAndPresets.ts` (~200 рядків): типи, лади, інтервали, патерни ритму, `nextBeatType`.
   - `useSequencerPlayback.ts` (~240 рядків): таймер-планувальник кроків, інтеграція з `musicalSynth`, обробка зупинки при виході/бездіяльності.
   - `SequencerGridAndStaff.tsx` (~280 рядків): нотна/крокова сітка й індикатори тактів.
   - `MusicSequencerEarEngine.tsx` (~300 рядків): головний оркестратор вправ та перевірок.

2. **`src/engines/ballistic-physics/` (974 → 3 файли):**
   - `ballisticSimulation.ts` (~220 рядків): розрахунок траєкторії $(x(t), y(t))$, колізій із цілями, параметричне масштабування під `Safe Bounding Box`.
   - `ballisticCanvasRenderer.ts` (~240 рядків): малювання сітки, гармати, параболи, векторів швидкості й маркерів `drawDualCodedMarker`.
   - `BallisticPhysicsEngine.tsx` (~320 рядків): React-компонент, `ResizeObserver`, модальне питання `BallisticStageModal` і повзунки.

3. **`src/engines/color-perspective-studio/` (911 → 3 файли):**
   - `pigmentColorModel.ts` (~210 рядків): `PIGMENTS`, `resolveColorMix`, `TARGET_COLOR_NAMES`, математика контрасту.
   - `PerspectiveCanvasScene.tsx` (~260 рядків): інтерактивна сцена лінії горизонту, точок сходження та шарів.
   - `ColorPerspectiveStudioEngine.tsx` (~300 рядків): UI палітри й перевірка завдань.

4. **`src/engines/number-line-scales/` (661 → 2 файли):**
   - `scaleMathAndRenderer.ts` (~240 рядків): обчислення кроків шкали, `roundPrecision`, `<canvas>`/SVG малювання поділок і стрілок.
   - `NumberLineScalesEngine.tsx` (~300 рядків): інтерактив і перевірка.

---

## 3. Конкретний чекліст робіт

- [x] Рознести `StemWidgets.tsx` (1 000 → 12 рядків фасаду) на 4 тематичні файли в `src/components/widgets/stem/` (`ArithmeticComparisonWidgets.tsx` — 237, `FractionsAndAlgebraWidgets.tsx` — 274, `GeometryAndMeasureWidgets.tsx` — 285, `PhysicsScaleAndVectorWidgets.tsx` — 221) зі збереженням `STEM_WIDGETS`.
- [x] Рознести `HumanitiesAndSubjectWidgets.tsx` (1 102 → 14 рядків фасаду) на тематичні файли в `src/components/widgets/humanities/` (`HistoryAndLogicWidgets.tsx` — 157, `VennDiagramWidget.tsx` — 352, `InformaticsAndProtocolWidgets.tsx` — 168, `ScienceInlineWidgets.tsx` — 215, `LanguageAndArtsInlineWidgets.tsx` — 222) зі збереженням `HUMANITIES_AND_SUBJECT_WIDGETS`.
- [x] Винести чисту теорію, контрольний заголовок, сітку/стан і lookahead-планувальник із `MusicSequencerEarEngine.tsx` (1 266 → **287** рядків; `musicTheoryAndPresets.ts` — 259, `useSequencerPlayback.ts` — 269, `SequencerControlHeader.tsx` — 204, `SequencerGridAndStaff.tsx` — 355).
- [x] Винести фізику й `<canvas>`-малювання з `BallisticPhysicsEngine.tsx` (978 → **298** рядків; `ballisticSimulation.ts` — 213, `ballisticCanvasRenderer.ts` — 355, `BallisticStageModalOverlay.tsx` — 33).
- [x] Винести пігментну модель та сцени перспективи/світлотіні з `ColorPerspectiveStudioEngine.tsx` (912 → **291** рядок; `pigmentColorModel.ts` — 189, `PerspectiveCanvasScene.tsx` — 212).
- [x] Винести розрахунок шкал та SVG-шкали з `NumberLineScalesEngine.tsx` (662 → **234** рядки; `scaleMath.ts` — 60, `ScaleInstrumentSvg.tsx` — 207).
- [x] Пройти `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`) та `npm run audit:ui` (пройдено з 0 помилок; збережено `SafeCanvasStage`, `ResizeObserver` і `drawDualCodedMarker`).

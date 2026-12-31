# Етап 5: Уніфікація `keypadMode` і пригнічення системної клавіатури на всіх числових полях

## Мета
Гарантувати, що глобальне налаштування `keypadMode` (`auto` | `always_internal` | `system_only`) працює однаково та передбачувано в усьому застосунку, і що системна екранна клавіатура смартфона чи планшета ніколи не вистрибує там, де потрібно ввести число, дріб, дату, елемент матриці або коротку формулу.

## Проблеми, які усуваються
1. Сьогодні `inputMode="none"` і `readOnly` на сенсорних пристроях коректно реалізовані лише у `MathExpressionInput.tsx` та `ExternalCanvasGameHost.tsx`.
2. У низці активних модулів залишилися звичайні `<input type="text|number">` із системною клавіатурою:
   - `src/features/life-cartridges/resilience/ArenaChallengeCard.tsx` (читає `keypadMode`, але не блокує системну клавіатуру);
   - `src/engines/curriculum-1-12/ColumnArithmeticEngine.tsx` (кожна клітинка розряду);
   - `src/engines/curriculum-1-12/MatrixDeterminantLabEngine.tsx`;
   - `src/engines/curriculum-1-12/PolyhedronNet3DEngine.tsx`;
   - `src/engines/curriculum-1-12/LogicGatesTracerEngine.tsx`;
   - `src/engines/historical-atlas/HistoricalAtlasBcAdEngine.tsx`;
   - `src/components/ui/PrecisionRangeControl.tsx` (ручне введення точного значення);
   - `src/features/story-player/components/PracticalReflectionCard.tsx`;
   - `src/features/coop/table/CoopFamilyMissionPanel.tsx`;
   - `src/components/widgets/ReactiveStage2Widgets.tsx`;
   - `src/features/story-player/blocks/ClozeFillBlock.tsx` (режим `typing`/`hybrid`).

## Архітектурні зміни

### 1. Єдиний хук керування режимом клавіатури (`src/hooks/useKeypadBehavior.ts`)
Винести логіку визначення сенсорного екрана та обчислення `inputMode` / `readOnly` із `MathExpressionInput.tsx` в один спільний хук:
- Повертає `{ keypadMode, isTouchDevice, shouldUseInternalKeypad, suppressNativeKeyboard, inputMode, touchReadOnly, useSystemOverride, switchToSystemKeyboard, switchToInternalKeypad }`.
- Забезпечує стабільну реакцію на зміну `matchMedia('(pointer: coarse)')` і на миттєве перемикання `keypadMode` у `ComfortSettingsPanel`.
- Вмикає `inputMode="none"` і `readOnly` на сенсорних пристроях лише тоді, коли активна внутрішня панель і користувач не натиснув кнопку `Aa` (перемикання на системну клавіатуру).
- На десктопі завжди дозволяє вільне введення з фізичної клавіатури.

### 2. Легкий спільний компонент компактної цифрової панелі (`src/components/learning/SharedInlineKeypadDock.tsx`)
Для екранів із кількома числовими комірками (стовпчик, матриця, таблиця, кілька полів відповіді) замість того щоб монтувати клавіатуру під кожним `<input>`, створити одну **спільну компактну панель під робочою сіткою** (або поруч у `lg:`-лейауті), яка:
- підключається до поточного сфокусованого поля (`activeFieldId`);
- автоматично підсвічує активну комірку;
- для `ColumnArithmeticEngine` уміє **автоматично переносити фокус** на сусідній розряд після введення 1 цифри (справа наліво або за конфігурацією);
- має кнопку `Aa` (миттєвий перехід на системну клавіатуру), `⌫`, `C`, `✓` та `✕` (сховати);
- суворо використовує глобальні CSS-токени (0% хардкоду кольорів, `≥ 44×44px` зони дотику, WCAG 2.2 AA/AAA).

### 3. Послідовна міграція непокритих полів
- **Одиночні числові поля:** `ArenaChallengeCard`, `PracticalReflectionCard`, `CoopFamilyMissionPanel`, `ReactiveStage2Widgets` — перевести на `MathExpressionInput` або легкий профіль `CompactNumericField` на базі `useKeypadBehavior`.
- **Багатокоміркові рушії:** `ColumnArithmeticEngine`, `MatrixDeterminantLabEngine`, `PolyhedronNet3DEngine`, `LogicGatesTracerEngine`, `HistoricalAtlasBcAdEngine` — підключити `SharedInlineKeypadDock` із відповідним профілем (`int`, `signed`, `decimal`).
- **`PrecisionRangeControl.tsx`:** додати опційний проп `keypadMode` / підключення `useKeypadBehavior`, щоб при тапі на числове значення біля повзунка користувач міг використовувати кнопки `−/+`, повзунок або компактний нумпад без підстрибування екрана.
- **`ClozeFillBlock.tsx`:** визначити тип очікуваної відповіді у пропуску; для числових і формульних пропусків автоматично підключати `SharedInlineKeypadDock`, а для словесних — залишати системну клавіатуру (плюс кнопку швидких символів/наголосів з Етапу 6).

## Файли, які створюються або оновлюються
- `src/hooks/useKeypadBehavior.ts` (новий)
- `src/components/learning/SharedInlineKeypadDock.tsx` (новий)
- `src/components/learning/MathExpressionInput.tsx` (рефакторинг на `useKeypadBehavior`)
- `src/features/life-cartridges/resilience/ArenaChallengeCard.tsx`
- `src/engines/curriculum-1-12/ColumnArithmeticEngine.tsx`
- `src/engines/curriculum-1-12/MatrixDeterminantLabEngine.tsx`
- `src/engines/curriculum-1-12/PolyhedronNet3DEngine.tsx`
- `src/engines/curriculum-1-12/LogicGatesTracerEngine.tsx`
- `src/engines/historical-atlas/HistoricalAtlasBcAdEngine.tsx`
- `src/components/ui/PrecisionRangeControl.tsx`
- `src/features/story-player/components/PracticalReflectionCard.tsx`
- `src/features/coop/table/CoopFamilyMissionPanel.tsx`
- `src/components/widgets/ReactiveStage2Widgets.tsx`
- `src/features/story-player/blocks/ClozeFillBlock.tsx`

## Критерії завершення
- У режимі `always_internal` (та в `auto` на сенсорних екранах) жодне числове поле в плеєрі уроків, Арені Стресостійкості, Сo-op чи предметних рушіях не викликає системну клавіатуру без явного натискання `Aa`.
- У режимі `system_only` (для користувачів зі сторонніми асистивними клавіатурами чи TalkBack/VoiceOver) усі поля відкривають системну клавіатуру штатно.
- Сенсорний ввід у `ColumnArithmeticEngine` і `MatrixDeterminantLabEngine` працює без зрізання полотна і стрибків макета (`Zero CLS`).

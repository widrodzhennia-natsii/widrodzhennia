# Етап 1 (P0): Системна тема, м’яка фокус-палітра та опціональний перемикач для міні-блоків

**Майстер-план:** [`CHECKLIST.md`](./CHECKLIST.md)

## Мета
Усунути чужий зашитий синій/індиго колір у простому 4-варіантному блоці (`SandboxGameBridgeEngine`), підпорядкувати його активній системній темі за замовчуванням і зберегти **опціональний перемикач**, який м’яко підфарбовує блок (на основі змінних активної теми), коли учень хоче візуально змінити фокус сприйняття.

## Прив’язка до наявного коду
- `src/engines/sandbox-bridge/SandboxGameBridgeEngine.tsx` (рядки 219–278): зараз використовує жорсткі Tailwind-класи `bg-slate-900 text-slate-100 border-indigo-400`, `bg-slate-800 border-indigo-500/50`, `hover:bg-indigo-600` у режимі `paletteMode === 'native_game'`.
- `src/features/story-player/blocks/InteractiveSandboxBlock.tsx` (рядки 46–55, 110–125, 143): вже має локальний стан `paletteMode` та кнопку `paletteToggleButton`, але її видно лише коли `engineRole === 'sandbox_game'` (або є `externalGame`).
- `src/features/story-player/blocks/BossChallengeBlock.tsx` (рядки 51–60, 165–180, 244): для `ExternalCanvasGameHost` перемикач є, а для `EngineComp` передається жорстко `s.sandboxPalette === 'game_native' ? 'native_game' : 'combine_theme'` без кнопки перемикача.
- `src/engines/external-canvas/themeBridge.ts`: реалізує `readSystemThemeTokens` та `resolveEffectivePaletteMode`.
- `src/core/state/useSettingsStore.ts` / `src/core/state/comfort/comfortTypes.ts`: зберігають користувацькі налаштування комфорту та інтерфейсу.

## Покрокові завдання
1. **Замінити зашиті кольори у `SandboxGameBridgeEngine.tsx`:**
   - Повністю видалити `bg-slate-900`, `bg-slate-800`, `text-slate-100`, `border-indigo-400`, `border-indigo-500/50`, `hover:bg-indigo-600`.
   - Для `combine_theme` (за замовчуванням): стандартні системні токени (`--surface`, `--surface-alt`, `--border`, `--text`, `--hl-bg`, `--accent`).
   - Для `native_game` (фокус-підсвітка): обчислений через CSS `color-mix(in srgb, ...)` (або системні семантичні змінні з fallback) контрастний фокусний відтінок на базі поточної теми:
     - фон контейнера: легкий тонований зсув від `--surface-alt` із підмішуванням `--accent` (напр., `8–12%`),
     - рамка контейнера й карток: `--accent` / `--primary-dark` або `--border-hover`,
     - hover/активна кнопка варіанта: м’який фокусний відтінок `--hl-bg` із бордером `--accent`,
     - у монохромному (`isMono`) та висококонтрастному режимах — чітке подвійне кодування (пунктирна/подвійна рамка + іконка фокуса), без кольорового шуму.
2. **Додати глобальну опцію поведінки фокус-палітри у налаштуваннях:**
   - Поле в `UiSettingsData` або `ComfortPersistedState`: `sandboxFocusTintPolicy: 'system_only' | 'user_toggle' | 'focus_tint_default'` (за замовчуванням `'user_toggle'`, початковий стан блоку — системна тема `'combine_theme'`).
   - Якщо вибрано `'system_only'`, навіть блоки з `sandboxPalette: 'game_native'` у YAML лишаються в системній палітрі (користувач може перемкнути лише вручну, якщо політика це дозволяє).
3. **Уніфікувати перемикач у `InteractiveSandboxBlock.tsx` та `BossChallengeBlock.tsx`:**
   - Дати зрозумілу назву станам перемикача: `🎨 Системна тема` ↔ `🎯 Фокус-підсвітка` (для вбудованих рушіїв) і зберегти `🎨 Палітра комбайна` ↔ `🎮 Палітра гри` (для зовнішніх Canvas-ігор).
   - Додати кнопку перемикача в `BossChallengeBlock.tsx` також для гілки `EngineComp` (коли рушій підтримує `paletteMode`, насамперед `sandbox-game-bridge` або `engineRole === 'sandbox_game'`).
   - За бажанням користувача синхронізувати вибір перемикача з локальною преференцією блоку/сесії, щоб не перемикати на кожному подібному слайді вручну.
4. **Оновити контракт `EngineCapabilityMeta` (`src/core/contracts/engine.contract.ts`):**
   - Додати опціональний прапорець `supportsFocusPaletteToggle?: boolean`, щоб блок точно знав, які вбудовані рушії підтримують перемикач фокус-підфарбування.

## Обмеження та сумісність
- Не ламати світлу, темну, комфортну, монохромну (E-Ink) та висококонтрастну теми — усі кольори мають читатися контрастно (WCAG AA).
- Зовнішні Canvas-ігри (`ExternalCanvasGameHost`) і далі отримують стандартні `combine_theme` / `native_game` через `COMBINE_THEME`.

## Тести
- Розширити `src/engines/__tests__/combineV3Stage2.test.ts`: перевірити відсутність класів `slate-*` / `indigo-*` у `SandboxGameBridgeEngine` та наявність `data-palette-mode` з тематичними змінними.
- Перевірити рендер перемикача в `InteractiveSandboxBlock` і `BossChallengeBlock`.

## Критерій приймання
- Простий 4-варіантний блок за замовчуванням повністю відповідає обраній темі застосунку.
- При ввімкненні перемикача блок змінює візуальний фокус м’яким тематичним відтінком, не виглядаючи чужим темно-синім прямокутником.

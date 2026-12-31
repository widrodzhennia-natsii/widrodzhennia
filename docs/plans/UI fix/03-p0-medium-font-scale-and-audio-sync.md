# Етап 3: Єдина шкала масштабу шрифту та глобальна синхронізація аудіо

- **Пріоритет:** `P0` (Критично)
- **Складність:** `Середня`
- **Залежності:** Бажано після Етапу 1–2 (не блокується, але торкається загальних сторів і меню)
- **Джерело в аудиті (`bible.md`):** пункт `P0-3`.

---

## 1. Мета та UX-обґрунтування

Усунути конфлікт конкуруючих налаштувань (порушення евристики Нільсена #4 «Узгодженість та стандарти»):
1. Наразі в додатку існують **два незалежні регулятори розміру тексту**: `baseFontScale` (`0.95 | 1 | 1.1 | 1.2` у `useSettingsStore` / `HeaderSettingsMenu`) і `fontScale` (`1 | 1.15 | 1.3 | 1.5` у `useComfortStore` / `ComfortSettingsPanel`). У `comfort.css:17–35` правило `--base-font-scale` діє лише при `data-font-scale='1'`, тому після вибору `1.15×+` кнопки масштабу в ⚙️ мовчки перестають працювати.
2. Пов’язані аудіоналаштування (`isMuted` через `useAudioEngine`, `applyGlobalAudioMute`, `soundEngine.getIsMuted()`, `typingAudioEnabled`) розділені між трьома панелями з різною поведінкою.

Необхідно створити **єдине джерело істини** для масштабу тексту та **єдиний реактивний стан звуку**, щоб будь-яка зміна миттєво синхронізувалася в усіх меню.

---

## 2. Цільові файли

- `src/core/state/useComfortStore.ts`
- `src/core/state/comfort/comfortTypes.ts`
- `src/core/state/comfort/comfortDomBridge.ts`
- `src/core/state/useSettingsStore.ts`
- `src/styles/comfort.css`
- `src/hooks/useAudioEngine.ts`
- `src/components/layout/HeaderSettingsMenu.tsx`
- `src/components/comfort/ComfortSettingsPanel.tsx`
- `src/features/notebook/GlobalNotebookDrawer.tsx`

---

## 3. Покроковий план робіт

### Крок 3.1. Об’єднання `baseFontScale` і `fontScale` в єдину шкалу
1. **Визначення єдиного джерела істини (`useComfortStore`):**
   - Розширити допустиму шкалу `FontScale` у `comfortTypes.ts` (наприклад: `0.95 | 1 | 1.1 | 1.15 | 1.2 | 1.3 | 1.5` або чисті пресети `0.95 | 1 | 1.15 | 1.3 | 1.5`).
   - Оптимальний UX-компроміс без втрати можливостей: зробити єдину шкалу **`0.95 | 1 | 1.15 | 1.3 | 1.5`** (5 чітких кроків: `95%`, `100%`, `115%`, `130%`, `150%`), прибравши дубльовану пару `1.1 / 1.2` vs `1.15 / 1.3`.
   - **Міграція збережених даних (без втрати налаштувань користувачів):**
     - При ініціалізації `useComfortStore`: якщо у `localStorage` (`STORAGE_KEYS.UI_SETTINGS`) є `baseFontScale !== 1`, а `comfort.fontScale === 1`, одноразово змапити `0.95 → 0.95`, `1.1 → 1.15`, `1.2 → 1.15` (або підтримувати числове `clamp` у CSS).
   - Зберегти backward-compatible getter/setter або видалити `baseFontScale` із `useSettingsStore.ts` (переконавшись у бекапах/тестах, що відсутність чи наявність старого поля `baseFontScale` в JSON не ламає імпорт профілю).
2. **Оновлення CSS (`src/styles/comfort.css:16–35`):**
   - Замінити фрагментовані селектори `html[data-font-scale='1'] ...` на єдиний чистий механізм:
     - Встановлювати `document.documentElement.style.setProperty('--font-scale-factor', String(state.fontScale))` (і лишити `data-font-scale` для точкового підтягування мікротекстів `html[data-font-scale]:not([data-font-scale='1'])`).
     - На `html` задати `font-size: calc(16px * var(--font-scale-factor, 1));` (або для великих масштабів `1.3` / `1.5` безпечний `clamp`, як було в `comfort.css`, прив’язаний до того ж `data-font-scale`).
     - Прибрати залежність від `--base-font-scale` в `tokens-base.css` та `comfort.css`.
3. **Узгодження UI у двох меню:**
   - У `HeaderSettingsMenu.tsx:375–394` замінити `baseFontScale` на `fontScale` / `setFontScale` із `useComfortStore` і виводити ті самі кроки (`95%`, `100%`, `115%`, `130%`, `150%` або швидкі `100% / 115% / 130% / 150%` із підказкою).
   - У `ComfortSettingsPanel.tsx:208–224` відображати ті самі значення (наприклад: `95% · 1× · 1.15× · 1.3× · 1.5×`).
   - Тепер натискання масштабу в ⚙️ і в Комфорті змінює один і той самий стан і синхронно підсвічує активну кнопку всюди.

### Крок 3.2. Глобальна синхронізація аудіоконтролів
1. **Єдина точка керування mute (`useAudioEngine.ts` + `comfortDomBridge.ts`):**
   - У `useAudioEngine.ts:31–38` функція `toggleMute` має викликати `applyGlobalAudioMute(nextMuted)` (а не дублювати ручні виклики `soundEngine.setMuted`, `speechAudio.setMuted`, `musicalSynth.setMuted` без події `nush_audio_mute_sync`!). Зараз `Header` через `useAudioEngine.toggleMute()` **не диспатчить** `nush_audio_mute_sync`, через що відкритий чи кешований стан у `ComfortSettingsPanel` може розходитися.
   - Ідеально: винести `isGlobalMuted` (та за бажанням `isAmbientPlaying`) у Zustand-стор або спільну синхронізовану підписку в `useAudioEngine` + `ComfortSettingsPanel` через єдиний метод `setGlobalAudioMuted(muted: boolean)`.
2. **Узгодження контролів у панелях:**
   - Перевірити підписи кнопок:
     - У `HeaderSettingsMenu.tsx`: «🎵 Фонова музика» + «🔔 Загальний звук» (замість плутанини «Ефекти: Увімк» vs «Загальний звук: Увімкнено» в `ComfortSettingsPanel.tsx:359`, бо `applyGlobalAudioMute` насправді вимикає і ефекти, і синтез мовлення, і музичний синтезатор).
   - Залишити кнопку «⌨️ Озвучення набору» лише в основних налаштуваннях (`HeaderSettingsMenu` та `ComfortSettingsPanel`), прибравши дублюючу кнопку із шапки `GlobalNotebookDrawer.tsx:244–256` (де достатньо лише заголовка та кнопки `✕`, а набір налаштовується глобально — детальніше в Етапі 5, але тут синхронізуємо сам стан).

---

## 4. Критерії приймання (DoD)

- [ ] Існує єдиний стан масштабу шрифту; при зміні масштабу в `ComfortSettingsPanel` на `1.3×` чи `1.5×` у `HeaderSettingsMenu` одразу активна відповідна кнопка, і зменшення назад до `100%` чи `95%` працює безвідмовно.
- [ ] Користувачі, які раніше зберегли `baseFontScale` (`1.1` / `1.2` / `0.95`), зберігають очікуваний збільшений/зменшений масштаб після оновлення.
- [ ] Перемикання звуку з `Header`, `HeaderSettingsMenu`, `ComfortSettingsPanel` або через `activateComfortMode()` миттєво синхронізує всі відкриті індикатори mute без розбіжностей.
- [ ] На всіх 5 кроках масштабу (включно з `1.5×`) жодна панель і картка не дає горизонтального скролу.

---

## 5. План верифікації

1. Написати або оновити unit-тести в `src/core/state/__tests__/`:
   - міграція legacy `baseFontScale` у `fontScale`;
   - двостороння синхронізація `useAudioEngine.toggleMute()` ↔ `applyGlobalAudioMute()`.
2. Виконати `npm run lint`, `npm run test`, `npm run audit:ui`, `npm run build`.
3. Ручна перевірка в браузері:
   - У `ComfortSettingsPanel` виставити `1.5×` → відкрити `HeaderSettingsMenu` → переключити на `100%` або `95%` → перевірити, що `html` змінив розмір шрифту.
   - Увімкнути «Особливий комфорт» (який глушить звук) → відкрити налаштування → переконатися, що стан звуку скрізь відображається як вимкнений.

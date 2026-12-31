# Етап 2: Доступність порталів і клавіатурне керування фокусом (`OfflineGlossaryModal`, `GlobalNotebookDrawer`)

- **Пріоритет:** `P0` (Критично)
- **Складність:** `Низька`
- **Залежності:** Немає (незалежний етап, паралельно або одразу після Етапу 1)
- **Джерело в аудиті (`bible.md`):** пункт `P0-5`.

---

## 1. Мета та UX-обґрунтування

Забезпечити повну відповідність стандарту **WCAG 2.2 (SC 2.1.2 No Keyboard Trap, SC 2.4.3 Focus Order)** для модальних вікон і глобальних шухляд, які наразі використовують власні `createPortal` або `<aside>` в обхід загального менеджера фокусу та стека діалогів:
1. Перевести `OfflineGlossaryModal` на базовий `<Modal>`, щоб отримати автоматичне інертування фону (`acquireRootInert()`), циклічний `Tab`-треп (`trapTabKey`), стек `Escape` (`modalStackManager`) та повернення фокусу на кнопку виклику.
2. Додати в `GlobalNotebookDrawer` очікуване закриття по `Escape`, переведення фокусу при відкритті та повернення фокусу при згортанні (без блокування взаємодії з фоновим уроком, оскільки записник — це допоміжна робоча панель поруч із завданням).

---

## 2. Цільові файли

- `src/features/glossary/OfflineGlossaryModal.tsx`
- `src/features/notebook/GlobalNotebookDrawer.tsx`
- `src/components/ui/Modal.tsx` (перевірити API, за потреби додати опційний `subtitle` або слот підзаголовка, без ламання існуючих модал)
- `src/styles/variables/themes-contrast-cvd.css` / `themes-specialty.css` (переконатися, що портали монохрому охоплюють стандартний `<Modal>`)

---

## 3. Покроковий план робіт

### Крок 2.1. Міграція `OfflineGlossaryModal` на стандартний `<Modal>`
1. У `src/features/glossary/OfflineGlossaryModal.tsx`:
   - Видалити прямий `createPortal` (рядки 2, 246–253, 676) та ручний `window.addEventListener('keydown', onEsc)` (рядки 157–164).
   - Імпортувати `Modal` з `../../components/ui/Modal`.
   - Загорнути вміст у:
     ```tsx
     <Modal
       isOpen={isOpen}
       onClose={onClose}
       title="📚 Офлайн-довідник і Фейнман / SRS"
       maxWidthClass="max-w-2xl"
     >
     ```
   - Підзаголовок «Працює 100% без інтернету · Локальний індекс IndexedDB» зберегти компактним рядком одразу у верхній частині тіла модалки (або статус-підписом поруч із вкладками), щоб не змінювати контракт `<Modal>`.
   - Зберегти гнучку прокручувану область (`flex-1 min-h-0 overflow-y-auto` для списку результатів / FSRS-черги) усередині контейнера `<Modal>`, щоб шапка та вкладки довідника лишалися зафіксованими, або щоб прокручувався контент коректно всередині `.modal-content`.
   - Для поля пошуку `<input type="search">` зберегти `ref` і м’який перехід фокусу при відкритті вкладки `'dictionary'` через `requestAnimationFrame` (після фокусу самого `<Modal>` на `panelRef`).
2. Перевірити роботу відкриття `MicroFeedModal` зсередини довідника (кнопка «⚡ Повторити в стрічці» викликає `onClose()` перед відкриттям стрічки — стек `modalStackManager` та `acquireRootInert()` має чисто звільнити попередній лок перед наступним).

### Крок 2.2. Клавіатурна навігація та фокус-менеджмент у `GlobalNotebookDrawer`
1. У `src/features/notebook/GlobalNotebookDrawer.tsx`:
   - Додати `drawerRef = useRef<HTMLElement | null>(null)` і `previousFocusRef = useRef<HTMLElement | null>(null)`.
   - Додати `role="region"` (або `role="dialog" aria-modal="false"` з `aria-label="Глобальний записничок учня"` — саме `aria-modal="false"` відповідає неблокуючій бічній шухляді).
   - При `isOpen === true`:
     - Запам’ятати `previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null`.
     - Перевести фокус усередину шухляди (на першу інтерактивну ціль або на `drawerRef` із `tabIndex={-1}` через `requestAnimationFrame`).
     - Додати слухач `keydown` на `window`: при `e.key === 'Escape'` **за умови, що немає відкритого верхнього `<Modal>`** (перевірити через `hasOpenModals()` із `modalStackManager` або перевіряти `e.defaultPrevented`, щоб при відкритті «Журнал розв’язаних вправ» спочатку закривався верхній модал, а не записничок!), викликати `clearVoiceObjectUrl(); setOpen(false);`.
   - При закритті (`isOpen` стає `false` або при кліку `✕`): повернути фокус на `previousFocusRef.current`, якщо елемент досі в DOM (`document.contains(prev)`).
2. Якщо в `src/core/utils/modalStackManager.ts` ще немає експортованого хелпера `hasActiveModal()` / `getModalStackSize()`, додати його — це чистіше, ніж покладатися лише на `e.defaultPrevented`.

---

## 4. Критерії приймання (DoD)

- [ ] Коли `OfflineGlossaryModal` відкрито, `Tab` / `Shift+Tab` циклічно рухається **лише всередині** довідника, `#root` має атрибут `inert`, `Escape` закриває довідник і повертає фокус на кнопку `📚 Довідник` у шапці.
- [ ] Коли відкрито `GlobalNotebookDrawer` і натиснуто `Escape`, записник згортається (якщо поверх нього не відкрито жодного `<Modal>`), а фокус повертається на тригер.
- [ ] Якщо з `GlobalNotebookDrawer` відкрито `SolutionLogModal`, перше натискання `Escape` закриває лише `SolutionLogModal`, а не обидва вікна.
- [ ] Візуально довідник не втрачає монохромний фільтр у темах `mono-light` / `mono-dark` та коректно скролиться на вузьких екранах без горизонтального переповнення.

---

## 5. План верифікації

1. `npm run lint`, `npm run audit:ui`, `npm run test`, `npm run build`.
2. Клавіатурний тест (без миші):
   - У `Header` через `Tab` відкрити `📚 Довідник` → пройти `Tab` по всіх контролах до останнього і далі (фокус не виходить на сторінку) → `Escape` → фокус повернувся на `📚 Довідник`.
   - Відкрити `📓 Записник` → перевірити, що `Escape` згортає його і повертає фокус → перевірити сценарій відкриття `📜 Журнал розв’язаних вправ` із вкладки «Архів» і подвійного `Escape`.

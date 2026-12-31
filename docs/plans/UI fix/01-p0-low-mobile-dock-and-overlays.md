# Етап 1: Мобільний `BottomDock`, динамічний `sticky`-орієнтир і розведення шарів оверлеїв

- **Пріоритет:** `P0` (Критично)
- **Складність:** `Низька`
- **Залежності:** Немає (базовий етап, безпечно виконується першим)
- **Джерело в аудиті (`bible.md`):** пункти `P0-1`, `P0-2`, `P0-4`.

---

## 1. Мета та UX-обґрунтування

Усунути три критичні фізичні дефекти відображення та досяжності елементів на екранах `<768px` та при роботі з плаваючими панелями:
1. Підключити вже реалізовану мобільну панель великого пальця (`BottomDock`), щоб учень керував кроками уроку в природній зоні великого пальця (закон Фіттса).
2. Припинити заїжджання закріпленого орієнтира завдання (`.mobile-micro-anchor`) під `.sticky-top-chrome` при прокрутці.
3. Повністю розвести фіксовані шари `FeedbackHost` (тости), `GlobalNotebookDrawer`, `OfflineIndicator` і `.bottom-dock`, щоб сповіщення не перекривали кнопки збереження у записнику.

---

## 2. Цільові файли

- `src/components/layout/AppShell.tsx`
- `src/styles/layout.css`
- `src/styles/responsive.css`
- `src/styles/components/story-player.css`
- `src/components/ui/FeedbackHost.tsx`
- `src/components/pwa/OfflineIndicator.tsx`
- `src/features/notebook/GlobalNotebookDrawer.tsx`

---

## 3. Покроковий план робіт

### Крок 1.1. Монтування `BottomDock` та адаптивний нижній відступ контенту
1. У `src/components/layout/AppShell.tsx`:
   - Імпортувати `BottomDock` із `./BottomDock`.
   - Змонтувати `<BottomDock activeView={activeView} onBackView={onOpenSelector} onOpenProfile={onOpenProfile} />` перед `<OfflineIndicator />`.
   - Звернути увагу: `BottomDock` сам повертає `null`, коли `activeView !== 'game'` або активна екранна клавіатура (`isKeyboardActive`).
   - Прокинути на `<main>` або `.app-shell` модифікатор (наприклад, `app-shell--has-bottom-dock` коли `activeView === 'game'`), або додати правило в `responsive.css` для `@media (max-width: 767px)`:
     - `.main-container--game-mobile { padding-bottom: calc(68px + env(safe-area-inset-bottom)); }` (щоб нижній док не перекривав фінальну кнопку відповіді чи «Далі» внизу сторінки).
2. У `src/components/layout/BottomDock.tsx`:
   - Перевірити мінімальну сенсорну висоту кнопок `.bottom-dock-btn`: у `src/styles/comfort.css:154` на `(pointer: coarse), (max-width: 640px)` вона вже `44px`; переконатися, що в діапазоні `641px–767px` (планшет/широкий телефон, де `.bottom-dock` ще видимий до `min-width: 768px`) висота також комфортна (`min-height: 40px` у `story-player.css:210` або `44px`).

### Крок 1.2. Динамічна висота `.sticky-top-chrome` та фіксація `.mobile-micro-anchor`
1. У `src/components/layout/AppShell.tsx`:
   - Додати `chromeRef = useRef<HTMLDivElement | null>(null)` на контейнер `<div ref={chromeRef} className="sticky-top-chrome">`.
   - У `useEffect` підписатися через `ResizeObserver` (із fallback на `window.resize`) на `chromeRef.current` та оновлювати CSS-змінну `document.documentElement.style.setProperty('--sticky-chrome-h', `${Math.ceil(height)}px`)`. При розмонтуванні скидати або очищати спостерігач.
2. У `src/styles/components/story-player.css`:
   - Оновити `.mobile-micro-anchor` (рядки 275–291):
     - Замінити жорстке `top: 44px;` на `top: calc(var(--sticky-chrome-h, 118px) + 4px);`.
     - Підняти `z-index` із `25` до `35` (нижче `.sticky-top-chrome` `z-index: 40`, але вище звичайних карток, або тримати точно на `top: calc(var(--sticky-chrome-h, 118px) + 4px)`, щоб блок зупинявся рівно **під** нижньою межею шапки+прогресу без перекриття).
   - У `@media (max-width: 640px)` переконатися, що при скролі текст `.mobile-micro-anchor` не обрізається різко без `text-overflow` або має достатню висоту (`max-height: 84px`).

### Крок 1.3. Розведення фіксованих кутових шарів (`FeedbackHost`, `OfflineIndicator`, `GlobalNotebookDrawer`)
1. **Тости (`src/components/ui/FeedbackHost.tsx:40`):**
   - Перенести стек сповіщень із нижнього правого кута (`bottom-2 right-2 sm:bottom-4 sm:right-4`) у верхню праву частину нижче шапки:
     `fixed top-14 sm:top-16 right-2 sm:right-4 z-[200] flex flex-col gap-2 max-w-sm w-[calc(100%-16px)] sm:w-[calc(100%-2rem)] pointer-events-none`.
   - При активному режимі уроку на `<640px` можна врахувати `top: calc(var(--sticky-chrome-h, 56px) + 8px)` через inline-стиль, щоб тост не закривав `ProgressBar` або рядок ресурсів.
2. **Індикатор офлайну (`src/components/pwa/OfflineIndicator.tsx:26`):**
   - Замінити `fixed bottom-16 md:bottom-4 left-4 z-40` на позицію, яка гарантовано не перетинається з `.bottom-dock` (який займає `left: 6px; right: 6px; bottom: 6px; min-height: ~48–56px`) та не перекриває ліві кнопки:
     - На `<768px` (коли в `game` може бути `BottomDock`): `bottom-[calc(64px+env(safe-area-inset-bottom))] left-2 right-2 sm:right-auto sm:left-4 md:bottom-4`.
     - Зберегти `z-30` (нижче `.sticky-top-chrome` `z-40` і нижче `GlobalNotebookDrawer` `z-[65]`).
3. **Записничок (`src/features/notebook/GlobalNotebookDrawer.tsx:226`):**
   - Узгодити мобільний нижній відступ `bottom-[calc(64px+env(safe-area-inset-bottom))] md:bottom-4` (при `activeView === 'game'` на `<768px` або завжди на `<768px`), щоб шухляда відкривалася чисто над `BottomDock`.

---

## 4. Критерії приймання (DoD)

- [ ] На ширині екрана `<768px` у режимі уроку (`game`) внизу видно `BottomDock`; при фокусі в `<input>` / `<textarea>` він автоматично ховається.
- [ ] Остання кнопка вправи на сторінці не перекривається `BottomDock` при докручуванні до самого низу.
- [ ] При прокручуванні завдання на `375px` `.mobile-micro-anchor` зупиняється рівно під `.sticky-top-chrome` і не заїжджає під `Header` чи `ProgressBar`.
- [ ] Відкритий `GlobalNotebookDrawer` більше не перекривається тостом «Запис збережено…» — тост з’являється зверху праворуч нижче шапки.
- [ ] `OfflineIndicator` не перетинається з `BottomDock` та шухлядою записника.

---

## 5. План верифікації

1. Статичні перевірки: `npm run lint`, `npm run audit:ui`, `npm run build`.
2. Візуальна/DOM-перевірка у браузері на в’юпортах `360×800`, `768×1024`, `1280×800`:
   - Увійти в будь-який урок (`game`), прокрутити інтерактивний крок: перевірити позицію `.mobile-micro-anchor` і наявність `BottomDock`.
   - Відкрити `GlobalNotebookDrawer`, зберегти нотатку: переконатися, що тост зверху не перекриває кнопку чи список.
   - У DevTools перемкнути Network → Offline: перевірити позицію `OfflineIndicator` у режимі уроку на мобільному та десктопі.

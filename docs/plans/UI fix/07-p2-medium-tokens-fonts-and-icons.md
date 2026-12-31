# Етап 7: Уніфікація дизайн-токенів, шрифтових стеків та SVG-іконографіки

- **Пріоритет:** `P2` (Середній)
- **Складність:** `Середня`
- **Залежності:** Бажано виконувати після етапів `P0` і `P1`, коли структура меню, панелей і кнопок вже стабілізована (унікає подвійної заміни емодзі/токенів у компонентах, які переструктуруються в Етапах 5 і 6)
- **Джерело в аудиті (`bible.md`):** розділи `5.1`, `5.2`, `5.3`, таблиця дорожньої карти (P2 Середня).

---

## 1. Мета та UX-обґрунтування

Забезпечити 100% візуальну цілісність усіх 12 тем (включно з `mono-light`, `mono-dark`, `contrast-light`, `contrast-dark` та Windows `forced-colors: active`), прибрати «фантомні» непідключені шрифти з CSS-токенів та розпочати керований перехід від різностильових системних емодзі до єдиної векторної іконографіки `lucide-react`:
1. Замінити єдиний знайдений жорсткий Tailwind-колір (`text-red-600` у `SimulatorLabView.tsx:221`) на семантичний токен помилки `var(--err-text)` (та перевірити весь `src/` на наявність хардкодних палітрових класів).
2. Узгодити `--font-family-body` та `--font-family-mono` між `tokens-base.css`, `comfort.css`, `main.tsx` і `loadEasyReadingFont.ts`, щоб оголошені шрифти реально збігалися з підключеними `@fontsource/*` пакетами.
3. Систематизувати роботу з канонічними токенами (`--bg`, `--surface`, `--text`, `--accent`, `--ok-*`, `--warn-*`, `--err-*`, `--hl-*`) замість legacy-аліасів `--color-*`.
4. Поетапно замінити ключові навігаційні та інтерфейсні емодзі на іконки `lucide-react` (`currentColor`), які автоматично успадковують контраст, монохромні режими та CVD-палітри.

---

## 2. Цільові файли

- `src/features/simulator-lab/SimulatorLabView.tsx`
- `src/styles/variables/tokens-base.css`
- `src/styles/comfort.css`
- `src/styles/loadEasyReadingFont.ts` / `src/main.tsx` (перевірка та узгодження підключення шрифтів)
- Ключові chrome-компоненти для першої хвилі SVG-іконок (`lucide-react` вже встановлено в `package.json`):
  - `src/components/layout/Header.tsx`
  - `src/components/layout/BottomDock.tsx`
  - `src/components/layout/DensityToolbar.tsx`
  - `src/features/author-studio/components/AuthorTopBar.tsx`
  - `src/components/layout/QuickToolsStrip.tsx` / `src/components/layout/quickToolsRegistry.ts`

---

## 3. Покроковий план робіт

### Крок 7.1. Заміна хардкодного кольору в `SimulatorLabView` та аудит палітри
1. У `src/features/simulator-lab/SimulatorLabView.tsx:221`:
   - Замінити `<p className="text-xs text-red-600 font-bold">` на `<p className="text-xs text-[var(--err-text)] font-bold">` або стилізовану картку `.status-panel--danger` (`bg-[var(--err-bg)] border-[var(--err-border)] text-[var(--err-text)]`).
2. Виконати повторний пошук у `src/` регулярним виразом `\b(text|bg|border)-(red|green|blue|amber|yellow|gray|slate|zinc)-[0-9]{2,3}\b` та перевірити відсутність не-токенових Tailwind-кольорів у CSS/TSX.

### Крок 7.2. Уніфікація шрифтових токенів (`tokens-base.css` ↔ `comfort.css`)
1. Проблема в поточній базі:
   - `src/styles/variables/tokens-base.css:8–9` оголошує `--font-family-body: 'Plus Jakarta Sans', ...` і `--font-family-mono: 'IBM Plex Mono', monospace`, хоча ні `Plus Jakarta Sans`, ні `IBM Plex Mono` не підключені в `package.json` або `index.html`.
   - Натомість `src/main.tsx` реально імпортує `@fontsource/noto-sans` (`400/600/700/800`), `loadEasyReadingFont.ts` підвантажує `@fontsource/andika`, а `src/styles/comfort.css:7–9` перевизначає `--font-family-base: 'e-Ukraine', 'Noto Sans', ...` і `--font-family-body: var(--font-family-base)`.
2. Уніфікація:
   - У `src/styles/variables/tokens-base.css:8–9` узгодити первинні токени з реально наявними шрифтами:
     - `--font-family-body: 'Noto Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;` (або `'e-Ukraine', 'Noto Sans', ...`, лише якщо локальні woff2-файли `e-Ukraine` реально присутні в `public/` чи `src/assets/` — інакше не залишати мертвого імені шрифту).
     - `--font-family-mono: ui-monospace, 'SFMono-Regular', Menlo, Monaco, Consolas, 'Liberation Mono', monospace;` (або підключити `@fontsource/jetbrains-mono` окремим рішенням, якщо потрібне єдине кириличне моноширинне накреслення).
   - Залишити в `comfort.css:7–9` лише перемикання `--font-family-body` між базовим (`--font-family-base`) та `--font-family-easy` (`'Andika', 'Noto Sans', ...`), без суперечливих значень із `tokens-base.css`.

### Крок 7.3. Депрекація legacy `--color-*` аліасів (безпечний план міграції)
1. У `src/styles/variables/tokens-base.css:31–100` зараз визначено ~68 змінних `--color-*`, які дублюють канонічні короткі токени (`--bg`, `--surface`, `--text`, `--accent`, `--ok-*`, `--warn-*`, `--err-*`, `--hl-*`).
2. **Не видаляти аліаси одразу**, оскільки десятки файлів усе ще посилаються на `var(--color-*)`. Замість цього:
   - Додати коментар-позначку `@deprecated` у `tokens-base.css` та зафіксувати правило: всі нові та рефакторені компоненти (включно з правками Етапів 1–7) використовують виключно канонічні короткі токени (`--surface`, `--text`, `--text-muted`, `--border`, `--accent`, `--ok-text`, `--warn-text`, `--err-text`, `--hl-text`).
   - Опціонально додати перевірку або окремий скрипт/крок міграції для поступового масового переведення `var(--color-*)` → канонічні токени у базових компонентах (`ClassDoorsHall`, `BookshelfView`, `ClassicTopicListView`, `ProgressBar`).

### Крок 7.4. Перша хвиля заміни ключових UI-емодзі на `lucide-react`
1. Проблема системних емодзі (`⚙️`, `📚`, `⚡`, `📓`, `🔒`, `📥`): у темах `mono-light`, `mono-dark`, `contrast-dark` та в режимі ОС Windows High Contrast (`forced-colors: active`) кольорові emoji не підпорядковуються `color: currentColor`, виглядають строкато на тлі монохромної палітри та рендеряться по-різному на Linux/macOS/Windows/Android.
2. Створити легкий утилітний маппінг або замінити на прямі імпорти `lucide-react` (`size={16}`, `strokeWidth={2}`, `aria-hidden="true"`, `className="shrink-0"`) у ключових елементах інтерфейсної навігації (хром-панелі):
   - **`Header.tsx`**: логотип (`Landmark` / `GraduationCap`), Довідник (`BookOpen`), Записник (`NotebookPen`), Музична майстерня (`Music`), Мікрострічка (`Zap`), Профіль (`User`), Налаштування (`Settings`), Назад (`ArrowLeft`).
   - **`BottomDock.tsx`**: Назад (`ArrowLeft`), Інструменти / Подача уроку (`SlidersHorizontal`), Озвучення (`Volume2` / `VolumeX`), Контекст (`BookText`), Наступний крок (`ArrowRight`).
   - **`DensityToolbar.tsx` & `ProgressBar.tsx`**: Слайди (`GalleryHorizontalEnd` / `Layers`), Каскад (`ListTree`), Конспект (`FileText`), Згорнути/Меню етапів (`List`).
   - **`AuthorTopBar.tsx` & `QuickToolsStrip.tsx`**: Редактор (`FileEdit`), Довідник (`BookOpen`), Імпорт (`Upload`), Експорт (`Download` / `FileDown` / `Archive`), Захист (`ShieldCheck`), Заблокувати (`Lock`), Симулятори (`FlaskConical`), Щоденник (`CalendarDays`).
3. **Що залишати емодзі або ілюстраціями (без примусової заміни на цьому етапі):** сюжетні репліки персонажів, нагороди-ресурси в ігровому сторітелінгу (`🪵`, `🪨`, `⚡`), тематичні картки симуляторів/контенту там, де емодзі є частиною навчального тексту чи авторського YAML.
4. Перевірити у монохромних темах (`mono-light`, `mono-dark`), що всі нові іконки `lucide-react` автоматично стають висококонтрастними чорними/білими завдяки `currentColor`.

---

## 4. Критерії приймання (DoD)

- [ ] В усьому `src/` відсутні хардкодні Tailwind палітрові класи на кшталт `text-red-600` (замінено на `var(--err-text)` або системні токени).
- [ ] `tokens-base.css` та `comfort.css` не містять суперечливих чи непідключених шрифтів (`Plus Jakarta Sans` / `IBM Plex Mono`) — стек узгоджений з реальними шрифтами платформи.
- [ ] Усі ключові елементи навігації (`Header`, `BottomDock`, `DensityToolbar`, `AuthorTopBar`, `QuickToolsStrip`) використовують векторні SVG-іконки `lucide-react` із `currentColor` та `aria-hidden="true"`.
- [ ] В усіх 12 темах (особливо `mono-light`, `mono-dark`, `contrast-light`, `contrast-dark`) та за `prefers-contrast: more` іконки зберігають чистий контраст ≥ 4.5:1 / 3:1 для графіки.

---

## 5. План верифікації

1. Запустити `npm run lint`, `npm run audit:ui`, `npm run test`, `npm run build`.
2. Виконати grep на хардкодні Tailwind-кольори та перевірити завантажені шрифти у вкладці DevTools → Fonts / Network (переконатися, що немає 404 або зайвих fallback-зсувів).
3. Візуально перевірити у браузері `Header`, `BottomDock`, `AuthorTopBar` і `SimulatorLabView` (стан помилки завантаження рушія) у темах:
   - `cream` (світла),
   - `focus` (темна),
   - `mono-light` та `mono-dark` (0% кольору),
   - `contrast-light` та `contrast-dark` (високий контраст).

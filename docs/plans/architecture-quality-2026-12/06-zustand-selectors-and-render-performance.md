# Етап 6 (P2): Оптимізація Zustand-сторів, перерендерів і лінивого підвантаження

## Обов’язкові умови для агента (інженерні правила)
- **Не роздувати файли кодом:** будь-які нові допоміжні хуки селекторів або прогріву чанків виносити у компактні модулі (`src/core/state/selectors/`, `src/hooks/useIdlePrefetch.ts`, до `100–150` рядків кожен). Не додавати громіздку логіку кешування всередину `App.tsx` чи `Header.tsx`.
- **Чиста модульна архітектура:** не створювати «мега-хук» на весь застосунок — окремі іменовані селектори поруч із відповідними сторами (`sessionSelectors.ts`, `profileSelectors.ts`).
- **Жодної передчасної магії без замірів:** перед і після змін фіксувати кількість зайвих перерендерів у гарячих деревах (`App`, `Header`, `ModalsContainer`, `BookshelfView`, `QuestPipeline`).
- **Перевірка після змін:** `npx tsc --noEmit`, `npx vitest run`, `npm run audit:ui`, `npm run build`.

## Що потрібно виправити
1. **Підписки на весь Zustand-стор без селекторів (причина каскадних перерендерів)**:
   - `useSessionStore()` без селектора — **21** місце (зокрема `src/App.tsx`, `src/components/layout/AppShell.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/HeaderSettingsMenu.tsx`, `src/features/shell/ModalsContainer.tsx`, `src/components/layout/ClassDoorsHall.tsx`, `src/components/layout/BookshelfView.tsx`, `src/hooks/useAppNavigation.ts`).
   - `useProfileStore()` без селектора — **16** місць (зокрема `src/App.tsx`, `src/features/shell/ModalsContainer.tsx`, `src/features/shell/MainHubRouter.tsx`, `src/components/layout/SubjectHubView.tsx`, `src/hooks/useAppNavigation.ts`).
   - Будь-яка дрібна зміна в сесії (наприклад, номер кроку, стан відкритого поповера чи проміжна позначка) викликає повторний рендер усієї шапки, роутера, полиці книг і дерева модалок.
2. **Нестабільна композиція важких гілок (`QuestPipeline`, `ModalsContainer`)**:
   - `ModalsContainer.tsx` підписується на повні стори навіть тоді, коли жодна модалка не відкрита.
   - Усередині карток списків (`ClassDoorsHall`, `BookshelfView`, `SubjectHubView`) передаються нові inline-колбеки й об’єкти при кожному рендері батьківського контейнера.
3. **Нерівномірне ліниве підвантаження модулів і шрифтів**:
   - Немає делікатного фонового прогріву наступного ймовірного екрана (наприклад, `BookshelfView` під час перебування в `doors`, `QuestPipeline` на `subject_hub`, експортера мікрострічки при наведенні/фокусі).
   - `src/main.tsx` одразу на старті імпортує `@fontsource/noto-sans` (`400/600/700` × `cyrillic`, `cyrillic-ext`, `latin`) **і** `@fontsource/andika` (`400/700` × `cyrillic`, `cyrillic-ext`, `latin`), хоча `Andika` використовується лише коли увімкнено `easyReadingFont`.
4. **Плавна взаємодія з анімацією очікування (`<CalmLoader />` з Етапу 1)**:
   - Під час першого переходу на ліниво завантажений модуль або читання зі сховища користувач не повинен бачити ні «миготіння» спінера на швидких пристроях, ні порожнього білого екрана на повільних смартфонах.

## Як реалізувати
1. **Впровадити атомарні селектори та `useShallow` (`zustand/react/shallow`)**:
   - Створити компактні файли `src/core/state/selectors/sessionSelectors.ts` і `src/core/state/selectors/profileSelectors.ts` для повторюваних груп полів і дій (оскільки екшени Zustand стабільні за посиланням, їх зручно відбирати без зайвих підписок).
   - Замінити всі **21** виклики `useSessionStore()` і **16** викликів `useProfileStore()` на точкові селектори:
     - `const view = useSessionStore((s) => s.view);`
     - `const { openModal, closeModal } = useSessionStore(useShallow((s) => ({ openModal: s.openModal, closeModal: s.closeModal })));`
   - Почати з найгарячіших контейнерів: `App.tsx`, `AppShell.tsx`, `Header.tsx`, `HeaderSettingsMenu.tsx`, `ModalsContainer.tsx`, `MainHubRouter.tsx`, `useAppNavigation.ts`, потім пройтись по `ClassDoorsHall.tsx`, `BookshelfView.tsx`, `SubjectHubView.tsx` і решті модулів.
2. **Ізолювати важкі дочірні гілки та стабілізувати пропси**:
   - У `ModalsContainer.tsx` рендерити гілки модалок умовно через ізольовані підкомпоненти-обгортки (`<LazyModalSlot />`), щоб закриті вікна не підписувалися на зміни стору.
   - Винести повторювані обчислення списків предметів / прогресу в `useMemo` із чіткими залежностями (без зайвого `useMemo` для примітивів).
   - Застосувати `React.memo` там, де є доведена вигода (картки полиці `BookshelfView`, комірки `ClassDoorsHall`, пункти списку уроків `SubjectHubView`).
3. **Додати безпечний фоновий прогрів (`src/hooks/useIdlePrefetch.ts`)**:
   - Реалізувати утиліту на базі `requestIdleCallback` із фолбеком на `setTimeout(..., 1200)`, яка вимикається, якщо `navigator.connection?.saveData` увімкнено.
   - Карта прогріву:
     - на `doors` → тихий prefetch чанку `BookshelfView`;
     - на `bookshelf` → тихий prefetch `SubjectHubView`;
     - на `subject_hub` → тихий prefetch `QuestPipeline`;
     - при `onMouseEnter` / `onFocus` на кнопці «Мікрострічка» / «Майстерня» / «Щоденник» → попередній імпорт відповідного модального чанку.
   - Усі реальні очікування (коли модуль або матеріал ще завантажується) маршрутизувати через `<CalmLoader />` із Етапу 1 (затримка появи `150–250ms`, повага до `prefers-reduced-motion`).
4. **Оптимізувати завантаження шрифту `Andika`**:
   - Винести імпорт `@fontsource/andika/*` в окремий лінивий модуль `src/styles/loadEasyReadingFont.ts` (або динамічний `import()` у `useEffect`), який підвантажується **лише** коли увімкнено налаштування `easyReadingFont` (і одразу при старті, якщо це налаштування вже збережене в профілі).
   - Перевірити, що в офлайн-режимі (PWA / Android WebView) обраний шрифт усе одно доступний локально з бандлу/кешу без зовнішніх запитів в інтернет.
5. **Автоматичний контроль регресій**:
   - Додати перевірку (grep-тест або скрипт у `scripts/`), що забороняє появу нових голих викликів `useSessionStore()` / `useProfileStore()` без аргументу-селектора.

## Критерії приймання
- `grep -rnE 'use(Session|Profile)Store\(\)' src` повертає `0` збігів (або винятки явно задокументовані, якщо існують).
- Перехід між кроками уроку або відкриття поповера не перерендерює `BookshelfView` та непов’язані гілки `Header` / `ModalsContainer` (підтверджено React DevTools Profiler або тестом).
- Шрифт `Andika` не потрапляє в критичний стартовий JS/CSS-ланцюг, коли режим легкого читання вимкнено, але миттєво підхоплюється при ввімкненні.
- Лінивий прогрів не блокує основний потік і коректно поєднується з `<CalmLoader />` при повільному зчитуванні.
- Проходять `npx tsc --noEmit`, `npx vitest run`, `npm run audit:ui` та `npm run build`.

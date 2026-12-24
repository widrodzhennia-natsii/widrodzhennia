# Етап 2 (P0): Взаємозв’язки, навігація, історія «Назад» і прибирання застарілих аліасів

## Обов’язкові умови для агента (інженерні правила)
- **Не роздувати наявні файли:** логіку синхронізації з історією браузера / WebView винести в окремий хук `src/hooks/useNavigationHistorySync.ts` (`~100–160` рядків), а мапу дозволених екранів — у компактний модуль `src/app/navigationRoutes.ts`.
- **Без сторонніх роутер-залежностей:** рішення має бездоганно працювати в режимах `base: './'`, PWA, Tauri та Android WebView без ламання відносних шляхів до асетів.
- **Зберегти зворотну сумісність:** при імпорті старих станів або посилань із `chapter_map` м’яко мапити на `subject_hub` на межі читання, але в самому коді не множити аліас.
- **Перевірка після змін:** `npx tsc --noEmit`, `npx vitest run`, `npm run audit:ui`.

## Що потрібно виправити
1. **`src/features/keepsakes/KeepsakesHallModal.tsx` (рядок 71–77)**:
   - При відсутності прямого збігу розділу код викликає `setSelectedGradeId(selectedGradeId)` (залишає поточний клас замість того, де реально лежить предмет `rec.subjectId`) і ставить застарілий режим `'chapter_map'`.
2. **Втрата контексту повернення з `author_studio` (`src/hooks/useAppNavigation.ts`)**:
   - `openAuthorStudio` можна викликати з `bookshelf`, `subject_hub` або `HeaderSettingsMenu` (з будь-якого екрана), але `navigateBack()` завжди повертає на `bookshelf`.
3. **Відсутня синхронізація з `history` / системною кнопкою «Назад»**:
   - Користувач на Android або в браузері натискає «Назад» і залишає застосунок замість повернення: *урок → тема предмета → полиця → двері класів*.
4. **Подвійний виклик `ContentLoaderService.loadGradeContent`**:
   - Викликається і в `useAppNavigation.openDoor`, і в `useEffect` у `src/App.tsx` при зміні `selectedGradeId`.
5. **Застарілі й мертві елементи**:
   - `chapter_map` розкиданий у 5 файлах (`appTypes.ts`, `MainHubRouter.tsx`, `Header.tsx`, `useAppNavigation.ts`, `KeepsakesHallModal.tsx`).
   - `src/features/distribution/distribution.types.ts` не використовується жодним модулем (перевірити зв’язок із планами дистрибуції: або прибрати, або перенести в `docs/` чи підключити до реального сервісу).

## Як реалізувати
1. **Виправити `KeepsakesHallModal.tsx`**:
   - Знаходити реальну пару `(grade, subject)` через `ContentLoaderService.getGrades()`, і якщо розділ не знайдено — відкривати саме знайдений `grade.id`, `subj.id` і `activeView: 'subject_hub'`.
   - Винести допоміжну функцію пошуку предмета/розділу в `src/features/keepsakes/keepsakeNavigationHelper.ts`, щоб не ускладнювати компонент модалки.
2. **Запам’ятовувати попередній екран (`authorStudioReturnView` та універсальний `lastReturnView`)**:
   - У `useSessionStore.ts` додати `authorStudioReturnView?: ActiveView` (за аналогією з `simulatorLabReturnView`).
   - В `openAuthorStudio()` (і в `HeaderSettingsMenu`!) зберігати поточний екран, а в `navigateBack()` повертатися туди (із безпечним fallback на `bookshelf` або `doors`).
3. **Додати `src/hooks/useNavigationHistorySync.ts`**:
   - Синхронізувати ключові стани навігації (`activeView`, `selectedGradeId`, `selectedSubjectId`) через **hash-стан** або `history.state` без зміни `pathname` (критично для `base: './'` в Android WebView / Tauri!).
   - Обробляти `popstate`:
     - Якщо відкрита верхня модалка — спочатку закривати її (координація зі стеком модалок з Етапу 3), і лише потім переходити назад по екранах.
     - Якщо відкрита розгорнута мапа — спершу згортати мапу.
   - Уникати циклів `pushState ↔ popstate` через ref-прапорець.
4. **Прибрати дубльований `loadGradeContent`**:
   - Залишити єдину точку завантаження контенту класу (в `App.tsx` або в сервісі з вбудованою дедуплікацією active-promise за `gradeId`), щоб переключення класів не створювало повторної роботи.
5. **Очистити `chapter_map` і перевірити `features/distribution/`**:
   - В усіх активних переходах замінити `'chapter_map'` на `'subject_hub'`.
   - На межі відновлення збереженого стану нормалізувати `'chapter_map' → 'subject_hub'`.
   - Перевірити `src/features/distribution/distribution.types.ts` і прибрати мертвий код, якщо він не запланований для найближчих модулів.

## Критерії приймання
- Клік по пам’ятці з іншого класу веде у правильний клас і предмет (`subject_hub` або конкретний урок).
- Повернення з Майстерні уроків веде саме туди, звідки її відкрили.
- Системна кнопка «Назад» у браузері / Android коректно крокує назад по екранах і не ламає відносні шляхи до файлів/іконок.
- При відкритті класу `loadGradeContent` не запускається двічі поспіль.
- Написано тести на логіку `navigateBack`, `keepsakeNavigationHelper` та `useNavigationHistorySync`.

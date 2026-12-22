# Етап 3 (P0): Вписування у планшет 10" Full HD і мобільний

**Чекліст:** [`CHECKLIST.md`](./CHECKLIST.md) · **Першопричина:** розділ 1 у [`../AUDIT_REPORT_7_ISSUES.md`](../AUDIT_REPORT_7_ISSUES.md)

## Мета
Повністю усунути горизонтальне зміщення вправо на реальному планшеті 10" Full HD (де активується `pointer: coarse`, `PWAInstallButton` і масштаб шрифту) та переповнення на мобільних екранах.

## Завдання
1. **Кореневі контейнери хабів:**
   - Додати `w-full min-w-0` на кореневі обгортки у `src/components/layout/SubjectHubView.tsx:106` і `src/components/layout/BookshelfView.tsx:87`.
   - Додати `overflow-x: clip; max-width: 100%;` на `.app-shell` і `.main-container` (поруч із `html`/`body` у `src/styles/reset.css`).
2. **Адаптивність `SubjectHubView.tsx`:**
   - Рядок 1 (`SubjectHubView.tsx:109`): додати `flex-wrap` та `min-w-0` на хлібні крихти.
   - Рядок 2 (`SubjectHubView.tsx:176`): замінити жорсткий `grid grid-flow-col auto-cols-fr` на `flex flex-wrap gap-1.5` (або `grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5`).
3. **Адаптивний SVG у `WorldMapView.tsx`:**
   - Замінити фіксований `<svg width={layout.canvasWidth}>` (`WorldMapView.tsx:298-303`) на `className="w-full h-auto block max-w-full"` із `viewBox`.
   - Ініціалізувати `viewportWidth` одразу з реального `ref.clientWidth`, а не `window.innerWidth - 48`.
4. **`Header.tsx`, `100vw` та каскад CSS:**
   - На `<1280px` із `pointer: coarse` переводити другорядні кнопки (включно з `PWAInstallButton`) у компактний іконковий вигляд із `title`/`aria-label`.
   - Замінити `100vw` на `100%` (де немає скролу) у `primitives.css`, `Modal.tsx`, `ViewportPopover.tsx`, `FeedbackHost.tsx`.
   - Поступово обгорнути нешаровані стилі (`comfort.css`, `layout.css`, `responsive.css`) у `@layer components`, щоб вони не перебивали Tailwind-утиліти `min-w-0`, `w-full`, `flex-wrap`.

## Критерій приймання
На ширинах `360px`, `390px`, `768px`, `1024px`, `1280px`, `1920px` (включно з `pointer: coarse`, `PWAInstallButton` і `baseFontScale: 1.2`): `document.documentElement.scrollWidth <= window.innerWidth`, жоден елемент не виступає за правий край.

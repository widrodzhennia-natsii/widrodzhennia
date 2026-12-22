# Звіт з аудиту: аналіз першопричин 7 проблем («Навчальний Простір»)

**Дата аудиту:** 2026-12-21  
**Охоплення:** Тільки аналіз (код застосунку не змінювався).  
**Пов’язаний документ:** [FIX_PLAN_PROPOSAL_7_ISSUES.md](./FIX_PLAN_PROPOSAL_7_ISSUES.md)

---

## Зведена таблиця першопричин

| № | Проблема | Критичність | Головна першопричина | Ключові файли |
|---|----------|-------------|----------------------|---------------|
| 1 | Горизонтальне зміщення вправо на планшеті 10" Full HD (веббілд) + не влазить мобільний вид у прев’ю | P0 | Відсутній `w-full min-w-0` на кореневих контейнерах хабів; `pointer: coarse` (44px) не активується в десктоп-прев’ю; `PWAInstallButton` + масштабування шрифтів + `grid-flow-col` без переносу на мобільному | `SubjectHubView.tsx`, `BookshelfView.tsx`, `WorldMapView.tsx`, `comfort.css`, `Header.tsx`, `reset.css`, `primitives.css` |
| 2 | Стрілочки / технічні теги у підказках і попапах (`math-meridian`, 5 клас) | P0 | У `STRAY_LATEX_RE` і `stripInlineMarkup.ts` відсутні команди стрілок; у `PLAIN_LATEX_SYMBOL_MAP` немає `\xrightarrow` і `\rightleftharpoons`; частина попапів рендерить сирий текст без `<RichBlockText>` | `inlineTokenScanner.ts`, `stripInlineMarkup.ts`, `formatMathAndNewlines.ts`, `VisualAssociativeCaptcha.tsx`, `CatchFormulaMiniGame.tsx`, `01-ch-01...yaml`, `08-ch-08...yaml` |
| 3 | Психологічно «пласка» поведінка підказки після серії невдалих спроб | P1 | Лінійний цикл `soft_hint → captcha → alternatives → повна підказка` без виявлення втоми/втрати інтересу, без поступових мікрокроків, без перевірки розуміння; таймер капчі тримає учня навіть після правильної відповіді | `useAttemptTracker.ts`, `HintGate.tsx`, `VisualAssociativeCaptcha.tsx`, `CatchFormulaMiniGame.tsx` |
| 4 | Пожирачі вертикального простору під лінійним прогресом у уроці | P1 | До 7–9 смуг інтерфейсу одночасно (Header, ProgressBar, breadcrumb, DensityToolbar, DocumentNavigationStrips, DualPurposeTopicMapBar, fastTrackOffer, scaffoldSupport, DualPurposeAnchorBanner всередині кожного кроку) | `QuestPipeline.tsx`, `MainHubRouter.tsx`, `DualPurposeTopicMapBar.tsx`, `DualPurposeAnchorBanner.tsx`, `zpdRouter.ts` |
| 5 | Нерівномірне задавлювання тексту зліва в блоках із кнопками (глобально) | P1 | `.flex-prose-safe` (`flex: 1 1 min(240px, 100%)`) стоїть в одному рядку з довгою панеллю кнопок (`ReadAloudBar` + `Інший варіант` + `Теорія` + `Підказка` ≈ 440–480 px) | `primitives.css`, `RecognitionQuizBlock.tsx`, `InteractiveSandboxBlock.tsx`, `DialogueCard.tsx`, `ClozeFillBlock.tsx`, `MatchingPairsBlock.tsx`, `LogicReviewBlock.tsx`, `BiasDetectorBlock.tsx`, `OrderingSequenceBlock.tsx`, `NotebookTaskBlock.tsx`, `BossChallengeBlock.tsx`, `BranchingDecisionBlock.tsx`, `TheoryAndFactBlock.tsx` |
| 6 | Вбудована клавіатура: дрібні кнопки, стрибок макета, незручні мішані дроби, малий перегляд; опціональні ілюстрації | P1 | На `>=640px` кнопки зменшуються до `36px`; прев’ю з’являється умовно (CLS); `□/□` просто вставляє `/`; немає кнопки мішаного дробу; `BlueprintDiagramCard` підтримує лише технічні схеми | `MathExpressionInput.tsx`, `MathKeypadPanel.tsx`, `mathKeypadLogic.ts`, `NotebookTaskBlock.tsx`, `BlueprintDiagramCard.tsx` |
| 7 | Задача «з’їв 12/8 фрукта» + відсутня перевірка коректності числових генерацій | P0 | **Це НЕ галюцинація ШІ, а баг комбайна!** `scaleRangeTupleForTier(..., 'extension')` автоматично множить `max` у `randInt(1, 7)` на `1.65` → `randInt(3, 12)`, але не масштабує `den: pick(8, 10, 12)`. Додатково знайдено ще 3 критичні баги в `math-meridian` | `var-engine.ts`, `variabilityStrategy.ts`, `generativeVerifier.ts`, `promptSpecComposer.ts`, `07-ch-07...yaml`, `08-ch-08...yaml`, `03-ch-03...yaml` |

---

## 1. Горизонтальне зміщення на планшеті 10" Full HD (мапа предмету) та мобільне переповнення

### Що саме спричиняє зміщення
1. **Кореневі контейнери хабів без `w-full min-w-0`**
   - `src/components/layout/SubjectHubView.tsx:106` використовує `max-w-[1020px] mx-auto` без `w-full min-w-0`.
   - `src/components/layout/BookshelfView.tsx:87` використовує `max-w-[960px] mx-auto` без `w-full min-w-0`.
   - Для порівняння, `ClassDoorsHall.tsx:40` уже має `w-full min-w-0`. У flex-колонці (`.main-container`) дочірній елемент без `min-w-0` за замовчуванням має `min-width: auto`, тому будь-який широкий нащадок розпирає контейнер за 100%.

2. **Жорстка однорядна верстка у `SubjectHubView.tsx` (причина переповнення на мобільному)**
   - Рядок 1 (`SubjectHubView.tsx:109`): `flex items-center justify-between gap-2 min-w-0` **без `flex-wrap`** — кнопка `←`, хлібні крихти та перемикач `Мапа / Теми` змагаються за один рядок.
   - Рядок 2 (`SubjectHubView.tsx:176`): `grid grid-flow-col auto-cols-fr` на екранах `<640px` примусово стискає 5 кнопок (`Експорт`, `Скринінг`, `Задачі`, `Зернята`, `Майстерня`) в одну негнучку горизонтальну смугу без переносу.

3. **Храповик ширини SVG у `WorldMapView.tsx`**
   - Рядок 117 ініціалізує `viewportWidth` через `Math.min(1040, window.innerWidth - 48)` до першого спрацювання `ResizeObserver`, ігноруючи реальні відступи картки та контейнера (`p-5` + padding контейнера ≈ 88 px+).
   - Рядки 298–303 рендерять `<svg width={layout.canvasWidth} height={layout.canvasHeight}>` із явним піксельним `width`. У поєднанні з `overflow-x: clip` лише на `html`/`body` (`src/styles/reset.css:12,26`) без аналогічного обмеження на `.app-shell` / `.main-container` це викликає розширення та помітне зміщення вправо при зміні висоти/ширини скролбару або масштабі.

4. **Нешаровані стилі (unlayered CSS) перебивають утиліти Tailwind v4**
   - Файли `src/styles/layout.css`, `components/*.css`, `responsive.css`, `comfort.css` не загорнуті в `@layer`, тому мають вищий пріоритет за Tailwind `@layer utilities` (наприклад, `comfort.css:47-50` примусово збільшує `.text-[9px], .text-[10px]`, а `layout.css:15` і `navigation-and-hubs.css:111,172` задають `margin: 0 auto`).

5. **Перевантаження `Header.tsx`**
   - У `Header.tsx:58-180` `.app-header-bar` одночасно містить логотип, 3 ресурсні плашки (в ігровому режимі), `PWAInstallButton`, `RadialThemeMenu`, `Мікрострічка`, `🎼`, `Записник`, `Довідник`, `Профіль` і `Налаштування`.

### Чому реальний веббілд на планшеті 10" відрізняється від прев’ю AI Studio
1. **`@media (pointer: coarse)` у `src/styles/comfort.css:148-156`**: на реальному сенсорному планшеті активується примусовий `min-height: 44px; min-width: 44px` для `.btn`, `.bottom-dock-btn`, `.radial-theme-petal`, `.theme-choice-btn`. У десктоп-прев’ю з мишею (`pointer: fine`) це правило **не спрацьовує**, тому кнопки там виглядають компактнішими й влазять.
2. **`PWAInstallButton.tsx`**: у реальному браузері рендерить додаткову кнопку `📲 Офлайн-додаток` (`Header.tsx:93`), якої зазвичай немає в iframe-прев’ю AI Studio.
3. **Масштабування шрифтів у `localStorage` + вебшрифт `e-Ukraine`**: `comfort.css:17-35` масштабує кореневий `font-size` (`1.15`, `1.3`, `1.5`), а `settingsStore` додає `baseFontScale` (`0.95..1.2`). Це збільшує ширину кнопок і підписів на реальному пристрої.
4. **Ширина системного скролбару**: на сторінках зі скролом правила з `100vw` (`primitives.css:341,380,403,438`, `FeedbackHost.tsx:40`, `Modal.tsx:83`, `ViewportPopover.tsx:177`) стають ширшими за доступний `100%` viewport.

---

## 2. Інлайнові вставки, стрілочки та технічні теги у підказках («Острів Меридіан», 5 клас)

### Точні місця збоїв у коді
1. **Пропущені команди стрілок у `STRAY_LATEX_RE` (`src/components/ui/richtext/inlineTokenScanner.ts:138-139`)**:
   ```ts
   const STRAY_LATEX_RE =
     /\\(?:d?frac|tfrac|sqrt|binom|cdot|times|div|pm|leq|le|geq|ge|neq|ne|approx|rho|alpha|beta|gamma|delta|Delta|pi|theta|mu|sigma|omega|Omega|infty|degree|circ|text|mathrm|left|right)\b/;
   ```
   У списку **відсутні**: `\to`, `\rightarrow`, `\xrightarrow`, `\Rightarrow`, `\leftarrow`, `\leftrightarrow`, `\Leftrightarrow`, `\rightleftharpoons`, `\angle`, `\perp`, `\parallel`. Якщо команда опиняється поза `$...$`, вона виводиться сирим текстом.
2. **Аналогічний пропуск у `src/core/utils/stripInlineMarkup.ts:76`**.
3. **Пропуски в `PLAIN_LATEX_SYMBOL_MAP` (`src/core/utils/formatMathAndNewlines.ts:132-138`)**:
   - Є `\rightarrow` (`→`), `\leftarrow` (`←`), `\leftrightarrow` (`↔`), `\Leftrightarrow` (`⇔`), `\to` (`→`).
   - **Відсутні** `\xrightarrow{...}` (стрілка з підписом зверху) та `\rightleftharpoons` (`⇌`).
4. **Поверхні, які рендерять сирий текст без `<RichBlockText>`**:
   - `VisualAssociativeCaptcha.tsx:96-119, 459` — викликає `stripInlineMarkup(...)` і рендерить `<span>{opt.label}</span>`.
   - `CatchFormulaMiniGame.tsx:89, 105` — рендерить `{p.label}` / `{piece.label}` напряму.
   - `FeedbackMessage.tsx:48` — рендерить `{result.message}` напряму.
5. **Асинхронне завантаження KaTeX + багаторядкові `$...$`**:
   - `MathFormulaRenderer.tsx` завантажує KaTeX асинхронно (`import('katex')`), тому до завантаження або при помилці користувач бачить `plainFallback` (де `\xrightarrow` і `\rightleftharpoons` не мапляться).
   - `RichBlockText.tsx:285` ділить текст на рядки **до** `scanInlineTokens`, через що формула `$...$`, розірвана переносом рядка, перестає парситись.

### Конкретні проблемні приклади у `content/grades/grade-05/subjects/math-meridian/chapters/`
- `01-ch-01-natural-numbers-expanded.yaml:37-38`:
  ```yaml
  formulaText: >-
    $\text{Одиниця} \xrightarrow{\times 10} \text{Десяток} \xrightarrow{\times 10} \text{Сотня} \xrightarrow{\times
    10} \text{Тисяча}$
  ```
  Тут є `\xrightarrow{\times 10}`, який **відсутній** у `PLAIN_LATEX_SYMBOL_MAP` і `STRAY_LATEX_RE`.
- `01-ch-01-natural-numbers-expanded.yaml:33-35, 64-67` та `11-ch-11-decimal-mult-div.yaml:74`:
  Використовується `$\rightarrow$` (коректно в KaTeX, але вразливо без `$...$` через відсутність у `STRAY_LATEX_RE`).
- `08-ch-08-fractions-advanced.yaml:73`:
  ```yaml
  formulaText: $\text{Неправильний дріб} \rightleftharpoons \text{Мішане число}$
  ```
  `\rightleftharpoons` **відсутній** і в `PLAIN_LATEX_SYMBOL_MAP`, і в `STRAY_LATEX_RE`.
- `12-ch-12-area-volume-final.yaml:35, 65` та `13-ch-13-coordinates-motion-final.yaml:35-37, 69-71, 103-105`:
  Також використовується `$\rightarrow$`.

*(Примітка: `HintGate.tsx:169, 173` і `HistoryQuestion.tsx:78` вже використовують `<RichBlockText>`, тому в самому вікні підказки стрілки ламаються саме на fallback-рендері KaTeX, при пропущених `$...$`, або коли `formulaText` із теорії потрапляє в `stripInlineMarkup` / капчу.)*

---

## 3. Психологія та UX підказок після кількох невдалих спроб

### Поточні обмеження
1. **Жорсткий лінійний сценарій (`src/hooks/useAttemptTracker.ts:123-128`)**:
   `soft_hint` → `captcha` (до `captchaMaxCycles` повторів) → `alternatives` (`HintGate.tsx:86` відкриває одразу вкладку мінігри або розблокування за бюджет).
   - Немає визначення втоми чи ступору (наприклад, багато спроб або довга пауза без прогресу).
   - Немає перемикання способу пояснення (наочна аналогія / побутовий приклад / простіші числа / «покажи схожий розібраний приклад»).
2. **Пасивне відкриття повної відповіді (`HintGate.tsx:163-181`)**:
   Коли `unlockedState === true`, вікно просто показує весь `hintText` (і `question.explanation`) та одну кнопку `«Повернутися до завдання»`. Немає:
   - покрокового відкриття (підказка-напрям → перший крок → розібраний аналог);
   - активної фіксації розуміння («Я зрозумів(ла) хід думки — спробую ще раз» / 1-клік самоперевірка);
   - м’якого «освіження» уваги, якщо навіть після підказки не виходить (пропозиція 20-секундного перемикання, полегшеної версії з іншими числами або повернення пізніше без відчуття провалу).
3. **Невідповідна реакція у міні-вправах**:
   - `CatchFormulaMiniGame.tsx:48-65`: помилкові натискання тихо ігноруються без м’якого підказування чи підсвітки напрямку.
   - `VisualAssociativeCaptcha.tsx:377-387`: таймер очікування продовжує утримувати учня навіть **після** правильного розв’язання візуальної задачі — це створює непотрібне роздратування замість відчуття «я молодець, іду далі». Повторення однакового типу капчі знижує цікавість.

---

## 4. Пожирачі вертикального простору під лінійним прогресом під час уроків

У `MainHubRouter.tsx` + `AppShell.tsx` + `QuestPipeline.tsx:525-718` над робочою карткою уроку можуть одночасно накладатися **до 9 смуг**:

| № | Елемент | Джерело | Коли заважає |
|---|---------|---------|-------------|
| 1 | `Header` (`.app-header-bar`) | `AppShell.tsx` / `Header.tsx` | Постійно (46–52 px + мобільний рядок ресурсів) |
| 2 | `ProgressBar` (`.lesson-progress-strip`, sticky) | `ProgressBar.tsx` | Постійно |
| 3 | Десктопні хлібні крихти | `MainHubRouter.tsx:164-180` | Постійно на десктопі/планшеті (дублюють навігацію) |
| 4 | `DensityToolbar` | `QuestPipeline.tsx:527-548` | Постійно під прогрес-баром |
| 5 | `DocumentNavigationStrips` (mobile sticky `.mobile-micro-anchor` + банер повернення з теорії + practice banner) | `QuestPipeline.tsx:550-573` | До ~74 px на мобільному + додаткові банери |
| 6 | `DualPurposeTopicMapBar` | `QuestPipeline.tsx:575-589` | **Навіть коли `defaultCollapsed={true}`** (`effectiveDensity !== 'document'`), усе одно малює обведену смугу, якщо `microAnchors.length > 0` або `nodes.length >= 2` |
| 7 | `zpd.fastTrackOffer` | `QuestPipeline.tsx:592-628` + `zpdRouter.ts:128-165` | При чистих відповідях (`cleanFirstTryStreakInLesson >= 2` або `masteryScore >= 0.85` + 1 чиста відповідь) з’являється помітна смуга пропозиції пропустити кроки |
| 8 | `zpd.scaffoldSupport` | `QuestPipeline.tsx:631-706` + `zpdRouter.ts:74-125` | При ≥2 помилках поспіль відкриває велику картку опори над завданням |
| 9 | `DualPurposeAnchorBanner` | `StoryBlockRenderer.tsx:283-289` | **Рендериться вдруге всередині кожного кроку** (поза `bookPageMode`) |

Додатково знизу з’являються смуга м’якої перерви (`QuestPipeline.tsx:801-824`) та `CopilotBar` (`QuestPipeline.tsx:827-830`). У результаті в режимі слайдів сама задача часто займає менше половини екрана планшета.

---

## 5. Глобальний аудит нерівномірного задавлювання тексту зліва (текст + кнопки)

### Коренева причина
Клас `.flex-prose-safe` (`src/styles/components/primitives.css:71-76`) має `flex: 1 1 min(240px, 100%)`. Коли текст стоїть **на одному flex-рядку** з панеллю кнопок (`ReadAloudBar` + `Інший варіант` + `Теорія (0 ₴)` + `Підказка` ≈ 440–480 px), на планшеті/десктопі в межах колонки ~700–920 px (або ще вужче у `two-zone-layout`) панель кнопок забирає 55–65% ширини, а текст стискається зліва у вузький стовпчик ~240–360 px.

### Повна таблиця перевірених блоків у `src/features/story-player/`

| Файл / блок | Що в одному рядку з кнопками | Статус |
|-------------|------------------------------|--------|
| `blocks/RecognitionQuizBlock.tsx:89-143` | **Текст питання** (`flex-prose-safe`) + 4 кнопки (`ReadAloudBar`, `Новий варіант`, `Теорія`, `Підказка`) | **Критично задавлює умову задачі** |
| `blocks/InteractiveSandboxBlock.tsx:107-131` | **Інструкція** (`flex-prose-safe`) + `ReadAloudBar`, перемикач палітри, `Теорія`, `Підказка` | **Критично задавлює інструкцію** |
| `blocks/DialogueAndSomaticBlock.tsx:92-110` | Текст блоку (`flex-prose-safe`) + дії | **Середній ризик на вузькому екрані** |
| `blocks/ClozeFillBlock.tsx:177-217` | Мітка заголовка + 5 елементів (`ReadAloudBar`, `Інший варіант`, `Теорія`, `Підказка`, бали) | Середній (заголовок/умова нижче, але шапка переноситься нерівномірно) |
| `blocks/MatchingPairsBlock.tsx:124-158` | Мітка заголовка + 4 елементи | Середній (основна умова нижче, рядок 162) |
| `blocks/LogicReviewBlock.tsx:41-76` | Мітка заголовка + 4 елементи | Середній (основна умова нижче) |
| `blocks/OrderingSequenceBlock.tsx:95-127` | Мітка заголовка + 4 елементи | Середній (основна умова нижче) |
| `blocks/NotebookTaskBlock.tsx:42-89` | Мітка заголовка + 4 елементи + бали | Середній (умова нижче, але шапка перевантажена) |
| `blocks/BossChallengeBlock.tsx:85-119` | Мітка заголовка + 3 кнопки | Низький/середній |
| `blocks/BranchingDecisionBlock.tsx:131-161` | Мітка заголовка + 3 кнопки | Низький/середній |
| `blocks/BiasDetectorBlock.tsx:71-98` | Мітка заголовка + 3 кнопки | Низький/середній |
| `blocks/TheoryAndFactBlock.tsx:82-99, 169-188` | Бейдж + `ReadAloudBar` | Низький |
| `DialogueCard.tsx:191-209, 212-240` | Шапка: ім’я + `ReadAloudBar` + `Пропустити`; Тіло: аватар + текст (`flex-prose-safe`) | Низький/середній (текст має окремий рядок під шапкою, але аватар + `flex-prose-safe` звужує діалог на мобільному) |

*Окрім цього, `flex-prose-safe` зустрічається у `ClassicTopicListView.tsx:64`, `SubjectHubView.tsx:253`, `QuestPipeline.tsx:598,807`, `DualPurposeAnchorBanner.tsx:87,93,108`, `LessonBookExportModal.tsx` — усюди варто застосувати правило «або текст на власному повному рядку під компактною шапкою, або `flex-basis` не менше `min(340px, 100%)`».*

---

## 6. Вбудована математична клавіатура та опціональні ілюстрації до задач

### Проблеми клавіатури (`MathExpressionInput.tsx`, `MathKeypadPanel.tsx`, `mathKeypadLogic.ts`)
1. **Замалі зони натискання для пальців**:
   - `MathKeypadPanel.tsx:41`: `min-h-[40px] sm:min-h-[36px]` — на планшетах (`>=640px`) клавіші **зменшуються до 36 px**, хоча комфортна сенсорна зона — **48–56 px**.
   - Верхня панель керування клавіатурою (`MathKeypadPanel.tsx:98,108,116,125,134`): `py-1 min-w-[30px]` — занадто дрібна для пальців.
   - У `NotebookTaskBlock.tsx:231-251, 298-316` компонент `<MathExpressionInput>` стоїть у `flex-col sm:flex-row` поруч із кнопкою `Перевірити`, тому на планшеті клавіатура втрачає корисну ширину.
2. **Вертикальний стрибок макета (CLS) при показі перегляду**:
   - `MathExpressionInput.tsx:253-258` умовно монтує блок `Вигляд:` **між** `<input>` і `<MathKeypadPanel>`, лише коли `previewLatex` непорожній. Натискання `/`, `^` або `√` вставляє новий рядок і зсуває всю клавіатуру вниз просто під пальцем.
3. **Незручне введення мішаних чисел та дробів**:
   - `toReadableLatexPreview` (`MathExpressionInput.tsx:29-56`) формує `2 \frac{3}{4}` лише якщо учень вручну введе **пробіл** (`2 3/4`). Без пробілу `23/4` відображається як `\frac{23}{4}`.
   - Кнопка `□/□` у `SYMBOL_KEYPAD_BUTTONS` (`mathKeypadLogic.ts:47`) просто вставляє символ `'/'`, не створює шаблону чисельника/знаменника й відсутня на головній вкладці `123`.
   - Окремої кнопки мішаного числа (`ц ч/з` → перехід між слотами) немає.
   - Добре, що системна клавіатура залишається заблокованою (`inputMode="none"` / власне поле) — це варто зберегти.
4. **Замале вікно перегляду нестандартних форматів**:
   - Поточні класи `px-2.5 py-1 text-xs` затісні для вертикальних дробів, коренів і степенів у KaTeX — вони обрізаються по висоті або виглядають дрібно.

### Можливості опціональних статичних ілюстрацій до задач *(уточнення: НЕ про імпорт ігор)*
- Імпорт міні-ігор уже працює окремо (`docs/plans/04-canvas-game-easy-import.md`). У цьому пункті йдеться саме про **неанімовані / статичні ілюстрації** для сюжетного сприйняття текстових задач (`block_notebook_task`, `block_recognition_quiz`).
- `src/features/story-player/BlueprintDiagramCard.tsx` зараз підтримує лише технічні креслення (`gate`, `bridge`, `generic`), коли задано `blueprint` або `geometry`.
- Для живішого сприйняття умов бракує єдиного необов’язкового поля ілюстрації (`illustration`), яке дозволяло б:
  1. легкий **статичний SVG** (параметричні схеми: частини фрукта/піци для дробів, відрізки, шкали, ваги);
  2. звичайне **зображення** (статичний асет / растр);
  3. **одноразовий статичний `<canvas>`** — один прохід відмальовування при монтуванні/зміні `vars`, **без** постійного циклу `requestAnimationFrame` (**0% CPU** у спокої);
  4. *опціонально (лише для таких ілюстрацій, не ігор)*: дуже легкі **інтервальні мікроефекти** (наприклад, м’яке оновлення раз на 1–3 с через `setInterval` — легкий відблиск/зміна підсвітки частини схеми), які миттєво зупиняються поза видимістю або при `prefers-reduced-motion`.

---

## 7. Причина «12/8 фрукта» та відсутність перевірки числових генерацій

### Прямий доказ: це детермінований баг комбайна, а НЕ галюцинація ШІ
**Файл:** `content/grades/grade-05/subjects/math-meridian/chapters/07-ch-07-ordinary-fractions-basics.yaml:114-125`
```yaml
- id: l7-lab-extension-1
  type: block_notebook_task
  title: 'Просунутий рівень: Пошук цілого'
  difficultyTier: extension
  vars:
    current: randInt(1, 7)
    den: pick(8, 10, 12)
    restNum: den - current
  notebookPrompt: >-
    Румб з'їв {{current}}/{{den}} великого фрукта. Скільки частин такого самого фрукта йому залишилося з'їсти, щоб
    отримати одну цілу одиницю?
  correctAnswer: '{{restNum}}/{{den}}'
```

У базовому YAML усе правильно: `current ∈ [1, 7]`, `den ∈ {8, 10, 12}`, тому завжди `current < den`.  
**Але** блок має `difficultyTier: extension`, **не має** явного `difficultyProfiles.extension` і **не має** обмеження `where: "current < den"`.

**Точний ланцюжок поломки:**
1. `resolveExactScienceVariation()` (`src/core/vars/variabilityStrategy.ts:168-195`) викликає `generateVarScope(..., { tier: 'extension' })`.
2. `generateVarScope()` (`src/core/vars/var-engine.ts:498-503`), не знайшовши `difficultyProfiles.extension`, запускає **`scaleVarsSpecForTier(baseVars, 'extension')`**.
3. `scaleRangeTupleForTier([1, 7, 1], 'extension')` (`src/core/vars/var-engine.ts:405-410`) рахує:
   - `span = 7 - 1 = 6`
   - `nextMin = round(1 + 6 × 0.4) = round(3.4) = 3`
   - `nextMax = max(5, round(7 × 1.65)) = round(11.55) = 12`
   - Отже `current` тихо переписується з `randInt(1, 7)` на **`randInt(3, 12)`**!
4. `scaleVarDefinitionForTier()` (`src/core/vars/var-engine.ts:417-447`) **ігнорує рядки `pick(...)`**, тому `den: pick(8, 10, 12)` залишається незмінним.
5. У результаті з 30 рівноймовірних пар `(current, den)`:
   - **6 / 30 (20%)** мають `current > den` → наприклад `12/8`, `11/8`, `10/8`, `9/8`, `12/10`, `11/10`, а еталонна відповідь `restNum = den - current` стає **від’ємною** (`-4/8`, `-3/8`, …).
   - **3 / 30 (10%)** мають `current === den` → `8/8`, `10/10`, `12/12`, а відповідь стає **`0/8`**.
   - Сумарно **30% запусків** цього завдання видають фізично абсурдну або вироджену умову.

### Системні прогалини перевірки та промту
1. **`verifyGenerativeBlock()` (`src/core/vars/generativeVerifier.ts:182-189`)** перевіряє лише `['core']` і явно прописані `difficultyProfiles`. Синтетичне масштабування `scaffold` / `extension` **ніколи не тестується**.
2. **Немає інваріантів предметної області** (наприклад, для правильного дробу `0 < num < den`, невід’ємна решта/результат, осмислені межі).
3. **Промт генерації (`src/features/author-studio/presets/promptSpecComposer.ts:296-299, 321`)**:
   - Згадує `where?` лише одним словом без пояснення, навіщо і в яких задачах воно обов’язкове.
   - Не вимагає явного фіксування допустимих діапазонів **вхідних і вихідних** значень та заборони автоматичного розширення діапазонів без `where` або `difficultyProfiles`.
   - Еталонний приклад у `promptFewShotExamples.ts:74-77` не показує використання `where` або перевірки зв’язаних змінних.

### Додатково знайдені критичні баги в `math-meridian` (5 клас)
Під час перевірки всіх `vars:` у папці `content/grades/grade-05/subjects/math-meridian/chapters/` виявлено ще **4 реальні дефекти**:

1. **`08-ch-08-fractions-advanced.yaml:101-107`** — захардкоджений `correctAnswer: 1/3` при випадкових `num: pick(4, 6, 8)` і `den: pick(12, 18, 24)`. Лише 3 з 9 пар (`4/12`, `6/18`, `8/24`) дають `1/3` → **66.7% генерацій відхиляють правильну відповідь** (наприклад `8/12 = 2/3`, `4/24 = 1/6`).
2. **`08-ch-08-fractions-advanced.yaml:130-140`** — `num: randInt(11, 20)`, `den: pick(3, 4, 5)`, `correctAnswer: '{{wholePart}} {{remNum}}/{{den}}'`. Коли `num` ділиться націло на `den` (7 з 30 пар = **23.3%**), еталонна відповідь стає **`3 0/4`**, **`5 0/3`**, **`4 0/5`** замість цілого числа.
3. **`03-ch-03-division-remainder-properties.yaml:108, 140`** — `correctAnswer: '{{boxes}} та {{rem}}'`, тоді як `parseQuotientRemainderTuple` (`src/core/math/mathEquivalence.ts:722`) розпізнає `(остача|ост.|rem.|r)`, але **не** слово `"та"`.
4. **`09-ch-09-decimal-intro-compare.yaml:109, 140`** — тернарний оператор у шаблоні `'{{val1 > val2 ? val1 : val2}}'` та `'{{time1 < time2 ? time1 : time2}}'` (варто замінити на підтримувані специфікацією `max(val1, val2)` / `min(time1, time2)` або вивести через окрему змінну у `vars`).

---

## 8. Аудит 14 імпортованих міні-ігор «Острів Меридіан»: чому вони не вписуються в екран навіть на весь екран

Перевірено всі 14 директорій у `content/grades/grade-05/subjects/math-meridian/games/`, а також хост `src/engines/external-canvas/ExternalCanvasGameHost.tsx` і промт `src/features/author-studio/presets/promptExternalGameSpec.ts`.

### Порівняльна таблиця архітектури 14 ігор

| Група ігор | Кількість | Розмір | Корінь | Canvas / пропорція | `ResizeObserver` | Ефекти (CSS / частинки) |
|---|---|---|---|---|---|---|
| `sorting-mayhem-rumb` *(перша)* | 1 | 5 798 рядків, 165,7 КБ | `.app` → **`.shell`** | `1280×720`, `16:9` | Так (`view.scale`) | **42 CSS-ефекти**, **26** згадок частинок (`MAX_PARTICLES = 160`) |
| Решта 13 (`rumb-great-escape`, `average-scales`, `coordinate-treasure`, `fraction-brew`, `mirror-light`, `order-of-ops-tower`, `percent-shop`, `perimeter-fence`, `rounding-races`, `speed-race`, `symmetry-vault`, `tectonic-balance`, `volume-architect`) | 13 | 630–788 рядків, 30,2–37,0 КБ | `.app` → **`.game`** | `800×500`, `8:5` | **Ні** (`window.resize` лише множить `DPR`) | **2–3 CSS-ефекти**, **11** згадок частинок |

### Точні причини, чому ігри НЕ масштабуються оптимально ні у фреймі, ні на весь екран

**А. Конфлікт усередині хоста (`src/engines/external-canvas/ExternalCanvasGameHost.tsx:42-80`):**
1. **Жорстка стеля `880px` з `!important` навіть у повноекранному режимі** (лінія 55 і лінія 74):
   ```css
   .game {
     width: min(100%, 880px, max(280px, calc((100dvh - 185px) * 1.6))) !important;
   }
   ```
   Навіть коли діалог розгортається до `max-w-[min(1360px, calc(100vw-16px))] h-[calc(100dvh-16px)]` (рядок 308), ін’єктований стиль усе одно затискає `.game` у **880 px**.
2. **Магічні константи висоти (`185px` / `150px`)**:
   - На inline-фреймі висотою `480px`: `(480 - 185) * 1.6 = 472px` — гра стискається у маленьке віконце посередині широкої картки.
   - Коли нижня панель кнопок переноситься на 2 рядки або з’являється текстове поле (`exact-wrap`), реальна висота HUD + кнопок стає `210–250px`, тобто більша за `185px` — нижні елементи **все одно обрізаються**.
3. **Селектори хоста прив’язані до класу `.game`**:
   - Ін’єкція `VIEWPORT_FIT_STYLE` повністю **проминає `sorting-mayhem-rumb`**, бо її оболонка має клас `.shell` (а не `.game`), зі своїм власним `calc((100dvh - 2 * var(--pad) - var(--controls-h)) * 16 / 9)` (`sorting-mayhem-rumb/index.html:141-143`) і фіксованим `--controls-h: 86px`.
4. **Не передається `compact`**: у `InteractiveSandboxBlock.tsx:138-146` проп `compact` не передається в `<ExternalCanvasGameHost>` (завжди `false`), хоча ігри в паспорті мають `supportsCompactCard: true`.

**Б. Параметри всередині самих 13 ігор (шаблон 8:5, наприклад `rumb-great-escape/index.html`):**
1. `body { min-height: 100dvh; display: grid; place-items: center }` (рядок 15) замість `height: 100%; overflow: hidden` — на коротких екранах з’являється вертикальний скрол усередині iframe, який «з’їдає» ширину.
2. Жорсткий `max-width: 880px` + `aspect-ratio: 8/5` (рядки 16, 22): без обмеження по висоті `880px` дає `550px` сцени + `~56px` HUD + `~130px` кнопок + відступи ≈ **`760–780px` висоти**.
3. Функція `fit()` (`rumb-great-escape/index.html:403-408`) **не вимірює контейнер** — вона назавжди лишає логічні `800×500` і тільки масштабує на `DPR`.

**В. Чого бракує в поточному промті `src/features/author-studio/presets/promptExternalGameSpec.ts`:**
- Промт (рядок 68) лише загально згадує `ResizeObserver`/container rect, але **не задає**:
  - єдиний обов’язковий flex-каркас (`html, body { height: 100%; overflow: hidden }`, корінь `display: flex; flex-direction: column; height: 100%`, сцена `flex: 1; min-height: 0` замість `min-height: 100dvh` і магічних `calc(100dvh - 185px)`);
  - заборону жорстких стель типу `max-width: 880px` (дозволяти розтягуватись на весь екран із `object-fit / letterbox` логічних координат всередині `canvas`);
  - єдиний контракт класів або `data-combine-*` атрибутів (щоб хост не вгадував `.game` vs `.shell`);
  - **бюджет ефектів для звичайних навчальних міні-ігор**: мінімум частинок, без `backdrop-filter`/розмиття/`box-shadow` світінь — дешевше створювати, легше для планшета, не відволікає від задачі (на відміну від важкої «вітринної» `sorting-mayhem-rumb`).

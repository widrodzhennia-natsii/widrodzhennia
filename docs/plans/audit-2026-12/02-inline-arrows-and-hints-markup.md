# Етап 2 (P0): LaTeX-стрілочки та інлайнові теги у підказках

**Чекліст:** [`CHECKLIST.md`](./CHECKLIST.md) · **Першопричина:** розділ 2 у [`../AUDIT_REPORT_7_ISSUES.md`](../AUDIT_REPORT_7_ISSUES.md)

## Мета
Усунути показ сирих команд `\rightarrow`, `\xrightarrow`, `\rightleftharpoons` і технічних тегів у підказках, капчі та повідомленнях зворотного зв’язку (зокрема у `math-meridian`, 5 клас).

## Завдання
1. **`src/core/utils/formatMathAndNewlines.ts`:**
   - Додати в `PLAIN_LATEX_SYMBOL_MAP`: `\rightleftharpoons` (`⇌`), `\Rightarrow` (`⇒`), `\Leftarrow` (`⇐`), `\angle` (`∠`), `\perp` (`⊥`), `\parallel` (`∥`).
   - Додати обробку стрілок із підписом: `\xrightarrow{label}` → `—(label)→`, `\xleftarrow{label}` → `←(label)—`.
2. **`src/components/ui/richtext/inlineTokenScanner.ts:138-139`** і **`src/core/utils/stripInlineMarkup.ts:76`:**
   - Доповнити `STRAY_LATEX_RE` командами: `to|rightarrow|xrightarrow|xleftarrow|Rightarrow|Leftarrow|leftarrow|leftrightarrow|Leftrightarrow|rightleftharpoons|angle|perp|parallel`.
3. **Єдиний рендер `<RichBlockText>` у попапах:**
   - Замінити сирий текстовий рендер на компактний `<RichBlockText>` у `CatchFormulaMiniGame.tsx:89,105`, `FeedbackMessage.tsx:48` та `VisualAssociativeCaptcha.tsx:459` (де формули/стрілки не мають втрачатись).
4. **Багаторядкові `$...$` та переноси YAML:**
   - У `RichBlockText.tsx:285` захищати `$$...$$` і `$...$` **до** розбиття тексту на рядки, щоб формула, перенесена YAML-скаляром, не розпадалася.
   - У `content/grades/grade-05/subjects/math-meridian/chapters/01-ch-01-natural-numbers-expanded.yaml:37-38` прибрати розрив рядка всередині `\xrightarrow{\times 10}`.

## Критерій приймання
У жодній главі `math-meridian` (включно з `HintGate`, `HistoryQuestion`, `VisualAssociativeCaptcha`, `FeedbackMessage`) не відображаються сирі команди `\rightarrow`, `\xrightarrow`, `\rightleftharpoons`, `\text` чи `{{...}}` ні до, ні після завантаження KaTeX.

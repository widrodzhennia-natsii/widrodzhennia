# Етап 1 (P0): Безпечна генерація задач, перевірка меж і дані `math-meridian`

**Чекліст:** [`CHECKLIST.md`](./CHECKLIST.md) · **Першопричина:** розділ 7 у [`../AUDIT_REPORT_7_ISSUES.md`](../AUDIT_REPORT_7_ISSUES.md)

## Мета
Виключити фізично неможливі задачі (типу «з’їв 12/8 фрукта → відповідь −4/8») та гарантувати збіг еталонної відповіді з умовою при всіх рівнях складності.

## Завдання
1. **`src/core/vars/var-engine.ts`:**
   - У `scaleVarsSpecForTier()` вимкнути автоматичне масштабування `randInt(...)` для блоків, де змішані `randInt` і `pick(...)` (або є похідні формули між ними), якщо не задано `difficultyProfiles[tier]` чи `where`.
   - У `generateVarScope()` після масштабування перевіряти `where`; якщо валідну комбінацію не знайдено — відкочуватися до безпечного `core`-набору.
   - Підтримати опціональний прапорець `autoScale: false`.
2. **`src/core/vars/generativeVerifier.ts`:**
   - Тестувати не лише `['core']` і явні `difficultyProfiles`, а й **синтетичні** `scaffold`/`extension` (30–50 випадкових сімей).
   - Додати підтримку поля `invariants[]` та базових перевірок: немає `NaN`/`Infinity`/ділення на 0, немає вироджених `k 0/n`, попередження про статичний `correctAnswer` при активних `vars`.
3. **Промт генерації (`src/features/author-studio/presets/promptSpecComposer.ts`, `promptFewShotExamples.ts`):**
   - Явно вимагати `where` для будь-яких зв’язаних змінних (`num < den`, `a > b`, `a % b == 0`, `num % den != 0`).
   - Вимагати фіксацію допустимих діапазонів **і входу, і виходу** під сюжет задачі.
   - Заборонити статичний `correctAnswer`, коли умова залежить від `vars`.
   - Додати приклад із `where` і `difficultyProfiles` у `promptFewShotExamples.ts`.
4. **Контентні фікси у `content/grades/grade-05/subjects/math-meridian/chapters/`:**
   - `07-ch-07-ordinary-fractions-basics.yaml:114-125` (`l7-lab-extension-1`): додати `where: "current > 0 && current < den"` і явний `difficultyProfiles.extension`.
   - `08-ch-08-fractions-advanced.yaml:101-107`: прибрати захардкоджений `correctAnswer: 1/3` (динамічне скорочення або узгоджені пари через `where`).
   - `08-ch-08-fractions-advanced.yaml:130-140`: додати `where: "num % den != 0"` (або коректне форматування цілого числа без `0/den`).
   - `03-ch-03-division-remainder-properties.yaml:108, 140`: узгодити `{{boxes}} та {{rem}}` із `parseQuotientRemainderTuple` у `src/core/math/mathEquivalence.ts:722`.
   - `09-ch-09-decimal-intro-compare.yaml:109, 140`: замінити тернарні вирази на `max(val1, val2)` / `min(time1, time2)` або винести в `vars`.

## Критерій приймання
Автотест на 100 ітерацій × 3 рівні складності по всіх блоках `vars` у `math-meridian`: 0 від’ємних/неможливих відповідей, 0 записів `0/n`, 0 розбіжностей еталона.

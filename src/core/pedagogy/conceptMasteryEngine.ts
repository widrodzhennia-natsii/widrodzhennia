import { DiagnosticTrap, StoryBlock } from '../contracts/campaign.contract';
import { normalizeNumericDecimalInput } from '../math/decimalNormalization';
import { areMathAnswersEquivalent } from '../math/mathEquivalence';
import { VarMap } from '../vars/var-engine';
import { looksLikeTechnicalId } from './microFeedDisplayLabels';
import { canonicalizeSubjectKey } from './subjectIdentity';

export interface MasteryAttemptInput {
  prevScore?: number;
  isCorrect: boolean;
  firstTryClean: boolean;
  hintUsed: boolean;
  responseMs?: number;
}

export interface DiagnosedMisconception {
  misconceptionTag: string;
  title: string;
  explanation: string;
  sampleWrongAnswer?: string;
}

export function normalizeSubjectKey(subjectId: string): string {
  return canonicalizeSubjectKey(subjectId);
}

type StepRecord = Record<string, unknown>;

function asStepRecord(step: Partial<StoryBlock> | StepRecord | undefined): StepRecord {
  return (step || {}) as StepRecord;
}

export function deriveConceptId(
  step: Partial<StoryBlock> | StepRecord,
  questId: string,
  subjectId: string
): string {
  const s = asStepRecord(step);
  if (typeof s.conceptId === 'string' && s.conceptId.trim()) {
    return s.conceptId.trim();
  }
  const subj = normalizeSubjectKey(subjectId);
  const cleanQuest = String(questId || 'lesson')
    .replace(/[^a-zA-Z0-9_.-]+/g, '_')
    .slice(0, 48);
  const cleanStep = String(s.id || s.type || 'step')
    .replace(/[^a-zA-Z0-9_.-]+/g, '_')
    .slice(0, 40);
  return `${subj}.${cleanQuest}.${cleanStep}`;
}

export function deriveConceptLabel(
  step: Partial<StoryBlock> | StepRecord,
  fallbackTitle?: string
): string {
  const s = asStepRecord(step);
  const raw =
    s.conceptLabel ||
    s.title ||
    s.headline ||
    s.question ||
    fallbackTitle ||
    'Навчальна навичка';
  const clean = String(raw).replace(/\s+/g, ' ').trim();
  return clean.length > 72 ? `${clean.slice(0, 69)}...` : clean;
}

/**
 * Bayesian-inspired mastery update (0.0 .. 1.0):
 * - First-try clean attempt yields strong positive gain (+0.32 of remaining gap)
 * - Retry / hint-assisted success yields gentler gain (+0.20 / +0.10)
 * - Incorrect attempt gently decays confidence (*0.85) without punitive drops
 */
export function computeNextMasteryScore(input: MasteryAttemptInput): number {
  const prev = input.prevScore !== undefined ? Math.max(0, Math.min(1, input.prevScore)) : 0.35;
  if (input.isCorrect) {
    let gain = input.firstTryClean && !input.hintUsed ? 0.34 : !input.hintUsed ? 0.2 : 0.1;
    if (
      input.firstTryClean &&
      !input.hintUsed &&
      input.responseMs !== undefined &&
      input.responseMs >= 1200 &&
      input.responseMs <= 45000
    ) {
      gain += 0.04;
    }
    const next = prev + gain * (1 - prev);
    return Math.round(Math.max(0, Math.min(1, next)) * 1000) / 1000;
  }

  const decay = input.hintUsed ? 0.8 : 0.85;
  const next = Math.max(0.1, prev * decay);
  return Math.round(Math.min(1, next) * 1000) / 1000;
}

function parseNum(raw: string | number | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  const normalized = normalizeNumericDecimalInput(String(raw));
  if (!normalized || /[^0-9.-]/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

function extractTwoDimensions(promptText: string, vars?: VarMap): [number, number] | null {
  if (vars) {
    const a = Number(vars.a ?? vars.length ?? vars.len ?? vars.w);
    const b = Number(vars.b ?? vars.width ?? vars.wid ?? vars.h);
    if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
      return [a, b];
    }
  }
  const matches = promptText.match(/\d+(?:[.,]\d+)?/g);
  if (matches && matches.length >= 2) {
    const n1 = Number(normalizeNumericDecimalInput(matches[0]));
    const n2 = Number(normalizeNumericDecimalInput(matches[1]));
    if (Number.isFinite(n1) && Number.isFinite(n2) && n1 > 0 && n2 > 0) {
      return [n1, n2];
    }
  }
  return null;
}

export function diagnoseTaskMisconception(params: {
  step: Partial<StoryBlock> | StepRecord;
  submittedRaw?: string | number;
  selectedOptionIndex?: number;
  expectedAnswer?: string | number;
  vars?: VarMap;
}): DiagnosedMisconception | null {
  const s = asStepRecord(params.step);
  const submittedStr =
    params.submittedRaw !== undefined && params.submittedRaw !== null
      ? String(params.submittedRaw).trim()
      : '';

  // 1. Quiz option-level misconceptionTag / diagnosticFeedback
  if (
    params.selectedOptionIndex !== undefined &&
    Array.isArray(s.options) &&
    s.options[params.selectedOptionIndex] &&
    typeof s.options[params.selectedOptionIndex] === 'object'
  ) {
    const opt = s.options[params.selectedOptionIndex] as Record<string, unknown>;
    if (opt.misconceptionTag || opt.diagnosticFeedback) {
      const optTitle =
        typeof opt.misconceptionTitle === 'string' && !looksLikeTechnicalId(opt.misconceptionTitle)
          ? opt.misconceptionTitle
          : opt.misconceptionTag && !looksLikeTechnicalId(String(opt.misconceptionTag))
          ? String(opt.misconceptionTag)
          : 'Типова плутанина у виборі';
      return {
        misconceptionTag: String(opt.misconceptionTag || `quiz_opt_${params.selectedOptionIndex}`),
        title: optTitle,
        explanation: String(
          opt.diagnosticFeedback ||
            opt.feedbackFail ||
            'Перевірте умову задачі: обраний варіант відповідає іншій величині.'
        ),
        sampleWrongAnswer: opt.text ? String(opt.text) : undefined,
      };
    }
  }

  // 2. Explicit diagnosticTraps array on StoryBlock
  const traps: DiagnosticTrap[] = Array.isArray(s.diagnosticTraps) ? s.diagnosticTraps : [];
  for (const trap of traps) {
    const cleanTrapTitle =
      trap.misconceptionTitle && !looksLikeTechnicalId(trap.misconceptionTitle)
        ? trap.misconceptionTitle
        : trap.misconceptionTag && !looksLikeTechnicalId(trap.misconceptionTag)
        ? trap.misconceptionTag
        : 'Типова помилка в завданні';
    if (
      params.selectedOptionIndex !== undefined &&
      trap.optionIndex !== undefined &&
      trap.optionIndex === params.selectedOptionIndex
    ) {
      return {
        misconceptionTag: trap.misconceptionTag,
        title: cleanTrapTitle,
        explanation: trap.diagnosticFeedback,
        sampleWrongAnswer: submittedStr || undefined,
      };
    }
    if (trap.matchAnswer !== undefined && submittedStr !== '') {
      if (areMathAnswersEquivalent(submittedStr, trap.matchAnswer)) {
        return {
          misconceptionTag: trap.misconceptionTag,
          title: cleanTrapTitle,
          explanation: trap.diagnosticFeedback,
          sampleWrongAnswer: submittedStr,
        };
      }
    }
  }

  // 3. Heuristic numeric misconception detectors (offline, deterministic)
  const submittedNum = parseNum(submittedStr);
  const rawExpected = params.expectedAnswer ?? s.correctAnswer ?? s.expectedValue ?? s.expected;
  const expectedNum = parseNum(
    typeof rawExpected === 'string' || typeof rawExpected === 'number' ? rawExpected : undefined
  );
  if (submittedNum === null || expectedNum === null) {
    return null;
  }
  if (Math.abs(submittedNum - expectedNum) < 1e-6) {
    return null;
  }

  const combinedText = `${s.title || ''} ${s.notebookPrompt || ''} ${s.prompt || ''} ${s.question || ''}`.toLowerCase();

  // Perimeter vs Area confusion
  const dims = extractTwoDimensions(combinedText, params.vars);
  if (dims) {
    const [a, b] = dims;
    const areaVal = a * b;
    const perimVal = 2 * (a + b);
    const halfPerimVal = a + b;
    if (combinedText.includes('периметр') && Math.abs(expectedNum - perimVal) < 1e-6) {
      if (Math.abs(submittedNum - areaVal) < 1e-6) {
        return {
          misconceptionTag: 'math.perimeter_vs_area',
          title: 'Плутанина периметра та площі',
          explanation: `Ви обчислили добуток ${a} · ${b} = ${areaVal} (це площа поверхні), а задача просить периметр — суму всіх сторін по контуру: 2 · (${a} + ${b}).`,
          sampleWrongAnswer: submittedStr,
        };
      }
      if (Math.abs(submittedNum - halfPerimVal) < 1e-6) {
        return {
          misconceptionTag: 'math.half_perimeter_forgot_x2',
          title: 'Знайдено лише півпериметр (a + b)',
          explanation: `Сума ${a} + ${b} = ${halfPerimVal} враховує тільки дві сусідні сторони. Не забудьте помножити на 2, щоб обійти весь прямокутник.`,
          sampleWrongAnswer: submittedStr,
        };
      }
    }
    if (combinedText.includes('площ') && Math.abs(expectedNum - areaVal) < 1e-6) {
      if (Math.abs(submittedNum - perimVal) < 1e-6) {
        return {
          misconceptionTag: 'math.area_vs_perimeter',
          title: 'Плутанина площі та периметра',
          explanation: `Ви знайшли периметр 2 · (${a} + ${b}) = ${perimVal}, а площа визначає кількість квадратів усередині фігури: ${a} · ${b}.`,
          sampleWrongAnswer: submittedStr,
        };
      }
    }
  }

  // Triangle area forgot / 2
  if (
    combinedText.includes('трикут') &&
    combinedText.includes('площ') &&
    Math.abs(submittedNum - expectedNum * 2) < 1e-6
  ) {
    return {
      misconceptionTag: 'math.triangle_area_forgot_half',
      title: 'Не поділено навпіл у формулі площі трикутника',
      explanation: `Отримане значення вдвічі більше за потрібне (${submittedNum} замість ${expectedNum}). Площа прямокутного чи довільного трикутника — це половина добутку сторони на висоту (÷ 2).`,
      sampleWrongAnswer: submittedStr,
    };
  }

  // Sign inversion
  if (expectedNum !== 0 && Math.abs(submittedNum + expectedNum) < 1e-6) {
    return {
      misconceptionTag: 'math.sign_inversion',
      title: 'Помилка зі знаком («+» / «−»)',
      explanation: `Числове значення правильне за модулем, але протилежне за знаком (${submittedNum} замість ${expectedNum}). Перевірте перенесення доданків або напрямок відліку.`,
      sampleWrongAnswer: submittedStr,
    };
  }

  // Unit / decimal 10x shift
  if (
    expectedNum !== 0 &&
    (Math.abs(submittedNum - expectedNum * 10) < 1e-5 ||
      Math.abs(submittedNum * 10 - expectedNum) < 1e-5 ||
      Math.abs(submittedNum - expectedNum * 100) < 1e-5 ||
      Math.abs(submittedNum * 100 - expectedNum) < 1e-5)
  ) {
    return {
      misconceptionTag: 'math.unit_or_decimal_shift',
      title: 'Зсув розряду або одиниць вимірювання (×10 / ×100)',
      explanation: `Відповідь відрізняється рівно на порядок (10 або 100 разів). Перевірте кому у десятковому дробі або переведення одиниць (мм, см, дм, м).`,
      sampleWrongAnswer: submittedStr,
    };
  }

  return null;
}

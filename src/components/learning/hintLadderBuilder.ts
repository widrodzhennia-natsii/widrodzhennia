import type { StoryBlock } from '../../core/contracts/campaign.contract';
import {
  interpolateVarTemplate,
  type VarMap,
} from '../../core/vars/var-engine';
import { resolveBlockVariability } from '../../core/vars/variabilityStrategy';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';

export interface HintLadderStep {
  level: 1 | 2 | 3 | 4;
  shortLabel: string;
  title: string;
  body: string;
  vars?: VarMap;
  isExample?: boolean;
}

export interface BuildHintLadderParams {
  hintText: string;
  explanation?: string;
  step?: StoryBlock;
  theoryStep?: StoryBlock;
  vars?: VarMap;
  profileSeed?: string;
  questId?: string;
  blockId?: string;
  variantNonce?: number;
}

function splitSentences(raw: string): string[] {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return [];
  const parts = cleaned
    .split(/(?<=[.!?])\s+|\r?\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [cleaned];
}

function maskPotentialNumericSpoiler(sentence: string): string {
  // Keep compass sentence directional without giving away "= 42" style final answers
  return sentence.replace(/=\s*-?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?/g, '= …');
}

type StepRecord = Record<string, unknown>;

function asStepRecord(block?: StoryBlock): StepRecord | undefined {
  return block as unknown as StepRecord | undefined;
}

function extractFirstStepHint(step?: StoryBlock, theoryStep?: StoryBlock): string {
  const s = asStepRecord(step);
  if (Array.isArray(s?.calculationSteps) && s.calculationSteps.length > 0) {
    const cs = s.calculationSteps[0] as StepRecord | undefined;
    const parts = [cs?.label, cs?.hint || cs?.prompt].filter(Boolean);
    if (parts.length > 0) return parts.join(': ');
  }
  if (Array.isArray(s?.stepByStepBreakdown) && s.stepByStepBreakdown.length > 0) {
    return String(s.stepByStepBreakdown[0]).trim();
  }
  if (typeof s?.scaffoldTemplate === 'string' && s.scaffoldTemplate.trim()) {
    return `Спробуй за шаблоном: ${s.scaffoldTemplate.trim()}`;
  }
  const t = asStepRecord(theoryStep);
  if (typeof t?.formulaText === 'string' && t.formulaText.trim()) {
    return `Опорна формула: ${t.formulaText.trim()}`;
  }
  if (typeof t?.ruleSummary === 'string' && t.ruleSummary.trim()) {
    return splitSentences(t.ruleSummary.trim())[0];
  }
  return '';
}

function buildWorkedAnalogExample(params: BuildHintLadderParams): {
  body: string;
  vars?: VarMap;
} {
  const {
    step,
    theoryStep,
    hintText,
    explanation,
    vars,
    profileSeed = 'hint-example',
    questId = 'quest',
    blockId = 'block',
    variantNonce = 0,
  } = params;

  const s = asStepRecord(step);

  // 1. If the block explicitly defines a worked example, prefer it
  if (typeof s?.example === 'string' && s.example.trim()) {
    return { body: s.example.trim(), vars };
  }
  if (typeof s?.workedExample === 'string' && s.workedExample.trim()) {
    return { body: s.workedExample.trim(), vars };
  }
  const t = asStepRecord(theoryStep);
  if (typeof t?.example === 'string' && t.example.trim()) {
    return { body: t.example.trim(), vars };
  }

  // 2. Dynamic worked analog with different numbers via var-engine
  if (step && s?.vars) {
    try {
      const analog = resolveBlockVariability(step, {
        recommendedTier: 'scaffold',
        profileSeed: `${profileSeed}_analog`,
        questId,
        blockId,
        variantNonce: variantNonce + 101,
      });
      if (analog.hasVariability) {
        const promptRaw = String(
          s.notebookPrompt || s.prompt || s.question || s.instruction || ''
        ).trim();
        const analogRec = asStepRecord(analog.step);
        const ansRaw = analogRec?.correctAnswer ?? analogRec?.expectedValue;
        const promptShown = promptRaw
          ? interpolateVarTemplate(promptRaw, analog.resolvedVars)
          : '';
        if (promptShown) {
          const methodLine =
            ansRaw !== undefined && String(ansRaw).trim() !== ''
              ? `${promptShown}\nОтриманий орієнтир для цих інших чисел: **${String(ansRaw).trim()}**. Повтори той самий спосіб для своїх чисел!`
              : `${promptShown}\nПорівняй структуру цього аналога зі своєю задачею й виконай кроки так само.`;
          return { body: methodLine, vars: analog.resolvedVars };
        }
      }
    } catch {
      // Fall through to conceptual analogy below
    }
  }

  // 3. Fallback conceptual analogy
  const fallbackSource = (explanation && explanation !== hintText ? explanation : '').trim();
  if (fallbackSource) {
    return { body: fallbackSource, vars };
  }

  return {
    body: 'Уяви простішу пару чисел або побутовий приклад за цим самим правилом: спершу зроби дію в умі на малих числах, а потім перенеси той самий порядок дій на поточне завдання.',
    vars,
  };
}

/**
 * Builds a warm, progressive 4-step pedagogical hint ladder:
 * 1) Direction (compass sentence, no spoiler)
 * 2) Partial move (first step / formula / template)
 * 3) Worked analog example (different numbers or analogy)
 * 4) Full explanation + active consolidation prompt
 */
export function buildHintLadder(params: BuildHintLadderParams): HintLadderStep[] {
  const { hintText, explanation, step, theoryStep, vars } = params;
  const fullHint = String(hintText || '').trim() ||
    'Уважно перечитай умову, виділи відомі величини та обери потрібне правило.';
  const sentences = splitSentences(fullHint);

  const step1Body =
    sentences.length > 0
      ? maskPotentialNumericSpoiler(sentences[0])
      : 'Почни з головного запитання умови: що відомо, а що потрібно знайти?';

  const derivedStep2 = extractFirstStepHint(step, theoryStep);
  const step2Body =
    derivedStep2 ||
    (sentences.length > 1
      ? sentences[1]
      : 'Випиши відомі дані окремо й виконай лише першу дію — не поспішай до фінальної відповіді.');

  const analog = buildWorkedAnalogExample(params);

  const step4Body =
    explanation && explanation.trim() && explanation.trim() !== fullHint
      ? `${fullHint}\n${explanation.trim()}`
      : fullHint;

  return [
    {
      level: 1,
      shortLabel: 'Напрям',
      title: 'Крок 1 · Компас без спойлера',
      body: stripInlineMarkup(step1Body) === step1Body ? step1Body : step1Body,
      vars,
    },
    {
      level: 2,
      shortLabel: 'Перший хід',
      title: 'Крок 2 · Частковий хід або формула',
      body: step2Body,
      vars,
    },
    {
      level: 3,
      shortLabel: 'Аналог',
      title: 'Крок 3 · Схожий приклад (інші числа)',
      body: analog.body,
      vars: analog.vars,
      isExample: true,
    },
    {
      level: 4,
      shortLabel: 'Розбір',
      title: 'Крок 4 · Повне пояснення та нова спроба',
      body: step4Body,
      vars,
    },
  ];
}

export function buildAlternativePerspectiveText(params: {
  step?: StoryBlock;
  theoryStep?: StoryBlock;
  hintText: string;
}): string {
  const s = asStepRecord(params.step);
  const t = asStepRecord(params.theoryStep);
  if (typeof s?.associativeHook === 'string' && s.associativeHook.trim()) {
    return s.associativeHook.trim();
  }
  if (typeof t?.associativeHook === 'string' && t.associativeHook.trim()) {
    return t.associativeHook.trim();
  }
  if (typeof t?.ruleSummary === 'string' && t.ruleSummary.trim()) {
    return `Спробуй поглянути інакше: ${t.ruleSummary.trim()}`;
  }
  return 'Подивись на задачу як на коротку історію або схему: намалюй на чернетці, що є на початку, що змінюється і що шукаємо.';
}

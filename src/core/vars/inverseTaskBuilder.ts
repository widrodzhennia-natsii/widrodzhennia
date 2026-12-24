import type { InverseVariantSpec, StoryBlock } from '../contracts/campaign.contract';
import type { VarDefinition, VarMap } from './var-engine';
import {
  evaluateBooleanCondition,
  evaluateSafeExpression,
  interpolateVarTemplate,
} from './var-engine';
import type { DifficultyFilter } from '../../features/question-bank/parametricTemplates';

export interface DeclarativeParametricTemplate {
  id: string;
  subjectCategory: string;
  chapterTitle: string;
  title: string;
  difficulty: Exclude<DifficultyFilter, 'all'>;
  formulaText: string;
  varsSpec: Record<string, VarDefinition>;
  where?: string;
  forwardPrompt: string;
  forwardAnswer: string;
  forwardUnit: string;
  forwardHint: string;
  inversePrompt?: string;
  inverseAnswer?: string;
  inverseUnit?: string;
  inverseHint?: string;
  inverseVariants?: InverseVariantSpec[];
}

export interface BuiltInverseQuestion {
  targetVar: string;
  inversePrompt: string;
  inverseAnswer: string;
  inverseUnit?: string;
  inverseHint?: string;
}

export function validateGeneratorWhere(whereExpr: string | undefined, vars: VarMap): boolean {
  if (!whereExpr || !whereExpr.trim()) return true;
  return evaluateBooleanCondition(whereExpr, vars);
}

/**
 * Universally builds an inverse question from declarative `inverseVariants`
 * on any StoryBlock or parametric template using resolved `vars`.
 */
export function buildInverseQuestion(
  task: Pick<StoryBlock, 'inverseVariants'> | { inverseVariants?: InverseVariantSpec[]; unit?: string },
  vars: VarMap,
  variantNonce: number = 0
): BuiltInverseQuestion | null {
  const taskMeta = task as { inverseVariants?: InverseVariantSpec[]; unit?: string };
  const variants = Array.isArray(taskMeta?.inverseVariants)
    ? taskMeta.inverseVariants
    : [];
  if (variants.length === 0) return null;

  const picked = variants[Math.abs(variantNonce) % variants.length];
  if (!picked || !picked.promptTemplate || !picked.answerFormula) return null;

  const prompt = interpolateVarTemplate(picked.promptTemplate, vars);
  const rawFormula = picked.answerFormula.trim();
  let answerStr: string;
  if (rawFormula.includes('{{')) {
    answerStr = interpolateVarTemplate(rawFormula, vars);
  } else if (Object.prototype.hasOwnProperty.call(vars, rawFormula)) {
    answerStr = String(vars[rawFormula]);
  } else {
    answerStr = String(
      evaluateSafeExpression(rawFormula.startsWith('=') ? rawFormula.slice(1) : rawFormula, vars)
    );
  }

  const hint = picked.hintTemplate ? interpolateVarTemplate(picked.hintTemplate, vars) : undefined;
  return {
    targetVar: picked.targetVar,
    inversePrompt: prompt,
    inverseAnswer: answerStr,
    inverseUnit: picked.unit || taskMeta.unit,
    inverseHint: hint,
  };
}

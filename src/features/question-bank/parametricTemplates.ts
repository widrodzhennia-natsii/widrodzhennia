import type { VarDefinition } from '../../core/vars/var-engine';
import type {
  BlockRoleTag,
  DiagnosticTrap,
  DifficultyTier,
  InverseVariantSpec,
} from '../../core/contracts/campaign.contract';
import type { DeclarativeParametricTemplate } from '../../core/vars/inverseTaskBuilder';
import { safeLoadYaml } from '../../services/yaml/yamlSyntaxSanitizer';

export type DifficultyFilter = 'all' | 'warmup' | 'core' | 'advanced';

export interface BankExercise {
  id: string;
  chapterId: string;
  chapterTitle: string;
  subjectCategory: string;
  title: string;
  difficulty: Exclude<DifficultyFilter, 'all'>;
  kind: 'numeric' | 'quiz' | 'theory';
  prompt: string;
  inversePrompt?: string;
  answer?: string;
  inverseAnswer?: string;
  unit?: string;
  inverseUnit?: string;
  hint?: string;
  inverseHint?: string;
  formulaText?: string;
  conceptId?: string;
  conceptLabel?: string;
  blockRoleTag?: BlockRoleTag;
  difficultyTier?: DifficultyTier;
  diagnosticTraps?: DiagnosticTrap[];
  options?: Array<{
    text: string;
    isCorrect: boolean;
    misconceptionTag?: string;
    diagnosticFeedback?: string;
    theoryRefId?: string;
  }>;
  varsSpec?: Record<string, VarDefinition>;
}

export interface BankTheoryRule {
  id: string;
  chapterTitle: string;
  title: string;
  summary: string;
  formula?: string;
}

export interface ParametricInverseTemplate extends DeclarativeParametricTemplate {
  inverseVariants?: InverseVariantSpec[];
}

function loadYamlParametricTemplates(): ParametricInverseTemplate[] {
  try {
    const modules = import.meta.glob<string>('/content/question-bank/*.yaml', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const out: ParametricInverseTemplate[] = [];
    Object.values(modules).forEach((raw) => {
      if (!raw) return;
      const doc = safeLoadYaml(raw);
      const docObj = doc && typeof doc === 'object' && !Array.isArray(doc) ? (doc as Record<string, unknown>) : null;
      const list = Array.isArray(docObj?.templates) ? docObj.templates : [];
      list.forEach((rawTpl: unknown) => {
        if (!rawTpl || typeof rawTpl !== 'object' || Array.isArray(rawTpl)) return;
        const tpl = rawTpl as Record<string, unknown>;
        if (!tpl.id || !tpl.varsSpec || !tpl.forwardPrompt || typeof tpl.varsSpec !== 'object') return;
        out.push({
          id: String(tpl.id),
          subjectCategory: String(tpl.subjectCategory || 'math'),
          chapterTitle: String(tpl.chapterTitle || 'Практика'),
          title: String(tpl.title || 'Параметрична задача'),
          difficulty:
            tpl.difficulty === 'warmup' || tpl.difficulty === 'advanced' ? tpl.difficulty : 'core',
          formulaText: String(tpl.formulaText || ''),
          varsSpec: tpl.varsSpec as Record<string, VarDefinition>,
          where: typeof tpl.where === 'string' ? tpl.where : undefined,
          forwardPrompt: String(tpl.forwardPrompt),
          forwardAnswer: String(tpl.forwardAnswer || ''),
          forwardUnit: String(tpl.forwardUnit || ''),
          forwardHint: String(tpl.forwardHint || ''),
          inversePrompt: tpl.inversePrompt ? String(tpl.inversePrompt) : undefined,
          inverseAnswer: tpl.inverseAnswer ? String(tpl.inverseAnswer) : undefined,
          inverseUnit: tpl.inverseUnit ? String(tpl.inverseUnit) : undefined,
          inverseHint: tpl.inverseHint ? String(tpl.inverseHint) : undefined,
          inverseVariants: Array.isArray(tpl.inverseVariants)
            ? (tpl.inverseVariants as InverseVariantSpec[])
            : undefined,
        });
      });
    });
    return out;
  } catch (err) {
    console.warn('Failed to load /content/question-bank YAML templates:', err);
    return [];
  }
}

let cachedTemplates: ParametricInverseTemplate[] | null = null;

export function getParametricBankTemplates(): ParametricInverseTemplate[] {
  if (!cachedTemplates) {
    cachedTemplates = loadYamlParametricTemplates();
  }
  return cachedTemplates;
}

export const PARAMETRIC_BANK_TEMPLATES: ParametricInverseTemplate[] = getParametricBankTemplates();

import { ContentLoaderService } from '../../services/contentLoaderService';
import { StoryBlock } from '../../core/contracts/campaign.contract';
import { SubjectConfig } from '../../curriculum/types';
import { applyVarsToValue, generateVarScope } from '../../core/vars/var-engine';
import { resolveDomainGenerator } from '../../core/vars/domainGenerators';
import { buildInverseQuestion } from '../../core/vars/inverseTaskBuilder';
import { buildQuizOptionsWithAntiGuessing } from '../../core/vars/distractorGenerator';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';
import {
  BankExercise,
  BankTheoryRule,
  DifficultyFilter,
  getParametricBankTemplates,
} from './parametricTemplates';

export function inferDifficulty(step: StoryBlock, idx: number): Exclude<DifficultyFilter, 'all'> {
  if (step.type === 'block_boss_challenge' || step.type === 'block_logic_review') return 'advanced';
  if (idx <= 2) return 'warmup';
  return 'core';
}

export function extractQuestionBankData(params: {
  activeSubject: SubjectConfig | undefined;
  selectedGradeId: string;
  profileSeed: string;
  variantNonce: number;
  activeCategory: string;
}): { exercises: BankExercise[]; theoryRules: BankTheoryRule[] } {
  const { activeSubject, selectedGradeId, profileSeed, variantNonce, activeCategory } = params;
  const list: BankExercise[] = [];
  const rules: BankTheoryRule[] = [];

  if (!activeSubject) return { exercises: list, theoryRules: rules };

  const chapters = ContentLoaderService.getChaptersForSubject(activeSubject.id, selectedGradeId);

  chapters.forEach((ch) => {
    const pipeline = ContentLoaderService.getPipelineForChapter(ch.id, activeSubject.id) || [];
    pipeline.forEach((rawStep, idx) => {
      const lessonKey = rawStep.id || `qb_${ch.id}_${idx}`;
      const seedStr = `${profileSeed}::${lessonKey}::${ch.id}::${variantNonce}`;
      const domainScope = resolveDomainGenerator(rawStep.domainGenerator, seedStr);
      const effectiveBaseVars = {
        ...(rawStep.generatorSpecs?.vars || {}),
        ...(rawStep.vars || {}),
      };
      const vars = generateVarScope(effectiveBaseVars, {
        domainVars: domainScope.vars,
        where: rawStep.generatorSpecs?.where,
        seedContext: {
          profileSeed,
          lessonId: lessonKey,
          chapterId: ch.id,
          variantNonce,
        },
      });
      const hasAnyVars =
        Object.keys(vars).length > 0 || Boolean(rawStep.vars) || Boolean(rawStep.domainGenerator);
      const step: any = hasAnyVars ? applyVarsToValue(rawStep, vars) : rawStep;

      if (step.type === 'block_theory_rule' || step.type === 'theory') {
        rules.push({
          id: `${ch.id}_${step.id || idx}`,
          chapterTitle: ch.title,
          title: step.title || ch.title,
          summary: stripInlineMarkup(step.ruleSummary || step.summary || step.text || ''),
          formula: step.formulaText ? stripInlineMarkup(step.formulaText) : undefined,
        });
        return;
      }

      if (
        (step.type === 'block_notebook_task' || step.type === 'block_boss_challenge') &&
        (step.correctAnswer !== undefined || step.expectedValue !== undefined)
      ) {
        const ansVal = step.correctAnswer !== undefined ? step.correctAnswer : step.expectedValue;
        const builtInverse = buildInverseQuestion(rawStep, vars, variantNonce);

        list.push({
          id: `${ch.id}_${step.id || idx}`,
          chapterId: ch.id,
          chapterTitle: ch.title,
          subjectCategory: activeCategory,
          title: step.title || 'Практична вправа',
          difficulty: inferDifficulty(step, idx),
          kind: 'numeric',
          prompt: step.notebookPrompt || step.instruction || step.prompt || step.title,
          inversePrompt: builtInverse?.inversePrompt,
          answer: String(ansVal),
          inverseAnswer: builtInverse?.inverseAnswer,
          unit: step.unit,
          inverseUnit: builtInverse?.inverseUnit || step.unit,
          hint: step.hint || step.hints?.[0]?.explanation,
          inverseHint: builtInverse?.inverseHint,
          conceptId: step.conceptId || `${activeCategory || 'subj'}.${ch.id}.${step.id || idx}`,
          conceptLabel: step.conceptLabel || step.title || ch.title,
          difficultyTier: step.difficultyTier,
          diagnosticTraps: Array.isArray(step.diagnosticTraps) ? step.diagnosticTraps : undefined,
          varsSpec: rawStep.vars,
        });
      } else if (step.type === 'block_recognition_quiz' && Array.isArray(step.options)) {
        const builtQuiz = buildQuizOptionsWithAntiGuessing({
          rawOptions: step.options,
          correctIndex: step.correctIndex,
          correctIndices: step.correctIndices,
          multiSelect: step.multiSelect,
          distractorSpecs: rawStep.distractorSpecs,
          vars,
          seed: `${ch.id}::${lessonKey}::${variantNonce}`,
          defaultTheoryRefId: rawStep.theoryRefId,
        });
        list.push({
          id: `${ch.id}_${step.id || idx}`,
          chapterId: ch.id,
          chapterTitle: ch.title,
          subjectCategory: activeCategory,
          title: step.title || 'Тестове завдання',
          difficulty: inferDifficulty(step, idx),
          kind: 'quiz',
          prompt: step.question || step.prompt || 'Оберіть правильну відповідь:',
          options: builtQuiz.options,
          hint: step.explanation || step.feedbackSuccess,
          conceptId: step.conceptId || `${activeCategory || 'subj'}.${ch.id}.${step.id || idx}`,
          conceptLabel: step.conceptLabel || step.title || ch.title,
          difficultyTier: step.difficultyTier,
          diagnosticTraps: Array.isArray(step.diagnosticTraps) ? step.diagnosticTraps : undefined,
        });
      }
    });
  });

  getParametricBankTemplates()
    .filter(
      (tpl) =>
        activeCategory.includes(tpl.subjectCategory) ||
        (tpl.subjectCategory === 'math' && activeCategory === '')
    )
    .forEach((tpl) => {
      const vars = generateVarScope(tpl.varsSpec, {
        where: tpl.where,
        seedContext: {
          profileSeed,
          lessonId: tpl.id,
          chapterId: activeSubject.id,
          variantNonce,
        },
      });
      const resolvedTpl = applyVarsToValue(tpl, vars);
      const builtInverse = buildInverseQuestion(
        { inverseVariants: tpl.inverseVariants, unit: tpl.inverseUnit || tpl.forwardUnit },
        vars,
        variantNonce
      );

      list.push({
        id: tpl.id,
        chapterId: 'parametric_generator',
        chapterTitle: tpl.chapterTitle,
        subjectCategory: tpl.subjectCategory,
        title: `${resolvedTpl.title} (Генератор)`,
        difficulty: resolvedTpl.difficulty,
        kind: 'numeric',
        prompt: resolvedTpl.forwardPrompt,
        inversePrompt: builtInverse?.inversePrompt || resolvedTpl.inversePrompt,
        answer: String(resolvedTpl.forwardAnswer),
        inverseAnswer: builtInverse?.inverseAnswer || (resolvedTpl.inverseAnswer ? String(resolvedTpl.inverseAnswer) : undefined),
        unit: resolvedTpl.forwardUnit,
        inverseUnit: builtInverse?.inverseUnit || resolvedTpl.inverseUnit || resolvedTpl.forwardUnit,
        hint: resolvedTpl.forwardHint,
        inverseHint: builtInverse?.inverseHint || resolvedTpl.inverseHint,
        formulaText: resolvedTpl.formulaText,
        conceptId: `${tpl.subjectCategory}.${tpl.id}`,
        conceptLabel: resolvedTpl.title,
        difficultyTier: 'core',
        varsSpec: tpl.varsSpec,
      });
    });

  return { exercises: list, theoryRules: rules };
}

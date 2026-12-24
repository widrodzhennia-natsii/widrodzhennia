import { ContentLoaderService } from '../../services/contentLoaderService';
import { StoryBlock } from '../../core/contracts/campaign.contract';
import { SubjectConfig } from '../../curriculum/types';
import { applyVarsToValue, generateVarScope } from '../../core/vars/var-engine';
import { resolveBlockVariability } from '../../core/vars/variabilityStrategy';
import { buildInverseQuestion } from '../../core/vars/inverseTaskBuilder';
import { buildQuizOptionsWithAntiGuessing, seededShuffle } from '../../core/vars/distractorGenerator';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';
import { resolveBlockRoleTag } from '../story-player/blocks/blockCapabilities';
import {
  BankExercise,
  BankTheoryRule,
  DifficultyFilter,
  getParametricBankTemplates,
} from './parametricTemplates';

type StepRecord = Record<string, unknown>;
type BankHintItem = { explanation?: string };
type TargetTokenItem = { word?: string };
type MatchingPairItem = { left: string; right: string };
type VerdictOptionItem = { id: string; label?: string };

const asStepRecord = (block: StoryBlock): StepRecord => block as unknown as StepRecord;
const asStr = (val: unknown): string | undefined =>
  typeof val === 'string' ? val : undefined;

export function inferDifficulty(step: StoryBlock, _idx: number): Exclude<DifficultyFilter, 'all'> {
  const rec = asStepRecord(step);
  const tier = rec.difficultyTier;
  if (tier === 'scaffold') return 'warmup';
  if (tier === 'extension') return 'advanced';
  if (tier === 'core') return 'core';

  const explicitDifficulty = rec.difficulty;
  if (explicitDifficulty === 'warmup' || explicitDifficulty === 'advanced' || explicitDifficulty === 'core') {
    return explicitDifficulty;
  }

  if (step.type === 'block_boss_challenge' || step.type === 'block_logic_review') {
    return 'advanced';
  }
  return 'core';
}

function buildClozeBankExercise(params: {
  chId: string;
  chTitle: string;
  idx: number;
  step: StepRecord;
  rawStep: StoryBlock;
  activeCategory: string;
  seed: string;
  maxWrongOptions: number;
}): BankExercise | null {
  const { chId, chTitle, idx, step, rawStep, activeCategory, seed, maxWrongOptions } = params;
  const templateText = String(step.templateText || '');
  const gapMatches = Array.from(templateText.matchAll(/\[\[(?:gap:)?([^\]]+)\]\]/g));
  if (gapMatches.length === 0) return null;

  const expectedValues = gapMatches.map((m) => m[1].trim()).filter(Boolean);
  const firstPrimary = expectedValues[0].split('|')[0].trim();
  const maskedPrompt = templateText.replace(/\[\[(?:gap:)?([^\]]+)\]\]/g, '____');
  const stepPrompt = asStr(step.prompt);
  const fullPrompt = stepPrompt ? `${stepPrompt}\n${maskedPrompt}` : maskedPrompt;
  const hintsArr = Array.isArray(step.hints) ? (step.hints as BankHintItem[]) : undefined;

  const baseMeta = {
    id: `${chId}_${asStr(step.id) || idx}`,
    chapterId: chId,
    chapterTitle: chTitle,
    subjectCategory: activeCategory,
    title: asStr(step.title) || 'Заповнення пропусків',
    difficulty: inferDifficulty(rawStep, idx),
    hint: asStr(step.hint) || hintsArr?.[0]?.explanation || asStr(step.explanation),
    conceptId: asStr(step.conceptId) || `${activeCategory || 'subj'}.${chId}.${asStr(step.id) || idx}`,
    conceptLabel: asStr(step.conceptLabel) || asStr(step.title) || chTitle,
    blockRoleTag: resolveBlockRoleTag(rawStep),
    difficultyTier: rawStep.difficultyTier,
    diagnosticTraps: Array.isArray(step.diagnosticTraps) ? (step.diagnosticTraps as StoryBlock['diagnosticTraps']) : undefined,
  };

  const bankWords: string[] = Array.isArray(step.wordBank) ? (step.wordBank as string[]) : [];
  const distractors: string[] = Array.isArray(step.distractors) ? (step.distractors as string[]) : [];
  const candidateDistractors = [...bankWords, ...distractors]
    .map((w) => String(w).trim())
    .filter((w) => w && w.toLowerCase() !== firstPrimary.toLowerCase());

  if (expectedValues.length === 1 && step.inputMode !== 'typing' && candidateDistractors.length >= 1) {
    const built = buildQuizOptionsWithAntiGuessing({
      rawOptions: [
        { text: firstPrimary, isCorrect: true },
        ...candidateDistractors.map((d) => ({ text: d, isCorrect: false })),
      ],
      seed,
      defaultTheoryRefId: rawStep.theoryRefId,
      maxWrongOptions,
    });
    return {
      ...baseMeta,
      kind: 'quiz',
      prompt: fullPrompt,
      options: built.options,
    };
  }

  return {
    ...baseMeta,
    kind: 'numeric',
    prompt: fullPrompt,
    answer: expectedValues.length === 1 ? expectedValues[0] : expectedValues.map((e) => e.split('|')[0].trim()).join(', '),
  };
}

function buildOrderingExercise(params: {
  chId: string;
  chTitle: string;
  idx: number;
  step: StepRecord;
  rawStep: StoryBlock;
  activeCategory: string;
  seed: string;
}): BankExercise | null {
  const { chId, chTitle, idx, step, rawStep, activeCategory, seed } = params;
  const items: string[] = Array.isArray(step.items)
    ? (step.items as unknown[]).map((x) => String(x).trim()).filter(Boolean)
    : [];
  if (items.length < 2) return null;

  const correctSeq = items.join(' → ');
  const altVariants = new Set<string>();
  for (let i = 0; i < items.length - 1; i++) {
    const copy = [...items];
    [copy[i], copy[i + 1]] = [copy[i + 1], copy[i]];
    const seq = copy.join(' → ');
    if (seq !== correctSeq) altVariants.add(seq);
  }
  const reversed = [...items].reverse().join(' → ');
  if (reversed !== correctSeq) altVariants.add(reversed);

  const built = buildQuizOptionsWithAntiGuessing({
    rawOptions: [
      { text: correctSeq, isCorrect: true },
      ...Array.from(altVariants)
        .slice(0, 3)
        .map((seq) => ({ text: seq, isCorrect: false })),
    ],
    seed,
    defaultTheoryRefId: rawStep.theoryRefId,
  });

  return {
    id: `${chId}_${asStr(step.id) || idx}`,
    chapterId: chId,
    chapterTitle: chTitle,
    subjectCategory: activeCategory,
    title: asStr(step.title) || 'Встановлення послідовності',
    difficulty: inferDifficulty(rawStep, idx),
    kind: 'quiz',
    prompt: asStr(step.prompt) || 'Оберіть правильну послідовність:',
    options: built.options,
    hint: asStr(step.hint) || asStr(step.explanation),
    conceptId: asStr(step.conceptId) || `${activeCategory || 'subj'}.${chId}.${asStr(step.id) || idx}`,
    conceptLabel: asStr(step.conceptLabel) || asStr(step.title) || chTitle,
    blockRoleTag: resolveBlockRoleTag(rawStep),
    difficultyTier: rawStep.difficultyTier,
  };
}

function buildTextMarkingExercise(params: {
  chId: string;
  chTitle: string;
  idx: number;
  step: StepRecord;
  rawStep: StoryBlock;
  activeCategory: string;
  seed: string;
}): BankExercise | null {
  const { chId, chTitle, idx, step, rawStep, activeCategory, seed } = params;
  const sentenceRaw = String(step.sentence || '').trim();
  if (!sentenceRaw) return null;

  const markedMatches = Array.from(sentenceRaw.matchAll(/\[\[([a-zA-Z_]+):((?:(?!\]\]).)+)\]\]/g));
  const cleanSentence = sentenceRaw
    .replace(/\[\[[a-zA-Z_]+:((?:(?!\]\]).)+)\]\]/g, '$1')
    .replace(/morpheme_(?:parts|word):/g, '')
    .replace(/\|/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const targetWords: string[] = [];
  if (Array.isArray(step.targetTokens) && step.targetTokens.length > 0) {
    (step.targetTokens as TargetTokenItem[]).forEach((tt) => {
      if (tt?.word) targetWords.push(String(tt.word).trim());
    });
  } else {
    markedMatches.forEach((m) => {
      const body = m[2].replace(/[a-zA-Z_]+:/g, '').replace(/\|/g, '');
      if (body.trim()) targetWords.push(body.trim());
    });
  }

  if (targetWords.length === 0) return null;

  const allWords = cleanSentence
    .split(/\s+/)
    .map((w) => w.replace(/[.,!?;:«»"()]/g, '').trim())
    .filter((w) => w.length >= 2);
  const targetNorm = new Set(targetWords.map((w) => w.toLowerCase()));
  const distractorWords = seededShuffle(
    allWords.filter((w) => !targetNorm.has(w.toLowerCase())),
    seed
  ).slice(0, 3);

  if (targetWords.length === 1 && distractorWords.length >= 2) {
    const built = buildQuizOptionsWithAntiGuessing({
      rawOptions: [
        { text: targetWords[0], isCorrect: true },
        ...distractorWords.map((w) => ({ text: w, isCorrect: false })),
      ],
      seed,
      defaultTheoryRefId: rawStep.theoryRefId,
    });
    return {
      id: `${chId}_${asStr(step.id) || idx}`,
      chapterId: chId,
      chapterTitle: chTitle,
      subjectCategory: activeCategory,
      title: asStr(step.title) || 'Мовний та змістовий розбір',
      difficulty: inferDifficulty(rawStep, idx),
      kind: 'quiz',
      prompt: `${asStr(step.prompt) || 'Визначте шуканий елемент'}: «${cleanSentence}»`,
      options: built.options,
      hint: asStr(step.hint) || asStr(step.explanation),
      conceptId: asStr(step.conceptId) || `${activeCategory || 'subj'}.${chId}.${asStr(step.id) || idx}`,
      conceptLabel: asStr(step.conceptLabel) || asStr(step.title) || chTitle,
      blockRoleTag: resolveBlockRoleTag(rawStep),
      difficultyTier: rawStep.difficultyTier,
    };
  }

  return {
    id: `${chId}_${asStr(step.id) || idx}`,
    chapterId: chId,
    chapterTitle: chTitle,
    subjectCategory: activeCategory,
    title: asStr(step.title) || 'Мовний та змістовий розбір',
    difficulty: inferDifficulty(rawStep, idx),
    kind: 'numeric',
    prompt: `${asStr(step.prompt) || 'Знайдіть у реченні'}: «${cleanSentence}»`,
    answer: targetWords.join(', '),
    hint: asStr(step.hint) || asStr(step.explanation),
    conceptId: asStr(step.conceptId) || `${activeCategory || 'subj'}.${chId}.${asStr(step.id) || idx}`,
    conceptLabel: asStr(step.conceptLabel) || asStr(step.title) || chTitle,
    blockRoleTag: resolveBlockRoleTag(rawStep),
    difficultyTier: rawStep.difficultyTier,
  };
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
      const variability = resolveBlockVariability(rawStep, {
        recommendedTier: rawStep.difficultyTier || 'core',
        profileSeed,
        questId: ch.id,
        blockId: lessonKey,
        variantNonce,
        allowInverseOnExtension: false,
      });
      const vars = variability.resolvedVars;
      const resolvedBlock = variability.step;
      const step = asStepRecord(resolvedBlock);
      const roleTag = resolveBlockRoleTag(rawStep);
      const seedStr = `${ch.id}::${lessonKey}::${variantNonce}`;

      if (step.type === 'block_theory_rule' || step.type === 'theory') {
        rules.push({
          id: `${ch.id}_${asStr(step.id) || idx}`,
          chapterTitle: ch.title,
          title: asStr(step.title) || ch.title,
          summary: stripInlineMarkup(asStr(step.ruleSummary) || asStr(step.summary) || asStr(step.text) || ''),
          formula: asStr(step.formulaText) ? stripInlineMarkup(asStr(step.formulaText) || '') : undefined,
        });
        return;
      }

      if (
        (step.type === 'block_notebook_task' || step.type === 'block_boss_challenge') &&
        (step.correctAnswer !== undefined || step.expectedValue !== undefined)
      ) {
        const ansVal = step.correctAnswer !== undefined ? step.correctAnswer : step.expectedValue;
        const builtInverse = buildInverseQuestion(rawStep, vars, variantNonce);
        const hintsArr = Array.isArray(step.hints) ? (step.hints as BankHintItem[]) : undefined;

        list.push({
          id: `${ch.id}_${asStr(step.id) || idx}`,
          chapterId: ch.id,
          chapterTitle: ch.title,
          subjectCategory: activeCategory,
          title: asStr(step.title) || 'Практична вправа',
          difficulty: inferDifficulty(rawStep, idx),
          kind: 'numeric',
          prompt: asStr(step.notebookPrompt) || asStr(step.instruction) || asStr(step.prompt) || asStr(step.title) || '',
          inversePrompt: builtInverse?.inversePrompt,
          answer: String(ansVal),
          inverseAnswer: builtInverse?.inverseAnswer,
          unit: asStr(step.unit),
          inverseUnit: builtInverse?.inverseUnit || asStr(step.unit),
          hint: asStr(step.hint) || hintsArr?.[0]?.explanation,
          inverseHint: builtInverse?.inverseHint,
          conceptId: asStr(step.conceptId) || `${activeCategory || 'subj'}.${ch.id}.${asStr(step.id) || idx}`,
          conceptLabel: asStr(step.conceptLabel) || asStr(step.title) || chTitleFallback(ch.title),
          blockRoleTag: roleTag,
          difficultyTier: resolvedBlock.difficultyTier,
          diagnosticTraps: Array.isArray(step.diagnosticTraps) ? (step.diagnosticTraps as StoryBlock['diagnosticTraps']) : undefined,
          varsSpec: rawStep.vars,
        });
      } else if (step.type === 'block_recognition_quiz' && Array.isArray(step.options)) {
        const domainDistractorSpecs = Array.isArray(variability.domainDistractors)
          ? variability.domainDistractors.map((d) => ({
              labelTemplate: d.value,
              misconceptionTag: d.misconceptionTag,
              feedback: d.feedback,
            }))
          : [];
        const combinedSpecs = [
          ...(Array.isArray(rawStep.distractorSpecs) ? rawStep.distractorSpecs : []),
          ...domainDistractorSpecs,
        ];
        const builtQuiz = buildQuizOptionsWithAntiGuessing({
          rawOptions: step.options as Array<string | { text: string; isCorrect?: boolean }>,
          correctIndex: typeof step.correctIndex === 'number' ? step.correctIndex : undefined,
          correctIndices: Array.isArray(step.correctIndices) ? (step.correctIndices as number[]) : undefined,
          multiSelect: typeof step.multiSelect === 'boolean' ? step.multiSelect : undefined,
          distractorSpecs: combinedSpecs,
          vars,
          seed: seedStr,
          defaultTheoryRefId: rawStep.theoryRefId,
          maxWrongOptions: variability.maxWrongOptions,
        });
        list.push({
          id: `${ch.id}_${asStr(step.id) || idx}`,
          chapterId: ch.id,
          chapterTitle: ch.title,
          subjectCategory: activeCategory,
          title: asStr(step.title) || 'Тестове завдання',
          difficulty: inferDifficulty(rawStep, idx),
          kind: 'quiz',
          prompt: asStr(step.question) || asStr(step.prompt) || 'Оберіть правильну відповідь:',
          options: builtQuiz.options,
          hint: asStr(step.explanation) || asStr(step.feedbackSuccess),
          conceptId: asStr(step.conceptId) || `${activeCategory || 'subj'}.${ch.id}.${asStr(step.id) || idx}`,
          conceptLabel: asStr(step.conceptLabel) || asStr(step.title) || ch.title,
          blockRoleTag: roleTag,
          difficultyTier: resolvedBlock.difficultyTier,
          diagnosticTraps: Array.isArray(step.diagnosticTraps) ? (step.diagnosticTraps as StoryBlock['diagnosticTraps']) : undefined,
        });
      } else if (step.type === 'block_cloze_fill') {
        const ex = buildClozeBankExercise({
          chId: ch.id,
          chTitle: ch.title,
          idx,
          step,
          rawStep,
          activeCategory,
          seed: seedStr,
          maxWrongOptions: variability.maxWrongOptions,
        });
        if (ex) list.push(ex);
      } else if (step.type === 'block_ordering_sequence') {
        const ex = buildOrderingExercise({
          chId: ch.id,
          chTitle: ch.title,
          idx,
          step,
          rawStep,
          activeCategory,
          seed: seedStr,
        });
        if (ex) list.push(ex);
      } else if (step.type === 'block_text_marking') {
        const ex = buildTextMarkingExercise({
          chId: ch.id,
          chTitle: ch.title,
          idx,
          step,
          rawStep,
          activeCategory,
          seed: seedStr,
        });
        if (ex) list.push(ex);
      } else if (
        step.type === 'block_matching_pairs' &&
        Array.isArray(step.pairs) &&
        step.pairs.length >= 2
      ) {
        const pairs = step.pairs as MatchingPairItem[];
        const targetIdx = Math.abs(variantNonce + idx) % pairs.length;
        const targetPair = pairs[targetIdx];
        const wrongRights = [
          ...pairs.filter((_, pIdx) => pIdx !== targetIdx).map((p) => p.right),
          ...(Array.isArray(step.distractorRight) ? (step.distractorRight as string[]) : []),
        ].filter(Boolean);
        const built = buildQuizOptionsWithAntiGuessing({
          rawOptions: [
            { text: String(targetPair.right), isCorrect: true },
            ...wrongRights.slice(0, 3).map((r) => ({ text: String(r), isCorrect: false })),
          ],
          seed: seedStr,
          defaultTheoryRefId: rawStep.theoryRefId,
        });
        list.push({
          id: `${ch.id}_${asStr(step.id) || idx}`,
          chapterId: ch.id,
          chapterTitle: ch.title,
          subjectCategory: activeCategory,
          title: asStr(step.title) || 'Встановлення відповідності',
          difficulty: inferDifficulty(rawStep, idx),
          kind: 'quiz',
          prompt: `Доберіть пару до елемента «${targetPair.left}»:`,
          options: built.options,
          hint: asStr(step.hint) || asStr(step.explanation),
          conceptId: asStr(step.conceptId) || `${activeCategory || 'subj'}.${ch.id}.${asStr(step.id) || idx}`,
          conceptLabel: asStr(step.conceptLabel) || asStr(step.title) || ch.title,
          blockRoleTag: roleTag,
          difficultyTier: resolvedBlock.difficultyTier,
        });
      } else if (step.type === 'block_logic_review' && Array.isArray(step.verdictOptions)) {
        const verdictOptions = step.verdictOptions as VerdictOptionItem[];
        const built = buildQuizOptionsWithAntiGuessing({
          rawOptions: verdictOptions.map((vo) => ({
            text: String(vo.label || vo.id),
            isCorrect: vo.id === step.expectedVerdict,
          })),
          seed: seedStr,
          defaultTheoryRefId: rawStep.theoryRefId,
        });
        list.push({
          id: `${ch.id}_${asStr(step.id) || idx}`,
          chapterId: ch.id,
          chapterTitle: ch.title,
          subjectCategory: activeCategory,
          title: asStr(step.title) || 'Логічний аудит твердження',
          difficulty: inferDifficulty(rawStep, idx),
          kind: 'quiz',
          prompt: asStr(step.scenarioPrompt) || 'Оцініть коректність твердження:',
          options: built.options,
          hint: asStr(step.hint) || asStr(step.explanation),
          conceptId: asStr(step.conceptId) || `${activeCategory || 'subj'}.${ch.id}.${asStr(step.id) || idx}`,
          conceptLabel: asStr(step.conceptLabel) || asStr(step.title) || ch.title,
          blockRoleTag: roleTag,
          difficultyTier: resolvedBlock.difficultyTier,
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
        blockRoleTag: 'practice_task',
        difficultyTier: 'core',
        varsSpec: tpl.varsSpec,
      });
    });

  return { exercises: list, theoryRules: rules };
}

function chTitleFallback(t: string): string {
  return t || 'Тема';
}

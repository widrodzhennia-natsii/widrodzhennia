import { describe, expect, it } from 'vitest';
import { ContentValidator } from '../content-validator';
import { mapTaskOrInteractiveBlock } from '../../../services/yaml/blockTaskMapper';
import { composeTieredPrompt } from '../../../features/author-studio/presets/promptSpecComposer';
import { CANONICAL_BLOCK_SPECS } from '../../../features/author-studio/presets/promptTagBlocks';
import { VISUAL_ILLUSTRATION_TAXONOMY_BLOCK } from '../../../features/author-studio/presets/promptFlowModules';
import { ANSWER_FORMAT_RULES_BLOCK } from '../../../features/author-studio/presets/promptNarrativeModules';

const baseMeta = {
  blockId: 'task-1',
  hints: undefined,
  copilotAdvice: undefined,
  codeSnippet: undefined,
  codeLanguage: undefined,
  extractedSteps: [],
};

describe('calculationSteps contract, prompt alignment, mapper normalization & Zod v4 error reporting', () => {
  it('documents calculationSteps as block-root object array and never inside blueprint{}', () => {
    const notebookSpec = CANONICAL_BLOCK_SPECS.find((b) => b.type === 'block_notebook_task')!;
    const bossSpec = CANONICAL_BLOCK_SPECS.find((b) => b.type === 'block_boss_challenge')!;
    expect(notebookSpec.requiredFieldsSummary).toContain(
      'calculationSteps[{fieldKey,label,prompt,correctAnswer}]'
    );
    expect(bossSpec.requiredFieldsSummary).toContain('calculationSteps[]?');
    expect(VISUAL_ILLUSTRATION_TAXONOMY_BLOCK).not.toContain('{ title, geometry, calculationSteps }');
    expect(VISUAL_ILLUSTRATION_TAXONOMY_BLOCK).toContain(
      'calculationSteps[{ fieldKey, label, prompt, correctAnswer, unit?, hint? }]'
    );
    expect(ANSWER_FORMAT_RULES_BLOCK).toContain('`answerFields[]` `{id,expected,label?,unit?,kind?}`');

    const prompt = composeTieredPrompt({
      gradeBand: '5-6',
      subject: 'math',
      lessonTitle: 'Площа прямокутника',
      developmentalMode: 'none',
      outputFormat: 'json',
      selectedEngineIds: [],
      engineSelectionMode: 'manual',
      includeVarsAndProfiles: false,
      includeAntiGuessing: false,
      includePedagogicalBridge: false,
      includeFewShot: false,
    });
    expect(prompt.promptText).not.toContain('blueprint{title,geometry,calculationSteps}');
    expect(prompt.promptText).toContain(
      'calculationSteps[{fieldKey,label,prompt,correctAnswer}]'
    );
    expect(prompt.promptText).toContain('blueprint{title,geometry} (calculationSteps[] у корені)');
    expect(prompt.promptText).toContain('`answerFields[]`({id,expected})');
  });

  it('reports the exact runtime received type (e.g. string) for Zod v4 invalid_type issues', () => {
    const res = ContentValidator.validateBlocks([
      {
        id: 't1',
        type: 'block_notebook_task',
        title: 'Площа',
        notebookPrompt: 'Знайдіть площу 4 × 6.',
        correctAnswer: '24',
        calculationSteps: ['Крок 1: S = 4 · 6 = 24'],
      },
    ]);
    expect(res.isValid).toBe(false);
    const calcIssue = res.issues.find((i) => i.path.includes('calculationSteps.0'));
    expect(calcIssue).toBeDefined();
    expect(calcIssue!.message).toContain('Очікувався тип "object", отримано "string".');
    expect(calcIssue!.message).not.toContain('некоректне значення');
    expect(calcIssue!.suggestion).toContain('fieldKey, label, prompt, correctAnswer');
  });

  it('normalizes alias keys, lifts blueprint.calculationSteps, and moves bare strings to hint fallback', () => {
    const mappedFromStrings = mapTaskOrInteractiveBlock(
      'block_notebook_task',
      {
        title: 'Площа',
        notebookPrompt: 'Знайдіть площу 4 × 6.',
        correctAnswer: '24',
        calculationSteps: ['Крок 1: помножте сторони.', 'Крок 2: запишіть результат.'],
      },
      baseMeta
    ) as { calculationSteps?: unknown[]; hint?: string };
    expect(mappedFromStrings.calculationSteps).toBeUndefined();
    expect(mappedFromStrings.hint).toContain('Крок 1: помножте сторони.');

    const mappedFromBlueprint = mapTaskOrInteractiveBlock(
      'block_notebook_task',
      {
        title: 'Периметр',
        notebookPrompt: 'Знайдіть периметр 5×3.',
        correctAnswer: '16',
        blueprint: {
          id: 'bp-1',
          title: 'Схема прямокутника',
          geometry: { width: 5, height: 3 },
          calculationSteps: [
            {
              key: 'sum_sides',
              title: 'Сума сторін',
              question: 'Обчисліть a + b',
              expected: 8,
              unit: 'см',
            },
          ],
        },
      },
      baseMeta
    ) as { calculationSteps?: Array<{ fieldKey: string; label: string; prompt: string; correctAnswer: string | number }> };
    expect(mappedFromBlueprint.calculationSteps).toHaveLength(1);
    expect(mappedFromBlueprint.calculationSteps![0]).toMatchObject({
      fieldKey: 'sum_sides',
      label: 'Сума сторін',
      prompt: 'Обчисліть a + b',
      correctAnswer: 8,
      unit: 'см',
    });

    const validation = ContentValidator.validateBlocks([mappedFromStrings, mappedFromBlueprint]);
    expect(validation.isValid).toBe(true);
  });
});

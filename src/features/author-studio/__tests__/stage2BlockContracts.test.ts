import { describe, expect, it } from 'vitest';
import { ContentValidator } from '../../../core/ingestion/content-validator';
import { ScenarioContractValidator } from '../../../core/ingestion/scenario-contract-validator';
import { areMathAnswersEquivalent } from '../../../core/math/mathEquivalence';
import { BLOCK_TYPE_TEMPLATES } from '../presets/blockTemplates';
import { CANONICAL_BLOCK_SPECS } from '../presets/promptTagRegistry';

describe('Stage 2 Block Templates, LogicReview Parity & Answer Tolerance', () => {
  it('every BLOCK_TYPE_TEMPLATES preset creates a schema-valid block with zero ContentValidator errors', () => {
    for (const tpl of BLOCK_TYPE_TEMPLATES) {
      const block = tpl.create(1);
      const res = ContentValidator.validateBlocks([block]);
      expect(
        res.issues,
        `Template ${tpl.type} failed validation: ${JSON.stringify(res.issues)}`
      ).toHaveLength(0);
    }
  });

  it('validates newly created block_logic_review template through ScenarioContractValidator without errors', () => {
    const logicTpl = BLOCK_TYPE_TEMPLATES.find((t) => t.type === 'block_logic_review');
    expect(logicTpl).toBeDefined();
    const block = logicTpl!.create(1);
    expect(block.scenarioPrompt).toBeTruthy();
    expect(['already_solved', 'error_found', 'missing_data']).toContain(block.expectedVerdict);

    const contract = ScenarioContractValidator.validateLessonContract({
      title: 'Test Logic Review',
      blocks: [block],
    });
    expect(contract.errors).toHaveLength(0);
  });

  it('keeps CANONICAL_BLOCK_SPECS for block_logic_review synced with canonical schema fields', () => {
    const spec = CANONICAL_BLOCK_SPECS.find((b) => b.type === 'block_logic_review');
    expect(spec).toBeDefined();
    expect(spec!.requiredFieldsSummary).toContain('scenarioPrompt');
    expect(spec!.requiredFieldsSummary).toContain('expectedVerdict');
    expect(spec!.compactYamlExample).toContain('scenarioPrompt:');
    expect(spec!.compactYamlExample).toContain('expectedVerdict:');
  });

  it('supports optional numeric answerTolerance, quotient-remainder, formulas, inequalities, Cyrillic homoglyphs, and logic in areMathAnswersEquivalent', () => {
    expect(areMathAnswersEquivalent('3.14', '3.14159')).toBe(false);
    expect(areMathAnswersEquivalent('3.14', '3.14159', 0.01)).toBe(true);
    expect(areMathAnswersEquivalent('3.2', '3.14159', 0.01)).toBe(false);
    expect(areMathAnswersEquivalent('14 ост 2', '14 (ост. 2)')).toBe(true);
    expect(areMathAnswersEquivalent('14, ост. 2', '14 (ост. 2)')).toBe(true);
    expect(areMathAnswersEquivalent('14 остача 2', '14 ост. 2')).toBe(true);
    expect(areMathAnswersEquivalent('14 ост 3', '14 (ост. 2)')).toBe(false);

    // Formulas & rearranged equations (including Cyrillic keyboard lookalikes)
    expect(areMathAnswersEquivalent('S = а · b', 'S = a*b')).toBe(true);
    expect(areMathAnswersEquivalent('a * b = S', 'S = a*b')).toBe(true);
    expect(areMathAnswersEquivalent('P = 2a + 2b', 'P = 2*(a+b)')).toBe(true);
    expect(areMathAnswersEquivalent('P/2 = a + b', 'P = 2*(a+b)')).toBe(true);
    expect(areMathAnswersEquivalent('2x = 6', 'x = 3')).toBe(true);
    expect(areMathAnswersEquivalent('х = 27', '27')).toBe(true);
    expect(areMathAnswersEquivalent('27', 'x = 27')).toBe(true);
    expect(areMathAnswersEquivalent('v₁', 'v_1')).toBe(true);

    // Inequalities, absolute value & logic
    expect(areMathAnswersEquivalent('5 ≤ x', 'x >= 5')).toBe(true);
    expect(areMathAnswersEquivalent('2x > 6', 'x > 3')).toBe(true);
    expect(areMathAnswersEquivalent('x < 5', 'x > 5')).toBe(false);
    expect(areMathAnswersEquivalent('|x| = 5', 'abs(x) = 5')).toBe(true);
    expect(areMathAnswersEquivalent('A && B', 'A ∧ B')).toBe(true);
    expect(areMathAnswersEquivalent('A -> B', 'A → B')).toBe(true);
  });

  it('normalizes AI JSON quirks in block_logic_review and reports exact field paths on Zod failure', async () => {
    const { YamlCurriculumParser } = await import('../../../services/yamlCurriculumParser');

    const aiJson = JSON.stringify({
      id: 'logic-review-json',
      title: 'Аудит запису',
      blocks: [
        {
          id: 'b11',
          type: 'block_logic_review',
          title: 'Перевірка обчислення',
          scenarioPrompt: 'Учень написав 2 + 2 = 5. Оцініть твердження:',
          claimedValue: null,
          followUpAnswer: null,
          blueprint: null,
          expectedVerdict: 'wrong',
          verdictOptions: ['Все правильно', 'Є помилка'],
          reward: { wood: '20', stone: null },
        },
        {
          id: 'b12',
          type: 'block_logic_review',
          title: 'Зручний формат варіантів',
          scenarioPrompt: 'Перевірте умову задачі:',
          expectedVerdict: 'missing_data',
          verdictOptions: [
            { value: 'error_found', text: 'Помилка у формулі' },
            { value: 'insufficient_data', text: 'Бракує даних' },
          ],
        },
      ],
    });

    const parsed = YamlCurriculumParser.parseQuestYaml(aiJson, 'lesson.json');
    expect(parsed.pipeline).toHaveLength(2);
    const val = ContentValidator.validateBlocks(parsed.pipeline);
    expect(val.issues, JSON.stringify(val.issues)).toHaveLength(0);
    expect((val.data?.[0] as any).expectedVerdict).toBe('error_found');
    expect((val.data?.[0] as any).verdictOptions).toBeUndefined();
    expect((val.data?.[1] as any).verdictOptions).toHaveLength(2);

    const bad = ContentValidator.validateBlocks([
      {
        type: 'block_logic_review',
        scenarioPrompt: 'Тест',
        expectedVerdict: 'totally_invalid_verdict',
      },
    ]);
    expect(bad.isValid).toBe(false);
    expect(bad.issues[0].path).toContain('expectedVerdict');
    expect(bad.issues[0].message).toContain('already_solved');
  });
});

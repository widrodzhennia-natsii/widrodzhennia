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

  it('supports optional numeric answerTolerance in areMathAnswersEquivalent', () => {
    expect(areMathAnswersEquivalent('3.14', '3.14159')).toBe(false);
    expect(areMathAnswersEquivalent('3.14', '3.14159', 0.01)).toBe(true);
    expect(areMathAnswersEquivalent('3.2', '3.14159', 0.01)).toBe(false);
  });
});

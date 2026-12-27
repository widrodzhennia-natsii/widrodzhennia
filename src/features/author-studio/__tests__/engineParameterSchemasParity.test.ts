import { describe, expect, it } from 'vitest';
import { EngineRegistry } from '../../../engines/registry';
import { ENGINE_CONFIG_PRESETS } from '../presets/engineConfigPresets';
import {
  ENGINE_PARAMETER_SCHEMAS,
  formatEngineParamsForPrompt,
  getEngineParameterSchema,
} from '../presets/engineParameterSchemas';
import { ALIAS_PROMPT_ENGINE_IDS } from '../presets/promptTagRegistry';

describe('EngineParameterSchemas parity & contracts (Stage 4)', () => {
  it('covers 100% of all 45 non-alias registered engines and resolves aliases', () => {
    const nonAliasEngines = EngineRegistry.getAllEngines().filter(
      (e) => !ALIAS_PROMPT_ENGINE_IDS.has(e.engineId)
    );
    expect(nonAliasEngines).toHaveLength(45);
    expect(Object.keys(ENGINE_PARAMETER_SCHEMAS)).toHaveLength(45);

    for (const eng of nonAliasEngines) {
      const schema = getEngineParameterSchema(eng.engineId);
      expect(schema, `Missing parameter schema for ${eng.engineId}`).toBeDefined();
      expect(schema!.summaryHint.length).toBeGreaterThan(10);
      expect(schema!.params.length).toBeGreaterThan(0);

      for (const p of schema!.params) {
        expect(p.key).toBeTruthy();
        expect(p.label.length).toBeGreaterThan(2);
        expect(p.hint.length).toBeGreaterThan(5);
        if (p.controlType === 'select') {
          expect(Array.isArray(p.options) && p.options.length >= 2, `Missing options on ${eng.engineId}.${p.key}`).toBe(true);
        }
      }
    }

    expect(getEngineParameterSchema('measurement-scales')?.engineId).toBe('number-line-scales');
    expect(getEngineParameterSchema('khortytsia-cannon')?.engineId).toBe('ballistic-trajectory');
  });

  it('keeps preset configs aligned with fixed engine schemas', () => {
    const colPreset = ENGINE_CONFIG_PRESETS['column-arithmetic'].config;
    expect(colPreset).toEqual({ a: 248, b: 175, operator: '+' });

    const pixPreset = ENGINE_CONFIG_PRESETS['pixel-embroidery-grid'].config;
    expect(pixPreset).toEqual({ rows: 6, cols: 6, symmetry: 'mirror_x', targetMinActiveCells: 8 });

    const gatePreset = ENGINE_CONFIG_PRESETS['logic-gates-tracer'].config;
    expect(gatePreset).toEqual({ mode: 'gates', gateType: 'XOR', targetGateOutput: 1 });

    const bridgePreset = ENGINE_CONFIG_PRESETS['sandbox-game-bridge'].config;
    expect(bridgePreset.targetScorePct).toBe(60);

    expect(formatEngineParamsForPrompt('fraction-slicer')).toContain('targetNumerator');
    const sorterKeys = getEngineParameterSchema('drag-sorter-protocol')?.params.map((p) => p.key) || [];
    const bridgeKeys = getEngineParameterSchema('sandbox-game-bridge')?.params.map((p) => p.key) || [];
    expect(sorterKeys).toContain('sandboxPalette');
    expect(sorterKeys).toContain('preserveProgressOnError');
    expect(bridgeKeys).toContain('sandboxPalette');
    expect(bridgeKeys).toContain('preserveProgressOnError');
  });
});

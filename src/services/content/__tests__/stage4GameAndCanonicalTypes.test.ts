import { describe, expect, it } from 'vitest';
import { CANONICAL_BLOCK_TYPES } from '../../../core/contracts/canonicalBlockTypes';
import { CANONICAL_BLOCK_TYPES as REEXPORTED_CANONICAL_BLOCK_TYPES } from '../../../features/story-player/blocks/blockCapabilities';
import { sanitizePipelineBlocks } from '../pipelineSanitizer';
import { resolveInitialCanvasGameState } from '../../../engines/external-canvas/useResolvedCanvasGame';
import { preloadEngine } from '../../../engines/registry/loaders';
import type { BundledCanvasGameEntry } from '../../../core/ingestion/bundledCanvasGamesIndex';
import type { StoryBlock } from '../../../core/contracts/campaign.contract';

const SAMPLE_BUNDLED: BundledCanvasGameEntry = {
  engineId: 'fraction-brew',
  title: 'Зілля дробів',
  subjectId: 'math',
  gradeId: 'grade-05',
  assetPath: 'content/grades/grade-05/subjects/math/games/fraction-brew/index.html',
  entryFile: 'index.html',
  htmlContent: '<html><body><script>window.ok=1;</script></body></html>',
  sandboxPalette: 'game_native',
  themePolicy: 'user_toggle',
  supportsCompactCard: true,
  passport: {
    engineId: 'fraction-brew',
    title: 'Зілля дробів',
    subject: 'math',
    gradeBands: ['5-6'],
    engineRole: 'sandbox_game',
    sandboxPalette: 'game_native',
    themePolicy: 'user_toggle',
    supportsCompactCard: true,
    accessTier: 'free_card',
    entryFile: 'index.html',
    description: 'Тестова гра',
  },
};

describe('Stage 4: synchronous bundled games, engine preloader, and canonical block types', () => {
  it('resolves bundled games synchronously when no imported override is registered', () => {
    expect(resolveInitialCanvasGameState(SAMPLE_BUNDLED, false, false)).toEqual({
      resolvedGame: null,
      isLoading: false,
    });

    const instant = resolveInitialCanvasGameState(SAMPLE_BUNDLED, false, true);
    expect(instant.isLoading).toBe(false);
    expect(instant.resolvedGame?.sourceKind).toBe('bundled');
    expect(instant.resolvedGame?.engineId).toBe('fraction-brew');

    // Imported override registered -> wait for IndexedDB override instead of flashing bundled iframe
    const overridePending = resolveInitialCanvasGameState(SAMPLE_BUNDLED, true, true);
    expect(overridePending.isLoading).toBe(true);
    expect(overridePending.resolvedGame).toBeNull();

    // Unknown game (neither bundled nor imported) -> wait for async lookup
    const unknownPending = resolveInitialCanvasGameState(null, false, true);
    expect(unknownPending.isLoading).toBe(true);
    expect(unknownPending.resolvedGame).toBeNull();
  });

  it('keeps CANONICAL_BLOCK_TYPES unified and returns changed: false for all 5 new block types', () => {
    expect(REEXPORTED_CANONICAL_BLOCK_TYPES).toBe(CANONICAL_BLOCK_TYPES);

    const newCanonicalBlocks = [
      { id: 'c1', type: 'block_cloze_fill', prompt: 'Заповни пропуск: {{blank}}', blanks: [{ id: 'b1', answer: '5' }] },
      { id: 'c2', type: 'block_matching_pairs', prompt: 'Зʼєднай пари', pairs: [{ left: '1/2', right: '0.5' }] },
      { id: 'c3', type: 'block_ordering_sequence', prompt: 'Упорядкуй', items: ['A', 'B'] },
      { id: 'c4', type: 'block_bias_detector', prompt: 'Знайди маніпуляцію', statement: 'Твердження', options: ['a', 'b'] },
      { id: 'c5', type: 'block_branching_decision', prompt: 'Обери крок', choices: [{ id: 'x', label: 'Далі' }] },
    ] as unknown as StoryBlock[];

    for (const block of newCanonicalBlocks) {
      expect(CANONICAL_BLOCK_TYPES.has(block.type)).toBe(true);
    }

    const res = sanitizePipelineBlocks(newCanonicalBlocks, 'ch_stage4_test');
    expect(res.changed).toBe(false);
    expect(res.blocks).toHaveLength(5);
    expect(res.blocks.map((b) => b.type)).toEqual(newCanonicalBlocks.map((b) => b.type));
  });

  it('deduplicates preloadEngine calls and ignores unknown or empty ids safely', async () => {
    await expect(preloadEngine(undefined)).resolves.toBeUndefined();
    await expect(preloadEngine('')).resolves.toBeUndefined();
    await expect(preloadEngine('non-existent-engine-id')).resolves.toBeUndefined();

    const p1 = preloadEngine('number-line');
    const p2 = preloadEngine('number-line');
    expect(p1).toBe(p2);
    await expect(p1).resolves.toBeUndefined();
  });
});

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BlockInteractiveSandboxSchema } from '../../core/contracts/blocks.schema';
import { mapTaskOrInteractiveBlock } from '../../services/yaml/blockTaskMapper';
import { enhanceCanvasGameHtmlForViewport } from '../external-canvas/ExternalCanvasGameHost';

const GAMES_ROOT = path.resolve(
  process.cwd(),
  'content/grades/grade-05/subjects/math-meridian/games'
);

describe('Stage 4: Scenario-Shell Decoupling, Adaptive Controls & Freeze-and-Confirm', () => {
  it('validates and maps storyContext, tasks[], levels[], and completionMode on block_interactive_sandbox', () => {
    const rawBlock = {
      type: 'block_interactive_sandbox',
      id: 'sandbox_shop_1',
      engineId: 'percent-shop',
      instruction: 'Допоможи Румбу порахувати знижки.',
      storyContext: {
        location: 'Ярмарок біля Бастіону',
        characterId: 'rumb',
        introLine: 'Румб купує спорядження перед походом.',
      },
      completionMode: 'freeze_confirm',
      tasks: [
        {
          id: 't1',
          prompt: 'Скільки коштує ліхтар зі знижкою?',
          difficulty: 'scaffold',
          params: { price: 200, pct: 10 },
          expected: 180,
          options: [180, 20, 190, 220],
          hint: 'Знайди 10% від 200 і відніми.',
          sampleHint: '200 − 20 = 180',
        },
      ],
    };

    const parsed = BlockInteractiveSandboxSchema.parse(rawBlock);
    expect(parsed.completionMode).toBe('freeze_confirm');
    expect(parsed.storyContext?.location).toBe('Ярмарок біля Бастіону');
    expect(parsed.tasks).toHaveLength(1);

    const mapped = mapTaskOrInteractiveBlock('block_interactive_sandbox', rawBlock, {
      blockId: 'sandbox_shop_1',
      hints: [],
      extractedSteps: [],
    });

    expect(mapped?.type).toBe('block_interactive_sandbox');
    if (mapped?.type === 'block_interactive_sandbox') {
      expect(mapped.completionMode).toBe('freeze_confirm');
      expect(mapped.storyContext?.characterId).toBe('rumb');
      expect(mapped.tasks).toHaveLength(1);
      expect(mapped.config?.tasks).toHaveLength(1);
      expect(mapped.config?.storyContext?.location).toBe('Ярмарок біля Бастіону');
    }

    const mappedFromLevels = mapTaskOrInteractiveBlock(
      'block_interactive_sandbox',
      {
        type: 'block_interactive_sandbox',
        engineId: 'symmetry-vault',
        levels: [{ id: 'l1', params: { cells: [[0, 1], [1, 1]] } }],
      },
      { blockId: 'sandbox_sym_1', hints: [], extractedSteps: [] }
    );
    if (mappedFromLevels?.type === 'block_interactive_sandbox') {
      expect(mappedFromLevels.tasks).toHaveLength(1);
      expect(mappedFromLevels.config?.tasks).toHaveLength(1);
    }
  });

  it('injects adaptive multi-column controls and sticky action buttons into game viewport CSS', () => {
    const html = '<!doctype html><html><head></head><body><main class="game"><div class="stage"><canvas></canvas></div><section class="controls"><button class="hint">H</button><button class="go">Go</button></section></main></body></html>';
    const enhanced = enhanceCanvasGameHtmlForViewport(html);
    expect(enhanced).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))');
    expect(enhanced).toContain('max-width: 360px');
    expect(enhanced).toContain('max-height: 38dvh');
    expect(enhanced).toContain('position: sticky');
    expect(enhanced).toContain('.controls #nextBtn');
  });

  it.each([
    'symmetry-vault',
    'mirror-light',
    'coordinate-treasure',
    'percent-shop',
  ])('game "%s" implements Freeze & Confirm, host task decoupling, and direct GAME_SUBMIT', (engineId) => {
    const filePath = path.join(GAMES_ROOT, engineId, 'index.html');
    const html = fs.readFileSync(filePath, 'utf8');

    expect(html).toContain('awaitingNext');
    expect(html).toContain('advanceFromFreeze');
    expect(html).toContain('Далі →');
    expect(html).toContain("completionMode: 'freeze_confirm'");
    expect(html).toContain('auto_advance');
    expect(html).toContain('normalizeHostTasks');
    expect(html).toContain('applyStoryContext');
    expect(html).toContain("d.type === 'COMBINE_INIT'");
    expect(html).toContain("type: 'GAME_SUBMIT'");
    expect(html).toContain("type: 'GAME_WRONG'");
  });
});

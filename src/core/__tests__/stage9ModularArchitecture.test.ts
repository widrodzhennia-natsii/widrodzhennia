import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { BlockSchema } from '../contracts/blocks.schema';
import { areMathAnswersEquivalent } from '../math/mathEquivalence';
import { normalizeAttribution } from '../curriculum/attributionHelper';
import { ALL_ENGINE_METADATA, EngineRegistry } from '../../engines/registry';
import { verifyStoryArcState } from '../../engines/story-arc/storyArcVerify';
import { computeCuttingLayout } from '../../engines/blueprint-projection/cuttingLayoutLogic';
import { buildConjugatedSlots } from '../../engines/dialogue-phrase/grammarBuilder';
import { computeVisibleStepIndices } from '../../features/story-player/pipeline/questStepTransitions';

const ROOT = process.cwd();

const STAGE9_DIRS = [
  'src/core/contracts/blocks',
  'src/core/math/equivalence',
  'src/core/curriculum/attribution',
  'src/engines/registry',
  'src/engines/story-arc',
  'src/engines/blueprint-projection',
  'src/engines/dialogue-phrase',
  'src/features/importer/state',
  'src/features/importer/paste',
  'src/features/coop/table',
  'src/features/diary/modal',
  'src/features/micro-feed/export-modal',
  'src/features/story-player/pipeline',
];

const STAGE9_ENTRY_FILES = [
  'src/core/contracts/blocks.schema.ts',
  'src/core/math/mathEquivalence.ts',
  'src/core/curriculum/attributionHelper.ts',
  'src/engines/registry.ts',
  'src/features/importer/useImporterState.ts',
  'src/features/importer/RawTextPasteTab.tsx',
  'src/features/coop/CoopTableView.tsx',
  'src/features/diary/DiaryAndScheduleModal.tsx',
  'src/features/micro-feed/MicroFeedExportModal.tsx',
  'src/features/story-player/QuestPipeline.tsx',
];

const STAGE9_FACADES = [
  'src/core/contracts/blocks.schema.ts',
  'src/core/math/mathEquivalence.ts',
  'src/core/curriculum/attributionHelper.ts',
  'src/engines/registry.ts',
];

const PURE_LOGIC_FILES = [
  'src/engines/story-arc/storyArcVerify.ts',
  'src/engines/blueprint-projection/cuttingLayoutLogic.ts',
  'src/engines/dialogue-phrase/grammarBuilder.ts',
  'src/features/importer/paste/compilePastedInput.ts',
  'src/features/importer/paste/buildCompiledQueueItems.ts',
  'src/features/coop/table/lessonTrainerQueue.ts',
  'src/features/story-player/pipeline/questStepTransitions.ts',
];

function collectTsFiles(relDir: string): string[] {
  const absDir = path.join(ROOT, relDir);
  if (!fs.existsSync(absDir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const childRel = path.join(relDir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectTsFiles(childRel));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      out.push(childRel);
    }
  }
  return out;
}

function countLines(relPath: string): number {
  const raw = fs.readFileSync(path.join(ROOT, relPath), 'utf8').trimEnd();
  return raw ? raw.split('\n').length : 0;
}

function extractLocalImports(absFile: string): string[] {
  const content = fs.readFileSync(absFile, 'utf8');
  const results: string[] = [];
  const regex = /(?:from|import)\s+['"](\.[^'"]+)['"]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const rawTarget = path.resolve(path.dirname(absFile), match[1]);
    const candidates = [
      rawTarget,
      `${rawTarget}.ts`,
      `${rawTarget}.tsx`,
      path.join(rawTarget, 'index.ts'),
      path.join(rawTarget, 'index.tsx'),
    ];
    const resolved = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
    if (resolved) results.push(path.normalize(resolved));
  }
  return results;
}

describe('Stage 9 modular architecture constraints', () => {
  it('enforces <= 350 lines hard cap across all refactored Stage 9 files', () => {
    const allFiles = [
      ...STAGE9_ENTRY_FILES,
      ...STAGE9_DIRS.flatMap((dir) => collectTsFiles(dir)),
    ];
    const uniqueFiles = Array.from(new Set(allFiles));
    expect(uniqueFiles.length).toBeGreaterThan(40);

    const violations = uniqueFiles
      .map((f) => ({ file: f, lines: countLines(f) }))
      .filter((item) => item.lines > 350);

    expect(violations).toEqual([]);
  });

  it('keeps barrel facades thin (<= 5 lines)', () => {
    for (const facade of STAGE9_FACADES) {
      expect(countLines(facade)).toBeLessThanOrEqual(5);
    }
  });

  it('has zero circular static relative imports within each Stage 9 domain directory', () => {
    const cycles: string[][] = [];

    for (const dir of STAGE9_DIRS) {
      const files = collectTsFiles(dir).map((f) => path.normalize(path.join(ROOT, f)));
      const fileSet = new Set(files);
      const graph = new Map<string, string[]>();
      for (const file of files) {
        graph.set(
          file,
          extractLocalImports(file).filter((dep) => fileSet.has(dep))
        );
      }

      const state = new Map<string, 'visiting' | 'visited'>();
      const stack: string[] = [];

      const dfs = (node: string) => {
        state.set(node, 'visiting');
        stack.push(node);
        for (const next of graph.get(node) || []) {
          if (state.get(next) === 'visiting') {
            const idx = stack.indexOf(next);
            cycles.push(stack.slice(idx).concat(next).map((p) => path.relative(ROOT, p)));
          } else if (!state.has(next)) {
            dfs(next);
          }
        }
        stack.pop();
        state.set(node, 'visited');
      };

      for (const file of files) {
        if (!state.has(file)) dfs(file);
      }
    }

    expect(cycles).toEqual([]);
  });

  it('keeps pure domain, schema, and registry metadata modules decoupled from React', () => {
    const pureTargets = [
      ...collectTsFiles('src/core/contracts/blocks'),
      ...collectTsFiles('src/core/math/equivalence'),
      ...collectTsFiles('src/core/curriculum/attribution'),
      ...collectTsFiles('src/engines/registry/metadata'),
      ...PURE_LOGIC_FILES,
    ];

    for (const relPath of pureTargets) {
      const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
      expect(src, `${relPath} must not import React`).not.toMatch(
        /from\s+['"]react(?:-dom)?['"]/
      );
    }
  });

  it('preserves export parity and pure logic behavior across split modules', () => {
    expect(areMathAnswersEquivalent('0.5', '1/2')).toBe(true);
    expect(areMathAnswersEquivalent('3/4', '0.75')).toBe(true);

    const parsedBlock = BlockSchema.safeParse({
      id: 'b1',
      type: 'block_anchor_fact',
      headline: 'Факт',
      contentSummary: 'Перевірка схеми',
    });
    expect(parsedBlock.success).toBe(true);

    const norm = normalizeAttribution({ authorLabel: 'Автор', license: 'CC BY 4.0' });
    expect(norm?.licenseId).toBe('cc_by');
    expect(norm?.authorLabel).toBe('Автор');

    expect(ALL_ENGINE_METADATA.length).toBeGreaterThanOrEqual(45);
    expect(EngineRegistry.getAllEngines().length).toBe(ALL_ENGINE_METADATA.length);

    const cut = computeCuttingLayout(100, 100, 50, 50, '0_deg');
    expect(cut.rects.length).toBe(4);

    const grammar = buildConjugatedSlots('He', 'present_simple', 'statement', 'study');
    expect(grammar.sentence).toContain('He studies');

    const incompleteArc = verifyStoryArcState({
      activeMode: 'plot_arc',
      storyTitle: 'Тест',
      episodes: [],
      stageAssignments: {},
      excerpts: [],
      deviceChoices: {},
      relations: [],
      relationChoices: {},
    });
    expect(incompleteArc.ok).toBe(false);

    expect(
      computeVisibleStepIndices(5, 'cascade', 2, () => ({ start: 1, end: 3 }))
    ).toEqual([1, 2, 3]);
    expect(
      computeVisibleStepIndices(4, 'document', 0, () => ({ start: 0, end: 0 }))
    ).toEqual([0, 1, 2, 3]);
  });
});

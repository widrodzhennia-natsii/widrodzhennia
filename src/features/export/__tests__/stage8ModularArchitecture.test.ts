import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as snapshottersFacade from '../exportSvgSnapshotters';
import * as richTextFacade from '../exportRichTextUnroller';
import * as lessonBookFacade from '../lessonBookExporter';
import * as cardRendererFacade from '../../../core/export/microCardCanvasRenderer';

const ROOT_DIR = path.resolve(process.cwd());

const TARGET_DOMAIN_DIRS = [
  'src/features/export/snapshotters',
  'src/features/export/rich-text',
  'src/features/export/lesson-book',
  'src/core/export/card-renderer',
];

const FACADE_FILES = [
  'src/features/export/exportSvgSnapshotters.ts',
  'src/features/export/exportRichTextUnroller.ts',
  'src/features/export/lessonBookExporter.ts',
  'src/core/export/microCardCanvasRenderer.ts',
];

function listTsFiles(relDir: string): string[] {
  const absDir = path.join(ROOT_DIR, relDir);
  if (!fs.existsSync(absDir)) return [];
  return fs
    .readdirSync(absDir)
    .filter((name) => name.endsWith('.ts') || name.endsWith('.tsx'))
    .sort()
    .map((name) => path.join(absDir, name));
}

function collectRelativeImports(filePath: string): string[] {
  const content = fs.readFileSync(filePath, 'utf8');
  const deps: string[] = [];
  const regex = /(?:import|export)\s+(?:[^'"]*from\s+)?['"](\.[^'"]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(content)) !== null) {
    const spec = m[1];
    const resolvedBase = path.resolve(path.dirname(filePath), spec);
    const candidates = [
      resolvedBase,
      `${resolvedBase}.ts`,
      `${resolvedBase}.tsx`,
      path.join(resolvedBase, 'index.ts'),
    ];
    const hit = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
    if (hit) deps.push(hit);
  }
  return deps;
}

describe('Stage 8 Modular Architecture Guardrails', () => {
  it('keeps every module inside decomposed export/renderer directories at or below 350 lines', () => {
    const violations: string[] = [];
    for (const relDir of TARGET_DOMAIN_DIRS) {
      const files = listTsFiles(relDir);
      expect(files.length).toBeGreaterThan(2);
      for (const file of files) {
        const lineCount = fs.readFileSync(file, 'utf8').split(/\r?\n/).length;
        if (lineCount > 350) {
          violations.push(`${path.relative(ROOT_DIR, file)}: ${lineCount} lines`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('keeps legacy entry files as thin backwards-compatible re-export facades', () => {
    for (const relFile of FACADE_FILES) {
      const absFile = path.join(ROOT_DIR, relFile);
      const lineCount = fs.readFileSync(absFile, 'utf8').split(/\r?\n/).length;
      expect(lineCount).toBeLessThanOrEqual(45);
    }
  });

  it('maintains a strictly acyclic dependency graph across all decomposed modules', () => {
    const allFiles = TARGET_DOMAIN_DIRS.flatMap(listTsFiles);
    const allowedSet = new Set(allFiles);
    const adj = new Map<string, string[]>();
    for (const file of allFiles) {
      adj.set(
        file,
        collectRelativeImports(file).filter((dep) => allowedSet.has(dep))
      );
    }

    const visiting = new Set<string>();
    const visited = new Set<string>();
    const cycles: string[] = [];

    const dfs = (node: string, stack: string[]) => {
      if (visited.has(node)) return;
      if (visiting.has(node)) {
        const cycleStart = stack.indexOf(node);
        cycles.push(
          stack
            .slice(cycleStart)
            .concat(node)
            .map((p) => path.relative(ROOT_DIR, p))
            .join(' -> ')
        );
        return;
      }
      visiting.add(node);
      for (const next of adj.get(node) || []) {
        dfs(next, [...stack, next]);
      }
      visiting.delete(node);
      visited.add(node);
    };

    for (const file of allFiles) {
      dfs(file, [file]);
    }
    expect(cycles).toEqual([]);
  });

  it('preserves full public APIs on all four legacy facade entrypoints', () => {
    expect(typeof snapshottersFacade.buildStandaloneWidgetSvg).toBe('function');
    expect(typeof snapshottersFacade.buildStandaloneBlueprintSvg).toBe('function');
    expect(typeof snapshottersFacade.buildStandaloneEngineSchematicSvg).toBe('function');
    expect(typeof snapshottersFacade.buildWidgetStoryboardFrames).toBe('function');
    expect(typeof snapshottersFacade.captureLiveLessonSnapshots).toBe('function');

    expect(typeof richTextFacade.escapeHtml).toBe('function');
    expect(typeof richTextFacade.formatLatexMathToExportHtml).toBe('function');
    expect(typeof richTextFacade.renderExportRichHtml).toBe('function');
    expect(typeof richTextFacade.renderExportRichMarkdown).toBe('function');

    expect(typeof lessonBookFacade.buildLessonExportHtml).toBe('function');
    expect(typeof lessonBookFacade.buildBookExportHtml).toBe('function');
    expect(typeof lessonBookFacade.buildLessonExportMarkdown).toBe('function');
    expect(typeof lessonBookFacade.buildBookExportMarkdown).toBe('function');
    expect(typeof lessonBookFacade.extractExportTypographyOptions).toBe('function');
    expect(typeof lessonBookFacade.resolvePaletteFromExportOptions).toBe('function');

    expect(typeof cardRendererFacade.resolveExportDimensions).toBe('function');
    expect(typeof cardRendererFacade.buildMicroCardExportTimeline).toBe('function');
    expect(typeof cardRendererFacade.evaluateExportTimelineAt).toBe('function');
    expect(typeof cardRendererFacade.drawMicroCardSceneFrame).toBe('function');
    expect(typeof cardRendererFacade.drawMicroCardStaticSnapshot).toBe('function');
    expect(typeof cardRendererFacade.drawBatchMicroCardSceneFrame).toBe('function');
  });
});

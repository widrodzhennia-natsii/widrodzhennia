import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSessionStore } from '../useSessionStore';
import {
  prefetchChunkOnce,
  shouldPrefetchInBackground,
} from '../../../hooks/useIdlePrefetch';

function walkSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name === 'node_modules' || entry.name === 'dist') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('Stage 6: Zustand selectors, lazy Andika font, and idle prefetch', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forbids bare useSessionStore() or useProfileStore() subscriptions across src/', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const files = walkSourceFiles(srcDir);
    const bareCallRegex = /\buse(?:Session|Profile)Store\(\s*\)/g;
    const violations: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (bareCallRegex.test(content)) {
        violations.push(path.relative(process.cwd(), file));
      }
      bareCallRegex.lastIndex = 0;
    }

    expect(violations).toEqual([]);
  });

  it('keeps @fontsource/andika out of main.tsx and routes it through lazy loader', () => {
    const mainSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/main.tsx'), 'utf8');
    const bridgeSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/core/state/comfort/comfortDomBridge.ts'),
      'utf8'
    );
    const loaderSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/loadEasyReadingFont.ts'),
      'utf8'
    );

    expect(mainSrc).not.toContain('@fontsource/andika');
    expect(mainSrc).toContain('@fontsource/noto-sans');
    expect(bridgeSrc).toContain('loadEasyReadingFont');
    expect(loaderSrc).toContain("import('@fontsource/andika/cyrillic-400.css')");
  });

  it('respects navigator.connection.saveData and deduplicates prefetch calls', () => {
    vi.stubGlobal('navigator', { connection: { saveData: true } });
    expect(shouldPrefetchInBackground()).toBe(false);

    const skippedImporter = vi.fn(() => Promise.resolve());
    prefetchChunkOnce('test:save-data', skippedImporter);
    expect(skippedImporter).not.toHaveBeenCalled();

    vi.stubGlobal('navigator', { connection: { saveData: false } });
    expect(shouldPrefetchInBackground()).toBe(true);

    const onceImporter = vi.fn(() => Promise.resolve());
    prefetchChunkOnce('test:once-key', onceImporter);
    prefetchChunkOnce('test:once-key', onceImporter);
    expect(onceImporter).toHaveBeenCalledTimes(1);
  });

  it('does not notify unrelated atomic subscribers when step or modal flags change', () => {
    const gradeChanges: string[] = [];
    const unsubscribe = useSessionStore.subscribe((state, prev) => {
      if (state.selectedGradeId !== prev.selectedGradeId) {
        gradeChanges.push(state.selectedGradeId);
      }
    });

    const initialStep = useSessionStore.getState().currentStepIndex;
    useSessionStore.setState({ currentStepIndex: initialStep + 1 });
    useSessionStore.getState().openGlossary('дріб', 'math');
    useSessionStore.getState().closeGlossary();

    expect(gradeChanges).toEqual([]);
    unsubscribe();
  });
});

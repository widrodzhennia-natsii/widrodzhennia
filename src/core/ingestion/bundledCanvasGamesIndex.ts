import type { CanvasGamePassport } from '../contracts/canvasGame.contract';
import type { SandboxPaletteMode } from '../contracts/campaign.contract';
import type { CanvasGameThemePolicy } from '../contracts/canvasGame.contract';
import {
  extractOrSynthesizeGamePassport,
  parsePassportDescriptor,
} from './canvasGamePassportParser';

import {
  getCanvasGamesAvailabilityRevision,
  getImportedCanvasGameEntry,
  hasImportedCanvasGame,
  isImportedCanvasGamesHydrated,
  listImportedCanvasGameEntries,
  registerImportedCanvasGame,
  resetImportedCanvasGamesRegistryForTests,
  setImportedCanvasGamesSnapshot,
  subscribeCanvasGamesAvailability,
} from './canvasGameAvailabilityStore';

export {
  getCanvasGamesAvailabilityRevision,
  isImportedCanvasGamesHydrated,
  registerImportedCanvasGame,
  resetImportedCanvasGamesRegistryForTests,
  subscribeCanvasGamesAvailability,
};

export interface BundledCanvasGameEntry {
  engineId: string;
  title: string;
  subjectId?: string;
  gradeId?: string;
  assetPath: string;
  entryFile: string;
  htmlContent: string;
  sandboxPalette: SandboxPaletteMode;
  themePolicy: CanvasGameThemePolicy;
  supportsCompactCard: boolean;
  passport: CanvasGamePassport;
}

function getDirPath(filePath: string): string {
  const norm = filePath.replace(/\\/g, '/');
  const idx = norm.lastIndexOf('/');
  return idx >= 0 ? norm.slice(0, idx) : '';
}

function parseGradeAndSubject(filePath: string): { gradeId?: string; subjectId?: string } {
  const norm = filePath.replace(/\\/g, '/');
  const m = norm.match(/\/content\/grades\/([^/]+)\/subjects\/([^/]+)\/games\//i);
  if (!m) return {};
  return { gradeId: m[1], subjectId: m[2] };
}

function buildBundledIndex(): BundledCanvasGameEntry[] {
  let htmlModules: Record<string, string> = {};
  let jsonDescModules: Record<string, string> = {};
  let yamlDescModules: Record<string, string> = {};

  try {
    htmlModules = import.meta.glob<string>('/content/grades/**/games/**/*.html', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    jsonDescModules = import.meta.glob<string>('/content/grades/**/games/**/game.json', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    yamlDescModules = import.meta.glob<string>('/content/grades/**/games/**/game.{yaml,yml}', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
  } catch {
    return [];
  }

  const descriptorByDir = new Map<string, CanvasGamePassport>();
  for (const [descPath, rawText] of [
    ...Object.entries(jsonDescModules),
    ...Object.entries(yamlDescModules),
  ]) {
    if (typeof rawText !== 'string') continue;
    const parsed = parsePassportDescriptor(rawText, descPath);
    if (parsed) {
      descriptorByDir.set(getDirPath(descPath), parsed);
    }
  }

  const entries: BundledCanvasGameEntry[] = [];
  for (const [assetPath, htmlContent] of Object.entries(htmlModules)) {
    if (typeof htmlContent !== 'string') continue;
    const dir = getDirPath(assetPath);
    const descriptor = descriptorByDir.get(dir);
    const inferred = extractOrSynthesizeGamePassport(htmlContent, assetPath);
    const passport: CanvasGamePassport = descriptor
      ? {
          ...inferred,
          ...descriptor,
          entryFile: descriptor.entryFile || inferred.entryFile,
        }
      : inferred;

    const { gradeId, subjectId } = parseGradeAndSubject(assetPath);
    const cleanEngineId = String(passport.engineId || '').trim().toLowerCase();
    if (!cleanEngineId) continue;

    entries.push({
      engineId: cleanEngineId,
      title: passport.title,
      subjectId: passport.subject || subjectId,
      gradeId,
      assetPath: assetPath.replace(/^\//, ''),
      entryFile: passport.entryFile || assetPath.split('/').pop() || 'index.html',
      htmlContent,
      sandboxPalette: passport.sandboxPalette || 'combine_theme',
      themePolicy: passport.themePolicy || 'user_toggle',
      supportsCompactCard: passport.supportsCompactCard !== false,
      passport: { ...passport, engineId: cleanEngineId },
    });
  }

  return entries;
}

let cachedEntries: BundledCanvasGameEntry[] | null = null;
let hydrationPromise: Promise<void> | null = null;

function getEntries(): BundledCanvasGameEntry[] {
  if (!cachedEntries) {
    cachedEntries = buildBundledIndex();
  }
  return cachedEntries;
}

export async function hydrateImportedCanvasGamesRegistry(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  if (isImportedCanvasGamesHydrated()) return;
  if (hydrationPromise) return hydrationPromise;

  hydrationPromise = (async () => {
    try {
      const { db } = await import('../storage/db');
      const rows = await db.listCanvasGames();
      setImportedCanvasGamesSnapshot(
        rows.map((r) => ({
          engineId: r.engineId,
          title: r.title,
          subjectId: r.subjectId,
        }))
      );
    } catch {
      // Ignore IndexedDB hydration failures in restricted environments
    } finally {
      hydrationPromise = null;
    }
  })();

  return hydrationPromise;
}

if (typeof indexedDB !== 'undefined') {
  void hydrateImportedCanvasGamesRegistry();
}

export function listBundledCanvasGames(subjectId?: string): BundledCanvasGameEntry[] {
  const all = getEntries();
  if (!subjectId) return all;
  const target = subjectId.trim().toLowerCase();
  return all.filter((e) => (e.subjectId || '').toLowerCase() === target);
}

export function findBundledCanvasGame(
  engineId: string,
  subjectId?: string
): BundledCanvasGameEntry | null {
  const cleanId = String(engineId || '').trim().toLowerCase();
  if (!cleanId) return null;
  const matches = getEntries().filter((e) => e.engineId === cleanId);
  if (matches.length === 0) return null;
  if (subjectId) {
    const targetSubj = subjectId.trim().toLowerCase();
    const scoped = matches.find((e) => (e.subjectId || '').toLowerCase() === targetSubj);
    if (scoped) return scoped;
  }
  return matches[0];
}

export function hasBundledCanvasGame(engineId: string): boolean {
  return Boolean(findBundledCanvasGame(engineId));
}

export function isExternalCanvasGameAvailable(
  engineId: string | undefined,
  subjectId?: string
): boolean {
  const cleanId = String(engineId || '').trim().toLowerCase();
  if (!cleanId) return false;
  if (hasImportedCanvasGame(cleanId)) return true;
  return Boolean(findBundledCanvasGame(cleanId, subjectId));
}

export function getExternalCanvasGameMeta(
  engineId: string | undefined,
  subjectId?: string
): {
  engineId: string;
  title: string;
  subjectId?: string;
  sourceKind: 'imported' | 'bundled';
} | null {
  const cleanId = String(engineId || '').trim().toLowerCase();
  if (!cleanId) return null;
  const imported = getImportedCanvasGameEntry(cleanId);
  if (imported) {
    return {
      engineId: imported.engineId,
      title: imported.title,
      subjectId: imported.subjectId,
      sourceKind: 'imported',
    };
  }
  const bundled = findBundledCanvasGame(cleanId, subjectId);
  if (bundled) {
    return {
      engineId: bundled.engineId,
      title: bundled.title,
      subjectId: bundled.subjectId,
      sourceKind: 'bundled',
    };
  }
  return null;
}

export function listAvailableExternalCanvasGameIds(subjectId?: string): string[] {
  const bundled = listBundledCanvasGames(subjectId).map((e) => e.engineId);
  const imported = listImportedCanvasGameEntries(subjectId).map((e) => e.engineId);
  return Array.from(new Set([...bundled, ...imported]));
}

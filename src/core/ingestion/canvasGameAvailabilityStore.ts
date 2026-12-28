export interface ImportedCanvasGameEntry {
  engineId: string;
  title: string;
  subjectId?: string;
}

const importedGamesByEngineId = new Map<string, ImportedCanvasGameEntry>();
const availabilityListeners = new Set<() => void>();

let availabilityRevision = 0;
let importedHydrated = false;

function normalizeEngineId(engineId: string | undefined): string {
  return String(engineId || '').trim().toLowerCase();
}

function emitAvailabilityChange(): void {
  availabilityRevision += 1;
  availabilityListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function subscribeCanvasGamesAvailability(listener: () => void): () => void {
  availabilityListeners.add(listener);
  return () => {
    availabilityListeners.delete(listener);
  };
}

export function getCanvasGamesAvailabilityRevision(): number {
  return availabilityRevision;
}

export function isImportedCanvasGamesHydrated(): boolean {
  return importedHydrated;
}

export function setImportedCanvasGamesSnapshot(entries: ImportedCanvasGameEntry[]): void {
  importedGamesByEngineId.clear();
  for (const entry of entries) {
    const cleanId = normalizeEngineId(entry.engineId);
    if (!cleanId) continue;
    importedGamesByEngineId.set(cleanId, {
      engineId: cleanId,
      title: entry.title || cleanId,
      subjectId: entry.subjectId,
    });
  }
  importedHydrated = true;
  emitAvailabilityChange();
}

export function registerImportedCanvasGame(entry: ImportedCanvasGameEntry): void {
  const cleanId = normalizeEngineId(entry.engineId);
  if (!cleanId) return;
  importedGamesByEngineId.set(cleanId, {
    engineId: cleanId,
    title: entry.title || cleanId,
    subjectId: entry.subjectId,
  });
  importedHydrated = true;
  emitAvailabilityChange();
}

export function unregisterImportedCanvasGames(engineIds: string[]): void {
  let changed = false;
  for (const rawId of engineIds) {
    const cleanId = normalizeEngineId(rawId);
    if (cleanId && importedGamesByEngineId.delete(cleanId)) {
      changed = true;
    }
  }
  if (changed) {
    emitAvailabilityChange();
  }
}

export function hasImportedCanvasGame(engineId: string | undefined): boolean {
  const cleanId = normalizeEngineId(engineId);
  if (!cleanId) return false;
  return importedGamesByEngineId.has(cleanId);
}

export function getImportedCanvasGameEntry(
  engineId: string | undefined
): ImportedCanvasGameEntry | null {
  const cleanId = normalizeEngineId(engineId);
  if (!cleanId) return null;
  return importedGamesByEngineId.get(cleanId) || null;
}

export function listImportedCanvasGameEntries(subjectId?: string): ImportedCanvasGameEntry[] {
  const all = Array.from(importedGamesByEngineId.values());
  if (!subjectId) return all;
  const target = subjectId.trim().toLowerCase();
  return all.filter((e) => !e.subjectId || e.subjectId.toLowerCase() === target);
}

export function resetImportedCanvasGamesRegistryForTests(): void {
  importedGamesByEngineId.clear();
  importedHydrated = false;
  emitAvailabilityChange();
}

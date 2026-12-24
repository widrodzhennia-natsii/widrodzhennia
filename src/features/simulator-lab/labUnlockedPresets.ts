import { readJson, writeJson } from '../../core/storage/safeLocalStorage';
import { STORAGE_KEYS } from '../../core/storage/storageRegistry';

export function loadUnlockedLabPresets(): string[] {
  return readJson<string[]>(
    STORAGE_KEYS.UNLOCKED_LAB_PRESETS,
    [],
    (v): v is string[] => Array.isArray(v)
  );
}

export function saveUnlockedLabPresets(presetIds: string[]): void {
  writeJson(STORAGE_KEYS.UNLOCKED_LAB_PRESETS, presetIds);
}

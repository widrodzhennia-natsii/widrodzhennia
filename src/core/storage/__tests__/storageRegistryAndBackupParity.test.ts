import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORAGE_KEYS,
  STORAGE_REGISTRY,
  getBackupStorageKeys,
  isBackupEligibleKey,
} from '../storageRegistry';
import {
  listStorageKeys,
  readJson,
  readJsonDetailed,
  readRaw,
  removeStorageKey,
  writeJson,
  writeRaw,
} from '../safeLocalStorage';
import { db } from '../db';
import { useMasteryStore } from '../../state/useMasteryStore';
import {
  exportFullBackupArchive,
  restoreFullBackupArchive,
} from '../../../services/fullBackupService';

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
  };
}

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

describe('Stage 7: Unified storage registry, safeLocalStorage, backup parity, and hydration', () => {
  let memoryStorage: Storage;

  beforeEach(() => {
    memoryStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memoryStorage);
    vi.stubGlobal('window', { localStorage: memoryStorage });
    useMasteryStore.setState({
      conceptMastery: {},
      misconceptions: [],
      hydrated: false,
      hydrationStatus: 'idle',
      hydrationError: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('forbids direct localStorage.* calls outside safeLocalStorage.ts and crash-guard.ts', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const files = walkSourceFiles(srcDir);
    const allowed = new Set([
      path.normalize('src/core/storage/safeLocalStorage.ts'),
      path.normalize('src/core/storage/crash-guard.ts'),
    ]);
    const violations: string[] = [];

    for (const file of files) {
      const rel = path.normalize(path.relative(process.cwd(), file));
      if (allowed.has(rel)) continue;
      const content = fs.readFileSync(file, 'utf8');
      if (/\blocalStorage\./.test(content)) {
        violations.push(rel);
      }
    }

    expect(violations).toEqual([]);
  });

  it('classifies every STORAGE_KEYS entry in STORAGE_REGISTRY and excludes drafts/locks/caches from backup', () => {
    const allKeys = Object.values(STORAGE_KEYS);
    expect(new Set(allKeys).size).toBe(allKeys.length);

    for (const key of allKeys) {
      expect(STORAGE_REGISTRY[key]).toBeDefined();
    }

    expect(isBackupEligibleKey(STORAGE_KEYS.PROFILE)).toBe(true);
    expect(isBackupEligibleKey(STORAGE_KEYS.LEGACY_PROGRESS)).toBe(false);
    expect(isBackupEligibleKey(STORAGE_KEYS.AUTHOR_SESSION)).toBe(false);
    expect(isBackupEligibleKey(STORAGE_KEYS.AUTHOR_GATE_CONFIG)).toBe(false);
    expect(isBackupEligibleKey(STORAGE_KEYS.DELETE_MODE)).toBe(false);
    expect(isBackupEligibleKey(STORAGE_KEYS.FLASH_BUFFER)).toBe(false);
    expect(isBackupEligibleKey(STORAGE_KEYS.RECENT_DEV_SCENARIOS)).toBe(false);
    expect(isBackupEligibleKey(STORAGE_KEYS.AUTHOR_LESSON_DRAFT)).toBe(false);
    expect(isBackupEligibleKey(STORAGE_KEYS.IMPORTER_DRAFT)).toBe(false);
    expect(isBackupEligibleKey(STORAGE_KEYS.PROMPT_BUILDER_DRAFT)).toBe(false);
  });

  it('safeLocalStorage handles round-trip, corrupt JSON, quota exceeded, and unavailable storage', () => {
    expect(writeJson(STORAGE_KEYS.THEME, { mode: 'paper' })).toEqual({ ok: true });
    expect(readJson(STORAGE_KEYS.THEME, { mode: 'default' })).toEqual({ mode: 'paper' });
    expect(listStorageKeys()).toContain(STORAGE_KEYS.THEME);

    // Corrupt JSON
    writeRaw(STORAGE_KEYS.THEME, '{broken-json');
    expect(readJson(STORAGE_KEYS.THEME, { mode: 'fallback' })).toEqual({ mode: 'fallback' });
    const detailedCorrupt = readJsonDetailed(STORAGE_KEYS.THEME, { mode: 'fallback' });
    expect(detailedCorrupt.ok).toBe(false);
    if (!detailedCorrupt.ok) {
      expect(detailedCorrupt.reason).toBe('corrupt');
    }

    expect(removeStorageKey(STORAGE_KEYS.THEME)).toEqual({ ok: true });
    expect(readRaw(STORAGE_KEYS.THEME)).toBeNull();

    // Quota exceeded
    const quotaStorage: Storage = {
      ...createMemoryStorage(),
      setItem() {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      },
    };
    vi.stubGlobal('window', { localStorage: quotaStorage });
    const quotaRes = writeRaw(STORAGE_KEYS.CUSTOM_BOOKS, '[]');
    expect(quotaRes.ok).toBe(false);
    if (!quotaRes.ok) {
      expect(quotaRes.reason).toBe('quota');
    }

    // Unavailable storage
    vi.stubGlobal('localStorage', undefined);
    vi.stubGlobal('window', {});
    expect(readRaw(STORAGE_KEYS.PROFILE)).toBeNull();
    expect(writeRaw(STORAGE_KEYS.PROFILE, '{}')).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('exports only backup-eligible keys, populates profile manifest stats from real key, and rolls back on restore quota failure', async () => {
    vi.spyOn(db.campaigns, 'toArray').mockResolvedValue([]);
    vi.spyOn(db.lessons, 'toArray').mockResolvedValue([]);
    vi.spyOn(db.glossaryTerms, 'toArray').mockResolvedValue([]);
    vi.spyOn(db.srsCards, 'toArray').mockResolvedValue([]);
    vi.spyOn(db.studentNotes, 'toArray').mockResolvedValue([]);
    vi.spyOn(db.bookReaderMarks, 'toArray').mockResolvedValue([]);
    vi.spyOn(db.diaryEntries, 'toArray').mockResolvedValue([]);
    vi.spyOn(db.studyScheduleBlocks, 'toArray').mockResolvedValue([]);
    vi.spyOn(db.conceptMastery, 'toArray').mockResolvedValue([]);
    vi.spyOn(db.misconceptionLogs, 'toArray').mockResolvedValue([]);
    vi.spyOn(db, 'getAllMicroFeedProgress').mockResolvedValue([]);
    vi.spyOn(db, 'transaction').mockImplementation((async (...args: unknown[]) => {
      const fn = args[args.length - 1];
      if (typeof fn === 'function') {
        await (fn as () => Promise<void>)();
      }
    }) as typeof db.transaction);
    vi.spyOn(db.campaigns, 'clear').mockResolvedValue();
    vi.spyOn(db.lessons, 'clear').mockResolvedValue();
    vi.spyOn(db.glossaryTerms, 'clear').mockResolvedValue();
    vi.spyOn(db.srsCards, 'clear').mockResolvedValue();
    vi.spyOn(db.studentNotes, 'clear').mockResolvedValue();
    vi.spyOn(db.bookReaderMarks, 'clear').mockResolvedValue();
    vi.spyOn(db.diaryEntries, 'clear').mockResolvedValue();
    vi.spyOn(db.studyScheduleBlocks, 'clear').mockResolvedValue();
    vi.spyOn(db.conceptMastery, 'clear').mockResolvedValue();
    vi.spyOn(db.misconceptionLogs, 'clear').mockResolvedValue();
    vi.spyOn(db.microFeedProgress, 'clear').mockResolvedValue();

    // Populate ALL backup-eligible keys + excluded keys
    const backupKeys = getBackupStorageKeys();
    for (const key of backupKeys) {
      if (key === STORAGE_KEYS.PROFILE) {
        writeJson(key, {
          studentName: 'Тестовий Учень',
          completedQuestIds: ['q1', 'q2', 'q3'],
        });
      } else if (key === STORAGE_KEYS.PBL_PROJECTS) {
        writeJson(key, { state: { projects: [{ id: 'p1' }, { id: 'p2' }] } });
      } else {
        writeJson(key, { ok: true, key });
      }
    }

    // Excluded keys must never appear in backup archive
    writeJson(STORAGE_KEYS.AUTHOR_SESSION, { unlockedAt: 1, expiresAt: 9999999999999 });
    writeJson(STORAGE_KEYS.AUTHOR_GATE_CONFIG, { gateMode: 'pin', pinCode: '4321' });
    writeRaw(STORAGE_KEYS.DELETE_MODE, 'true');
    writeJson(STORAGE_KEYS.AUTHOR_LESSON_DRAFT, { title: 'draft' });
    writeJson(STORAGE_KEYS.FLASH_BUFFER, { stepIndex: 2 });
    writeJson(STORAGE_KEYS.LEGACY_PROGRESS, { completedTaskIds: ['old'] });
    writeJson(STORAGE_KEYS.RECENT_DEV_SCENARIOS, ['sc1']);

    const { blob, manifest } = await exportFullBackupArchive();
    expect(manifest.stats.studentName).toBe('Тестовий Учень');
    expect(manifest.stats.questsCount).toBe(3);
    expect(manifest.stats.pblProjectsCount).toBe(2);
    expect(manifest.stats.localStorageKeysCount).toBe(backupKeys.length);

    // Clear eligible keys and restore from archive
    const backupBytes = new Uint8Array(await blob.arrayBuffer());
    const backupFile = {
      arrayBuffer: async () => backupBytes.buffer.slice(backupBytes.byteOffset, backupBytes.byteOffset + backupBytes.byteLength),
    } as File;

    // Modify profile, remove excluded assertion check
    memoryStorage.clear();
    writeJson(STORAGE_KEYS.AUTHOR_SESSION, { keep: true });
    const restoredManifest = await restoreFullBackupArchive(backupFile, { mode: 'overwrite' });
    expect(restoredManifest.stats.studentName).toBe('Тестовий Учень');
    expect(readJson<{ studentName: string }>(STORAGE_KEYS.PROFILE, { studentName: '' }).studentName).toBe(
      'Тестовий Учень'
    );
    for (const key of backupKeys) {
      expect(readRaw(key)).not.toBeNull();
    }
    // Excluded local session lock remains untouched across overwrite restore
    expect(readJson<{ keep?: boolean }>(STORAGE_KEYS.AUTHOR_SESSION, {})).toEqual({ keep: true });

    // Rollback on quota error during overwrite restore
    const originalData = new Map<string, string>();
    for (const k of listStorageKeys()) {
      const v = readRaw(k);
      if (v !== null) originalData.set(k, v);
    }
    const baseSetItem = memoryStorage.setItem.bind(memoryStorage);
    let writeCalls = 0;
    const failingStorage: Storage = {
      get length() {
        return memoryStorage.length;
      },
      clear: () => memoryStorage.clear(),
      getItem: (k: string) => memoryStorage.getItem(k),
      key: (i: number) => memoryStorage.key(i),
      removeItem: (k: string) => memoryStorage.removeItem(k),
      setItem: (k: string, v: string) => {
        writeCalls += 1;
        if (writeCalls === 3) {
          const err = new Error('Quota exceeded');
          err.name = 'QuotaExceededError';
          throw err;
        }
        baseSetItem(k, v);
      },
    };
    vi.stubGlobal('localStorage', failingStorage);
    vi.stubGlobal('window', { localStorage: failingStorage });

    await expect(restoreFullBackupArchive(backupFile, { mode: 'overwrite' })).rejects.toThrow(
      'Недостатньо місця'
    );
    expect(readRaw(STORAGE_KEYS.PROFILE)).toBe(originalData.get(STORAGE_KEYS.PROFILE));
  });

  it('tracks useMasteryStore hydration transitions idle -> loading -> ready and error -> retryHydration', async () => {
    const getMasterySpy = vi
      .spyOn(db, 'getAllConceptMastery')
      .mockRejectedValueOnce(new Error('DB locked'))
      .mockResolvedValueOnce([
        {
          conceptId: 'fractions_add',
          conceptLabel: 'Додавання дробів',
          subjectId: 'math',
          masteryScore: 0.72,
          attemptsCount: 2,
          firstTrySuccessCount: 1,
          hintsUsedCount: 0,
          avgResponseMs: 5000,
          lastPracticedAt: 100,
        },
      ]);
    vi.spyOn(db, 'getAllMisconceptionLogs').mockResolvedValue([]);

    expect(useMasteryStore.getState().hydrationStatus).toBe('idle');
    await useMasteryStore.getState().hydrateMastery();

    expect(useMasteryStore.getState().hydrationStatus).toBe('error');
    expect(useMasteryStore.getState().hydrated).toBe(false);
    expect(useMasteryStore.getState().hydrationError).toBe('DB locked');

    await useMasteryStore.getState().retryHydration();

    expect(getMasterySpy).toHaveBeenCalledTimes(2);
    expect(useMasteryStore.getState().hydrationStatus).toBe('ready');
    expect(useMasteryStore.getState().hydrated).toBe(true);
    expect(useMasteryStore.getState().hydrationError).toBeNull();
    expect(useMasteryStore.getState().conceptMastery.fractions_add.masteryScore).toBe(0.72);
  });
});

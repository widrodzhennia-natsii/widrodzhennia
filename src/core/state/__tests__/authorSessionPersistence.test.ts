import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTHOR_SESSION_STORAGE_KEY,
  DEFAULT_AUTHOR_SESSION_TTL_HOURS,
  clearPersistedAuthorSession,
  createPersistedAuthorSession,
  loadPersistedAuthorSession,
  patchPersistedAuthorSession,
  savePersistedAuthorSession,
  touchPersistedAuthorSession,
} from '../authorSessionPersistence';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    get length() {
      return store.size;
    },
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
  };
}

describe('authorSessionPersistence', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('persists unlocked session before expiration and clears it once expired', () => {
    const t0 = 1_700_000_000_000;
    const session = createPersistedAuthorSession(4, t0, {
      inStudio: true,
      returnView: 'bookshelf',
      gradeId: 'grade_7',
      subjectId: 'physics-7',
      chapterId: 'ch-1',
    });
    savePersistedAuthorSession(session);

    const loadedBeforeExpiry = loadPersistedAuthorSession(t0 + 2 * 3_600_000);
    expect(loadedBeforeExpiry).not.toBeNull();
    expect(loadedBeforeExpiry?.inStudio).toBe(true);
    expect(loadedBeforeExpiry?.returnView).toBe('bookshelf');
    expect(loadedBeforeExpiry?.gradeId).toBe('grade_7');
    expect(loadedBeforeExpiry?.subjectId).toBe('physics-7');
    expect(loadedBeforeExpiry?.chapterId).toBe('ch-1');

    const loadedAfterExpiry = loadPersistedAuthorSession(t0 + 5 * 3_600_000);
    expect(loadedAfterExpiry).toBeNull();
    expect(localStorage.getItem(AUTHOR_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('never stores author_studio as returnView', () => {
    const t0 = 1_700_000_000_000;
    savePersistedAuthorSession(
      createPersistedAuthorSession(DEFAULT_AUTHOR_SESSION_TTL_HOURS, t0, {
        inStudio: true,
        returnView: 'author_studio',
      })
    );
    const loaded = loadPersistedAuthorSession(t0 + 1000);
    expect(loaded?.returnView).toBe('bookshelf');
  });

  it('patches studio location without losing unlock timestamps and slides TTL on touch', () => {
    const t0 = 1_700_000_000_000;
    savePersistedAuthorSession(createPersistedAuthorSession(4, t0, { inStudio: true }));

    const patched = patchPersistedAuthorSession(
      { inStudio: false, gradeId: 'grade_6', subjectId: 'math-6' },
      t0 + 10_000
    );
    expect(patched?.unlockedAt).toBe(t0);
    expect(patched?.inStudio).toBe(false);
    expect(patched?.gradeId).toBe('grade_6');

    // Too soon to slide (<25% elapsed)
    const notSlid = touchPersistedAuthorSession(4, t0 + 15 * 60_000);
    expect(notSlid?.expiresAt).toBe(t0 + 4 * 3_600_000);

    // After >25% elapsed, sliding refresh advances expiresAt
    const slidAt = t0 + 2 * 3_600_000;
    const slid = touchPersistedAuthorSession(4, slidAt);
    expect(slid?.expiresAt).toBe(slidAt + 4 * 3_600_000);

    clearPersistedAuthorSession();
    expect(loadPersistedAuthorSession(slidAt)).toBeNull();
  });

  it('rehydrates useAuthorGateStore and useSessionStore straight into Author Studio after reload', async () => {
    const now = Date.now();
    savePersistedAuthorSession(
      createPersistedAuthorSession(8, now, {
        inStudio: true,
        returnView: 'subject_hub',
        gradeId: 'grade_8',
        subjectId: 'algebra-8',
        chapterId: 'lesson-3',
      })
    );

    vi.resetModules();
    const { useAuthorGateStore } = await import('../useAuthorGateStore');
    const { useSessionStore } = await import('../useSessionStore');

    expect(useAuthorGateStore.getState().isAuthorUnlocked).toBe(true);
    expect(useSessionStore.getState().activeView).toBe('author_studio');
    expect(useSessionStore.getState().authorStudioReturnView).toBe('subject_hub');
    expect(useSessionStore.getState().selectedGradeId).toBe('grade_8');
    expect(useSessionStore.getState().selectedSubjectId).toBe('algebra-8');

    // Leaving workshop keeps unlock active so re-entry skips captcha
    useSessionStore.getState().setActiveView('bookshelf');
    expect(loadPersistedAuthorSession()?.inStudio).toBe(false);
    expect(useAuthorGateStore.getState().isAuthorUnlocked).toBe(true);

    let entered = false;
    useAuthorGateStore.getState().requestAuthorAccess(() => {
      entered = true;
    });
    expect(entered).toBe(true);
    expect(useAuthorGateStore.getState().isGateModalOpen).toBe(false);

    // Explicit lock wipes persisted session immediately
    useAuthorGateStore.getState().lockAuthorSession();
    expect(useAuthorGateStore.getState().isAuthorUnlocked).toBe(false);
    expect(loadPersistedAuthorSession()).toBeNull();
  });

  it('does not unlock or restore workshop when persisted session is expired on boot', async () => {
    const past = Date.now() - 10 * 3_600_000;
    savePersistedAuthorSession(
      createPersistedAuthorSession(4, past, {
        inStudio: true,
        returnView: 'bookshelf',
      })
    );

    vi.resetModules();
    const { useAuthorGateStore } = await import('../useAuthorGateStore');
    const { useSessionStore } = await import('../useSessionStore');

    expect(useAuthorGateStore.getState().isAuthorUnlocked).toBe(false);
    expect(useSessionStore.getState().activeView).not.toBe('author_studio');
  });

  it('persists configurable sessionTtlHours via setGateConfig', async () => {
    vi.resetModules();
    const { useAuthorGateStore } = await import('../useAuthorGateStore');

    useAuthorGateStore.getState().unlockAuthorSession();
    useAuthorGateStore.getState().setGateConfig('pin', '1234', 24);
    expect(useAuthorGateStore.getState().sessionTtlHours).toBe(24);
    expect(useAuthorGateStore.getState().pinCode).toBe('1234');

    const loaded = loadPersistedAuthorSession();
    expect(loaded).not.toBeNull();
    const hoursLeft = (loaded!.expiresAt - Date.now()) / 3_600_000;
    expect(hoursLeft).toBeGreaterThan(23.9);
  });
});

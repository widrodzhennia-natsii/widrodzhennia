import { create } from 'zustand';
import {
  AUTHOR_SESSION_STORAGE_KEY,
  DEFAULT_AUTHOR_SESSION_TTL_HOURS,
  clearPersistedAuthorSession,
  createPersistedAuthorSession,
  loadPersistedAuthorSession,
  normalizeAuthorSessionTtlHours,
  savePersistedAuthorSession,
  touchPersistedAuthorSession,
} from './authorSessionPersistence';
import { readJson, writeJson } from '../storage/safeLocalStorage';
import { STORAGE_KEYS } from '../storage/storageRegistry';

const GATE_CONFIG_STORAGE_KEY = STORAGE_KEYS.AUTHOR_GATE_CONFIG;

export type AuthorGateMode = 'math' | 'pin';

interface AuthorGateConfig {
  gateMode: AuthorGateMode;
  pinCode: string; // 4-digit PIN when gateMode === 'pin'
  sessionTtlHours: number;
}

const DEFAULT_CONFIG: AuthorGateConfig = {
  gateMode: 'math',
  pinCode: '2025',
  sessionTtlHours: DEFAULT_AUTHOR_SESSION_TTL_HOURS,
};

const loadConfig = (): AuthorGateConfig => {
  const parsed = readJson<Partial<AuthorGateConfig> | null>(
    GATE_CONFIG_STORAGE_KEY,
    null,
    (v): v is Partial<AuthorGateConfig> => Boolean(v && typeof v === 'object')
  );
  if (!parsed) return DEFAULT_CONFIG;
  return {
    gateMode: parsed.gateMode === 'pin' ? 'pin' : 'math',
    pinCode: /^\d{4}$/.test(String(parsed.pinCode || '')) ? String(parsed.pinCode) : '2025',
    sessionTtlHours: normalizeAuthorSessionTtlHours(parsed.sessionTtlHours),
  };
};

const persistConfig = (cfg: AuthorGateConfig) => {
  writeJson(GATE_CONFIG_STORAGE_KEY, cfg);
};

interface AuthorGateState extends AuthorGateConfig {
  isAuthorUnlocked: boolean;
  isGateModalOpen: boolean;
  onUnlockCallback: (() => void) | null;
  requestAuthorAccess: (onUnlocked: () => void) => void;
  closeGateModal: () => void;
  unlockAuthorSession: () => void;
  touchAuthorSession: (force?: boolean) => void;
  lockAuthorSession: () => void;
  setGateConfig: (mode: AuthorGateMode, pinCode?: string, sessionTtlHours?: number) => void;
}

const initial = loadConfig();
const initialSession = loadPersistedAuthorSession();

export const useAuthorGateStore = create<AuthorGateState>((set, get) => ({
  gateMode: initial.gateMode,
  pinCode: initial.pinCode,
  sessionTtlHours: initial.sessionTtlHours,
  isAuthorUnlocked: Boolean(initialSession),
  isGateModalOpen: false,
  onUnlockCallback: null,

  requestAuthorAccess: (onUnlocked) => {
    const activeSession = loadPersistedAuthorSession();
    if (activeSession) {
      touchPersistedAuthorSession(get().sessionTtlHours);
      if (!get().isAuthorUnlocked) {
        set({ isAuthorUnlocked: true });
      }
      onUnlocked();
      return;
    }
    if (get().isAuthorUnlocked) {
      set({ isAuthorUnlocked: false });
    }
    set({
      isGateModalOpen: true,
      onUnlockCallback: onUnlocked,
    });
  },

  closeGateModal: () => set({ isGateModalOpen: false, onUnlockCallback: null }),

  unlockAuthorSession: () => {
    const cb = get().onUnlockCallback;
    savePersistedAuthorSession(createPersistedAuthorSession(get().sessionTtlHours));
    set({
      isAuthorUnlocked: true,
      isGateModalOpen: false,
      onUnlockCallback: null,
    });
    cb?.();
  },

  touchAuthorSession: (force = false) => {
    if (!get().isAuthorUnlocked) return;
    touchPersistedAuthorSession(get().sessionTtlHours, Date.now(), force);
  },

  lockAuthorSession: () => {
    clearPersistedAuthorSession();
    set({ isAuthorUnlocked: false });
  },

  setGateConfig: (gateMode, pinCode, sessionTtlHours) => {
    const safePin =
      pinCode && /^\d{4}$/.test(pinCode) ? pinCode : get().pinCode || '2025';
    const safeTtl =
      sessionTtlHours !== undefined
        ? normalizeAuthorSessionTtlHours(sessionTtlHours)
        : get().sessionTtlHours;
    const next = { gateMode, pinCode: safePin, sessionTtlHours: safeTtl };
    persistConfig(next);
    if (get().isAuthorUnlocked) {
      touchPersistedAuthorSession(safeTtl, Date.now(), true);
    }
    set(next);
  },
}));

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key === AUTHOR_SESSION_STORAGE_KEY) {
      useAuthorGateStore.setState({
        isAuthorUnlocked: Boolean(loadPersistedAuthorSession()),
      });
    }
  });
}

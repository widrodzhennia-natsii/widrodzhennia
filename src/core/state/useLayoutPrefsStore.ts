import { create } from 'zustand';
import { readJson, writeJson } from '../storage/safeLocalStorage';
import { STORAGE_KEYS } from '../storage/storageRegistry';

export type DensityPreference = 'auto' | 'slides' | 'cascade' | 'document';
export type ResolvedDensityMode = 'slides' | 'cascade' | 'document';

const LAYOUT_PREFS_STORAGE_KEY = STORAGE_KEYS.LAYOUT_PREFS;

interface PersistedLayoutPrefs {
  densityMode: DensityPreference;
  isDocumentExpanded: boolean;
  bookPageMode: boolean;
  prolongedAnimations: boolean;
  autoPlayDialoguesInDoc: boolean;
}

const DEFAULT_PREFS: PersistedLayoutPrefs = {
  densityMode: 'auto',
  isDocumentExpanded: false,
  bookPageMode: false,
  prolongedAnimations: false,
  autoPlayDialoguesInDoc: false,
};

const loadLayoutPrefs = (): PersistedLayoutPrefs => {
  const parsed = readJson<Partial<PersistedLayoutPrefs> | null>(LAYOUT_PREFS_STORAGE_KEY, null);
  if (!parsed || typeof parsed !== 'object') return DEFAULT_PREFS;
  const validModes: DensityPreference[] = ['auto', 'slides', 'cascade', 'document'];
  return {
    densityMode:
      parsed.densityMode && validModes.includes(parsed.densityMode) ? parsed.densityMode : 'auto',
    isDocumentExpanded: Boolean(parsed.isDocumentExpanded),
    bookPageMode: Boolean(parsed.bookPageMode),
    prolongedAnimations: Boolean(parsed.prolongedAnimations),
    autoPlayDialoguesInDoc: Boolean(parsed.autoPlayDialoguesInDoc),
  };
};

const saveLayoutPrefs = (prefs: PersistedLayoutPrefs) => {
  writeJson(LAYOUT_PREFS_STORAGE_KEY, prefs);
};

export function resolveEffectiveDensity(
  preference: DensityPreference,
  viewportWidth: number
): ResolvedDensityMode {
  if (preference !== 'auto') return preference;
  if (viewportWidth < 680) return 'slides';
  if (viewportWidth < 1120) return 'cascade';
  return 'document';
}

interface LayoutPrefsState extends PersistedLayoutPrefs {
  docScrollPercent: number;
  docActiveStepIndex: number;
  setDensityMode: (mode: DensityPreference) => void;
  cycleDensityMode: () => void;
  setDocumentExpanded: (expanded: boolean) => void;
  toggleDocumentExpanded: () => void;
  setBookPageMode: (enabled: boolean) => void;
  toggleBookPageMode: () => void;
  setProlongedAnimations: (enabled: boolean) => void;
  toggleProlongedAnimations: () => void;
  setAutoPlayDialoguesInDoc: (enabled: boolean) => void;
  toggleAutoPlayDialoguesInDoc: () => void;
  setDocReadingProgress: (scrollPercent: number, activeStepIndex: number) => void;
}

const initialPrefs = loadLayoutPrefs();

export const useLayoutPrefsStore = create<LayoutPrefsState>((set, get) => ({
  ...initialPrefs,
  docScrollPercent: 0,
  docActiveStepIndex: 0,

  setDensityMode: (densityMode) =>
    set((state) => {
      const next: PersistedLayoutPrefs = {
        densityMode,
        isDocumentExpanded: state.isDocumentExpanded,
        bookPageMode: densityMode === 'slides' ? false : state.bookPageMode,
        prolongedAnimations: state.prolongedAnimations,
        autoPlayDialoguesInDoc: state.autoPlayDialoguesInDoc,
      };
      saveLayoutPrefs(next);
      return { densityMode, bookPageMode: next.bookPageMode };
    }),

  cycleDensityMode: () => {
    const order: DensityPreference[] = ['slides', 'cascade', 'document', 'auto'];
    const cur = get().densityMode;
    const nextMode = order[(order.indexOf(cur) + 1) % order.length];
    get().setDensityMode(nextMode);
  },

  setDocumentExpanded: (isDocumentExpanded) =>
    set((state) => {
      const next: PersistedLayoutPrefs = {
        densityMode: state.densityMode,
        isDocumentExpanded,
        bookPageMode: state.bookPageMode,
        prolongedAnimations: state.prolongedAnimations,
        autoPlayDialoguesInDoc: state.autoPlayDialoguesInDoc,
      };
      saveLayoutPrefs(next);
      return { isDocumentExpanded };
    }),

  toggleDocumentExpanded: () => {
    get().setDocumentExpanded(!get().isDocumentExpanded);
  },

  setBookPageMode: (bookPageMode) =>
    set((state) => {
      const nextDensity: DensityPreference = bookPageMode ? 'document' : state.densityMode;
      const next: PersistedLayoutPrefs = {
        densityMode: nextDensity,
        isDocumentExpanded: state.isDocumentExpanded,
        bookPageMode,
        prolongedAnimations: state.prolongedAnimations,
        autoPlayDialoguesInDoc: state.autoPlayDialoguesInDoc,
      };
      saveLayoutPrefs(next);
      return { bookPageMode, densityMode: nextDensity };
    }),

  toggleBookPageMode: () => {
    get().setBookPageMode(!get().bookPageMode);
  },

  setProlongedAnimations: (prolongedAnimations) =>
    set((state) => {
      const next: PersistedLayoutPrefs = {
        densityMode: state.densityMode,
        isDocumentExpanded: state.isDocumentExpanded,
        bookPageMode: state.bookPageMode,
        prolongedAnimations,
        autoPlayDialoguesInDoc: state.autoPlayDialoguesInDoc,
      };
      saveLayoutPrefs(next);
      return { prolongedAnimations };
    }),

  toggleProlongedAnimations: () => {
    get().setProlongedAnimations(!get().prolongedAnimations);
  },

  setAutoPlayDialoguesInDoc: (autoPlayDialoguesInDoc) =>
    set((state) => {
      const next: PersistedLayoutPrefs = {
        densityMode: state.densityMode,
        isDocumentExpanded: state.isDocumentExpanded,
        bookPageMode: state.bookPageMode,
        prolongedAnimations: state.prolongedAnimations,
        autoPlayDialoguesInDoc,
      };
      saveLayoutPrefs(next);
      return { autoPlayDialoguesInDoc };
    }),

  toggleAutoPlayDialoguesInDoc: () => {
    get().setAutoPlayDialoguesInDoc(!get().autoPlayDialoguesInDoc);
  },

  setDocReadingProgress: (scrollPercent, activeStepIndex) =>
    set((state) => {
      const clampedPct = Math.max(0, Math.min(100, Math.round(scrollPercent)));
      const clampedIdx = Math.max(0, activeStepIndex);
      if (state.docScrollPercent === clampedPct && state.docActiveStepIndex === clampedIdx) {
        return state;
      }
      return { docScrollPercent: clampedPct, docActiveStepIndex: clampedIdx };
    }),
}));

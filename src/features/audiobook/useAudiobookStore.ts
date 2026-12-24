import { create } from 'zustand';
import { db, StoredAudiobookCache } from '../../core/storage/db';
import { AUDIOBOOK_CATALOG, AudiobookWork } from './audiobookCatalog';
import { readJson, writeJson } from '../../core/storage/safeLocalStorage';
import { STORAGE_KEYS } from '../../core/storage/storageRegistry';

export type AudiobookSpeed = 0.75 | 1 | 1.15 | 1.25 | 1.5;

const PREFS_KEY = STORAGE_KEYS.AUDIOBOOK_PREFS;

interface PersistedAudiobookPrefs {
  positionsByTrack: Record<string, number>;
  playbackSpeed: AudiobookSpeed;
  autoScrollWithAudio: boolean;
  isDictationMode: boolean;
  dictationPauseSec: 3 | 5 | 8;
}

const DEFAULT_PREFS: PersistedAudiobookPrefs = {
  positionsByTrack: {},
  playbackSpeed: 1,
  autoScrollWithAudio: true,
  isDictationMode: false,
  dictationPauseSec: 5,
};

function loadPrefs(): PersistedAudiobookPrefs {
  const parsed = readJson<Partial<PersistedAudiobookPrefs> | null>(
    PREFS_KEY,
    null,
    (v): v is Partial<PersistedAudiobookPrefs> => Boolean(v && typeof v === 'object')
  );
  if (!parsed) return DEFAULT_PREFS;
  const validSpeeds: AudiobookSpeed[] = [0.75, 1, 1.15, 1.25, 1.5];
  const validPauses: Array<3 | 5 | 8> = [3, 5, 8];
  return {
    positionsByTrack:
      parsed.positionsByTrack && typeof parsed.positionsByTrack === 'object'
        ? parsed.positionsByTrack
        : {},
    playbackSpeed:
      parsed.playbackSpeed && validSpeeds.includes(parsed.playbackSpeed) ? parsed.playbackSpeed : 1,
    autoScrollWithAudio:
      typeof parsed.autoScrollWithAudio === 'boolean' ? parsed.autoScrollWithAudio : true,
    isDictationMode: Boolean(parsed.isDictationMode),
    dictationPauseSec:
      parsed.dictationPauseSec && validPauses.includes(parsed.dictationPauseSec)
        ? parsed.dictationPauseSec
        : 5,
  };
}

function savePrefs(p: PersistedAudiobookPrefs) {
  writeJson(PREFS_KEY, p);
}

export interface CachedTrackSummary {
  trackId: string;
  sizeBytes: number;
  mimeType: string;
  isUserFile: boolean;
  updatedAt: number;
}

interface AudiobookState extends PersistedAudiobookPrefs {
  activeTrackId: string;
  cachedTracks: Record<string, CachedTrackSummary>;
  totalCachedBytes: number;

  setActiveTrackId: (trackId: string) => void;
  setTrackPosition: (trackId: string, sec: number) => void;
  setPlaybackSpeed: (speed: AudiobookSpeed) => void;
  setAutoScrollWithAudio: (enabled: boolean) => void;
  setDictationMode: (enabled: boolean) => void;
  setDictationPauseSec: (sec: 3 | 5 | 8) => void;

  refreshCacheMeta: () => Promise<void>;
  loadBundledSampleTrack: (work: AudiobookWork) => Promise<void>;
  attachUserAudioFile: (trackId: string, title: string, file: File) => Promise<void>;
  getCachedTrackBlob: (trackId: string) => Promise<Blob | null>;
  removeCachedTrack: (trackId: string) => Promise<void>;
  clearAllAudioCache: () => Promise<number>;
}

const initial = loadPrefs();

export const useAudiobookStore = create<AudiobookState>((set, get) => ({
  ...initial,
  activeTrackId: AUDIOBOOK_CATALOG[0]?.id || '',
  cachedTracks: {},
  totalCachedBytes: 0,

  setActiveTrackId: (activeTrackId) => set({ activeTrackId }),

  setTrackPosition: (trackId, sec) =>
    set((s) => {
      const clamped = Math.max(0, Math.round(sec * 10) / 10);
      const nextPositions = { ...s.positionsByTrack, [trackId]: clamped };
      savePrefs({
        positionsByTrack: nextPositions,
        playbackSpeed: s.playbackSpeed,
        autoScrollWithAudio: s.autoScrollWithAudio,
        isDictationMode: s.isDictationMode,
        dictationPauseSec: s.dictationPauseSec,
      });
      return { positionsByTrack: nextPositions };
    }),

  setPlaybackSpeed: (playbackSpeed) =>
    set((s) => {
      savePrefs({
        positionsByTrack: s.positionsByTrack,
        playbackSpeed,
        autoScrollWithAudio: s.autoScrollWithAudio,
        isDictationMode: s.isDictationMode,
        dictationPauseSec: s.dictationPauseSec,
      });
      return { playbackSpeed };
    }),

  setAutoScrollWithAudio: (autoScrollWithAudio) =>
    set((s) => {
      savePrefs({
        positionsByTrack: s.positionsByTrack,
        playbackSpeed: s.playbackSpeed,
        autoScrollWithAudio,
        isDictationMode: s.isDictationMode,
        dictationPauseSec: s.dictationPauseSec,
      });
      return { autoScrollWithAudio };
    }),

  setDictationMode: (isDictationMode) =>
    set((s) => {
      savePrefs({
        positionsByTrack: s.positionsByTrack,
        playbackSpeed: s.playbackSpeed,
        autoScrollWithAudio: s.autoScrollWithAudio,
        isDictationMode,
        dictationPauseSec: s.dictationPauseSec,
      });
      return { isDictationMode };
    }),

  setDictationPauseSec: (dictationPauseSec) =>
    set((s) => {
      savePrefs({
        positionsByTrack: s.positionsByTrack,
        playbackSpeed: s.playbackSpeed,
        autoScrollWithAudio: s.autoScrollWithAudio,
        isDictationMode: s.isDictationMode,
        dictationPauseSec,
      });
      return { dictationPauseSec };
    }),

  refreshCacheMeta: async () => {
    try {
      const items = await db.audiobookCache.toArray();
      const map: Record<string, CachedTrackSummary> = {};
      let total = 0;
      items.forEach((item) => {
        const size = item.sizeBytes || item.blob?.size || 0;
        total += size;
        map[item.trackId] = {
          trackId: item.trackId,
          sizeBytes: size,
          mimeType: item.mimeType,
          isUserFile: item.isUserFile,
          updatedAt: item.updatedAt,
        };
      });
      set({ cachedTracks: map, totalCachedBytes: total });
    } catch {
      // Ignore DB failure
    }
  },

  loadBundledSampleTrack: async (work) => {
    if (!work.localSampleUrl) {
      throw new Error('У цього твору немає вбудованого аудіозразка.');
    }
    const res = await fetch(work.localSampleUrl);
    if (!res.ok) {
      throw new Error(`Не вдалося завантажити аудіо (HTTP ${res.status})`);
    }
    const blob = await res.blob();
    const record: StoredAudiobookCache = {
      id: `audiobook_${work.id}`,
      trackId: work.id,
      title: work.title,
      mimeType: blob.type || 'audio/ogg; codecs=opus',
      sizeBytes: blob.size,
      blob,
      isUserFile: false,
      updatedAt: Date.now(),
    };
    await db.audiobookCache.put(record);
    await get().refreshCacheMeta();
  },

  attachUserAudioFile: async (trackId, title, file) => {
    const record: StoredAudiobookCache = {
      id: `audiobook_${trackId}`,
      trackId,
      title,
      mimeType: file.type || 'audio/ogg',
      sizeBytes: file.size,
      blob: file,
      isUserFile: true,
      updatedAt: Date.now(),
    };
    await db.audiobookCache.put(record);
    await get().refreshCacheMeta();
  },

  getCachedTrackBlob: async (trackId) => {
    const rec = await db.audiobookCache.where('trackId').equals(trackId).first();
    return rec?.blob || null;
  },

  removeCachedTrack: async (trackId) => {
    const rec = await db.audiobookCache.where('trackId').equals(trackId).first();
    if (rec) {
      await db.audiobookCache.delete(rec.id);
    }
    await get().refreshCacheMeta();
  },

  clearAllAudioCache: async () => {
    const count = await db.audiobookCache.count();
    await db.audiobookCache.clear();
    await get().refreshCacheMeta();
    return count;
  },
}));

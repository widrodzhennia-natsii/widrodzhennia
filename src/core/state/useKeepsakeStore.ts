import { create } from 'zustand';
import {
  EarnedKeepsakeRecord,
  KEEPSAKE_STAMP_LABELS,
  KeepsakeStampKind,
  KeepsakeStampRecord,
} from '../contracts/keepsake.contract';
import { readJson, writeJson } from '../storage/safeLocalStorage';
import { STORAGE_KEYS } from '../storage/storageRegistry';

const KEEPSAKES_STORAGE_KEY = STORAGE_KEYS.KEEPSAKES;

function computeDeterministicStampAngle(relicId: string, kind: KeepsakeStampKind): number {
  let h = 2166136261;
  const s = `${relicId}::${kind}`;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const offset = ((h >>> 0) % 19) - 9; // -9deg .. +9deg
  return offset === 0 ? -3 : offset;
}

function loadKeepsakesFromStorage(): EarnedKeepsakeRecord[] {
  const parsed = readJson<unknown>(KEEPSAKES_STORAGE_KEY, []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (item): item is EarnedKeepsakeRecord =>
      Boolean(item && typeof item === 'object' && (item as EarnedKeepsakeRecord).relicId && (item as EarnedKeepsakeRecord).title)
  );
}

function saveKeepsakesToStorage(records: EarnedKeepsakeRecord[]): void {
  writeJson(KEEPSAKES_STORAGE_KEY, records);
}

function mergeStamps(
  existing: KeepsakeStampRecord[],
  incoming: KeepsakeStampRecord[],
  relicId: string
): KeepsakeStampRecord[] {
  const map = new Map<KeepsakeStampKind, KeepsakeStampRecord>();
  existing.forEach((st) => map.set(st.kind, st));
  incoming.forEach((st) => {
    if (!map.has(st.kind)) {
      map.set(st.kind, {
        ...st,
        label: KEEPSAKE_STAMP_LABELS[st.kind] || st.label,
        angleDeg:
          typeof st.angleDeg === 'number' && Number.isFinite(st.angleDeg)
            ? st.angleDeg
            : computeDeterministicStampAngle(relicId, st.kind),
      });
    }
  });
  return Array.from(map.values());
}

export interface KeepsakeState {
  records: EarnedKeepsakeRecord[];
  awardOrUpdateKeepsakes: (incoming: EarnedKeepsakeRecord[]) => {
    newlyAddedIds: string[];
    updatedIds: string[];
  };
  updateUserNote: (relicId: string, note: string) => void;
  setHighlightedExcerpt: (relicId: string, excerpt: string) => void;
  recordRevisit: (relicId: string) => void;
  getBySubject: (subjectId?: string) => EarnedKeepsakeRecord[];
  getKeyHallRelics: () => EarnedKeepsakeRecord[];
  importRecords: (records: EarnedKeepsakeRecord[]) => void;
  clearAll: () => void;
}

export const useKeepsakeStore = create<KeepsakeState>((set, get) => ({
  records: loadKeepsakesFromStorage(),

  awardOrUpdateKeepsakes: (incoming) => {
    if (!Array.isArray(incoming) || incoming.length === 0) {
      return { newlyAddedIds: [], updatedIds: [] };
    }
    const newlyAddedIds: string[] = [];
    const updatedIds: string[] = [];

    set((state) => {
      const next = [...state.records];
      incoming.forEach((item) => {
        const idx = next.findIndex((r) => r.relicId === item.relicId);
        if (idx === -1) {
          const stamps = mergeStamps([], item.stamps || [], item.relicId);
          next.push({
            ...item,
            stamps,
            updatedAt: item.updatedAt ?? item.earnedAt,
          });
          newlyAddedIds.push(item.relicId);
        } else {
          const prev = next[idx];
          const mergedStamps = mergeStamps(prev.stamps, item.stamps || [], item.relicId);
          const stampChanged = mergedStamps.length !== prev.stamps.length;
          const factChanged = Boolean(item.personalFact && item.personalFact !== prev.personalFact);
          next[idx] = {
            ...prev,
            title: item.title || prev.title,
            subjectTitle: item.subjectTitle || prev.subjectTitle,
            chapterTitle: item.chapterTitle || prev.chapterTitle,
            isKeyHallRelic: prev.isKeyHallRelic || item.isKeyHallRelic,
            svgAsset: item.svgAsset ?? prev.svgAsset,
            personalFact: item.personalFact ?? prev.personalFact,
            highlightedExcerpt: prev.highlightedExcerpt ?? item.highlightedExcerpt,
            userNote: prev.userNote || item.userNote,
            profileTraitMarks: item.profileTraitMarks ?? prev.profileTraitMarks,
            stamps: mergedStamps,
            updatedAt: stampChanged || factChanged ? Date.now() : prev.updatedAt,
          };
          if (stampChanged || factChanged) {
            updatedIds.push(item.relicId);
          }
        }
      });
      saveKeepsakesToStorage(next);
      return { records: next };
    });

    return { newlyAddedIds, updatedIds };
  },

  updateUserNote: (relicId, note) => {
    const trimmed = note.trim();
    set((state) => {
      const next = state.records.map((rec) => {
        if (rec.relicId !== relicId) return rec;
        const extraStamps: KeepsakeStampRecord[] = trimmed
          ? [
              {
                kind: 'own_thought',
                label: KEEPSAKE_STAMP_LABELS.own_thought,
                earnedAt: Date.now(),
                angleDeg: computeDeterministicStampAngle(relicId, 'own_thought'),
              },
            ]
          : [];
        return {
          ...rec,
          userNote: trimmed || undefined,
          stamps: mergeStamps(rec.stamps, extraStamps, relicId),
          updatedAt: Date.now(),
        };
      });
      saveKeepsakesToStorage(next);
      return { records: next };
    });
  },

  setHighlightedExcerpt: (relicId, excerpt) => {
    const trimmed = excerpt.trim();
    set((state) => {
      const next = state.records.map((rec) =>
        rec.relicId === relicId
          ? {
              ...rec,
              highlightedExcerpt: trimmed || undefined,
              updatedAt: Date.now(),
            }
          : rec
      );
      saveKeepsakesToStorage(next);
      return { records: next };
    });
  },

  recordRevisit: (relicId) => {
    set((state) => {
      const next = state.records.map((rec) => {
        if (rec.relicId !== relicId) return rec;
        const revisitStamp: KeepsakeStampRecord = {
          kind: 'revisited',
          label: KEEPSAKE_STAMP_LABELS.revisited,
          earnedAt: Date.now(),
          angleDeg: computeDeterministicStampAngle(relicId, 'revisited'),
        };
        return {
          ...rec,
          stamps: mergeStamps(rec.stamps, [revisitStamp], relicId),
          updatedAt: Date.now(),
        };
      });
      saveKeepsakesToStorage(next);
      return { records: next };
    });
  },

  getBySubject: (subjectId) => {
    const list = get().records;
    if (!subjectId) return list;
    const normTarget = subjectId.replace(/^grade_\d+_/, '').toLowerCase();
    return list.filter((r) => {
      if (!r.subjectId) return false;
      const normRec = r.subjectId.replace(/^grade_\d+_/, '').toLowerCase();
      return r.subjectId === subjectId || normRec === normTarget;
    });
  },

  getKeyHallRelics: () => {
    return get()
      .records.filter((r) => r.isKeyHallRelic)
      .sort((a, b) => (b.updatedAt ?? b.earnedAt) - (a.updatedAt ?? a.earnedAt));
  },

  importRecords: (incoming) => {
    if (!Array.isArray(incoming)) return;
    const clean = incoming.filter(
      (item): item is EarnedKeepsakeRecord =>
        Boolean(item && typeof item === 'object' && item.relicId && item.title)
    );
    saveKeepsakesToStorage(clean);
    set({ records: clean });
  },

  clearAll: () => {
    saveKeepsakesToStorage([]);
    set({ records: [] });
  },
}));

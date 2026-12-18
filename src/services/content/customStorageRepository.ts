import { StoryBlock } from '../../core/contracts/campaign.contract';
import { MicroAnchorSpec } from '../../core/contracts/microFeed.contract';
import { Chapter, SubjectConfig } from '../../curriculum/types';
import { YamlCurriculumParser } from '../yamlCurriculumParser';
import { formatQuestToChapter } from './chapterAndPipelineFormatter';
import { normalizeGradeId } from './contentPathRouter';
import { RegisterVolumeParams, StoredCustomVolume, SubjectOverlay } from './contentTypes';
import { sanitizeStoredVolumes, sanitizeSubjectOverlays } from './pipelineSanitizer';
import { getFallbackSubjectLabel } from './subjectFallbackCatalog';

const CUSTOM_BOOKS_STORAGE_KEY = 'nush_custom_books_v1';
const SUBJECT_OVERLAYS_STORAGE_KEY = 'nush_subject_overlays_v1';

let storageRevision = 0;
const storageListeners = new Set<() => void>();

let cachedVolumesRaw: string | null | undefined = undefined;
let cachedVolumes: StoredCustomVolume[] | null = null;

let cachedOverlaysRaw: string | null | undefined = undefined;
let cachedOverlays: Record<string, SubjectOverlay> | null = null;

const registeredCharacterKeys = new Set<string>();

function emitStorageChanged() {
  storageRevision += 1;
  storageListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore subscriber errors
    }
  });
}

export function invalidateCustomStorageCache(): void {
  cachedVolumesRaw = undefined;
  cachedVolumes = null;
  cachedOverlaysRaw = undefined;
  cachedOverlays = null;
  emitStorageChanged();
}

export function getStorageRevision(): number {
  return storageRevision;
}

export function subscribeStorageRevision(listener: () => void): () => void {
  storageListeners.add(listener);
  return () => {
    storageListeners.delete(listener);
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('nush_storage_change', () => {
    cachedVolumesRaw = undefined;
    cachedVolumes = null;
    cachedOverlaysRaw = undefined;
    cachedOverlays = null;
    emitStorageChanged();
  });
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key === CUSTOM_BOOKS_STORAGE_KEY || e.key === SUBJECT_OVERLAYS_STORAGE_KEY) {
      cachedVolumesRaw = undefined;
      cachedVolumes = null;
      cachedOverlaysRaw = undefined;
      cachedOverlays = null;
      emitStorageChanged();
    }
  });
}

function registerCharactersOnce(characters?: StoredCustomVolume['characters']) {
  characters?.forEach((c) => {
    const sig = `${c.id}::${c.name}::${c.voice?.pitch || 1}::${c.voice?.speed || 1}`;
    if (registeredCharacterKeys.has(sig)) return;
    registeredCharacterKeys.add(sig);
    YamlCurriculumParser.parseCharacterYaml(
      `id: "${c.id}"\nname: "${c.name}"\navatar: "${c.avatar}"\npitch: ${c.voice?.pitch || 1}\nspeed: ${c.voice?.speed || 1}\ntone: "${c.voice?.tone || ''}"`
    );
  });
}

export function saveStoredCustomVolumes(volumes: StoredCustomVolume[]): void {
  try {
    const serialized = JSON.stringify(volumes);
    localStorage.setItem(CUSTOM_BOOKS_STORAGE_KEY, serialized);
    cachedVolumesRaw = serialized;
    cachedVolumes = volumes;
    emitStorageChanged();
  } catch (err) {
    console.error('Failed to save custom volumes:', err);
  }
}

export function getStoredCustomVolumes(): StoredCustomVolume[] {
  try {
    const data = localStorage.getItem(CUSTOM_BOOKS_STORAGE_KEY);
    if (cachedVolumes !== null && cachedVolumesRaw === data) {
      return cachedVolumes;
    }
    const rawVolumes: StoredCustomVolume[] = data ? JSON.parse(data) : [];
    const { volumes, changed } = sanitizeStoredVolumes(rawVolumes);
    cachedVolumes = volumes;
    if (changed) {
      const nextSerialized = JSON.stringify(volumes);
      localStorage.setItem(CUSTOM_BOOKS_STORAGE_KEY, nextSerialized);
      cachedVolumesRaw = nextSerialized;
    } else {
      cachedVolumesRaw = data;
    }
    volumes.forEach((vol) => registerCharactersOnce(vol.characters));
    return volumes;
  } catch {
    return [];
  }
}

export function saveSubjectOverlays(overlays: Record<string, SubjectOverlay>): void {
  try {
    const serialized = JSON.stringify(overlays);
    localStorage.setItem(SUBJECT_OVERLAYS_STORAGE_KEY, serialized);
    cachedOverlaysRaw = serialized;
    cachedOverlays = overlays;
    emitStorageChanged();
  } catch (err) {
    console.error('Failed to save subject overlays:', err);
  }
}

export function getSubjectOverlays(): Record<string, SubjectOverlay> {
  try {
    const data = localStorage.getItem(SUBJECT_OVERLAYS_STORAGE_KEY);
    if (cachedOverlays !== null && cachedOverlaysRaw === data) {
      return cachedOverlays;
    }
    const rawParsed: Record<string, SubjectOverlay> = data ? JSON.parse(data) : {};
    const { overlays: parsed, changed } = sanitizeSubjectOverlays(rawParsed);
    cachedOverlays = parsed;
    if (changed) {
      const nextSerialized = JSON.stringify(parsed);
      localStorage.setItem(SUBJECT_OVERLAYS_STORAGE_KEY, nextSerialized);
      cachedOverlaysRaw = nextSerialized;
    } else {
      cachedOverlaysRaw = data;
    }
    Object.values(parsed).forEach((ov) => registerCharactersOnce(ov.characters));
    return parsed;
  } catch {
    return {};
  }
}

export function registerCustomVolumeRecord(
  params: RegisterVolumeParams,
  lookup: {
    getSubjectById: (subjectId: string, gradeId?: string) => SubjectConfig | undefined;
    getPipelineForChapter: (chapterId: string, subjectId?: string) => StoryBlock[] | null;
  }
): { volumeId: string; questId: string } {
  const {
    gradeId,
    subjectCategory,
    subjectDomain,
    bookTitle,
    authorLabel,
    description,
    iconName,
    quest,
    blueprint,
    characters,
    mode,
    targetSubjectId,
    targetChapterId,
    mapSchema,
  } = params;

  const normalizedGradeId = normalizeGradeId(gradeId);
  const newChapter = quest ? formatQuestToChapter(quest) : undefined;
  const storedVolumes = getStoredCustomVolumes();

  let volIndex = -1;
  if (targetSubjectId) {
    volIndex = storedVolumes.findIndex((v) => v.id === targetSubjectId);
  }

  const bundledTarget = targetSubjectId ? lookup.getSubjectById(targetSubjectId, normalizedGradeId) : undefined;
  const isBundledTarget = Boolean(bundledTarget && !bundledTarget.isCustom && volIndex === -1);

  if ((mode === 'extend_lesson' || mode === 'append') && isBundledTarget && bundledTarget) {
    const overlays = getSubjectOverlays();
    const overlayKey = `${bundledTarget.gradeId}::${bundledTarget.subjectCategory || bundledTarget.id}`;
    const existing: SubjectOverlay = overlays[overlayKey] || {
      subjectId: bundledTarget.id,
      gradeId: bundledTarget.gradeId,
      appendedChapters: [],
      pipelines: {},
      extendedBlocksByChapter: {},
      blueprints: {},
      characters: [],
    };

    if (mode === 'extend_lesson' && targetChapterId && quest) {
      const prev = existing.extendedBlocksByChapter[targetChapterId] || [];
      existing.extendedBlocksByChapter[targetChapterId] = [...prev, ...quest.pipeline];
    } else if (newChapter && quest) {
      if (!existing.appendedChapters.some((c) => c.id === newChapter.id)) {
        existing.appendedChapters.push(newChapter);
      }
      existing.pipelines[quest.id] = quest.pipeline;
    }

    if (blueprint) existing.blueprints[blueprint.id] = blueprint;
    if (characters && characters.length > 0) {
      existing.characters = [...existing.characters, ...characters];
    }
    if (mapSchema) existing.mapSchema = mapSchema;

    overlays[overlayKey] = existing;
    saveSubjectOverlays(overlays);
    return {
      volumeId: bundledTarget.id,
      questId: targetChapterId || quest?.id || bundledTarget.chapters[0]?.id || '',
    };
  }

  if (mode === 'extend_lesson' && targetChapterId && volIndex !== -1 && quest) {
    const vol = storedVolumes[volIndex];
    const existingPipeline = vol.pipelines[targetChapterId] || lookup.getPipelineForChapter(targetChapterId) || [];
    vol.pipelines[targetChapterId] = [...existingPipeline, ...quest.pipeline];
    if (blueprint) vol.blueprints = { ...(vol.blueprints || {}), [blueprint.id]: blueprint };
    if (characters?.length) vol.characters = [...(vol.characters || []), ...characters];
    if (mapSchema) vol.mapSchema = mapSchema;
    storedVolumes[volIndex] = vol;
    saveStoredCustomVolumes(storedVolumes);
    return { volumeId: vol.id, questId: targetChapterId };
  }

  if (mode === 'append' && volIndex !== -1) {
    const vol = storedVolumes[volIndex];
    if (newChapter && quest) {
      if (!vol.chapters.some((c) => c.id === quest.id)) {
        vol.chapters.push(newChapter);
      }
      vol.pipelines[quest.id] = quest.pipeline;
    }
    if (blueprint) vol.blueprints = { ...(vol.blueprints || {}), [blueprint.id]: blueprint };
    if (characters?.length) vol.characters = [...(vol.characters || []), ...characters];
    if (mapSchema) vol.mapSchema = mapSchema;
    storedVolumes[volIndex] = vol;
    saveStoredCustomVolumes(storedVolumes);
    return { volumeId: vol.id, questId: quest?.id || vol.chapters[0]?.id || '' };
  }

  const safeSlug = String(subjectCategory || 'custom')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'custom';
  const volumeId = `${safeSlug}_custom_${Date.now()}`;
  const fallbackLabel = getFallbackSubjectLabel(subjectCategory, subjectDomain);

  const newVolume: StoredCustomVolume = {
    id: volumeId,
    gradeId: normalizedGradeId,
    subjectCategory: subjectCategory.trim() || 'custom',
    subjectDomain,
    name: bookTitle.trim() || quest?.title || fallbackLabel.name,
    description: description?.trim() || quest?.description || fallbackLabel.desc || 'Навчальний курс із практичними завданнями.',
    iconName: iconName || fallbackLabel.icon,
    authorLabel: authorLabel?.trim() || 'Авторський курс',
    isAvailable: true,
    isCustom: true,
    chapters: newChapter ? [newChapter] : [],
    pipelines: quest ? { [quest.id]: quest.pipeline } : {},
    blueprints: blueprint ? { [blueprint.id]: blueprint } : {},
    characters: characters || [],
    mapSchema,
  };

  storedVolumes.push(newVolume);
  saveStoredCustomVolumes(storedVolumes);

  return { volumeId, questId: quest?.id || '' };
}

export function deleteCustomVolumeRecord(volumeId: string, subjectName?: string): boolean {
  const targetIdStr = String(volumeId).trim().toLowerCase();
  const targetNameStr = subjectName ? String(subjectName).trim().toLowerCase() : '';

  try {
    const data = localStorage.getItem(CUSTOM_BOOKS_STORAGE_KEY);
    const stored: StoredCustomVolume[] = data ? JSON.parse(data) : [];
    const initialLength = stored.length;

    const filtered = stored.filter((v) => {
      const vId = String(v.id).trim().toLowerCase();
      const vName = String(v.name).trim().toLowerCase();
      if (vId === targetIdStr) return false;
      if (targetNameStr && vName === targetNameStr) return false;
      return true;
    });

    saveStoredCustomVolumes(filtered);
    window.dispatchEvent(new Event('nush_storage_change'));
    return filtered.length < initialLength;
  } catch (err) {
    console.error('Failed to delete custom volume:', err);
    return false;
  }
}

export function deleteChapterFromVolumeRecord(volumeId: string, chapterId: string): boolean {
  try {
    const data = localStorage.getItem(CUSTOM_BOOKS_STORAGE_KEY);
    const stored: StoredCustomVolume[] = data ? JSON.parse(data) : [];
    const volIndex = stored.findIndex(
      (v) => String(v.id).trim().toLowerCase() === String(volumeId).trim().toLowerCase()
    );
    if (volIndex !== -1) {
      const vol = stored[volIndex];
      vol.chapters = vol.chapters.filter(
        (c) => String(c.id).trim().toLowerCase() !== String(chapterId).trim().toLowerCase()
      );
      delete vol.pipelines[chapterId];
      vol.mapSchema = YamlCurriculumParser.generateNonOverlappingMapLayout(
        vol.chapters,
        `Сюжетна мапа: ${vol.name}`
      );
      stored[volIndex] = vol;
      saveStoredCustomVolumes(stored);
      window.dispatchEvent(new Event('nush_storage_change'));
      return true;
    }
    return false;
  } catch (err) {
    console.error('Failed to delete chapter:', err);
    return false;
  }
}

export function upsertChapterInVolumeRecord(
  volumeId: string,
  chapterMeta: {
    id: string;
    title: string;
    description?: string;
    islandStageName?: string;
    estimatedMinutes?: number;
    teacherHook?: string;
    familyMission?: string;
    microAnchors?: MicroAnchorSpec[];
  },
  pipeline: StoryBlock[]
): boolean {
  try {
    const stored = getStoredCustomVolumes();
    const volIndex = stored.findIndex((v) => v.id === volumeId);
    if (volIndex === -1) return false;

    const vol = stored[volIndex];
    const chIndex = vol.chapters.findIndex((c) => c.id === chapterMeta.id);
    const nextChapter = formatQuestToChapter({
      id: chapterMeta.id,
      title: chapterMeta.title,
      description: chapterMeta.description || 'Навчальна тема курсу.',
      islandStageName: chapterMeta.islandStageName,
      estimatedMinutes: chapterMeta.estimatedMinutes,
      teacherHook: chapterMeta.teacherHook,
      familyMission: chapterMeta.familyMission,
      microAnchors: chapterMeta.microAnchors,
      pipeline,
    });

    if (chIndex >= 0) {
      vol.chapters[chIndex] = nextChapter;
    } else {
      vol.chapters.push(nextChapter);
    }

    vol.pipelines[chapterMeta.id] = pipeline;
    vol.mapSchema = YamlCurriculumParser.generateNonOverlappingMapLayout(
      vol.chapters,
      `Сюжетна мапа: ${vol.name}`
    );
    stored[volIndex] = vol;
    saveStoredCustomVolumes(stored);
    window.dispatchEvent(new Event('nush_storage_change'));
    return true;
  } catch {
    return false;
  }
}

export function reorderVolumeChaptersRecord(volumeId: string, orderedChapterIds: string[]): boolean {
  try {
    const stored = getStoredCustomVolumes();
    const volIndex = stored.findIndex((v) => v.id === volumeId);
    if (volIndex === -1) return false;

    const vol = stored[volIndex];
    const byId = new Map(vol.chapters.map((c) => [c.id, c]));
    const reordered: Chapter[] = [];
    orderedChapterIds.forEach((id) => {
      const found = byId.get(id);
      if (found) reordered.push(found);
    });
    vol.chapters.forEach((c) => {
      if (!orderedChapterIds.includes(c.id)) reordered.push(c);
    });

    vol.chapters = reordered;
    vol.mapSchema = YamlCurriculumParser.generateNonOverlappingMapLayout(
      vol.chapters,
      `Сюжетна мапа: ${vol.name}`
    );
    stored[volIndex] = vol;
    saveStoredCustomVolumes(stored);
    window.dispatchEvent(new Event('nush_storage_change'));
    return true;
  } catch {
    return false;
  }
}

import { StoryBlock } from '../../core/contracts/campaign.contract';
import type { ContentAttribution } from '../../core/contracts/attribution.contract';
import { MicroAnchorSpec } from '../../core/contracts/microFeed.contract';
import { Chapter, SubjectConfig } from '../../curriculum/types';
import { YamlCurriculumParser } from '../yamlCurriculumParser';
import { formatQuestToChapter } from './chapterAndPipelineFormatter';
import { normalizeGradeId } from './contentPathRouter';
import { RegisterVolumeParams, StoredCustomVolume, SubjectOverlay } from './contentTypes';
import { sanitizeStoredVolumes, sanitizeSubjectOverlays } from './pipelineSanitizer';
import { getFallbackSubjectLabel } from './subjectFallbackCatalog';
import { readRaw, writeRaw } from '../../core/storage/safeLocalStorage';
import { STORAGE_KEYS } from '../../core/storage/storageRegistry';

const CUSTOM_BOOKS_STORAGE_KEY = STORAGE_KEYS.CUSTOM_BOOKS;
const SUBJECT_OVERLAYS_STORAGE_KEY = STORAGE_KEYS.SUBJECT_OVERLAYS;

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
    const res = writeRaw(CUSTOM_BOOKS_STORAGE_KEY, serialized);
    if (!res.ok) {
      console.error('Failed to save custom volumes:', res.reason, res.error);
      return;
    }
    cachedVolumesRaw = serialized;
    cachedVolumes = volumes;
    emitStorageChanged();
  } catch (err) {
    console.error('Failed to save custom volumes:', err);
  }
}

export function getStoredCustomVolumes(): StoredCustomVolume[] {
  try {
    const data = readRaw(CUSTOM_BOOKS_STORAGE_KEY);
    if (cachedVolumes !== null && cachedVolumesRaw === data) {
      return cachedVolumes;
    }
    const rawVolumes: StoredCustomVolume[] = data ? JSON.parse(data) : [];
    const { volumes, changed } = sanitizeStoredVolumes(rawVolumes);
    cachedVolumes = volumes;
    if (changed) {
      const nextSerialized = JSON.stringify(volumes);
      const res = writeRaw(CUSTOM_BOOKS_STORAGE_KEY, nextSerialized);
      cachedVolumesRaw = res.ok ? nextSerialized : data;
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
    const res = writeRaw(SUBJECT_OVERLAYS_STORAGE_KEY, serialized);
    if (!res.ok) {
      console.error('Failed to save subject overlays:', res.reason, res.error);
      return;
    }
    cachedOverlaysRaw = serialized;
    cachedOverlays = overlays;
    emitStorageChanged();
  } catch (err) {
    console.error('Failed to save subject overlays:', err);
  }
}

export function getSubjectOverlays(): Record<string, SubjectOverlay> {
  try {
    const data = readRaw(SUBJECT_OVERLAYS_STORAGE_KEY);
    if (cachedOverlays !== null && cachedOverlaysRaw === data) {
      return cachedOverlays;
    }
    const rawParsed: Record<string, SubjectOverlay> = data ? JSON.parse(data) : {};
    const { overlays: parsed, changed } = sanitizeSubjectOverlays(rawParsed);
    cachedOverlays = parsed;
    if (changed) {
      const nextSerialized = JSON.stringify(parsed);
      const res = writeRaw(SUBJECT_OVERLAYS_STORAGE_KEY, nextSerialized);
      cachedOverlaysRaw = res.ok ? nextSerialized : data;
    } else {
      cachedOverlaysRaw = data;
    }
    Object.values(parsed).forEach((ov) => registerCharactersOnce(ov.characters));
    return parsed;
  } catch {
    return {};
  }
}

function normalizeTitleKey(title?: string): string {
  return String(title || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function isAutoGeneratedChapterId(id?: string): boolean {
  if (!id) return true;
  return /^(?:lesson|quest)_\d{10,}(?:_\d+)?$/.test(id) || /_custom_\d{10,}$/.test(id);
}

function upsertChapterInList(
  chapters: Chapter[],
  pipelines: Record<string, StoryBlock[]>,
  newChapter: Chapter,
  pipeline: StoryBlock[]
): { effectiveQuestId: string; added: boolean } {
  const byIdIdx = chapters.findIndex((c) => c.id === newChapter.id);
  if (byIdIdx >= 0) {
    chapters[byIdIdx] = newChapter;
    pipelines[newChapter.id] = pipeline;
    return { effectiveQuestId: newChapter.id, added: false };
  }

  const incomingTitleKey = normalizeTitleKey(newChapter.title);
  if (incomingTitleKey) {
    const byTitleIdx = chapters.findIndex(
      (c) => normalizeTitleKey(c.title) === incomingTitleKey
    );
    if (
      byTitleIdx >= 0 &&
      (isAutoGeneratedChapterId(newChapter.id) || isAutoGeneratedChapterId(chapters[byTitleIdx].id))
    ) {
      const existingId = chapters[byTitleIdx].id;
      chapters[byTitleIdx] = { ...newChapter, id: existingId };
      pipelines[existingId] = pipeline;
      return { effectiveQuestId: existingId, added: false };
    }
  }

  chapters.push(newChapter);
  pipelines[newChapter.id] = pipeline;
  return { effectiveQuestId: newChapter.id, added: true };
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
    attribution,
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

  // Only match a bundled subject if it belongs to the same grade OR matches the exact unique subject ID
  const rawBundledTarget = targetSubjectId
    ? lookup.getSubjectById(targetSubjectId, normalizedGradeId)
    : undefined;
  const bundledTarget =
    rawBundledTarget &&
    (normalizeGradeId(rawBundledTarget.gradeId) === normalizedGradeId ||
      rawBundledTarget.id === targetSubjectId)
      ? rawBundledTarget
      : undefined;
  const isBundledTarget = Boolean(bundledTarget && !bundledTarget.isCustom && volIndex === -1);

  // In append mode without an explicit targetSubjectId match, avoid spawning duplicate custom books
  // when a custom volume with the exact same grade and title already exists.
  if (mode === 'append' && volIndex === -1 && !isBundledTarget) {
    const titleKey = normalizeTitleKey(bookTitle);
    if (titleKey) {
      volIndex = storedVolumes.findIndex(
        (v) =>
          normalizeGradeId(v.gradeId) === normalizedGradeId &&
          normalizeTitleKey(v.name) === titleKey
      );
    }
  }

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

    let effectiveQuestId = targetChapterId || quest?.id || bundledTarget.chapters[0]?.id || '';
    if (mode === 'extend_lesson' && targetChapterId && quest) {
      const prev = existing.extendedBlocksByChapter[targetChapterId] || [];
      existing.extendedBlocksByChapter[targetChapterId] = [...prev, ...quest.pipeline];
      effectiveQuestId = targetChapterId;
    } else if (newChapter && quest) {
      const res = upsertChapterInList(
        existing.appendedChapters,
        existing.pipelines,
        newChapter,
        quest.pipeline
      );
      effectiveQuestId = res.effectiveQuestId;
      if (res.added && !mapSchema) {
        // Clear cached overlay mapSchema so getWorldMapSchemaForSubject rebuilds it with the new chapter
        delete existing.mapSchema;
      }
    }

    if (blueprint) existing.blueprints[blueprint.id] = blueprint;
    if (characters && characters.length > 0) {
      existing.characters = [...existing.characters, ...characters];
    }
    if (mapSchema) existing.mapSchema = mapSchema;
    if (attribution) {
      existing.attribution = { ...(existing.attribution || {}), ...attribution };
    }

    overlays[overlayKey] = existing;
    saveSubjectOverlays(overlays);
    return {
      volumeId: bundledTarget.id,
      questId: effectiveQuestId,
    };
  }

  if (mode === 'extend_lesson' && targetChapterId && volIndex !== -1 && quest) {
    const vol = storedVolumes[volIndex];
    const existingPipeline =
      vol.pipelines[targetChapterId] || lookup.getPipelineForChapter(targetChapterId, vol.id) || [];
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
    let effectiveQuestId = quest?.id || vol.chapters[0]?.id || '';
    if (newChapter && quest) {
      const res = upsertChapterInList(vol.chapters, vol.pipelines, newChapter, quest.pipeline);
      effectiveQuestId = res.effectiveQuestId;
      if (mapSchema) {
        vol.mapSchema = mapSchema;
      } else {
        vol.mapSchema = YamlCurriculumParser.generateNonOverlappingMapLayout(
          vol.chapters,
          `Сюжетна мапа: ${vol.name}`
        );
      }
    } else if (mapSchema) {
      vol.mapSchema = mapSchema;
    }
    if (blueprint) vol.blueprints = { ...(vol.blueprints || {}), [blueprint.id]: blueprint };
    if (characters?.length) vol.characters = [...(vol.characters || []), ...characters];
    if (attribution) vol.attribution = { ...(vol.attribution || {}), ...attribution };
    storedVolumes[volIndex] = vol;
    saveStoredCustomVolumes(storedVolumes);
    return { volumeId: vol.id, questId: effectiveQuestId };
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
    authorLabel: authorLabel?.trim() || attribution?.authorLabel || 'Авторський курс',
    attribution,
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
    const data = readRaw(CUSTOM_BOOKS_STORAGE_KEY);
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
    const data = readRaw(CUSTOM_BOOKS_STORAGE_KEY);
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
    authorLabel?: string;
    attribution?: ContentAttribution;
  },
  pipeline: StoryBlock[]
): boolean {
  try {
    const stored = getStoredCustomVolumes();
    const volIndex = stored.findIndex((v) => v.id === volumeId);
    if (volIndex === -1) return false;

    const vol = stored[volIndex];
    const chIndex = vol.chapters.findIndex((c) => c.id === chapterMeta.id);
    const existingChapter = chIndex >= 0 ? vol.chapters[chIndex] : undefined;
    const nextChapter = formatQuestToChapter({
      id: chapterMeta.id,
      title: chapterMeta.title,
      description: chapterMeta.description || 'Навчальна тема курсу.',
      islandStageName: chapterMeta.islandStageName,
      estimatedMinutes: chapterMeta.estimatedMinutes,
      teacherHook: chapterMeta.teacherHook,
      familyMission: chapterMeta.familyMission,
      microAnchors: chapterMeta.microAnchors,
      authorLabel: chapterMeta.authorLabel ?? existingChapter?.authorLabel,
      attribution: chapterMeta.attribution ?? existingChapter?.attribution,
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

import { ParsedYamlQuest, YamlCurriculumParser } from './yamlCurriculumParser';
import { WorldMapSchema, GradeConfig, SubjectConfig, Chapter } from '../curriculum/types';
import type { EducationDomainId } from '../core/curriculum/educationSubjectCatalog';
import { StoryBlock } from '../core/contracts/campaign.contract';
import { MicroAnchorSpec } from '../core/contracts/microFeed.contract';
import type { ContentAttribution } from '../core/contracts/attribution.contract';
import { Blueprint } from '../core/contracts/blueprint.schema';
import { normalizeGradeId } from './content/contentPathRouter';
import { getFallbackSubjectLabel, getSubjectCategoryName } from './content/subjectFallbackCatalog';
import { sanitizePipelineBlocks } from './content/pipelineSanitizer';
import { formatQuestToChapter } from './content/chapterAndPipelineFormatter';
import {
  getBundledCache,
  getContentVersion,
  isGradeContentLoaded,
  loadAllGradesContent,
  loadGradeContent,
  subscribeContentVersion,
} from './content/bundledContentCache';
import {
  deleteChapterFromVolumeRecord,
  deleteCustomVolumeRecord,
  getStorageRevision,
  getStoredCustomVolumes,
  getSubjectOverlays,
  registerCustomVolumeRecord,
  reorderVolumeChaptersRecord,
  saveStoredCustomVolumes,
  subscribeStorageRevision,
  upsertChapterInVolumeRecord,
} from './content/customStorageRepository';
import { RegisterVolumeParams, StoredCustomVolume, SubjectOverlay } from './content/contentTypes';

export type { StoredCustomVolume, SubjectOverlay, RegisterVolumeParams };

interface CatalogSnapshot {
  contentVersion: number;
  storageRevision: number;
  grades: GradeConfig[];
  gradeById: Map<string, GradeConfig>;
  subjectByGradeAndKey: Map<string, SubjectConfig>;
  subjectByAnyKey: Map<string, SubjectConfig>;
  worldMapByKey: Map<string, WorldMapSchema>;
  allChapters: Chapter[] | null;
}

let cachedCatalog: CatalogSnapshot | null = null;

function buildCatalogSnapshot(): CatalogSnapshot {
  const cVer = getContentVersion();
  const sRev = getStorageRevision();
  if (
    cachedCatalog &&
    cachedCatalog.contentVersion === cVer &&
    cachedCatalog.storageRevision === sRev
  ) {
    return cachedCatalog;
  }

  const { bundledSubjects } = getBundledCache();
  const storedVolumes = getStoredCustomVolumes();
  const overlays = getSubjectOverlays();

  const subjectsByGradeNum = new Map<string, SubjectConfig[]>();
  const customVolumesByGrade = new Map<string, StoredCustomVolume[]>();

  for (const vol of storedVolumes) {
    const gId = normalizeGradeId(vol.gradeId);
    const list = customVolumesByGrade.get(gId);
    if (list) list.push(vol);
    else customVolumesByGrade.set(gId, [vol]);
  }

  bundledSubjects.forEach((bucket) => {
    const gradeId = bucket.gradeId;
    const overlayKey = `${gradeId}::${bucket.id}`;
    const overlay = overlays[overlayKey] || overlays[bucket.id];
    const fallbackLabel = getFallbackSubjectLabel(bucket.id);

    const baseChapters = bucket.quests.map((q) => formatQuestToChapter(q));
    const appendedChapters = overlay?.appendedChapters || [];
    const allChapters = appendedChapters.length > 0 ? [...baseChapters] : baseChapters;
    if (appendedChapters.length > 0) {
      const existingIds = new Set(allChapters.map((c) => c.id));
      appendedChapters.forEach((ch) => {
        if (!existingIds.has(ch.id)) {
          existingIds.add(ch.id);
          allChapters.push(ch);
        }
      });
    }

    const mergedBlueprints: Record<string, Blueprint> =
      overlay?.blueprints && Object.keys(overlay.blueprints).length > 0
        ? { ...bucket.blueprints, ...overlay.blueprints }
        : bucket.blueprints;

    const subjectUniqueId = `${gradeId}_${bucket.id}`;
    const plannedChapterCount = Math.max(allChapters.length, bucket.lazyChapterCount || 0);
    const hasChapters = plannedChapterCount > 0;
    let desc = overlay?.description || bucket.meta?.description || fallbackLabel.desc;
    if (!hasChapters && Object.keys(mergedBlueprints).length > 0) {
      desc += ' (Додано креслення; очікуються уроки)';
    }

    const mergedKeepsakes = [
      ...(bucket.meta?.keepsakes || []),
      ...(overlay?.keepsakes || []),
    ];

    const mergedAttribution =
      bucket.meta?.attribution || overlay?.attribution
        ? { ...(bucket.meta?.attribution || {}), ...(overlay?.attribution || {}) }
        : undefined;

    const subjectConfig: SubjectConfig = {
      id: subjectUniqueId,
      subjectCategory: bucket.id,
      gradeId,
      name: overlay?.name || bucket.meta?.name || fallbackLabel.name,
      description: desc,
      iconName: overlay?.iconName || bucket.meta?.iconName || fallbackLabel.icon,
      authorLabel: mergedAttribution?.authorLabel || bucket.meta?.authorLabel || 'Програма курсу',
      attribution: mergedAttribution,
      isAvailable: bucket.meta?.isAvailable ?? true,
      isCustom: false,
      chapters: allChapters,
      plannedChapterCount,
      blueprints: mergedBlueprints,
      keepsakes: mergedKeepsakes.length > 0 ? mergedKeepsakes : undefined,
    };

    const list = subjectsByGradeNum.get(gradeId);
    if (list) list.push(subjectConfig);
    else subjectsByGradeNum.set(gradeId, [subjectConfig]);
  });

  const grades: GradeConfig[] = [];
  const gradeById = new Map<string, GradeConfig>();
  const subjectByGradeAndKey = new Map<string, SubjectConfig>();
  const subjectByAnyKey = new Map<string, SubjectConfig>();

  for (let gradeNum = 1; gradeNum <= 12; gradeNum++) {
    const gradeId = `grade_${gradeNum}`;
    const subjects: SubjectConfig[] = [...(subjectsByGradeNum.get(gradeId) || [])];

    const gradeCustom = customVolumesByGrade.get(gradeId) || [];
    for (const vol of gradeCustom) {
      subjects.push({
        id: vol.id,
        subjectCategory: vol.subjectCategory,
        subjectDomain: vol.subjectDomain,
        gradeId,
        name: vol.name,
        description: vol.description,
        iconName: vol.iconName,
        authorLabel: vol.authorLabel,
        attribution: vol.attribution,
        isAvailable: vol.isAvailable,
        isCustom: true,
        chapters: vol.chapters,
        plannedChapterCount: vol.chapters.length,
        blueprints: vol.blueprints || {},
        keepsakes: vol.keepsakes,
      });
    }

    let totalChapters = 0;
    for (const s of subjects) {
      totalChapters += Math.max(s.chapters.length, s.plannedChapterCount || 0);
      subjectByGradeAndKey.set(`${gradeId}::${s.id}`, s);
      if (s.subjectCategory && !subjectByGradeAndKey.has(`${gradeId}::${s.subjectCategory}`)) {
        subjectByGradeAndKey.set(`${gradeId}::${s.subjectCategory}`, s);
      }
      if (!subjectByAnyKey.has(s.id)) {
        subjectByAnyKey.set(s.id, s);
      }
      if (s.subjectCategory && !subjectByAnyKey.has(s.subjectCategory)) {
        subjectByAnyKey.set(s.subjectCategory, s);
      }
    }

    const hasAnySubject = subjects.length > 0;
    const isComplete = totalChapters > 0;
    const hasPartial = hasAnySubject && !isComplete;

    let description = 'Матеріали для цього класу ще відсутні. Додайте курс через /content/ або імпортуйте пакет.';
    if (isComplete) {
      description = `Доступно предметів: ${subjects.length} · Уроків: ${totalChapters}.`;
    } else if (hasPartial) {
      description = 'Матеріали неповні: предмети створені, але уроки ще не додані.';
    }

    const gradeObj: GradeConfig = {
      id: gradeId,
      gradeNumber: gradeNum,
      name: `${gradeNum} Клас`,
      description,
      isAvailable: isComplete,
      hasPartialMaterials: hasPartial,
      subjects,
    };
    grades.push(gradeObj);
    gradeById.set(gradeId, gradeObj);
  }

  cachedCatalog = {
    contentVersion: cVer,
    storageRevision: sRev,
    grades,
    gradeById,
    subjectByGradeAndKey,
    subjectByAnyKey,
    worldMapByKey: new Map(),
    allChapters: null,
  };
  return cachedCatalog;
}

export class ContentLoaderService {
  public static normalizeGradeId(gradeId?: string | number): string {
    return normalizeGradeId(gradeId);
  }

  public static sanitizePipelineBlocks(
    blocks: StoryBlock[],
    chapterId: string = 'ch'
  ): { blocks: StoryBlock[]; changed: boolean } {
    return sanitizePipelineBlocks(blocks, chapterId);
  }

  public static getStoredCustomVolumes(): StoredCustomVolume[] {
    return getStoredCustomVolumes();
  }

  public static getSubjectCategoryName(
    subjectCategory?: string,
    subjectDomain?: EducationDomainId
  ): string {
    return getSubjectCategoryName(subjectCategory, subjectDomain);
  }

  public static getDevelopmentalScenarios(category?: string): ParsedYamlQuest[] {
    const { developmentalScenarios } = getBundledCache();
    if (category) {
      return developmentalScenarios.get(category.toLowerCase()) || [];
    }
    const all: ParsedYamlQuest[] = [];
    developmentalScenarios.forEach((list) => all.push(...list));
    return all;
  }

  public static loadGradeContent(gradeId?: string): Promise<void> {
    return loadGradeContent(gradeId);
  }

  public static loadAllGradesContent(): Promise<void> {
    return loadAllGradesContent();
  }

  public static isGradeContentLoaded(gradeId?: string): boolean {
    return isGradeContentLoaded(gradeId);
  }

  public static getContentVersion(): number {
    return getContentVersion();
  }

  public static subscribeContentVersion(listener: () => void): () => void {
    return subscribeContentVersion(listener);
  }

  public static getCatalogVersion(): string {
    return `${getContentVersion()}:${getStorageRevision()}`;
  }

  public static subscribeCatalogVersion(listener: () => void): () => void {
    const unsubContent = subscribeContentVersion(listener);
    const unsubStorage = subscribeStorageRevision(listener);
    return () => {
      unsubContent();
      unsubStorage();
    };
  }

  /**
   * Build/return memoized 12 grades (1–12) from `/content/` + overlays + custom volumes
   */
  public static getGrades(): GradeConfig[] {
    return buildCatalogSnapshot().grades;
  }

  public static getSubjectById(subjectId: string, gradeId?: string): SubjectConfig | undefined {
    if (!subjectId) return undefined;
    const snap = buildCatalogSnapshot();
    if (gradeId) {
      const normalized = normalizeGradeId(gradeId);
      const direct = snap.subjectByGradeAndKey.get(`${normalized}::${subjectId}`);
      if (direct) return direct;
    }
    return snap.subjectByAnyKey.get(subjectId);
  }

  public static getChapters(): Chapter[] {
    const snap = buildCatalogSnapshot();
    if (snap.allChapters) return snap.allChapters;
    const { bundledQuests } = getBundledCache();
    const chapters: Chapter[] = [];
    bundledQuests.forEach((quest) => {
      chapters.push(formatQuestToChapter(quest));
    });
    snap.allChapters = chapters;
    return chapters;
  }

  public static getChaptersForSubject(subjectId: string, gradeId?: string): Chapter[] {
    if (!subjectId) return [];
    const subject = this.getSubjectById(subjectId, gradeId);
    return subject?.chapters || [];
  }

  public static getKeepsakesForSubject(subjectId: string, gradeId?: string) {
    if (!subjectId) return [];
    const subject = this.getSubjectById(subjectId, gradeId);
    if (!subject) return [];
    const seen = new Set<string>();
    const out = [];
    for (const k of subject.keepsakes || []) {
      if (!seen.has(k.id)) {
        seen.add(k.id);
        out.push(k);
      }
    }
    for (const ch of subject.chapters || []) {
      for (const k of ch.keepsakes || []) {
        if (!seen.has(k.id)) {
          seen.add(k.id);
          out.push(k);
        }
      }
    }
    return out;
  }

  public static getPipelineForChapter(chapterId: string, subjectId?: string): StoryBlock[] | null {
    const { bundledQuests } = getBundledCache();
    const overlays = getSubjectOverlays();

    const findOverlayExtension = (): StoryBlock[] | null => {
      for (const ov of Object.values(overlays)) {
        if (ov.extendedBlocksByChapter && ov.extendedBlocksByChapter[chapterId]) {
          return ov.extendedBlocksByChapter[chapterId];
        }
      }
      return null;
    };

    const customVolumes = getStoredCustomVolumes();
    if (subjectId) {
      const specificVol = customVolumes.find((v) => v.id === subjectId);
      if (specificVol?.pipelines?.[chapterId]) {
        return specificVol.pipelines[chapterId];
      }
    }

    const bundledQuest = bundledQuests.get(chapterId);
    if (bundledQuest && bundledQuest.pipeline.length > 0) {
      const ext = findOverlayExtension();
      return ext && ext.length > 0 ? [...bundledQuest.pipeline, ...ext] : bundledQuest.pipeline;
    }

    for (const ov of Object.values(overlays)) {
      if (ov.pipelines && ov.pipelines[chapterId]) {
        const ext = findOverlayExtension();
        return ext && ext.length > 0 ? [...ov.pipelines[chapterId], ...ext] : ov.pipelines[chapterId];
      }
    }

    for (const vol of customVolumes) {
      if (vol.pipelines && vol.pipelines[chapterId]) {
        return vol.pipelines[chapterId];
      }
    }

    return null;
  }

  public static getBlueprintById(blueprintId: string, subjectId?: string): Blueprint | undefined {
    const { bundledBlueprints } = getBundledCache();
    if (!blueprintId) return undefined;

    if (subjectId) {
      const subject = this.getSubjectById(subjectId);
      if (subject?.blueprints?.[blueprintId]) {
        return subject.blueprints[blueprintId];
      }
    }

    const customVolumes = getStoredCustomVolumes();
    for (const vol of customVolumes) {
      if (vol.blueprints?.[blueprintId]) {
        return vol.blueprints[blueprintId];
      }
    }

    const overlays = getSubjectOverlays();
    for (const ov of Object.values(overlays)) {
      if (ov.blueprints?.[blueprintId]) {
        return ov.blueprints[blueprintId];
      }
    }

    return bundledBlueprints.get(blueprintId);
  }

  public static getWorldMapSchemaForSubject(subjectId: string, gradeId?: string): WorldMapSchema {
    const snap = buildCatalogSnapshot();
    const normalizedGrade = gradeId ? normalizeGradeId(gradeId) : '';
    const cacheKey = `${normalizedGrade}::${subjectId}`;
    const cachedMap = snap.worldMapByKey.get(cacheKey);
    if (cachedMap) return cachedMap;

    const { bundledSubjects } = getBundledCache();
    const subject = this.getSubjectById(subjectId, gradeId);
    const chapters = subject?.chapters || [];
    const mapTitle = subject ? `Сюжетна мапа: ${subject.name}` : 'Сюжетна мапа курсу';

    let resolved: WorldMapSchema | null = null;

    const customVolumes = getStoredCustomVolumes();
    const volIndex = customVolumes.findIndex((v) => v.id === subjectId);
    if (volIndex !== -1) {
      const customVol = customVolumes[volIndex];
      if (customVol.mapSchema && customVol.mapSchema.nodes && customVol.mapSchema.nodes.length > 0) {
        resolved = customVol.mapSchema;
      } else if (customVol.chapters && customVol.chapters.length > 0) {
        const autoMap = YamlCurriculumParser.generateNonOverlappingMapLayout(customVol.chapters, mapTitle);
        customVol.mapSchema = autoMap;
        customVolumes[volIndex] = customVol;
        saveStoredCustomVolumes(customVolumes);
        resolved = autoMap;
      }
    }

    if (!resolved) {
      const overlays = getSubjectOverlays();
      const overlayKey = subject ? `${subject.gradeId}::${subject.subjectCategory}` : subjectId;
      const overlay = overlays[overlayKey] || overlays[subjectId];
      if (overlay?.mapSchema && overlay.mapSchema.nodes.length > 0) {
        resolved = overlay.mapSchema;
      }
    }

    if (!resolved && subject) {
      const bucketKey = `${subject.gradeId}::${subject.subjectCategory || subject.id}`;
      const bucket = bundledSubjects.get(bucketKey);
      if (bucket?.mapSchema && bucket.mapSchema.nodes.length > 0) {
        resolved = bucket.mapSchema;
      }
    }

    if (!resolved && chapters.length === 1 && chapters[0].mapTopology && chapters[0].mapTopology.nodes.length > 0) {
      resolved = chapters[0].mapTopology;
    }

    if (!resolved && chapters.length > 0) {
      resolved = YamlCurriculumParser.generateNonOverlappingMapLayout(chapters, mapTitle);
    }

    const finalMap = resolved || { mapTitle, nodes: [] };
    snap.worldMapByKey.set(cacheKey, finalMap);
    return finalMap;
  }

  public static registerCustomVolume(params: RegisterVolumeParams): { volumeId: string; questId: string } {
    return registerCustomVolumeRecord(params, {
      getSubjectById: (subjectId, gradeId) => this.getSubjectById(subjectId, gradeId),
      getPipelineForChapter: (chapterId, subjectId) => this.getPipelineForChapter(chapterId, subjectId),
    });
  }

  public static deleteCustomVolume(volumeId: string, subjectName?: string): boolean {
    return deleteCustomVolumeRecord(volumeId, subjectName);
  }

  public static deleteChapterFromVolume(volumeId: string, chapterId: string): boolean {
    return deleteChapterFromVolumeRecord(volumeId, chapterId);
  }

  public static upsertChapterInVolume(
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
    return upsertChapterInVolumeRecord(volumeId, chapterMeta, pipeline);
  }

  public static reorderVolumeChapters(volumeId: string, orderedChapterIds: string[]): boolean {
    return reorderVolumeChaptersRecord(volumeId, orderedChapterIds);
  }
}

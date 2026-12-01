import { ParsedYamlQuest, YamlCurriculumParser } from './yamlCurriculumParser';
import { WorldMapSchema, GradeConfig, SubjectConfig, Chapter } from '../curriculum/types';
import { StoryBlock } from '../core/contracts/campaign.contract';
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
  getStoredCustomVolumes,
  getSubjectOverlays,
  registerCustomVolumeRecord,
  reorderVolumeChaptersRecord,
  saveStoredCustomVolumes,
  upsertChapterInVolumeRecord,
} from './content/customStorageRepository';
import { RegisterVolumeParams, StoredCustomVolume, SubjectOverlay } from './content/contentTypes';

export type { StoredCustomVolume, SubjectOverlay, RegisterVolumeParams };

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

  public static getSubjectCategoryName(subjectCategory?: string): string {
    return getSubjectCategoryName(subjectCategory);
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

  /**
   * Build all 12 grades (1–12) dynamically from `/content/` + overlays + custom volumes
   */
  public static getGrades(): GradeConfig[] {
    const { bundledSubjects } = getBundledCache();
    const storedVolumes = getStoredCustomVolumes();
    const overlays = getSubjectOverlays();

    const grades: GradeConfig[] = [];

    for (let gradeNum = 1; gradeNum <= 12; gradeNum++) {
      const gradeId = `grade_${gradeNum}`;
      const subjects: SubjectConfig[] = [];

      bundledSubjects.forEach((bucket) => {
        if (bucket.gradeId !== gradeId) return;

        const overlayKey = `${gradeId}::${bucket.id}`;
        const overlay = overlays[overlayKey] || overlays[bucket.id];
        const fallbackLabel = getFallbackSubjectLabel(bucket.id);

        const baseChapters = bucket.quests.map((q) => formatQuestToChapter(q));
        const appendedChapters = overlay?.appendedChapters || [];
        const allChapters = [...baseChapters];
        appendedChapters.forEach((ch) => {
          if (!allChapters.some((existing) => existing.id === ch.id)) {
            allChapters.push(ch);
          }
        });

        const mergedBlueprints: Record<string, Blueprint> = {
          ...bucket.blueprints,
          ...(overlay?.blueprints || {}),
        };

        const subjectUniqueId = `${gradeId}_${bucket.id}`;
        const plannedChapterCount = Math.max(allChapters.length, bucket.lazyChapterCount || 0);
        const hasChapters = plannedChapterCount > 0;

        subjects.push({
          id: subjectUniqueId,
          subjectCategory: bucket.id,
          gradeId,
          name: overlay?.name || bucket.meta?.name || fallbackLabel.name,
          description: overlay?.description || bucket.meta?.description || fallbackLabel.desc,
          iconName: overlay?.iconName || bucket.meta?.iconName || fallbackLabel.icon,
          authorLabel: bucket.meta?.authorLabel || 'Програма курсу',
          isAvailable: bucket.meta?.isAvailable ?? true,
          isCustom: false,
          chapters: allChapters,
          plannedChapterCount,
          blueprints: mergedBlueprints,
        });

        if (!hasChapters && Object.keys(mergedBlueprints).length > 0) {
          subjects[subjects.length - 1].description += ' (Додано креслення; очікуються уроки)';
        }
      });

      const gradeCustom = storedVolumes.filter((v) => normalizeGradeId(v.gradeId) === gradeId);
      gradeCustom.forEach((vol) => {
        subjects.push({
          id: vol.id,
          subjectCategory: vol.subjectCategory,
          gradeId,
          name: vol.name,
          description: vol.description,
          iconName: vol.iconName,
          authorLabel: vol.authorLabel,
          isAvailable: vol.isAvailable,
          isCustom: true,
          chapters: vol.chapters,
          plannedChapterCount: vol.chapters.length,
          blueprints: vol.blueprints || {},
        });
      });

      const totalChapters = subjects.reduce(
        (sum, s) => sum + Math.max(s.chapters.length, s.plannedChapterCount || 0),
        0
      );
      const hasAnySubject = subjects.length > 0;
      const isComplete = totalChapters > 0;
      const hasPartial = hasAnySubject && !isComplete;

      let description = 'Матеріали для цього класу ще відсутні. Додайте курс через /content/ або імпортуйте пакет.';
      if (isComplete) {
        description = `Доступно предметів: ${subjects.length} · Уроків: ${totalChapters}.`;
      } else if (hasPartial) {
        description = 'Матеріали неповні: предмети створені, але уроки ще не додані.';
      }

      grades.push({
        id: gradeId,
        gradeNumber: gradeNum,
        name: `${gradeNum} Клас`,
        description,
        isAvailable: isComplete,
        hasPartialMaterials: hasPartial,
        subjects,
      });
    }

    return grades;
  }

  public static getSubjectById(subjectId: string, gradeId?: string): SubjectConfig | undefined {
    const grades = this.getGrades();
    if (gradeId) {
      const normalized = normalizeGradeId(gradeId);
      const g = grades.find((gr) => gr.id === normalized);
      if (g) {
        const direct = g.subjects.find((s) => s.id === subjectId || s.subjectCategory === subjectId);
        if (direct) return direct;
      }
    }
    for (const g of grades) {
      const found = g.subjects.find((s) => s.id === subjectId || s.subjectCategory === subjectId);
      if (found) return found;
    }
    return undefined;
  }

  public static getChapters(): Chapter[] {
    const { bundledQuests } = getBundledCache();
    const chapters: Chapter[] = [];
    bundledQuests.forEach((quest) => {
      chapters.push(formatQuestToChapter(quest));
    });
    return chapters;
  }

  public static getChaptersForSubject(subjectId: string, gradeId?: string): Chapter[] {
    if (!subjectId) return [];
    const subject = this.getSubjectById(subjectId, gradeId);
    return subject?.chapters || [];
  }

  public static getPipelineForChapter(chapterId: string, subjectId?: string): StoryBlock[] | null {
    const { bundledQuests } = getBundledCache();
    const overlays = getSubjectOverlays();

    const findOverlayExtension = (): StoryBlock[] => {
      for (const ov of Object.values(overlays)) {
        if (ov.extendedBlocksByChapter && ov.extendedBlocksByChapter[chapterId]) {
          return ov.extendedBlocksByChapter[chapterId];
        }
      }
      return [];
    };

    const bundledQuest = bundledQuests.get(chapterId);
    if (bundledQuest && bundledQuest.pipeline.length > 0) {
      return [...bundledQuest.pipeline, ...findOverlayExtension()];
    }

    for (const ov of Object.values(overlays)) {
      if (ov.pipelines && ov.pipelines[chapterId]) {
        return [...ov.pipelines[chapterId], ...findOverlayExtension()];
      }
    }

    const customVolumes = getStoredCustomVolumes();
    if (subjectId) {
      const specificVol = customVolumes.find((v) => v.id === subjectId);
      if (specificVol?.pipelines?.[chapterId]) {
        return specificVol.pipelines[chapterId];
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
    const { bundledSubjects } = getBundledCache();
    const subject = this.getSubjectById(subjectId, gradeId);
    const chapters = this.getChaptersForSubject(subjectId, gradeId);
    const mapTitle = subject ? `Сюжетна мапа: ${subject.name}` : 'Сюжетна мапа курсу';

    const customVolumes = getStoredCustomVolumes();
    const volIndex = customVolumes.findIndex((v) => v.id === subjectId);
    if (volIndex !== -1) {
      const customVol = customVolumes[volIndex];
      if (customVol.mapSchema && customVol.mapSchema.nodes && customVol.mapSchema.nodes.length > 0) {
        return customVol.mapSchema;
      }
      if (customVol.chapters && customVol.chapters.length > 0) {
        const autoMap = YamlCurriculumParser.generateNonOverlappingMapLayout(customVol.chapters, mapTitle);
        customVol.mapSchema = autoMap;
        customVolumes[volIndex] = customVol;
        saveStoredCustomVolumes(customVolumes);
        return autoMap;
      }
    }

    const overlays = getSubjectOverlays();
    const overlayKey = subject ? `${subject.gradeId}::${subject.subjectCategory}` : subjectId;
    const overlay = overlays[overlayKey] || overlays[subjectId];
    if (overlay?.mapSchema && overlay.mapSchema.nodes.length > 0) {
      return overlay.mapSchema;
    }

    if (subject) {
      const bucketKey = `${subject.gradeId}::${subject.subjectCategory || subject.id}`;
      const bucket = bundledSubjects.get(bucketKey);
      if (bucket?.mapSchema && bucket.mapSchema.nodes.length > 0) {
        return bucket.mapSchema;
      }
    }

    if (chapters.length === 1 && chapters[0].mapTopology && chapters[0].mapTopology.nodes.length > 0) {
      return chapters[0].mapTopology;
    }

    if (chapters.length > 0) {
      return YamlCurriculumParser.generateNonOverlappingMapLayout(chapters, mapTitle);
    }

    return { mapTitle, nodes: [] };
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
    },
    pipeline: StoryBlock[]
  ): boolean {
    return upsertChapterInVolumeRecord(volumeId, chapterMeta, pipeline);
  }

  public static reorderVolumeChapters(volumeId: string, orderedChapterIds: string[]): boolean {
    return reorderVolumeChaptersRecord(volumeId, orderedChapterIds);
  }
}

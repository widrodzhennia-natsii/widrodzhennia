import { ExtractedLessonItem } from '../../core/ingestion/archive-extractor';
import type { ContentAttribution } from '../../core/contracts/attribution.contract';
import { mergeContentAttributions } from '../../core/curriculum/attributionHelper';
import { ScenarioContractValidator } from '../../core/ingestion/scenario-contract-validator';
import { StoryBlockZod } from '../../core/contracts/blocks.schema';
import type { EducationDomainId } from '../../core/curriculum/educationSubjectCatalog';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { YamlBlueprintParser, YamlCurriculumParser } from '../../services/yamlCurriculumParser';
import { YamlDevelopmentalParser } from '../../services/yaml/yamlDevelopmentalParser';
import { dumpObjectToYaml } from '../../services/yaml/yamlSyntaxSanitizer';
import {
  extractOrSynthesizeGamePassport,
  inspectCanvasGameTelemetry,
} from '../../core/ingestion/canvasGamePassportParser';

export function serializeLessonItemToYaml(item: ExtractedLessonItem): string {
  if (item.convertedYaml && item.convertedYaml.trim()) {
    return item.convertedYaml.trim();
  }
  const payload: Record<string, any> = {
    id: item.id,
    title: item.title,
  };
  if (item.description) payload.description = item.description;
  if (item.islandStageName) payload.islandStageName = item.islandStageName;
  if (item.authorLabel) payload.authorLabel = item.authorLabel;
  if (item.attribution) payload.attribution = item.attribution;
  if (item.mapData) payload.mapTopology = item.mapData;
  payload.blocks = item.pipeline || [];
  return dumpObjectToYaml(payload);
}

export function serializeQueueLessonsToYaml(
  items: ExtractedLessonItem[],
  courseTitle?: string
): string {
  const lessons = items.filter((i) => i.fileType === 'lesson');
  if (lessons.length === 0) return '';
  if (lessons.length === 1) {
    return serializeLessonItemToYaml(lessons[0]);
  }
  const manifestItem = items.find((i) => i.fileType === 'manifest');
  const payload: Record<string, any> = {
    title: courseTitle?.trim() || manifestItem?.title || `Курс (${lessons.length} уроків)`,
  };
  if (manifestItem?.description) payload.description = manifestItem.description;
  const courseAuthor = manifestItem?.authorLabel || manifestItem?.manifestData?.authorLabel;
  const courseAttr = manifestItem?.attribution || manifestItem?.manifestData?.attribution;
  if (courseAuthor) payload.authorLabel = courseAuthor;
  if (courseAttr) payload.attribution = courseAttr;
  payload.chapters = lessons.map((lesson) => {
    const ch: Record<string, any> = {
      id: lesson.id,
      title: lesson.title,
    };
    if (lesson.description) ch.description = lesson.description;
    if (lesson.islandStageName) ch.islandStageName = lesson.islandStageName;
    if (lesson.authorLabel) ch.authorLabel = lesson.authorLabel;
    if (lesson.attribution) ch.attribution = lesson.attribution;
    if (lesson.mapData) ch.mapTopology = lesson.mapData;
    ch.blocks = lesson.pipeline || [];
    return ch;
  });
  return dumpObjectToYaml(payload);
}

export function resolveUpdatedQueueItem(
  item: ExtractedLessonItem,
  newType: ExtractedLessonItem['fileType']
): { nextItem: ExtractedLessonItem; error?: string } {
  let { mapData, blueprintData, characterData, developmentalMeta, canvasGameMeta, telemetryWarning } = item;

  if (newType === 'canvas_game') {
    if (!canvasGameMeta) {
      canvasGameMeta = extractOrSynthesizeGamePassport(
        item.textContent || '',
        item.relativePath || item.fileName
      );
    }
    if (!telemetryWarning && item.textContent) {
      telemetryWarning = inspectCanvasGameTelemetry(item.textContent).warning;
    }
  }
  if (newType === 'world_map' && !mapData && item.textContent) {
    mapData = YamlCurriculumParser.parseWorldMapContent(item.textContent, item.title);
  }
  if (newType === 'blueprint' && !blueprintData && item.textContent) {
    blueprintData = YamlBlueprintParser.parseBlueprintContent(item.textContent, item.fileName);
  }
  if ((newType === 'avatar' || newType === 'voice_config') && !characterData && item.textContent) {
    characterData = YamlCurriculumParser.parseCharacterYaml(item.textContent);
  }
  if (newType === 'developmental_pack' && !developmentalMeta && item.textContent) {
    try {
      const parsedDev = YamlDevelopmentalParser.parseCustomPack(item.textContent, item.fileName);
      developmentalMeta = {
        packId: parsedDev.packId,
        packTitle: parsedDev.packTitle,
        packType: parsedDev.packType,
        itemCount: parsedDev.itemCount,
      };
    } catch (err) {
      return {
        nextItem: {
          ...item,
          fileType: newType,
          mapData,
          blueprintData,
          characterData,
          developmentalMeta,
          canvasGameMeta,
        },
        error: (err as Error).message || 'Помилка розбору розвивального YAML.',
      };
    }
  }

  return {
    nextItem: {
      ...item,
      fileType: newType,
      mapData,
      blueprintData,
      characterData,
      developmentalMeta,
      canvasGameMeta,
      telemetryWarning,
    },
  };
}

export function validateLessonQueueItems(items: ExtractedLessonItem[]): string | null {
  const extraEngineIds = items
    .filter((i) => i.fileType === 'canvas_game')
    .map((i) => String(i.id || i.canvasGameMeta?.engineId || '').trim().toLowerCase())
    .filter(Boolean);

  const broken = items
    .filter((item) => item.fileType === 'lesson')
    .map((item) => ({
      title: item.title,
      result: ScenarioContractValidator.validateLessonContract({
        blocks: item.pipeline || [],
        title: item.title,
        extraEngineIds,
      }),
    }))
    .filter((entry) => entry.result.errors.length > 0);

  if (broken.length > 0) {
    return `Критична помилка контракту в «${broken[0].title}»: ${broken[0].result.errors[0].message}`;
  }
  return null;
}

export function deduplicateQueueItems(items: ExtractedLessonItem[]): ExtractedLessonItem[] {
  const seenIds = new Set<string>();
  return items.filter((item) => {
    const key = `${item.fileType}::${item.id || item.fileName}`;
    if (seenIds.has(key)) return false;
    seenIds.add(key);
    return true;
  });
}

export function persistRawTextLesson(params: {
  blocks: StoryBlockZod[];
  title: string;
  description?: string;
  customQuestId?: string;
  selectedGrade: string;
  selectedSubjectCategory: string;
  subjectDomain?: EducationDomainId;
  bookTitle: string;
  authorLabel: string;
  attribution?: ContentAttribution;
  parsedAuthorLabel?: string;
  parsedAttribution?: ContentAttribution;
  importMode: 'create_new_book' | 'append' | 'extend_lesson';
  targetSubjectId: string;
  targetChapterId: string;
}): {
  error?: string;
  warningCount: number;
  volumeId?: string;
  questId?: string;
} {
  const contractCheck = ScenarioContractValidator.validateLessonContract({
    blocks: params.blocks,
    title: params.title,
    subjectId: params.selectedSubjectCategory,
    gradeId: params.selectedGrade,
  });
  if (contractCheck.errors.length > 0) {
    return {
      error: `Помилка контракту сценарію «${params.title}»: ${contractCheck.errors[0].message}`,
      warningCount: contractCheck.warnings.length,
    };
  }
  const questId = params.customQuestId || `quest_${Date.now()}`;
  const effectiveAttribution = mergeContentAttributions(
    params.parsedAttribution,
    params.attribution
  );
  const resolvedAuthorLabel =
    params.authorLabel.trim() ||
    params.parsedAuthorLabel?.trim() ||
    effectiveAttribution?.authorLabel ||
    '';
  const chapterAttribution =
    params.importMode !== 'create_new_book'
      ? effectiveAttribution
      : params.parsedAttribution;
  const chapterAuthorLabel =
    params.importMode !== 'create_new_book'
      ? resolvedAuthorLabel || undefined
      : params.parsedAuthorLabel?.trim() || undefined;
  const res = ContentLoaderService.registerCustomVolume({
    gradeId: params.selectedGrade,
    subjectCategory: params.selectedSubjectCategory,
    subjectDomain: params.subjectDomain,
    bookTitle: params.bookTitle.trim() || params.title,
    authorLabel: resolvedAuthorLabel,
    attribution: effectiveAttribution,
    description: params.description,
    quest: {
      id: questId,
      title: params.title,
      description: params.description || 'Навчальний урок із практичними вправами.',
      authorLabel: chapterAuthorLabel,
      attribution: chapterAttribution,
      pipeline: params.blocks as any,
    },
    mode: params.importMode,
    targetSubjectId: params.importMode !== 'create_new_book' ? params.targetSubjectId : undefined,
    targetChapterId: params.importMode === 'extend_lesson' ? params.targetChapterId : undefined,
  });
  return {
    warningCount: contractCheck.warnings.length,
    volumeId: res.volumeId,
    questId: res.questId,
  };
}

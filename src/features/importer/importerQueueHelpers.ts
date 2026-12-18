import { ExtractedLessonItem } from '../../core/ingestion/archive-extractor';
import { ScenarioContractValidator } from '../../core/ingestion/scenario-contract-validator';
import { StoryBlockZod } from '../../core/contracts/blocks.schema';
import type { EducationDomainId } from '../../core/curriculum/educationSubjectCatalog';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { YamlBlueprintParser, YamlCurriculumParser } from '../../services/yamlCurriculumParser';
import { YamlDevelopmentalParser } from '../../services/yaml/yamlDevelopmentalParser';

export function resolveUpdatedQueueItem(
  item: ExtractedLessonItem,
  newType: ExtractedLessonItem['fileType']
): { nextItem: ExtractedLessonItem; error?: string } {
  let { mapData, blueprintData, characterData, developmentalMeta } = item;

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
        nextItem: { ...item, fileType: newType, mapData, blueprintData, characterData, developmentalMeta },
        error: (err as Error).message || 'Помилка розбору розвивального YAML.',
      };
    }
  }

  return {
    nextItem: { ...item, fileType: newType, mapData, blueprintData, characterData, developmentalMeta },
  };
}

export function validateLessonQueueItems(items: ExtractedLessonItem[]): string | null {
  const broken = items
    .filter((item) => item.fileType === 'lesson')
    .map((item) => ({
      title: item.title,
      result: ScenarioContractValidator.validateLessonContract({
        blocks: item.pipeline || [],
        title: item.title,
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
  const res = ContentLoaderService.registerCustomVolume({
    gradeId: params.selectedGrade,
    subjectCategory: params.selectedSubjectCategory,
    subjectDomain: params.subjectDomain,
    bookTitle: params.bookTitle.trim() || params.title,
    authorLabel: params.authorLabel,
    description: params.description,
    quest: {
      id: questId,
      title: params.title,
      description: params.description || 'Навчальний урок із практичними вправами.',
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

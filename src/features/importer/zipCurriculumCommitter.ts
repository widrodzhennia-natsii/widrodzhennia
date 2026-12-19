import { ExtractedLessonItem } from '../../core/ingestion/archive-extractor';
import { ParsedCharacterYaml, YamlCurriculumParser } from '../../services/yamlCurriculumParser';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { StoryBlockZod } from '../../core/contracts/blocks.schema';
import type { EducationDomainId } from '../../core/curriculum/educationSubjectCatalog';
import { db } from '../../core/storage/db';

export async function commitImportedQueue(params: {
  itemsToProcess: ExtractedLessonItem[];
  selectedGrade: string;
  selectedSubjectCategory: string;
  subjectDomain?: EducationDomainId;
  bookTitle: string;
  authorLabel: string;
  importMode: 'create_new_book' | 'append' | 'extend_lesson';
  targetSubjectId: string;
  targetChapterId: string;
}): Promise<{
  volumeId?: string;
  firstQuestId: string;
  firstBlocks: StoryBlockZod[];
  lessonCount: number;
  developmentalCount: number;
}> {
  const {
    itemsToProcess,
    selectedGrade,
    selectedSubjectCategory,
    subjectDomain,
    bookTitle,
    authorLabel,
    importMode,
    targetSubjectId,
    targetChapterId,
  } = params;

  const devPackItems = itemsToProcess.filter((i) => i.fileType === 'developmental_pack');
  const rawLessonItems = itemsToProcess.filter((i) => i.fileType === 'lesson');
  const seenLessonIds = new Set<string>();
  const lessonItems = rawLessonItems.filter((item) => {
    const key = String(item.id || item.title || item.fileName).trim().toLowerCase();
    if (!key) return true;
    if (seenLessonIds.has(key)) return false;
    seenLessonIds.add(key);
    return true;
  });
  const blueprintItems = itemsToProcess.filter((i) => i.fileType === 'blueprint');
  const manifestItem = itemsToProcess.find((i) => i.fileType === 'manifest');
  const mapItem = itemsToProcess.find((i) => i.fileType === 'world_map');
  const charItems = itemsToProcess.filter(
    (i) => i.fileType === 'avatar' || i.fileType === 'voice_config'
  );
  const mediaItems = itemsToProcess.filter((i) => i.fileType === 'media');

  let developmentalCount = 0;
  for (const devItem of devPackItems) {
    if (devItem.textContent) {
      DevelopmentalContentService.registerCustomPack(devItem.textContent, devItem.fileName);
      developmentalCount++;
    }
  }

  for (const m of mediaItems) {
    if (m.mediaBlob) {
      await db.saveAssetBlob(
        m.relativePath || m.fileName,
        m.mediaBlob,
        m.mediaMimeType || 'application/octet-stream'
      );
    }
  }

  const collectedCharacters: ParsedCharacterYaml[] = [];
  charItems.forEach((cItem) => {
    if (Array.isArray(cItem.characterData)) {
      collectedCharacters.push(...cItem.characterData);
    } else if (cItem.characterData) {
      collectedCharacters.push(cItem.characterData);
    } else if (cItem.textContent) {
      const parsed = YamlCurriculumParser.parseCharacterYaml(cItem.textContent);
      if (Array.isArray(parsed)) collectedCharacters.push(...parsed);
      else if (parsed) collectedCharacters.push(parsed);
    }
  });

  const customMapSchema = mapItem
    ? mapItem.mapData ||
      YamlCurriculumParser.parseWorldMapContent(mapItem.textContent || '', mapItem.title)
    : undefined;

  const effectiveTitle =
    manifestItem?.manifestData?.name || bookTitle.trim() || lessonItems[0]?.title || 'Імпортований курс';
  const effectiveDesc = manifestItem?.manifestData?.description || undefined;
  const effectiveIcon = manifestItem?.manifestData?.iconName;

  let currentVolumeId = importMode !== 'create_new_book' ? targetSubjectId : undefined;
  let firstQuestId = '';
  let firstBlocks: StoryBlockZod[] = [];

  const hasSchoolMaterials =
    lessonItems.length > 0 ||
    blueprintItems.length > 0 ||
    Boolean(manifestItem) ||
    Boolean(customMapSchema) ||
    collectedCharacters.length > 0;

  if (!hasSchoolMaterials) {
    return {
      volumeId: undefined,
      firstQuestId: '',
      firstBlocks: [],
      lessonCount: 0,
      developmentalCount,
    };
  }

  if (lessonItems.length === 0) {
    const firstBlueprint = blueprintItems[0]?.blueprintData;
    const res = ContentLoaderService.registerCustomVolume({
      gradeId: selectedGrade,
      subjectCategory: selectedSubjectCategory,
      subjectDomain,
      bookTitle: effectiveTitle,
      authorLabel,
      description: effectiveDesc,
      iconName: effectiveIcon,
      blueprint: firstBlueprint,
      characters: collectedCharacters,
      mode:
        importMode === 'create_new_book' &&
        !firstBlueprint &&
        !customMapSchema &&
        collectedCharacters.length === 0
          ? 'append'
          : importMode,
      targetSubjectId: currentVolumeId,
      mapSchema: customMapSchema,
    });

    for (let i = 1; i < blueprintItems.length; i++) {
      if (blueprintItems[i].blueprintData) {
        ContentLoaderService.registerCustomVolume({
          gradeId: selectedGrade,
          subjectCategory: selectedSubjectCategory,
          subjectDomain,
          bookTitle: effectiveTitle,
          authorLabel,
          blueprint: blueprintItems[i].blueprintData,
          mode: 'append',
          targetSubjectId: res.volumeId,
        });
      }
    }

    return {
      volumeId: res.volumeId,
      firstQuestId: '',
      firstBlocks: [],
      lessonCount: 0,
      developmentalCount,
    };
  }

  lessonItems.forEach((item, idx) => {
    const finalTitle = item.title || 'Навчальний урок';
    const isFirst = idx === 0;
    const modeToUse = isFirst ? importMode : 'append';

    const res = ContentLoaderService.registerCustomVolume({
      gradeId: selectedGrade,
      subjectCategory: selectedSubjectCategory,
      subjectDomain,
      bookTitle: effectiveTitle,
      authorLabel,
      description: effectiveDesc || item.description,
      iconName: effectiveIcon,
      quest: {
        id: item.id,
        title: finalTitle,
        description:
          item.description || effectiveDesc || `Навчальний епізод (${item.pipeline.length} блоків).`,
        islandStageName: item.islandStageName,
        mapTopology: item.mapData,
        pipeline: item.pipeline as any,
      },
      blueprint: isFirst ? blueprintItems[0]?.blueprintData : undefined,
      characters: isFirst ? collectedCharacters : undefined,
      mode: modeToUse,
      targetSubjectId: currentVolumeId,
      targetChapterId: modeToUse === 'extend_lesson' ? targetChapterId : undefined,
      mapSchema: isFirst ? customMapSchema : undefined,
    });

    currentVolumeId = res.volumeId;
    if (isFirst) {
      firstQuestId = res.questId;
      firstBlocks = item.pipeline;
    }
  });

  for (let i = 1; i < blueprintItems.length; i++) {
    if (blueprintItems[i].blueprintData && currentVolumeId) {
      ContentLoaderService.registerCustomVolume({
        gradeId: selectedGrade,
        subjectCategory: selectedSubjectCategory,
        bookTitle: effectiveTitle,
        blueprint: blueprintItems[i].blueprintData,
        mode: 'append',
        targetSubjectId: currentVolumeId,
      });
    }
  }

  return {
    volumeId: currentVolumeId,
    firstQuestId,
    firstBlocks,
    lessonCount: lessonItems.length,
    developmentalCount,
  };
}

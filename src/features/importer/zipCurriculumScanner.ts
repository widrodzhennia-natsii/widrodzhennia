import { ArchiveExtractor, ExtractedLessonItem } from '../../core/ingestion/archive-extractor';
import {
  ParsedCharacterYaml,
  YamlBlueprintParser,
  YamlCurriculumParser,
} from '../../services/yamlCurriculumParser';
import { TextShorthandParser } from '../../core/ingestion/text-shorthand-parser';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { YamlDevelopmentalParser } from '../../services/yaml/yamlDevelopmentalParser';
import { StoryBlockZod } from '../../core/contracts/blocks.schema';
import { db } from '../../core/storage/db';

const MEDIA_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'svg',
  'gif',
  'mp3',
  'wav',
  'ogg',
]);

export interface ScanFilesResult {
  collected: ExtractedLessonItem[];
  errors: string[];
}

export async function scanUploadedFiles(files: File[]): Promise<ScanFilesResult> {
  const collected: ExtractedLessonItem[] = [];
  const errors: string[] = [];

  for (const file of files) {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const lowerName = file.name.toLowerCase();

    try {
      if (ext === 'zip' || ext === 'edupack') {
        const result = await ArchiveExtractor.extract(file);
        collected.push(...result.lessons);
      } else if (ext === 'yaml' || ext === 'yml' || ext === 'json') {
        const text = await file.text();
        const hasLessonStructure =
          /(?:^|\n)\s*(?:blocks|pipeline|steps|stages|scenes|tasks|sections|slides|episodes|activities|items|elements)\s*:/i.test(
            text
          ) ||
          /(?:^|\n)\s*(?:lesson|chapter|scenario|quest|module|unit|course)\s*:/i.test(text) ||
          /(?:^|\n)\s*-\s+(?:type|id|theory|fact|rule|dialogue|quiz|task|question)\s*:/i.test(text);

        if (DevelopmentalContentService.isDevelopmentalPackYaml(text, file.name)) {
          const parsedDev = YamlDevelopmentalParser.parseCustomPack(text, file.name);
          collected.push({
            fileName: file.name,
            id: parsedDev.packId,
            title: parsedDev.packTitle,
            description: `Розвивальний пакет (${parsedDev.itemCount} вправ/кейсів, поза шкільними предметами).`,
            fileType: 'developmental_pack',
            pipeline: [],
            developmentalMeta: {
              packId: parsedDev.packId,
              packTitle: parsedDev.packTitle,
              packType: parsedDev.packType,
              itemCount: parsedDev.itemCount,
            },
            textContent: text,
          });
        } else if (
          !hasLessonStructure &&
          (lowerName === 'map.yaml' ||
            lowerName === 'map.yml' ||
            lowerName.includes('world_map') ||
            ((text.includes('mapTitle:') || text.includes('"mapTitle"') || text.includes('nodes:')) &&
              !text.includes('blocks:')))
        ) {
          const mapData = YamlCurriculumParser.parseWorldMapContent(text, file.name);
          collected.push({
            fileName: file.name,
            id: TextShorthandParser.sanitizeId(file.name),
            title: mapData.mapTitle || 'Топологія мапи',
            fileType: 'world_map',
            pipeline: [],
            mapData,
            textContent: text,
          });
        } else if (
          !hasLessonStructure &&
          (lowerName.includes('blueprint') ||
            text.includes('totalSpanMeters:') ||
            text.includes('geometry:'))
        ) {
          const bp = YamlBlueprintParser.parseBlueprintContent(text, file.name);
          collected.push({
            fileName: file.name,
            id: bp.id,
            title: bp.title,
            description: bp.description,
            fileType: 'blueprint',
            pipeline: [],
            blueprintData: bp,
            textContent: text,
          });
        } else if (
          !hasLessonStructure &&
          (lowerName === 'subject.yaml' ||
            lowerName === 'subject.yml' ||
            lowerName.includes('manifest'))
        ) {
          const meta = YamlCurriculumParser.parseSubjectManifest(text, file.name);
          collected.push({
            fileName: file.name,
            id: meta.id || TextShorthandParser.sanitizeId(file.name),
            title: meta.name || file.name,
            description: meta.description,
            fileType: 'manifest',
            pipeline: [],
            manifestData: meta,
            textContent: text,
          });
        } else if (
          !hasLessonStructure &&
          (lowerName.includes('character') ||
            lowerName.includes('avatar') ||
            lowerName.includes('voice') ||
            text.includes('characters:') ||
            text.includes('avatars:'))
        ) {
          const chars = YamlCurriculumParser.parseCharacterYaml(text);
          const charList = Array.isArray(chars) ? chars : chars ? [chars] : [];
          collected.push({
            fileName: file.name,
            id: TextShorthandParser.sanitizeId(file.name),
            title: charList.map((c: ParsedCharacterYaml) => c.name).join(', ') || file.name,
            fileType: lowerName.includes('voice') ? 'voice_config' : 'avatar',
            pipeline: [],
            characterData: charList,
            textContent: text,
          });
        } else {
          const parsed = YamlCurriculumParser.parseQuestYaml(text, file.name);
          collected.push({
            fileName: file.name,
            id: parsed.id,
            title: parsed.title,
            description: parsed.description,
            islandStageName: parsed.islandStageName,
            fileType: 'lesson',
            pipeline: parsed.pipeline as StoryBlockZod[],
            mapData: parsed.mapTopology,
            textContent: text,
          });
        }
      } else if (ext === 'txt' || ext === 'md') {
        const text = await file.text();
        const looksStructuredYaml =
          YamlCurriculumParser.looksLikeYaml(text) ||
          /(?:^|\n)\s*(?:blocks|pipeline|steps|stages|scenes|tasks|sections|phases|parts|slides|episodes|activities|items|elements|lesson|chapter|scenario|quest|module|unit|course)\s*:/i.test(
            text
          ) ||
          /(?:^|\n)\s*-\s+(?:type|blockType|kind|theory|fact|rule|dialogue|quiz|task|boss)\s*:/i.test(
            text
          );

        if (DevelopmentalContentService.isDevelopmentalPackYaml(text, file.name)) {
          const parsedDev = YamlDevelopmentalParser.parseCustomPack(text, file.name);
          collected.push({
            fileName: file.name,
            id: parsedDev.packId,
            title: parsedDev.packTitle,
            description: `Розвивальний пакет (${parsedDev.itemCount} вправ/кейсів, поза шкільними предметами).`,
            fileType: 'developmental_pack',
            pipeline: [],
            developmentalMeta: {
              packId: parsedDev.packId,
              packTitle: parsedDev.packTitle,
              packType: parsedDev.packType,
              itemCount: parsedDev.itemCount,
            },
            textContent: text,
          });
        } else if (looksStructuredYaml) {
          const parsed = YamlCurriculumParser.parseQuestYaml(text, file.name);
          collected.push({
            fileName: file.name,
            id: parsed.id,
            title: parsed.title,
            description: parsed.description,
            islandStageName: parsed.islandStageName,
            fileType: 'lesson',
            pipeline: parsed.pipeline as StoryBlockZod[],
            mapData: parsed.mapTopology,
            textContent: text,
          });
        } else {
          const chapterResults = TextShorthandParser.parseMultiChapterBook(text, file.name);
          chapterResults.forEach((parsed) => {
            collected.push({
              fileName: file.name,
              id: parsed.id,
              title: parsed.title,
              description: parsed.description,
              islandStageName: parsed.islandStageName,
              fileType: parsed.fileType,
              pipeline: parsed.blocks,
              textContent: text,
            });
          });
        }
      } else if (MEDIA_EXTENSIONS.has(ext)) {
        await db.saveAssetBlob(file.name, file, file.type || 'application/octet-stream');
        collected.push({
          fileName: file.name,
          id: TextShorthandParser.sanitizeId(file.name),
          title: file.name,
          fileType: 'media',
          pipeline: [],
          mediaBlob: file,
          mediaMimeType: file.type,
        });
      } else {
        errors.push(`Формат файлу ${file.name} (.${ext}) не підтримується.`);
      }
    } catch (fileErr) {
      errors.push(`${file.name}: ${(fileErr as Error).message}`);
    }
  }

  if (collected.length > 0) {
    collected.sort((a, b) => {
      if (a.fileType === 'lesson' && b.fileType === 'lesson') {
        return YamlCurriculumParser.naturalCompare(
          a.relativePath || a.fileName || a.id,
          b.relativePath || b.fileName || b.id
        );
      }
      if (a.fileType === 'manifest' && b.fileType !== 'manifest') return -1;
      if (a.fileType !== 'manifest' && b.fileType === 'manifest') return 1;
      return 0;
    });
  }

  return { collected, errors };
}

export async function commitImportedQueue(params: {
  itemsToProcess: ExtractedLessonItem[];
  selectedGrade: string;
  selectedSubjectCategory: string;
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
    bookTitle,
    authorLabel,
    importMode,
    targetSubjectId,
    targetChapterId,
  } = params;

  const devPackItems = itemsToProcess.filter((i) => i.fileType === 'developmental_pack');
  const lessonItems = itemsToProcess.filter((i) => i.fileType === 'lesson');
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
      if (Array.isArray(parsed)) {
        collectedCharacters.push(...parsed);
      } else if (parsed) {
        collectedCharacters.push(parsed);
      }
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

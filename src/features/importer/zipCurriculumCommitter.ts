import { ExtractedLessonItem } from '../../core/ingestion/archive-extractor';
import { ParsedCharacterYaml, YamlCurriculumParser } from '../../services/yamlCurriculumParser';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { StoryBlockZod } from '../../core/contracts/blocks.schema';
import type { EducationDomainId } from '../../core/curriculum/educationSubjectCatalog';
import { db } from '../../core/storage/db';
import type { ContentAttribution } from '../../core/contracts/attribution.contract';
import { mergeContentAttributions } from '../../core/curriculum/attributionHelper';
import { extractOrSynthesizeGamePassport } from '../../core/ingestion/canvasGamePassportParser';
import { markExternalGamesRecentlyAdded } from '../../core/ingestion/externalGameDiscoveryTracker';

export async function commitImportedQueue(params: {
  itemsToProcess: ExtractedLessonItem[];
  selectedGrade: string;
  selectedSubjectCategory: string;
  subjectDomain?: EducationDomainId;
  bookTitle: string;
  authorLabel: string;
  attribution?: ContentAttribution;
  importMode: 'create_new_book' | 'append' | 'extend_lesson';
  targetSubjectId: string;
  targetChapterId: string;
}): Promise<{
  volumeId?: string;
  firstQuestId: string;
  firstBlocks: StoryBlockZod[];
  lessonCount: number;
  developmentalCount: number;
  canvasGameCount?: number;
}> {
  const {
    itemsToProcess,
    selectedGrade,
    selectedSubjectCategory,
    subjectDomain,
    bookTitle,
    authorLabel,
    attribution,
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
  const canvasGameItems = itemsToProcess.filter((i) => i.fileType === 'canvas_game');

  let developmentalCount = 0;
  for (const devItem of devPackItems) {
    if (devItem.textContent) {
      DevelopmentalContentService.registerCustomPack(devItem.textContent, devItem.fileName);
      developmentalCount++;
    }
  }

  for (const m of mediaItems) {
    if (m.mediaBlob && !m.mediaPersisted) {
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
  const manifestAttr: ContentAttribution | undefined =
    manifestItem?.attribution || manifestItem?.manifestData?.attribution;
  const effectiveSubjectAttr = mergeContentAttributions(manifestAttr, attribution);
  const effectiveAuthorLabel =
    authorLabel.trim() ||
    manifestItem?.authorLabel ||
    manifestItem?.manifestData?.authorLabel ||
    effectiveSubjectAttr?.authorLabel ||
    '';

  let currentVolumeId = importMode !== 'create_new_book' ? targetSubjectId : undefined;
  let firstQuestId = '';
  let firstBlocks: StoryBlockZod[] = [];

  const sanitizeGameAssetPath = (rawPath: string, fallbackId: string): string => {
    const clean = rawPath
      .replace(/\\/g, '/')
      .replace(/^\.\//, '')
      .replace(/^\/+/, '')
      .split('/')
      .filter((seg) => seg && seg !== '.' && seg !== '..')
      .join('/');
    return clean || `games/${fallbackId}.html`;
  };

  const persistCanvasGames = async (campaignId?: string): Promise<number> => {
    let saved = 0;
    const savedEngineIds: string[] = [];
    for (const g of canvasGameItems) {
      const htmlText =
        typeof g.textContent === 'string' && g.textContent.length > 0
          ? g.textContent
          : g.mediaBlob
          ? await g.mediaBlob.text()
          : '';
      if (!htmlText) continue;
      const basePassport =
        g.canvasGameMeta || extractOrSynthesizeGamePassport(htmlText, g.relativePath || g.fileName);
      const engineId = String(g.id || basePassport.engineId).trim().toLowerCase();
      if (!engineId) continue;
      const passport = { ...basePassport, engineId, title: g.title || basePassport.title };
      const assetPath = sanitizeGameAssetPath(
        g.relativePath || `games/${engineId}.html`,
        engineId
      );
      const blob =
        g.mediaBlob && g.mediaBlob.size > 0
          ? g.mediaBlob
          : new Blob([htmlText], { type: 'text/html' });
      await db.saveAssetBlob(assetPath, blob, 'text/html', campaignId);
      await db.saveCanvasGame({
        engineId,
        title: passport.title,
        subjectId: passport.subject || selectedSubjectCategory,
        campaignId,
        sourceKind: 'imported',
        assetPath,
        entryFile: passport.entryFile || g.fileName,
        sandboxPalette: passport.sandboxPalette || 'combine_theme',
        themePolicy: passport.themePolicy || 'user_toggle',
        supportsCompactCard: passport.supportsCompactCard !== false,
        passport,
        updatedAt: Date.now(),
      });
      savedEngineIds.push(engineId);
      saved++;
    }
    if (savedEngineIds.length > 0) {
      markExternalGamesRecentlyAdded(savedEngineIds);
    }
    return saved;
  };

  const hasSchoolMaterials =
    lessonItems.length > 0 ||
    blueprintItems.length > 0 ||
    Boolean(manifestItem) ||
    Boolean(customMapSchema) ||
    collectedCharacters.length > 0;

  if (!hasSchoolMaterials) {
    const canvasGameCount = await persistCanvasGames(currentVolumeId);
    return {
      volumeId: currentVolumeId,
      firstQuestId: '',
      firstBlocks: [],
      lessonCount: 0,
      developmentalCount,
      canvasGameCount,
    };
  }

  if (lessonItems.length === 0) {
    const firstBlueprint = blueprintItems[0]?.blueprintData;
    const res = ContentLoaderService.registerCustomVolume({
      gradeId: selectedGrade,
      subjectCategory: selectedSubjectCategory,
      subjectDomain,
      bookTitle: effectiveTitle,
      authorLabel: effectiveAuthorLabel,
      attribution: effectiveSubjectAttr,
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

    const canvasGameCount = await persistCanvasGames(res.volumeId);

    return {
      volumeId: res.volumeId,
      firstQuestId: '',
      firstBlocks: [],
      lessonCount: 0,
      developmentalCount,
      canvasGameCount,
    };
  }

  for (let idx = 0; idx < lessonItems.length; idx++) {
    const item = lessonItems[idx];
    const finalTitle = item.title || 'Навчальний урок';
    const isFirst = idx === 0;
    const modeToUse = isFirst ? importMode : 'append';

    const res = ContentLoaderService.registerCustomVolume({
      gradeId: selectedGrade,
      subjectCategory: selectedSubjectCategory,
      subjectDomain,
      bookTitle: effectiveTitle,
      authorLabel: effectiveAuthorLabel,
      attribution: isFirst ? effectiveSubjectAttr : undefined,
      description: effectiveDesc || item.description,
      iconName: effectiveIcon,
      quest: {
        id: item.id,
        title: finalTitle,
        description:
          item.description || effectiveDesc || `Навчальний епізод (${item.pipeline.length} блоків).`,
        islandStageName: item.islandStageName,
        mapTopology: item.mapData,
        authorLabel: item.authorLabel,
        attribution: item.attribution,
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

    if ((idx + 1) % 3 === 0 && idx + 1 < lessonItems.length) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    }
  }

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

  const canvasGameCount = await persistCanvasGames(currentVolumeId);

  return {
    volumeId: currentVolumeId,
    firstQuestId,
    firstBlocks,
    lessonCount: lessonItems.length,
    developmentalCount,
    canvasGameCount,
  };
}

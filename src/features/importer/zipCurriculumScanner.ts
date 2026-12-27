import { ArchiveExtractor, ExtractedLessonItem } from '../../core/ingestion/archive-extractor';
import {
  ParsedCharacterYaml,
  YamlBlueprintParser,
  YamlCurriculumParser,
} from '../../services/yamlCurriculumParser';
import { TextShorthandParser } from '../../core/ingestion/text-shorthand-parser';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { YamlDevelopmentalParser } from '../../services/yaml/yamlDevelopmentalParser';
import { StoryBlockZod } from '../../core/contracts/blocks.schema';
import { db } from '../../core/storage/db';
import {
  extractOrSynthesizeGamePassport,
  inspectCanvasGameTelemetry,
  looksLikeCanvasGameHtml,
} from '../../core/ingestion/canvasGamePassportParser';

export { commitImportedQueue } from './zipCurriculumCommitter';

const MEDIA_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'avif',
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
        const isJsonFile = ext === 'json' || YamlCurriculumParser.looksLikeJson(text);
        const hasLessonStructure =
          /(?:^|\n|[{,])\s*"?(?:blocks|pipeline|steps|stages|scenes|tasks|sections|slides|episodes|activities|items|elements|chapters|lessons)"?\s*:/i.test(
            text
          ) ||
          /(?:^|\n|[{,])\s*"?(?:lesson|chapter|scenario|quest|module|unit|course)"?\s*:/i.test(text) ||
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
            authorLabel: meta.authorLabel,
            attribution: meta.attribution,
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
          const parsedBook = YamlCurriculumParser.parseBookLessonsYaml(text, file.name);
          const isSingleLesson = parsedBook.lessons.length === 1;
          if (parsedBook.courseMeta?.name) {
            collected.push({
              fileName: file.name,
              id: parsedBook.courseMeta.id || TextShorthandParser.sanitizeId(file.name),
              title: parsedBook.courseMeta.name,
              description: parsedBook.courseMeta.description,
              fileType: 'manifest',
              pipeline: [],
              authorLabel: parsedBook.courseMeta.authorLabel,
              attribution: parsedBook.courseMeta.attribution,
              manifestData: parsedBook.courseMeta as Record<string, any>,
              sourceFormat: isJsonFile ? 'json' : 'yaml',
            });
          }
          parsedBook.lessons.forEach((parsed, idx) => {
            collected.push({
              fileName: file.name,
              relativePath:
                parsedBook.lessons.length > 1
                  ? `${file.name}#${String(idx + 1).padStart(2, '0')}`
                  : undefined,
              id: parsed.id,
              title: parsed.title,
              description: parsed.description,
              islandStageName: parsed.islandStageName,
              fileType: 'lesson',
              pipeline: parsed.pipeline as StoryBlockZod[],
              authorLabel: parsed.authorLabel,
              attribution: parsed.attribution,
              mapData: parsed.mapTopology,
              textContent: isSingleLesson && parsed.pipeline.length === 0 ? text : undefined,
              sourceFormat: isJsonFile ? 'json' : 'yaml',
            });
          });
        }
      } else if (ext === 'txt' || ext === 'md') {
        const text = await file.text();
        const isJsonText = YamlCurriculumParser.looksLikeJson(text);
        const looksStructuredYaml =
          isJsonText ||
          YamlCurriculumParser.looksLikeYaml(text) ||
          /(?:^|\n|[{,])\s*"?(?:blocks|pipeline|steps|stages|scenes|tasks|sections|phases|parts|slides|episodes|activities|items|elements|chapters|lessons|lesson|chapter|scenario|quest|module|unit|course)"?\s*:/i.test(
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
            sourceFormat: isJsonText ? 'json' : 'yaml',
          });
        } else if (looksStructuredYaml) {
          const parsedBook = YamlCurriculumParser.parseBookLessonsYaml(text, file.name);
          const isSingleLesson = parsedBook.lessons.length === 1;
          parsedBook.lessons.forEach((parsed, idx) => {
            collected.push({
              fileName: file.name,
              relativePath:
                parsedBook.lessons.length > 1
                  ? `${file.name}#${String(idx + 1).padStart(2, '0')}`
                  : undefined,
              id: parsed.id,
              title: parsed.title,
              description: parsed.description,
              islandStageName: parsed.islandStageName,
              fileType: 'lesson',
              pipeline: parsed.pipeline as StoryBlockZod[],
              authorLabel: parsed.authorLabel,
              attribution: parsed.attribution,
              mapData: parsed.mapTopology,
              textContent: isSingleLesson && parsed.pipeline.length === 0 ? text : undefined,
              sourceFormat: isJsonText ? 'json' : 'yaml',
            });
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
              textContent: parsed.blocks.length === 0 ? text : undefined,
            });
          });
        }
      } else if (ext === 'html' || ext === 'htm') {
        const htmlText = await file.text();
        if (looksLikeCanvasGameHtml(htmlText, file.name)) {
          const passport = extractOrSynthesizeGamePassport(htmlText, file.name);
          const telemetry = inspectCanvasGameTelemetry(htmlText);
          collected.push({
            fileName: file.name,
            relativePath: `games/${passport.engineId}.html`,
            id: passport.engineId,
            title: passport.title,
            description:
              passport.description ||
              `Canvas-гра (${passport.sandboxPalette === 'game_native' ? 'власна тема' : 'тема комбайна'}).`,
            fileType: 'canvas_game',
            pipeline: [],
            canvasGameMeta: passport,
            telemetryWarning: telemetry.warning,
            mediaBlob: file,
            mediaMimeType: 'text/html',
            textContent: htmlText,
          });
        } else {
          await db.saveAssetBlob(file.name, file, 'text/html');
          collected.push({
            fileName: file.name,
            id: TextShorthandParser.sanitizeId(file.name),
            title: file.name,
            fileType: 'media',
            pipeline: [],
            mediaBlob: file,
            mediaMimeType: 'text/html',
            mediaPersisted: true,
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
          mediaPersisted: true,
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

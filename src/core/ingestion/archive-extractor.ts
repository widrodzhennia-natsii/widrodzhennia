import { unzipSync, strFromU8 } from 'fflate';
import { CampaignManifest, CampaignManifestSchema } from '../contracts/campaign.schema';
import { StoryBlockZod } from '../contracts/blocks.schema';
import { Blueprint } from '../contracts/blueprint.schema';
import { YamlCurriculumParser, YamlBlueprintParser, ParsedCharacterYaml } from '../../services/yamlCurriculumParser';
import { YamlDevelopmentalParser } from '../../services/yaml/yamlDevelopmentalParser';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { TextShorthandParser } from './text-shorthand-parser';
import { db } from '../storage/db';
import type { ContentAttribution } from '../contracts/attribution.contract';
import { normalizeAttribution } from '../curriculum/attributionHelper';
import type { CanvasGamePassport } from '../contracts/canvasGame.contract';
import {
  extractOrSynthesizeGamePassport,
  inspectCanvasGameTelemetry,
  looksLikeCanvasGameHtml,
  parsePassportDescriptor,
} from './canvasGamePassportParser';
import { sanitizeOfflineHtmlGame } from './canvasGameSanitizer';

const ALLOWED_EXTENSIONS = new Set([
  'yaml', 'yml', 'json', 'txt', 'md',
  'svg', 'webp', 'png', 'jpg', 'jpeg', 'gif',
  'html', 'css', 'js',
]);

const EXECUTABLE_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'sh', 'bin', 'msi', 'com', 'scr', 'vbs',
]);

const MAX_ZIP_FILE_BYTES = 50 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 500;
const MAX_ZIP_UNCOMPRESSED_BYTES = 120 * 1024 * 1024;

export interface ExtractedLessonItem {
  fileName: string;
  relativePath?: string;
  id: string;
  title: string;
  description?: string;
  islandStageName?: string;
  fileType: 'lesson' | 'world_map' | 'manifest' | 'avatar' | 'voice_config' | 'blueprint' | 'media' | 'developmental_pack' | 'canvas_game';
  pipeline: StoryBlockZod[];
  authorLabel?: string;
  attribution?: ContentAttribution;
  mapData?: any;
  blueprintData?: Blueprint;
  characterData?: ParsedCharacterYaml | ParsedCharacterYaml[];
  manifestData?: Record<string, any>;
  developmentalMeta?: {
    packId: string;
    packTitle: string;
    packType: 'developmental' | 'life_cartridge';
    itemCount: number;
  };
  canvasGameMeta?: CanvasGamePassport;
  telemetryWarning?: string;
  mediaBlob?: Blob;
  mediaMimeType?: string;
  mediaPersisted?: boolean;
  textContent?: string;
  sourceFormat?: 'json' | 'yaml' | 'shorthand';
  convertedYaml?: string;
}

export interface ExtractedArchiveResult {
  manifest?: CampaignManifest;
  lessons: ExtractedLessonItem[];
  assetsCount: number;
  ignoredFiles: string[];
}

export class ArchiveExtractor {
  /**
   * In-memory extraction of .zip or .edupack package with automatic type recognition
   */
  public static async extract(file: File): Promise<ExtractedArchiveResult> {
    if (file.size > MAX_ZIP_FILE_BYTES) {
      throw new Error(
        `Архів занадто великий (${Math.round(file.size / (1024 * 1024))} МБ). Максимум — 50 МБ.`
      );
    }
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    let acceptedEntries = 0;
    let totalUncompressed = 0;
    let limitError: string | null = null;

    const unzipped = unzipSync(bytes, {
      filter: (entry) => {
        if (limitError) return false;
        const name = entry.name || '';
        if (name.endsWith('/') || name.startsWith('__MACOSX')) return false;
        const parts = name.split('.');
        const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
        if (EXECUTABLE_EXTENSIONS.has(ext) || !ALLOWED_EXTENSIONS.has(ext)) {
          return true; // keep path check in loop only if tiny; actually skip large disallowed files
        }
        acceptedEntries += 1;
        if (acceptedEntries > MAX_ZIP_ENTRIES) {
          limitError = `Архів містить забагато файлів (ліміт: ${MAX_ZIP_ENTRIES}).`;
          return false;
        }
        const rawSize = Number(entry.originalSize || 0);
        if (Number.isFinite(rawSize) && rawSize > 0) {
          totalUncompressed += rawSize;
          if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
            limitError = 'Розпакований розмір архіву перевищує безпечний ліміт (120 МБ).';
            return false;
          }
        }
        return true;
      },
    });
    if (limitError) {
      throw new Error(limitError);
    }

    let manifest: CampaignManifest | undefined = undefined;
    const lessons: ExtractedLessonItem[] = [];
    const gameDescriptorsByDir = new Map<string, CanvasGamePassport>();
    let assetsCount = 0;
    const ignoredFiles: string[] = [];

    const fileEntries = Object.entries(unzipped).sort(([pathA], [pathB]) =>
      YamlCurriculumParser.naturalCompare(pathA, pathB)
    );

    for (const [relativePath, contentBytes] of fileEntries) {
      if (relativePath.endsWith('/') || relativePath.startsWith('__MACOSX')) {
        continue;
      }

      const parts = relativePath.split('.');
      const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
      const fileNameOnly = relativePath.split('/').pop() || relativePath;
      const lowerPath = relativePath.toLowerCase();

      if (EXECUTABLE_EXTENSIONS.has(ext)) {
        ignoredFiles.push(`${relativePath} (Заблоковано виконуваний файл)`);
        continue;
      }

      if (!ALLOWED_EXTENSIONS.has(ext)) {
        ignoredFiles.push(relativePath);
        continue;
      }

      // Handle YAML, JSON, TXT, MD files
      if (ext === 'yaml' || ext === 'yml' || ext === 'json' || ext === 'txt' || ext === 'md') {
        const textContent = strFromU8(contentBytes);
        const lowerName = fileNameOnly.toLowerCase();
        const isGameDir = lowerPath.includes('/games/') || lowerPath.startsWith('games/');

        // -1.5 Ignore documentation README files in subject packages or game folders
        if (
          lowerName === 'readme.txt' ||
          lowerName === 'readme.md' ||
          (isGameDir && (ext === 'md' || ext === 'txt'))
        ) {
          ignoredFiles.push(relativePath);
          continue;
        }

        // -1. Detect game passport descriptor (games/**/game.json|game.yaml|game.yml)
        if (
          isGameDir &&
          (lowerName === 'game.json' || lowerName === 'game.yaml' || lowerName === 'game.yml')
        ) {
          const parsedPassport = parsePassportDescriptor(textContent, relativePath);
          if (parsedPassport) {
            const normPath = relativePath.replace(/\\/g, '/');
            const dir = normPath.includes('/') ? normPath.slice(0, normPath.lastIndexOf('/')) : '';
            gameDescriptorsByDir.set(dir, parsedPassport);
          }
          continue;
        }

        const isJsonExt = ext === 'json' || YamlCurriculumParser.looksLikeJson(textContent);
        const hasLessonStructure =
          /(?:^|\n|[{,])\s*"?(?:blocks|pipeline|steps|stages|scenes|tasks|sections|slides|episodes|activities|items|elements|chapters|lessons)"?\s*:/i.test(textContent) ||
          /(?:^|\n|[{,])\s*"?(?:lesson|chapter|scenario|quest|module|unit|course)"?\s*:/i.test(textContent) ||
          /(?:^|\n)\s*-\s+(?:type|id|theory|fact|rule|dialogue|quiz|task|question)\s*:/i.test(textContent);

        // 0. Detect Developmental / Life-Cartridge Pack (isolated from school subjects)
        const isDevContourPath =
          lowerPath.includes('developmental/') || lowerPath.includes('life-cartridges/');
        if (
          DevelopmentalContentService.isDevelopmentalPackYaml(textContent, fileNameOnly) ||
          (isDevContourPath && !hasLessonStructure)
        ) {
          try {
            const parsedDev = YamlDevelopmentalParser.parseCustomPack(textContent, fileNameOnly);
            lessons.push({
              fileName: fileNameOnly,
              relativePath,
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
              textContent,
            });
            continue;
          } catch {
            if (isDevContourPath && (lowerName === 'manifest.yaml' || lowerName === 'manifest.yml')) {
              continue;
            }
          }
        }

        // 1. Detect World Map File (only when NOT a lesson scenario with embedded mapTopology)
        if (
          !hasLessonStructure &&
          (lowerName === 'map.yaml' ||
            lowerName === 'map.yml' ||
            lowerName.includes('world_map') ||
            textContent.includes('[МАПА]') ||
            textContent.includes('type: map') ||
            textContent.includes('type: "world_map"') ||
            ((textContent.includes('mapTitle:') || textContent.includes('"mapTitle"') || textContent.includes('nodes:')) &&
              !textContent.includes('blocks:')))
        ) {
          try {
            const parsedMap = YamlCurriculumParser.parseWorldMapContent(textContent, 'Сюжетна мапа курсу');
            const idMatch = textContent.match(/(?:#\s*)?(?:id|айді)\s*[:=]\s*["']?([^"'\s\]]+)["']?/i);
            const mapId = idMatch ? TextShorthandParser.sanitizeId(idMatch[1]) : TextShorthandParser.sanitizeId(fileNameOnly);
            lessons.push({
              fileName: fileNameOnly,
              relativePath,
              id: mapId,
              title: parsedMap.mapTitle || 'Сюжетна мапа курсу',
              description: 'Топологія локацій та сюжетних вузлів.',
              fileType: 'world_map',
              pipeline: [],
              mapData: parsedMap,
              textContent,
            });
            continue;
          } catch {
            // Fallback to other detectors
          }
        }

        // 2. Detect Blueprint File (`blueprints/*.yaml`, `*.blueprint.yaml`, `totalSpanMeters:`, standalone `geometry:`)
        if (
          !hasLessonStructure &&
          (lowerPath.includes('/blueprints/') ||
            lowerName.includes('blueprint') ||
            textContent.includes('totalSpanMeters:') ||
            textContent.includes('geometry:'))
        ) {
          try {
            const bp = YamlBlueprintParser.parseBlueprintContent(textContent, fileNameOnly);
            lessons.push({
              fileName: fileNameOnly,
              relativePath,
              id: bp.id,
              title: bp.title,
              description: bp.description || 'Технічні геометричні параметри та матеріали об’єкта.',
              fileType: 'blueprint',
              pipeline: [],
              blueprintData: bp,
              textContent,
            });
            continue;
          } catch {
            // Fallback
          }
        }

        // 3. Detect Campaign / Subject Manifest File
        if (
          !hasLessonStructure &&
          (lowerName === 'subject.yaml' ||
            lowerName === 'subject.yml' ||
            lowerName.includes('campaign') ||
            lowerName.includes('manifest'))
        ) {
          try {
            let manifestObj: Record<string, any> | undefined = undefined;
            if (ext === 'json') {
              const parsed = JSON.parse(textContent);
              manifest = CampaignManifestSchema.parse(parsed);
              const normalizedAttr = normalizeAttribution(parsed);
              manifestObj = {
                ...manifest,
                authorLabel: normalizedAttr?.authorLabel || parsed.authorLabel || parsed.author,
                attribution: normalizedAttr,
              };
            } else {
              manifestObj = YamlCurriculumParser.parseSubjectManifest(textContent, TextShorthandParser.sanitizeId(fileNameOnly));
            }
            const manifestId = manifestObj?.id || TextShorthandParser.sanitizeId(fileNameOnly);
            lessons.push({
              fileName: fileNameOnly,
              relativePath,
              id: manifestId,
              title: manifestObj?.name || manifestObj?.title || 'Маніфест навчального курсу',
              description: manifestObj?.description || 'Параметри та структура навчального курсу.',
              fileType: 'manifest',
              pipeline: [],
              authorLabel: manifestObj?.authorLabel,
              attribution: manifestObj?.attribution,
              manifestData: manifestObj,
              textContent,
            });
            continue;
          } catch {
            // Fallback
          }
        }

        // 4. Detect Character / Avatar / Voice Definition File
        if (
          !hasLessonStructure &&
          (lowerPath.includes('/characters/') ||
            lowerName.includes('character') ||
            lowerName.includes('speaker') ||
            lowerName.includes('voice') ||
            lowerName.includes('avatar') ||
            textContent.includes('pitchMultiplier:') ||
            textContent.includes('basePitch:'))
        ) {
          try {
            const charProf = YamlCurriculumParser.parseCharacterYaml(textContent);
            const firstProf = Array.isArray(charProf) ? charProf[0] : charProf;
            lessons.push({
              fileName: fileNameOnly,
              relativePath,
              id: firstProf?.id || TextShorthandParser.sanitizeId(fileNameOnly),
              title: Array.isArray(charProf)
                ? `Персонажі (${charProf.length})`
                : `Персонаж: ${firstProf?.name || fileNameOnly}`,
              description: firstProf?.description,
              fileType: lowerName.includes('avatar') ? 'avatar' : 'voice_config',
              pipeline: [],
              characterData: charProf,
              textContent,
            });
            continue;
          } catch {
            // Fallback
          }
        }

        // 5. Detect Story Lesson or Multi-Chapter Book YAML Files
        try {
          if (ext === 'yaml' || ext === 'yml' || ext === 'json' || YamlCurriculumParser.looksLikeYaml(textContent)) {
            const parsedBook = YamlCurriculumParser.parseBookLessonsYaml(textContent, fileNameOnly);
            const jsonConv = isJsonExt ? YamlCurriculumParser.convertJsonToYaml(textContent) : null;
            if (parsedBook.courseMeta?.name && !lessons.some((l) => l.fileType === 'manifest')) {
              lessons.push({
                fileName: fileNameOnly,
                relativePath,
                id: parsedBook.courseMeta.id || TextShorthandParser.sanitizeId(fileNameOnly),
                title: parsedBook.courseMeta.name,
                description: parsedBook.courseMeta.description,
                fileType: 'manifest',
                pipeline: [],
                manifestData: parsedBook.courseMeta as Record<string, any>,
                textContent,
                sourceFormat: isJsonExt ? 'json' : 'yaml',
                convertedYaml: jsonConv?.yaml,
              });
            }
            parsedBook.lessons.forEach((parsedQuest, idx) => {
              lessons.push({
                fileName: fileNameOnly,
                relativePath:
                  parsedBook.lessons.length > 1
                    ? `${relativePath}#${String(idx + 1).padStart(2, '0')}`
                    : relativePath,
                id: parsedQuest.id,
                title: parsedQuest.title,
                description: parsedQuest.description,
                islandStageName: parsedQuest.islandStageName,
                fileType: 'lesson',
                pipeline: parsedQuest.pipeline as StoryBlockZod[],
                authorLabel: parsedQuest.authorLabel,
                attribution: parsedQuest.attribution,
                mapData: parsedQuest.mapTopology,
                textContent:
                  parsedBook.lessons.length === 1 && parsedQuest.pipeline.length === 0
                    ? textContent
                    : undefined,
                sourceFormat: isJsonExt ? 'json' : 'yaml',
              });
            });
          } else if (ext === 'txt' || ext === 'md') {
            const chapterResults = TextShorthandParser.parseMultiChapterBook(textContent, fileNameOnly);
            chapterResults.forEach((parsed) => {
              lessons.push({
                fileName: fileNameOnly,
                relativePath,
                id: parsed.id,
                title: parsed.title,
                description: parsed.description,
                islandStageName: parsed.islandStageName,
                fileType: parsed.fileType,
                pipeline: parsed.blocks,
                mapData: parsed.fileType === 'world_map' ? YamlCurriculumParser.parseWorldMapContent(textContent, parsed.title) : undefined,
                textContent,
              });
            });
          }
        } catch (err) {
          console.warn(`Failed to parse lesson file ${relativePath}:`, err);
        }
      }

      // Handle Media & HTML5/Canvas Game Assets
      if (['svg', 'webp', 'png', 'jpg', 'jpeg', 'gif', 'html', 'css', 'js'].includes(ext)) {
        const mimeType = this.getMimeType(ext);
        const blob = new Blob([contentBytes], { type: mimeType });

        if (ext === 'html') {
          const rawHtmlText = strFromU8(contentBytes);
          const sanitizedHtmlText = sanitizeOfflineHtmlGame(rawHtmlText);
          if (looksLikeCanvasGameHtml(sanitizedHtmlText, relativePath)) {
            const passport = extractOrSynthesizeGamePassport(sanitizedHtmlText, relativePath);
            const telemetry = inspectCanvasGameTelemetry(sanitizedHtmlText);
            const sanitizedBlob = new Blob([sanitizedHtmlText], { type: 'text/html' });
            lessons.push({
              fileName: fileNameOnly,
              relativePath,
              id: passport.engineId,
              title: passport.title,
              description:
                passport.description ||
                `Canvas-гра (${passport.sandboxPalette === 'game_native' ? 'власна тема' : 'тема комбайна'}).`,
              fileType: 'canvas_game',
              pipeline: [],
              canvasGameMeta: passport,
              telemetryWarning: telemetry.warning,
              mediaBlob: sanitizedBlob,
              mediaMimeType: 'text/html',
              textContent: sanitizedHtmlText,
            });
            assetsCount++;
            continue;
          }
        }

        await db.saveAssetBlob(relativePath, blob, mimeType, manifest?.id);
        lessons.push({
          fileName: fileNameOnly,
          relativePath,
          id: TextShorthandParser.sanitizeId(fileNameOnly),
          title: `Медіа-ресурс: ${fileNameOnly}`,
          description: mimeType,
          fileType: 'media',
          pipeline: [],
          mediaBlob: blob,
          mediaMimeType: mimeType,
          mediaPersisted: true,
        });
        assetsCount++;
      }
    }

    // Merge standalone game.json / game.yaml descriptors with matching HTML games in the same directory
    if (gameDescriptorsByDir.size > 0) {
      for (const item of lessons) {
        if (item.fileType !== 'canvas_game' || !item.relativePath) continue;
        const normPath = item.relativePath.replace(/\\/g, '/');
        const dir = normPath.includes('/') ? normPath.slice(0, normPath.lastIndexOf('/')) : '';
        const desc = gameDescriptorsByDir.get(dir);
        if (desc) {
          const merged: CanvasGamePassport = {
            ...(item.canvasGameMeta || desc),
            ...desc,
            entryFile: desc.entryFile || item.canvasGameMeta?.entryFile || item.fileName,
          };
          item.canvasGameMeta = merged;
          item.id = merged.engineId;
          item.title = merged.title;
          item.description =
            merged.description ||
            `Canvas-гра (${merged.sandboxPalette === 'game_native' ? 'власна тема' : 'тема комбайна'}).`;
        }
      }
    }

    lessons.sort((a, b) => {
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

    if (!manifest) {
      const lessonItems = lessons.filter((l) => l.fileType === 'lesson');
      manifest = {
        id: `campaign_${Date.now()}`,
        title: file.name.replace(/\.(zip|edupack)$/i, ''),
        grade: 5,
        subject: 'custom',
        description: 'Навчальний курс із практичними завданнями.',
        version: '1.0.0',
        author: 'Автор курсу',
        chapters: lessonItems.map((l) => ({
          id: l.id,
          title: l.title,
          islandStageName: l.islandStageName || undefined,
          description: l.description || '',
          pipeline: l.pipeline,
        })),
      };
    }

    return { manifest, lessons, assetsCount, ignoredFiles };
  }

  public static getMimeType(ext: string): string {
    switch (ext) {
      case 'svg': return 'image/svg+xml';
      case 'webp': return 'image/webp';
      case 'png': return 'image/png';
      case 'jpg':
      case 'jpeg': return 'image/jpeg';
      case 'gif': return 'image/gif';
      case 'html': return 'text/html';
      case 'css': return 'text/css';
      case 'js': return 'application/javascript';
      default: return 'application/octet-stream';
    }
  }
}

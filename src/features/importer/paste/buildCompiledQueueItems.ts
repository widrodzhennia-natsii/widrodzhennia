import { TextShorthandParser } from '../../../core/ingestion/text-shorthand-parser';
import { StoryBlockZod } from '../../../core/contracts/blocks.schema';
import { ExtractedLessonItem } from '../../../core/ingestion/archive-extractor';
import { dumpObjectToYaml } from '../../../services/yaml/yamlSyntaxSanitizer';
import type { ContentAttribution } from '../../../core/contracts/attribution.contract';
import type { ParsedDevPackMeta, ParsedLessonDraftMeta } from './compilePastedInput';

export function buildQueueItemsFromCompiledOutcome(params: {
  rawText: string;
  queuedCount: number;
  parsedSourceFormat: 'json' | 'yaml' | 'shorthand';
  convertedYaml: string;
  parsedId: string;
  parsedTitle: string;
  parsedDesc: string;
  parsedDevPack: ParsedDevPackMeta | null;
  parsedBookLessons: ParsedLessonDraftMeta[];
  parsedBlocks: StoryBlockZod[];
  parsedAuthorLabel: string;
  parsedAttribution?: ContentAttribution;
  parsedCourseAuthorLabel: string;
  parsedCourseAttribution?: ContentAttribution;
}): ExtractedLessonItem[] {
  const {
    rawText,
    queuedCount,
    parsedSourceFormat,
    convertedYaml,
    parsedId,
    parsedTitle,
    parsedDesc,
    parsedDevPack,
    parsedBookLessons,
    parsedBlocks,
    parsedAuthorLabel,
    parsedAttribution,
    parsedCourseAuthorLabel,
    parsedCourseAttribution,
  } = params;
  const stamp = Date.now();

  if (parsedDevPack) {
    return [
      {
        fileName: `pasted_dev_${stamp}.${parsedSourceFormat === 'json' ? 'json' : 'yaml'}`,
        id: parsedId || `dev_pack_${stamp}`,
        title: parsedDevPack.packTitle,
        description: parsedDesc,
        fileType: 'developmental_pack',
        pipeline: [],
        developmentalMeta: {
          packId: parsedId || `dev_pack_${stamp}`,
          packTitle: parsedDevPack.packTitle,
          packType: parsedDevPack.packType,
          itemCount: parsedDevPack.itemCount,
        },
        textContent: convertedYaml || rawText,
        sourceFormat: parsedSourceFormat,
        convertedYaml: convertedYaml || undefined,
      },
    ];
  }

  if (parsedBookLessons.length > 1) {
    const items: ExtractedLessonItem[] = [];
    if (parsedCourseAttribution || parsedCourseAuthorLabel) {
      items.push({
        fileName: `pasted_manifest_${stamp}.yaml`,
        id:
          parsedId ||
          TextShorthandParser.sanitizeId(parsedTitle || `course_${stamp}`) ||
          `course_${stamp}`,
        title: parsedTitle || 'Імпортований курс',
        description: parsedDesc,
        fileType: 'manifest',
        pipeline: [],
        authorLabel: parsedCourseAuthorLabel || undefined,
        attribution: parsedCourseAttribution,
        manifestData: {
          id: parsedId || undefined,
          name: parsedTitle,
          description: parsedDesc,
          authorLabel: parsedCourseAuthorLabel || undefined,
          attribution: parsedCourseAttribution,
        },
        sourceFormat: parsedSourceFormat,
      });
    }
    parsedBookLessons.forEach((lesson, idx) => {
      const lessonId =
        lesson.id && !/^lesson_\d+$/i.test(lesson.id)
          ? lesson.id
          : TextShorthandParser.sanitizeId(lesson.title || `lesson_${stamp}_${idx + 1}`) ||
            `lesson_${stamp}_${idx + 1}`;
      const lessonYamlObj: Record<string, any> = {
        id: lessonId,
        title: lesson.title,
        description: lesson.description,
      };
      if (lesson.authorLabel) lessonYamlObj.authorLabel = lesson.authorLabel;
      if (lesson.attribution) lessonYamlObj.attribution = lesson.attribution;
      lessonYamlObj.blocks = lesson.blocks;
      items.push({
        fileName: `pasted_${String(queuedCount + idx + 1).padStart(2, '0')}.${
          parsedSourceFormat === 'json' ? 'json' : 'yaml'
        }`,
        id: lessonId,
        title: lesson.title || `Урок ${idx + 1}`,
        description: lesson.description,
        fileType: 'lesson',
        pipeline: lesson.blocks,
        authorLabel: lesson.authorLabel,
        attribution: lesson.attribution,
        sourceFormat: parsedSourceFormat,
        convertedYaml: dumpObjectToYaml(lessonYamlObj),
      });
    });
    return items;
  }

  if (parsedBlocks.length > 0) {
    const lessonId =
      parsedId || TextShorthandParser.sanitizeId(parsedTitle || `lesson_${stamp}`) || `lesson_${stamp}`;
    const singleYamlObj: Record<string, any> = {
      id: lessonId,
      title: parsedTitle,
      description: parsedDesc,
    };
    if (parsedAuthorLabel) singleYamlObj.authorLabel = parsedAuthorLabel;
    if (parsedAttribution) singleYamlObj.attribution = parsedAttribution;
    singleYamlObj.blocks = parsedBlocks;
    return [
      {
        fileName: `pasted_${String(queuedCount + 1).padStart(2, '0')}.${
          parsedSourceFormat === 'json' ? 'json' : 'yaml'
        }`,
        id: lessonId,
        title: parsedTitle || 'Новий урок',
        description: parsedDesc,
        fileType: 'lesson',
        pipeline: parsedBlocks,
        authorLabel: parsedAuthorLabel || undefined,
        attribution: parsedAttribution,
        sourceFormat: parsedSourceFormat,
        convertedYaml: convertedYaml || dumpObjectToYaml(singleYamlObj),
      },
    ];
  }

  return [];
}

import { TextShorthandParser } from '../../../core/ingestion/text-shorthand-parser';
import { YamlCurriculumParser } from '../../../services/yamlCurriculumParser';
import { YamlDevelopmentalParser } from '../../../services/yaml/yamlDevelopmentalParser';
import { DevelopmentalContentService } from '../../../services/developmentalContentService';
import { ContentValidator, ValidationIssue } from '../../../core/ingestion/content-validator';
import { StoryBlockZod } from '../../../core/contracts/blocks.schema';
import type { ContentAttribution } from '../../../core/contracts/attribution.contract';
import { mergeContentAttributions } from '../../../core/curriculum/attributionHelper';

export interface ParsedLessonDraftMeta {
  id?: string;
  title: string;
  description?: string;
  blocks: StoryBlockZod[];
  authorLabel?: string;
  attribution?: ContentAttribution;
}

export interface ParsedDevPackMeta {
  packTitle: string;
  packType: 'developmental' | 'life_cartridge';
  itemCount: number;
}

export interface CompiledPasteOutcome {
  blocks: StoryBlockZod[];
  bookLessons: ParsedLessonDraftMeta[];
  devPack: ParsedDevPackMeta | null;
  title: string;
  desc: string;
  id: string;
  authorLabel: string;
  attribution?: ContentAttribution;
  courseAuthorLabel: string;
  courseAttribution?: ContentAttribution;
  convertedYaml: string;
  sourceFormat: 'json' | 'yaml' | 'shorthand';
  issues: ValidationIssue[];
}

export function compilePastedCurriculumText(
  rawText: string,
  prevConvertedYaml: string,
  wasManualJsonConversion: boolean
): CompiledPasteOutcome {
  const isJsonInput = YamlCurriculumParser.looksLikeJson(rawText);
  let sourceYamlForDownload = wasManualJsonConversion ? prevConvertedYaml : '';
  const sourceFormat: 'json' | 'yaml' | 'shorthand' =
    isJsonInput || wasManualJsonConversion ? 'json' : 'yaml';

  const base: CompiledPasteOutcome = {
    blocks: [],
    bookLessons: [],
    devPack: null,
    title: '',
    desc: '',
    id: '',
    authorLabel: '',
    attribution: undefined,
    courseAuthorLabel: '',
    courseAttribution: undefined,
    convertedYaml: '',
    sourceFormat,
    issues: [],
  };

  if (isJsonInput) {
    const conv = YamlCurriculumParser.convertJsonToYaml(rawText);
    if (conv.error || !conv.yaml) {
      return {
        ...base,
        title: 'Помилка синтаксису JSON',
        issues: [
          {
            path: 'JSON-сценарій',
            message: conv.error || 'Не вдалося розібрати JSON-рядок.',
            suggestion:
              'Перевірте, чи всі ключі й рядки взяті в подвійні лапки " ", немає зайвих ком і коментарів.',
          },
        ],
      };
    }
    sourceYamlForDownload = conv.yaml;
  }

  if (
    DevelopmentalContentService.isDevelopmentalPackYaml(
      rawText,
      isJsonInput ? 'pasted_developmental.json' : 'pasted_developmental.yaml'
    )
  ) {
    try {
      const dev = YamlDevelopmentalParser.parseCustomPack(
        rawText,
        isJsonInput ? 'pasted_developmental.json' : 'pasted_developmental.yaml'
      );
      return {
        ...base,
        title: dev.packTitle,
        desc:
          dev.packType === 'life_cartridge'
            ? 'Життєвий картридж (Право, Валеологія, Екологія, Дикція, Стресостійкість)'
            : 'Розвивальний контур (паузи, постановка голосу, ігри перемикання)',
        id: dev.packId,
        devPack: {
          packTitle: dev.packTitle,
          packType: dev.packType,
          itemCount: dev.itemCount,
        },
        convertedYaml: sourceYamlForDownload,
      };
    } catch (err) {
      return {
        ...base,
        title: isJsonInput ? 'Помилка розвивального JSON' : 'Помилка розвивального YAML',
        issues: [
          {
            path: isJsonInput ? 'Розвивальний JSON' : 'Розвивальний YAML',
            message: (err as Error).message || 'Не вдалося розібрати розвивальний пакет.',
            suggestion:
              'Перевірте структуру packType: "developmental" та масиви scenarios / cases / tongueTwisters.',
          },
        ],
      };
    }
  }

  const looksStructuredYaml =
    isJsonInput ||
    YamlCurriculumParser.looksLikeYaml(rawText) ||
    /(?:^|\n)\s*(?:blocks|pipeline|steps|stages|scenes|tasks|sections|phases|parts|slides|episodes|activities|items|elements|lesson|chapter|chapters|lessons|scenario|quest|module|unit|course)\s*:/i.test(
      rawText
    ) ||
    /(?:^|\n)\s*-\s+(?:type|blockType|kind|theory|fact|rule|dialogue|quiz|task|boss)\s*:/i.test(rawText);

  if (looksStructuredYaml) {
    try {
      const bookResult = YamlCurriculumParser.parseBookLessonsYaml(
        rawText,
        isJsonInput ? 'pasted_lesson.json' : 'pasted_lesson.yaml'
      );
      if (bookResult.lessons.length > 1) {
        const allIssues: ValidationIssue[] = [];
        const normalizedLessons = bookResult.lessons.map((l) => {
          const val = ContentValidator.validateBlocks(l.pipeline);
          if (val.issues.length > 0) {
            allIssues.push(
              ...val.issues.map((iss) => ({ ...iss, path: `${l.title} · ${iss.path}` }))
            );
          }
          return {
            id: l.id,
            title: l.title,
            description: l.description,
            blocks: val.data || (l.pipeline as StoryBlockZod[]),
            authorLabel: l.authorLabel,
            attribution: l.attribution,
          };
        });
        return {
          ...base,
          bookLessons: normalizedLessons,
          blocks: normalizedLessons[0]?.blocks || [],
          title: bookResult.courseMeta?.name || `Серія уроків (${normalizedLessons.length})`,
          desc: bookResult.courseMeta?.description || 'Курс із кількох уроків.',
          id: bookResult.courseMeta?.id || '',
          courseAuthorLabel: bookResult.courseMeta?.authorLabel || '',
          courseAttribution: bookResult.courseMeta?.attribution,
          convertedYaml: sourceYamlForDownload,
          issues: allIssues,
        };
      }

      const yamlResult = bookResult.lessons[0];
      const validationResult = ContentValidator.validateBlocks(yamlResult.pipeline);
      const mergedSingleAttr = mergeContentAttributions(
        bookResult.courseMeta?.attribution,
        yamlResult.attribution
      );
      const resolvedSingleAuthor =
        yamlResult.authorLabel ||
        bookResult.courseMeta?.authorLabel ||
        mergedSingleAttr?.authorLabel ||
        '';
      return {
        ...base,
        blocks: validationResult.data || (yamlResult.pipeline as StoryBlockZod[]),
        title: yamlResult.title,
        desc: yamlResult.description || 'Навчальний урок із практичними вправами.',
        id: yamlResult.id,
        authorLabel: resolvedSingleAuthor,
        attribution: mergedSingleAttr,
        courseAuthorLabel: bookResult.courseMeta?.authorLabel || '',
        courseAttribution: bookResult.courseMeta?.attribution,
        convertedYaml: sourceYamlForDownload,
        issues: validationResult.issues,
      };
    } catch (err) {
      return {
        ...base,
        title: isJsonInput ? 'Помилка структури JSON' : 'Помилка структури YAML',
        issues: [
          {
            path: isJsonInput ? 'JSON-сценарій' : 'YAML-сценарій',
            message: (err as Error).message || 'Не вдалося розібрати структуру.',
            suggestion: isJsonInput
              ? 'Перевірте структуру об’єкта (title, blocks[] або course + chapters[]).'
              : 'Перевірте відступи (2 пробіли) та лапки біля рядків із двокрапкою (або генеруйте у JSON).',
          },
        ],
      };
    }
  }

  const multiChapters = TextShorthandParser.parseMultiChapterBook(rawText);
  if (multiChapters.length > 1) {
    const allIssues: ValidationIssue[] = [];
    const normalizedLessons = multiChapters.map((ch) => {
      const val = ContentValidator.validateBlocks(ch.blocks);
      if (val.issues.length > 0) {
        allIssues.push(...val.issues.map((iss) => ({ ...iss, path: `${ch.title} · ${iss.path}` })));
      }
      return { id: ch.id, title: ch.title, description: ch.description, blocks: val.data || [] };
    });
    return {
      ...base,
      bookLessons: normalizedLessons,
      blocks: normalizedLessons[0]?.blocks || [],
      title: `Серія уроків (${normalizedLessons.length})`,
      desc: 'Курс із кількох розділів.',
      issues: allIssues,
    };
  }

  const shorthandResult = multiChapters[0] || TextShorthandParser.parse(rawText);
  const validationResult = ContentValidator.validateBlocks(shorthandResult.blocks);
  return {
    ...base,
    blocks: validationResult.data || [],
    title: shorthandResult.title,
    desc: shorthandResult.description || 'Навчальний урок із практичними вправами.',
    id: shorthandResult.id,
    sourceFormat: 'shorthand',
    issues: validationResult.issues,
  };
}


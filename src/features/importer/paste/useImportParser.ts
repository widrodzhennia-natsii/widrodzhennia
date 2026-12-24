import { useState } from 'react';
import { YamlCurriculumParser } from '../../../services/yamlCurriculumParser';
import { ValidationIssue } from '../../../core/ingestion/content-validator';
import { StoryBlockZod } from '../../../core/contracts/blocks.schema';
import { downloadTextFile } from '../../../core/export/course-exporter';
import { ExtractedLessonItem } from '../../../core/ingestion/archive-extractor';
import type { ContentAttribution } from '../../../core/contracts/attribution.contract';
import { resolveVerificationDetails } from '../../../core/curriculum/attributionHelper';
import { IMPORT_PIPELINE_COPY } from '../importPipelineCopy';
import {
  compilePastedCurriculumText,
  ParsedDevPackMeta,
  ParsedLessonDraftMeta,
} from './compilePastedInput';
import { buildQueueItemsFromCompiledOutcome } from './buildCompiledQueueItems';

export type { ParsedDevPackMeta, ParsedLessonDraftMeta };

export const SAMPLE_SHORTHAND = `# title: Моделювання руху тіла під кутом
## Практичний урок із налаштування балістичної траєкторії

> Галілео Галілей довів, що траєкторія тіла, кинутого під кутом до горизонту, є параболою.
@Наставник [idea]: Обчисліть оптимальний кут та початкову швидкість для досягнення дальності 450 м!
= Максимальна дальність польоту без опору повітря досягається під кутом 45°.
? Під яким кутом до горизонту дальність польоту без опору повітря буде найбільшою?
+ 45° (Правильно! Саме при 45° sin(2α) = 1.)
- 30°
- 90°
[Зошит: Обчисліть 15 × 30 у чорновику | ключ: distance | відповідь: 450 | од: м]
[Рушій: ballistic-trajectory | targetDistanceMeters: 450 | gravity: 9.81]
[Пауза: double_sigh | 30]`;

interface UseImportParserParams {
  controlledRawText?: string;
  onChangeRawText?: (nextText: string) => void;
  queuedCount: number;
  onAddToQueue?: (items: ExtractedLessonItem[]) => void;
  onSuccess: (
    blocks: StoryBlockZod[],
    title: string,
    description: string,
    customQuestId?: string,
    meta?: { authorLabel?: string; attribution?: ContentAttribution }
  ) => void;
  onSuccessBook?: (
    lessons: ParsedLessonDraftMeta[],
    courseTitle?: string,
    courseMeta?: { authorLabel?: string; attribution?: ContentAttribution; description?: string }
  ) => void;
  onSuccessDevelopmental?: (rawText: string, title: string, itemCount: number) => void;
}

export function useImportParser({
  controlledRawText,
  onChangeRawText,
  queuedCount,
  onAddToQueue,
  onSuccess,
  onSuccessBook,
  onSuccessDevelopmental,
}: UseImportParserParams) {
  const [uncontrolledRawText, setUncontrolledRawText] = useState('');
  const rawText = controlledRawText !== undefined ? controlledRawText : uncontrolledRawText;
  const setRawText = (next: string) => {
    if (onChangeRawText) onChangeRawText(next);
    else setUncontrolledRawText(next);
  };

  const [parsedBlocks, setParsedBlocks] = useState<StoryBlockZod[]>([]);
  const [parsedTitle, setParsedTitle] = useState('');
  const [parsedDesc, setParsedDesc] = useState('');
  const [parsedId, setParsedId] = useState('');
  const [parsedAuthorLabel, setParsedAuthorLabel] = useState('');
  const [parsedAttribution, setParsedAttribution] = useState<ContentAttribution | undefined>(undefined);
  const [parsedCourseAuthorLabel, setParsedCourseAuthorLabel] = useState('');
  const [parsedCourseAttribution, setParsedCourseAttribution] = useState<ContentAttribution | undefined>(
    undefined
  );
  const [parsedBookLessons, setParsedBookLessons] = useState<ParsedLessonDraftMeta[]>([]);
  const [parsedDevPack, setParsedDevPack] = useState<ParsedDevPackMeta | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [isCompiled, setIsCompiled] = useState(false);
  const [convertedYaml, setConvertedYaml] = useState<string>('');
  const [conversionNotice, setConversionNotice] = useState<string>('');
  const [parsedSourceFormat, setParsedSourceFormat] = useState<'json' | 'yaml' | 'shorthand'>('yaml');

  const inputLooksLikeJson = YamlCurriculumParser.looksLikeJson(rawText);

  const resetCompiledState = () => {
    setParsedBlocks([]);
    setParsedBookLessons([]);
    setParsedDevPack(null);
    setParsedTitle('');
    setParsedDesc('');
    setParsedId('');
    setParsedAuthorLabel('');
    setParsedAttribution(undefined);
    setParsedCourseAuthorLabel('');
    setParsedCourseAttribution(undefined);
    setConvertedYaml('');
    setConversionNotice('');
    setIssues([]);
    setIsCompiled(false);
  };

  const handleConvertJsonToYaml = () => {
    if (!rawText.trim()) return;
    const conv = YamlCurriculumParser.convertJsonToYaml(rawText);
    if (conv.error || !conv.yaml) {
      setConversionNotice('');
      setIssues([
        {
          path: 'Конвертація JSON → YAML',
          message: conv.error || 'Не вдалося перетворити JSON у YAML.',
          suggestion:
            'Перевірте подвійні лапки, закриваючі дужки { } / [ ] та відсутність зайвих слів поза JSON.',
        },
      ]);
      setIsCompiled(true);
      return;
    }
    setRawText(conv.yaml);
    setConvertedYaml(conv.yaml);
    setParsedSourceFormat('json');
    setIssues([]);
    setIsCompiled(false);
    setConversionNotice(IMPORT_PIPELINE_COPY.jsonConvertedNotice);
  };

  const handleDownloadConvertedYaml = () => {
    if (!convertedYaml) return;
    const safeName = (parsedId || parsedTitle || 'curriculum_export')
      .toLowerCase()
      .replace(/[^a-z0-9а-яіїєґ_-]+/gi, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60);
    downloadTextFile(`${safeName || 'curriculum_export'}.yaml`, convertedYaml, 'text/yaml;charset=utf-8');
  };

  const handleCompile = () => {
    if (!rawText.trim()) return;
    const outcome = compilePastedCurriculumText(
      rawText,
      convertedYaml,
      Boolean(convertedYaml) && parsedSourceFormat === 'json'
    );
    setConversionNotice('');
    setParsedBlocks(outcome.blocks);
    setParsedBookLessons(outcome.bookLessons);
    setParsedDevPack(outcome.devPack);
    setParsedTitle(outcome.title);
    setParsedDesc(outcome.desc);
    setParsedId(outcome.id);
    setParsedAuthorLabel(outcome.authorLabel);
    setParsedAttribution(outcome.attribution);
    setParsedCourseAuthorLabel(outcome.courseAuthorLabel);
    setParsedCourseAttribution(outcome.courseAttribution);
    setConvertedYaml(outcome.convertedYaml);
    setParsedSourceFormat(outcome.sourceFormat);
    setIssues(outcome.issues);
    setIsCompiled(true);
  };

  const handleAddCompiledToQueue = () => {
    if (!onAddToQueue) return;
    const items = buildQueueItemsFromCompiledOutcome({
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
    });
    if (items.length === 0) return;
    onAddToQueue(items);
    resetCompiledState();
  };

  const handleLaunch = () => {
    if (parsedDevPack && onSuccessDevelopmental) {
      onSuccessDevelopmental(rawText, parsedDevPack.packTitle, parsedDevPack.itemCount);
      return;
    }
    if (parsedBookLessons.length > 1 && onSuccessBook) {
      onSuccessBook(parsedBookLessons, parsedTitle, {
        authorLabel: parsedCourseAuthorLabel || undefined,
        attribution: parsedCourseAttribution,
        description: parsedDesc || undefined,
      });
      return;
    }
    if (parsedBlocks.length > 0) {
      onSuccess(parsedBlocks, parsedTitle, parsedDesc, parsedId, {
        authorLabel: parsedAuthorLabel || undefined,
        attribution: parsedAttribution,
      });
    }
  };

  const detectedVerificationSummary =
    parsedAttribution || parsedCourseAttribution
      ? resolveVerificationDetails(parsedAttribution || parsedCourseAttribution, { isCustom: true })
      : null;

  return {
    rawText,
    setRawText,
    parsedBlocks,
    parsedTitle,
    parsedDesc,
    parsedAttribution,
    parsedCourseAttribution,
    parsedBookLessons,
    parsedDevPack,
    issues,
    setIssues,
    isCompiled,
    setIsCompiled,
    convertedYaml,
    setConvertedYaml,
    conversionNotice,
    setConversionNotice,
    parsedSourceFormat,
    inputLooksLikeJson,
    detectedVerificationSummary,
    handleConvertJsonToYaml,
    handleDownloadConvertedYaml,
    handleCompile,
    handleAddCompiledToQueue,
    handleLaunch,
  };
}

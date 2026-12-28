import { strToU8, zipSync } from 'fflate';
import { TextShorthandParser } from '../../core/ingestion/text-shorthand-parser';
import { IMPORT_PIPELINE_COPY } from './importPipelineCopy';

export const STANDARD_SUBJECT_SUBDIRS = ['chapters', 'blueprints', 'assets', 'games'] as const;

export interface SubjectScaffoldParams {
  gradeId: string;
  subjectId: string;
  subjectTitle: string;
  authorLabel?: string;
  description?: string;
}

/**
 * Generates an in-memory .zip archive containing the standardized self-contained subject
 * directory structure: subject.yaml, chapters/, blueprints/, assets/, games/, and README.txt.
 */
export function buildSubjectScaffoldZipBytes(params: SubjectScaffoldParams): Uint8Array {
  const safeGrade = TextShorthandParser.sanitizeId(params.gradeId || 'grade-05') || 'grade-05';
  const safeSubject =
    TextShorthandParser.sanitizeId(params.subjectId || params.subjectTitle || 'new-subject') ||
    'new-subject';
  const safeTitle = (params.subjectTitle || safeSubject).trim().replace(/"/g, "'");
  const safeAuthor = (params.authorLabel || 'Автор курсу').trim().replace(/"/g, "'");
  const safeDesc = (
    params.description ||
    `Самодостатній пакет предмета «${safeTitle}» (уроки, креслення, ілюстрації та Canvas-ігри).`
  )
    .trim()
    .replace(/"/g, "'");

  const subjectYaml = [
    `id: "${safeSubject}"`,
    `name: "${safeTitle}"`,
    `gradeId: "${safeGrade}"`,
    `author: "${safeAuthor}"`,
    `description: "${safeDesc}"`,
    `iconName: "BookOpen"`,
    '',
  ].join('\n');

  const readmeTxt = [
    `Структура предмета «${safeTitle}» (${safeGrade}/subjects/${safeSubject}/):`,
    '',
    '- subject.yaml   — паспорт предмета (назва, опис, автор)',
    '- chapters/      — уроки та сценарії (зберігаються у .yaml або .json)',
    '- blueprints/    — креслення (.yaml)',
    '- assets/        — ілюстрації, карти, історичні джерела (.webp, .avif, .png, .svg)',
    '- games/         — автономні HTML5/Canvas-ігри: games/<engine-id>/index.html (+ опціонально game.json)',
    '',
    'Підключення зовнішньої гри у сценарії уроку:',
    '- У блоці block_interactive_sandbox задайте blockRoleTag: "sandbox_game", optional: true та engineId: "<engine-id>".',
    '- Якщо файл games/<engine-id>/index.html ще не додано, імпортер лише попередить про це, а урок відкриватиметься без помилок (крок гри тихо пропуститься).',
    '- Коли пізніше додасте гру (у папку або окремим .zip), вона активується автоматично, а у пройдених уроках з’явиться підказка про нову міні-гру.',
    '',
    'Формат роботи з ШІ:',
    ...IMPORT_PIPELINE_COPY.zipReadmeLines,
    '',
    'Архівуйте цю папку в .zip і перетягніть у вікно імпорту застосунку —',
    'усі уроки, медіа та ігри автоматично прив’яжуться до цього предмета.',
    '',
  ].join('\n');

  const root = `${safeSubject}/`;
  const files: Record<string, Uint8Array> = {
    [`${root}subject.yaml`]: strToU8(subjectYaml),
    [`${root}README.txt`]: strToU8(readmeTxt),
    [`${root}chapters/.gitkeep`]: new Uint8Array(0),
    [`${root}blueprints/.gitkeep`]: new Uint8Array(0),
    [`${root}assets/.gitkeep`]: new Uint8Array(0),
    [`${root}games/.gitkeep`]: new Uint8Array(0),
  };

  return zipSync(files, { level: 6 });
}

export function downloadSubjectScaffoldZip(params: SubjectScaffoldParams): void {
  const bytes = buildSubjectScaffoldZipBytes(params);
  const safeSubject =
    TextShorthandParser.sanitizeId(params.subjectId || params.subjectTitle || 'new-subject') ||
    'new-subject';
  const blob = new Blob([bytes as BlobPart], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeSubject}-template.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

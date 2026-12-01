import { StoryBlockZod } from '../../contracts/blocks.schema';

export interface ShorthandParseResult {
  id: string;
  fileType: 'lesson' | 'world_map' | 'manifest';
  title: string;
  description: string;
  islandStageName?: string;
  blocks: StoryBlockZod[];
  mapData?: any;
  errors: Array<{ line: number; message: string }>;
}

export const EXPLICIT_PROSE_YAML_KEYS = new Set([
  'text',
  'content',
  'body',
  'message',
  'line',
  'speech',
  'narration',
  'contentsummary',
  'content_summary',
  'facttext',
  'fact_text',
  'fact',
  'context',
  'rulesummary',
  'rule_summary',
  'summary',
  'theory',
  'theorytext',
  'rule',
  'concept',
  'definition',
  'explanation',
  'headline',
  'question',
  'prompt',
  'notebookprompt',
  'notebook_prompt',
  'instruction',
  'callout',
  'contextstory',
  'formulatext',
  'formula_text',
  'formula',
  'example',
  'details',
  'notes',
  'note',
  'main',
]);

const METADATA_LINE_REGEX =
  /^(?:#+\s*)?(?:-\s*)?(?:id|айді|код|type|blocktype|kind|тип|title|subtitle|назва|тема|урок|topic|description|опис|stage|локація|locationlabel|location|islandstagename|grade|gradeid|клас|subject|subjectid|предмет|author|authorlabel|автор|speaker|speakeravatar|avatar|emote|version|epoch|year|era|engineid|engine|simulator|blueprintid|blueprintref|correctindex|answerindex|expectedvalue|expected|inputfieldkey|correctanswer|answer|unit|order|difficulty|codelanguage|language|lang|duration|durationsec|activity|activityid|iscorrect|correct|triggeronhitcount|distancemeters|targetdistancemeters|tolerancemeters|gravity|windspeedms|airdragcoeff|initialangle|initialpower|themepreset|launcherlabel|targetlabel|copilotadvice|advice|feedbacksuccess|feedbackfail|scaffoldtemplate|hint|buttonlabel|wood|stone|energy|xp|tags|category|icon|iconname|totalspanmeters|loadcapacitytons|material)\s*[:=]\s*.*$/i;

const BRACKET_META_REGEX =
  /^\[(?:id|айді|код|type|тип|назва|тема|урок|опис|локація|клас|предмет|мапа|карта|world_map|маніфест|manifest)(?:\s*:[^\]]*)?\]$/i;

const STRUCTURAL_YAML_LINE_REGEX =
  /^(?:-\s*)?[a-zA-Z_][a-zA-Z0-9_-]*\s*:\s*(?:[|>]-?|\[[^\]]*\]|\{[^}]*\})?\s*$/;

const STANDALONE_TECH_SLUG_REGEX =
  /^["']?(?:lesson|chapter|quest|step|block|node|stage|milestone)[-_]\d+[a-z0-9_-]*["']?$/i;

const YAML_PROSE_UNWRAP_REGEX =
  /^(?:-\s*)?(text|content|body|message|line|speech|narration|contentSummary|content_summary|factText|fact_text|fact|context|ruleSummary|rule_summary|summary|theory|theoryText|rule|concept|definition|explanation|headline|question|prompt|notebookPrompt|notebook_prompt|instruction|callout|contextStory|formulaText|formula_text|formula|example|details|notes|note|main)\s*:\s*(.+)$/i;

export function isTechnicalMetadataLine(rawLine: string): boolean {
  const line = String(rawLine || '').trim();
  if (
    !line ||
    line === '---' ||
    line === '```' ||
    line === '|' ||
    line === '|-' ||
    line === '>' ||
    line === '>-' ||
    line === '{' ||
    line === '}' ||
    line === '[' ||
    line === ']'
  ) {
    return true;
  }
  if (
    METADATA_LINE_REGEX.test(line) ||
    BRACKET_META_REGEX.test(line) ||
    STRUCTURAL_YAML_LINE_REGEX.test(line) ||
    STANDALONE_TECH_SLUG_REGEX.test(line)
  ) {
    return true;
  }

  const asciiKeyMatch = line.match(/^(?:-\s*)?([a-zA-Z][a-zA-Z0-9_.-]{0,40})\s*:\s*(.+)$/);
  if (asciiKeyMatch) {
    const keyLower = asciiKeyMatch[1].toLowerCase();
    if (!EXPLICIT_PROSE_YAML_KEYS.has(keyLower)) {
      return true;
    }
    const valTrim = asciiKeyMatch[2].trim();
    if (valTrim === '|' || valTrim === '|-' || valTrim === '>' || valTrim === '>-') {
      return true;
    }
  }

  return false;
}

export function unwrapYamlProseLine(rawLine: string): { field?: string; text: string } {
  const line = String(rawLine || '').trim();
  const match = line.match(YAML_PROSE_UNWRAP_REGEX);
  if (!match) return { text: line };
  const field = match[1].toLowerCase().replace(/_/g, '');
  const cleaned = match[2]
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\n/g, '\n')
    .trim();
  if (cleaned === '|' || cleaned === '|-' || cleaned === '>' || cleaned === '>-') {
    return { field, text: '' };
  }
  return { field, text: cleaned };
}

export function sanitizeShorthandId(raw: string): string {
  if (!raw) return `id_${Date.now()}`;
  const clean = raw
    .replace(/\.[^/.]+$/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean || `id_${Date.now()}`;
}

export function humanizeShorthandTitle(fallbackFileName: string): string {
  if (!fallbackFileName) return 'Навчальний урок';
  const base = fallbackFileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (!base || /^(lesson|chapter|quest|topic)\s*\d*$/i.test(base)) {
    return 'Навчальний урок';
  }
  return base.charAt(0).toUpperCase() + base.slice(1);
}

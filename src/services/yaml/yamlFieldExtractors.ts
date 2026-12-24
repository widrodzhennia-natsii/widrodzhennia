import { BlockHintItem } from '../../core/contracts/campaign.contract';

export type UnknownRecord = Record<string, unknown>;

export function asRecord(val: unknown): UnknownRecord | null {
  return val !== null && typeof val === 'object' && !Array.isArray(val)
    ? (val as UnknownRecord)
    : null;
}

export function extractTextField(val: unknown): string {
  if (val === undefined || val === null) return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val).trim();
  }
  if (Array.isArray(val)) {
    return val.map((item) => extractTextField(item)).filter(Boolean).join('\n');
  }
  const obj = asRecord(val);
  if (obj) {
    const primary =
      firstNonEmptyText(
        obj.text,
        obj.content,
        obj.body,
        obj.main,
        obj.description,
        obj.summary,
        obj.rule,
        obj.ruleSummary,
        obj.contentSummary,
        obj.factText,
        obj.fact,
        obj.theory,
        obj.theoryText,
        obj.explanation,
        obj.definition,
        obj.markdown,
        obj.notes,
        obj.note,
        obj.uk,
        obj.value,
        obj.caption,
        obj.prompt,
        obj.instruction
      ) || '';
    const heading =
      obj.title || obj.headline || obj.name ? String(obj.title || obj.headline || obj.name).trim() : '';
    const formula = obj.formulaText || obj.formula ? `Формула: ${obj.formulaText || obj.formula}` : '';
    const example = obj.example ? `Приклад: ${extractTextField(obj.example)}` : '';
    const code = obj.code ? `\`\`\`${obj.language || ''}\n${String(obj.code)}\n\`\`\`` : '';

    const ordered = [heading, primary, formula, example, code].filter(Boolean);
    if (ordered.length > 0) {
      return ordered.join('\n').trim();
    }

    const genericParts = Object.entries(obj)
      .filter(
        ([k, v]) =>
          !['id', 'type', 'blockType', 'kind', 'emote', 'avatar', 'order'].includes(k) &&
          v !== undefined &&
          v !== null
      )
      .map(([, v]) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : extractTextField(v)))
      .filter(Boolean);
    return genericParts.join('\n').trim();
  }
  return '';
}

export function firstNonEmptyText(...candidates: unknown[]): string {
  for (const c of candidates) {
    const extracted = extractTextField(c);
    if (extracted) return extracted;
  }
  return '';
}

export function extractStepsArray(rawInput: unknown): string[] {
  const raw = asRecord(rawInput);
  if (!raw) return [];
  const stepCandidates = [
    raw.stepByStepBreakdown,
    raw.step_by_step_breakdown,
    raw.steps,
    raw.algorithm,
    raw.examples,
    raw.keyPoints,
    raw.keyIdeas,
    raw.mainPoints,
    raw.points,
    raw.bullets,
    raw.takeaways,
    raw.keyTakeaways,
    raw.rules,
    raw.facts,
    raw.paragraphs,
    raw.cards,
  ];
  for (const candidate of stepCandidates) {
    if (Array.isArray(candidate) && candidate.length > 0) {
      const items = candidate.map((st: unknown) => extractTextField(st)).filter(Boolean);
      if (items.length > 0) return items;
    }
    if (typeof candidate === 'string' && candidate.trim()) {
      const items = candidate
        .split('\n')
        .map((s) => s.replace(/^\s*[-*•]\s*/, '').trim())
        .filter(Boolean);
      if (items.length > 0) return items;
    }
  }
  return [];
}

export function extractCodeSnippet(rawInput: unknown): { codeSnippet?: string; codeLanguage?: string } {
  const raw = asRecord(rawInput);
  if (!raw) return {};
  const rawCode =
    raw.codeSnippet ??
    raw.code_snippet ??
    raw.codeExample ??
    raw.code_example ??
    raw.codeBlock ??
    raw.snippet ??
    raw.code ??
    raw.html ??
    raw.syntax ??
    (Array.isArray(raw.tags) ? raw.tags.join('\n') : undefined);
  if (rawCode === undefined || rawCode === null) return {};
  const rawCodeObj = asRecord(rawCode);
  const codeText =
    typeof rawCode === 'string'
      ? rawCode.trim()
      : Array.isArray(rawCode)
      ? rawCode.map(String).join('\n')
      : rawCodeObj && rawCodeObj.code
      ? String(rawCodeObj.code).trim()
      : '';
  if (!codeText) return {};
  const codeLanguage =
    raw.codeLanguage || raw.code_language || raw.language || raw.lang || rawCodeObj?.language || undefined;
  return {
    codeSnippet: codeText,
    codeLanguage: codeLanguage ? String(codeLanguage) : undefined,
  };
}

export function normalizeEmote(rawEmote: unknown): 'idea' | 'sweat' | 'question' | 'joy' {
  const val = String(rawEmote || '').trim().toLowerCase();
  if (val === 'idea' || val === 'sweat' || val === 'question' || val === 'joy') {
    return val;
  }
  if (val.includes('joy') || val.includes('happy') || val.includes('smile') || val.includes('win') || val.includes('excite')) {
    return 'joy';
  }
  if (val.includes('quest') || val.includes('think') || val.includes('curio') || val.includes('wonder') || val.includes('confus')) {
    return 'question';
  }
  if (val.includes('sweat') || val.includes('worry') || val.includes('sad') || val.includes('stress') || val.includes('alert') || val.includes('nerv')) {
    return 'sweat';
  }
  return 'idea';
}

export function normalizeSomaticActivity(
  rawAct: unknown
): 'vocal_humming' | 'double_sigh' | 'eye_eight' | 'muscle_squeeze' | 'vowel_sound_flow' {
  const val = String(rawAct || '').trim().toLowerCase();
  if (
    val === 'vocal_humming' ||
    val === 'double_sigh' ||
    val === 'eye_eight' ||
    val === 'muscle_squeeze' ||
    val === 'vowel_sound_flow'
  ) {
    return val;
  }
  if (val.includes('vowel') || val.includes('голосн')) return 'vowel_sound_flow';
  if (val.includes('hum') || val.includes('vocal') || val.includes('voice')) return 'vocal_humming';
  if (val.includes('eye') || val.includes('eight') || val.includes('vision')) return 'eye_eight';
  if (val.includes('musc') || val.includes('squeez') || val.includes('stretch')) return 'muscle_squeeze';
  return 'double_sigh';
}

export function parseHintsArray(rawHints: unknown): BlockHintItem[] | undefined {
  if (!Array.isArray(rawHints) || rawHints.length === 0) return undefined;
  const mapped: BlockHintItem[] = [];
  rawHints.forEach((h: unknown, idx: number) => {
    if (typeof h === 'string') {
      mapped.push({
        id: `hint_${idx + 1}`,
        question: 'Підказка до завдання',
        correctAnswer: 'ОК',
        explanation: h,
      });
    } else {
      const hintObj = asRecord(h);
      if (!hintObj) return;
      mapped.push({
        id: hintObj.id ? String(hintObj.id) : `hint_${idx + 1}`,
        question: String(hintObj.question || hintObj.prompt || 'Запитання для самоперевірки'),
        correctAnswer: String(hintObj.correctAnswer ?? hintObj.answer ?? 'ОК'),
        explanation: hintObj.explanation ? String(hintObj.explanation) : hintObj.text ? String(hintObj.text) : '',
        era: hintObj.era ? String(hintObj.era) : undefined,
      });
    }
  });
  return mapped.length > 0 ? mapped : undefined;
}

export function extractRawBlocksArray(input: unknown): unknown[] {
  const obj = asRecord(input);
  if (!obj) return [];
  const candidateKeys = [
    'blocks',
    'pipeline',
    'steps',
    'stages',
    'scenes',
    'tasks',
    'sections',
    'phases',
    'parts',
    'slides',
    'episodes',
    'activities',
    'items',
    'elements',
    'content',
  ];
  for (const key of candidateKeys) {
    const val = obj[key];
    if (Array.isArray(val) && val.length > 0) {
      return val;
    }
    const valObj = asRecord(val);
    if (valObj && !valObj.type && !valObj.text && !valObj.content) {
      const mappedList = Object.entries(valObj)
        .filter(([, child]) => asRecord(child) !== null)
        .map(([k, child]) => {
          const childObj = child as UnknownRecord;
          return { id: childObj.id || k, ...childObj };
        });
      if (mappedList.length > 0) {
        return mappedList;
      }
    }
  }
  return [];
}

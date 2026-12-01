import { BlockHintItem } from '../../core/contracts/campaign.contract';

export function extractTextField(val: any): string {
  if (val === undefined || val === null) return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val).trim();
  }
  if (Array.isArray(val)) {
    return val.map((item) => extractTextField(item)).filter(Boolean).join('\n');
  }
  if (typeof val === 'object') {
    const primary =
      firstNonEmptyText(
        val.text,
        val.content,
        val.body,
        val.main,
        val.description,
        val.summary,
        val.rule,
        val.ruleSummary,
        val.contentSummary,
        val.factText,
        val.fact,
        val.theory,
        val.theoryText,
        val.explanation,
        val.definition,
        val.markdown,
        val.notes,
        val.note,
        val.uk,
        val.value,
        val.caption,
        val.prompt,
        val.instruction
      ) || '';
    const heading =
      val.title || val.headline || val.name ? String(val.title || val.headline || val.name).trim() : '';
    const formula = val.formulaText || val.formula ? `Формула: ${val.formulaText || val.formula}` : '';
    const example = val.example ? `Приклад: ${extractTextField(val.example)}` : '';
    const code = val.code ? `\`\`\`${val.language || ''}\n${String(val.code)}\n\`\`\`` : '';

    const ordered = [heading, primary, formula, example, code].filter(Boolean);
    if (ordered.length > 0) {
      return ordered.join('\n').trim();
    }

    const genericParts = Object.entries(val)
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

export function firstNonEmptyText(...candidates: any[]): string {
  for (const c of candidates) {
    const extracted = extractTextField(c);
    if (extracted) return extracted;
  }
  return '';
}

export function extractStepsArray(raw: any): string[] {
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
      const items = candidate.map((st: any) => extractTextField(st)).filter(Boolean);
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

export function extractCodeSnippet(raw: any): { codeSnippet?: string; codeLanguage?: string } {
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
  const codeText =
    typeof rawCode === 'string'
      ? rawCode.trim()
      : Array.isArray(rawCode)
      ? rawCode.map(String).join('\n')
      : typeof rawCode === 'object' && rawCode.code
      ? String(rawCode.code).trim()
      : '';
  if (!codeText) return {};
  const codeLanguage =
    raw.codeLanguage || raw.code_language || raw.language || raw.lang || rawCode?.language || undefined;
  return {
    codeSnippet: codeText,
    codeLanguage: codeLanguage ? String(codeLanguage) : undefined,
  };
}

export function normalizeEmote(rawEmote: any): 'idea' | 'sweat' | 'question' | 'joy' {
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
  rawAct: any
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

export function parseHintsArray(rawHints: any): BlockHintItem[] | undefined {
  if (!Array.isArray(rawHints) || rawHints.length === 0) return undefined;
  const mapped: BlockHintItem[] = [];
  rawHints.forEach((h: any, idx: number) => {
    if (typeof h === 'string') {
      mapped.push({
        id: `hint_${idx + 1}`,
        question: 'Підказка до завдання',
        correctAnswer: 'ОК',
        explanation: h,
      });
    } else if (h && typeof h === 'object') {
      mapped.push({
        id: h.id ? String(h.id) : `hint_${idx + 1}`,
        question: String(h.question || h.prompt || 'Запитання для самоперевірки'),
        correctAnswer: String(h.correctAnswer ?? h.answer ?? 'ОК'),
        explanation: h.explanation ? String(h.explanation) : h.text ? String(h.text) : '',
        era: h.era ? String(h.era) : undefined,
      });
    }
  });
  return mapped.length > 0 ? mapped : undefined;
}

export function extractRawBlocksArray(obj: any): any[] {
  if (!obj || typeof obj !== 'object') return [];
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
    if (val && typeof val === 'object' && !Array.isArray(val) && !val.type && !val.text && !val.content) {
      const mappedList = Object.entries(val)
        .filter(([, child]) => child && typeof child === 'object')
        .map(([k, child]: [string, any]) => ({ id: child.id || k, ...child }));
      if (mappedList.length > 0) {
        return mappedList;
      }
    }
  }
  return [];
}

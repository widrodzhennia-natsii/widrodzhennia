import { db, StoredGlossaryTerm, StoredSrsCard } from '../../core/storage/db';

export interface OerImportResult {
  termsAdded: number;
  srsCardsAdded: number;
  formatDetected: 'csv' | 'tsv-anki' | 'qti-xml';
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function slugId(raw: string, idx: number): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  return `oer_${clean || 'card'}_${idx}_${Date.now().toString(36)}`;
}

function parseQtiXmlItems(xmlText: string, defaultSubjectId: string): StoredGlossaryTerm[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const itemNodes = [
    ...Array.from(doc.getElementsByTagName('assessmentItem')),
    ...Array.from(doc.getElementsByTagName('item')),
  ];

  const now = Date.now();
  const parsed: StoredGlossaryTerm[] = [];

  itemNodes.forEach((node, idx) => {
    const title = node.getAttribute('title') || `Питання QTI #${idx + 1}`;
    const promptEl =
      node.getElementsByTagName('prompt')[0] ||
      node.getElementsByTagName('itemBody')[0] ||
      node.getElementsByTagName('mattext')[0];
    const promptText = promptEl?.textContent?.replace(/\s+/g, ' ').trim() || title;

    const valueEl =
      node.getElementsByTagName('value')[0] ||
      node.getElementsByTagName('varequal')[0] ||
      node.getElementsByTagName('correctResponse')[0];
    const answerText = valueEl?.textContent?.replace(/\s+/g, ' ').trim() || '';

    const choiceEls = Array.from(node.getElementsByTagName('simpleChoice'));
    const choicesSummary = choiceEls
      .map((c) => c.textContent?.trim())
      .filter(Boolean)
      .slice(0, 4)
      .join(' | ');

    if (!promptText && !answerText) return;
    parsed.push({
      id: slugId(title, idx),
      term: promptText.slice(0, 120),
      subjectId: defaultSubjectId || 'general',
      category: 'term',
      summary: answerText
        ? `Відповідь: ${answerText}`
        : choicesSummary || 'Тестове завдання з QTI-пакету',
      example: choicesSummary && answerText ? `Варіанти: ${choicesSummary}` : undefined,
      feynmanPrompt: 'Поясніть своїми словами, чому саме ця відповідь правильна.',
      keywords: `qti ${title} ${promptText} ${answerText}`.toLowerCase(),
      updatedAt: now,
    });
  });

  return parsed;
}

export async function importOerCardsFromText(
  rawText: string,
  options: {
    subjectId?: string;
    addToSrsQueue?: boolean;
  } = {}
): Promise<OerImportResult> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Порожній текст або файл для імпорту.');
  }

  const subjectId = (options.subjectId && options.subjectId !== 'all' ? options.subjectId : 'general').replace(
    /^grade_\d+_/,
    ''
  );
  const addToSrsQueue = options.addToSrsQueue ?? true;
  const now = Date.now();

  let terms: StoredGlossaryTerm[] = [];
  let formatDetected: OerImportResult['formatDetected'] = 'csv';

  if (trimmed.startsWith('<') && (trimmed.includes('<assessmentItem') || trimmed.includes('<questestinterop') || trimmed.includes('<item'))) {
    formatDetected = 'qti-xml';
    terms = parseQtiXmlItems(trimmed, subjectId);
  } else {
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));

    const hasTabs = lines.some((l) => l.includes('\t'));
    const delimiter = hasTabs ? '\t' : lines.some((l) => l.includes(';')) && !lines.some((l) => l.includes(',')) ? ';' : ',';
    formatDetected = hasTabs ? 'tsv-anki' : 'csv';

    lines.forEach((line, idx) => {
      const cols = parseDelimitedLine(line, delimiter);
      if (cols.length < 2) return;
      const firstLower = cols[0].toLowerCase();
      if (
        idx === 0 &&
        (firstLower === 'term' ||
          firstLower === 'front' ||
          firstLower === 'question' ||
          firstLower === 'термін' ||
          firstLower === 'питання')
      ) {
        return; // skip header row
      }
      const term = cols[0];
      const summary = cols[1];
      const example = cols[2] || undefined;
      const tag = cols[3] || '';
      if (!term || !summary) return;

      terms.push({
        id: slugId(term, idx),
        term,
        subjectId,
        category: 'term',
        summary,
        example,
        feynmanPrompt: 'Сформулюйте правило чи приклад власними словами.',
        keywords: `${term} ${summary} ${tag}`.toLowerCase(),
        updatedAt: now,
      });
    });
  }

  if (terms.length === 0) {
    throw new Error('Не вдалося розпізнати жодної картки. Перевірте розділювачі (Tab / кома) або формат QTI.');
  }

  await db.upsertGlossaryTerms(terms);
  const { OfflineGlossaryService } = await import('../../services/offlineGlossaryService');
  OfflineGlossaryService.resetIndexCacheForTests();

  let srsCardsAdded = 0;
  if (addToSrsQueue) {
    for (const t of terms) {
      const card: StoredSrsCard = {
        id: `srs_${t.id}`,
        termId: t.id,
        termTitle: t.term,
        subjectId: t.subjectId,
        intervalDays: 1,
        repetitions: 0,
        feynmanNote: t.example || '',
        checklistDoneCount: 0,
        lastReviewedAt: now,
        nextReviewAt: now, // due immediately for first review
        stability: 1,
        difficulty: 5,
        lapses: 0,
        state: 'new',
      };
      await db.upsertSrsCard(card);
      srsCardsAdded += 1;
    }
  }

  return {
    termsAdded: terms.length,
    srsCardsAdded,
    formatDetected,
  };
}

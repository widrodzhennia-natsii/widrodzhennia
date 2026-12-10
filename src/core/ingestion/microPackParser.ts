import * as yaml from 'js-yaml';
import {
  MicroCardPack,
  MicroCardPackItem,
  MicroDictionaryKind,
  MicroFeedCategoryId,
  MicroFrame,
  StoredDictionaryEntry,
} from '../contracts/microFeed.contract';
import { sanitizeMicroFrameDisplayLabels } from '../pedagogy/microFeedDisplayLabels';

function parseCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function detectDelimiter(sampleLines: string[]): string {
  const sample = sampleLines.slice(0, 5).join('\n');
  const tabs = (sample.match(/\t/g) || []).length;
  const semis = (sample.match(/;/g) || []).length;
  const commas = (sample.match(/,/g) || []).length;
  if (tabs >= semis && tabs >= commas && tabs > 0) return '\t';
  if (semis >= commas && semis > 0) return ';';
  return ',';
}

function normalizeCategory(raw: unknown, langCode: string): MicroFeedCategoryId {
  const val = String(raw || '').trim().toLowerCase();
  if (
    val === 'uk_vocab' ||
    val === 'foreign_vocab' ||
    val === 'rule_anchors' ||
    val === 'facts_dates' ||
    val === 'custom_topic'
  ) {
    return val;
  }
  return langCode.toLowerCase().startsWith('uk') ? 'uk_vocab' : 'foreign_vocab';
}

export interface ParsedPackResult {
  pack: MicroCardPack;
  warnings: string[];
}

export function attachPackDistractors(items: MicroCardPackItem[]): MicroCardPackItem[] {
  const vocabMeanings = items
    .filter((i) => i.kind === 'vocabulary_card' && i.vocabulary?.meaning)
    .map((i) => ({ id: i.id, meaning: i.vocabulary!.meaning }));

  return items.map((item, idx) => {
    if (item.kind !== 'vocabulary_card' || !item.vocabulary) return item;
    if (item.vocabulary.practiceMode !== 'choice_meaning') return item;
    if (item.vocabulary.choiceOptions && item.vocabulary.choiceOptions.length >= 2) return item;

    const others = vocabMeanings
      .filter((m) => m.id !== item.id && m.meaning !== item.vocabulary!.meaning)
      .slice(0, 3)
      .map((m) => m.meaning);

    if (others.length === 0) return item;
    const insertAt = idx % (others.length + 1);
    const opts = [...others];
    opts.splice(insertAt, 0, item.vocabulary.meaning);

    return {
      ...item,
      vocabulary: {
        ...item.vocabulary,
        choiceOptions: opts,
        correctChoiceIndex: insertAt,
      },
    };
  });
}

export function parseMicroPackText(
  rawText: string,
  meta?: {
    title?: string;
    category?: MicroFeedCategoryId;
    langCode?: string;
    scope?: 'global_category' | 'grade_subject';
    gradeId?: string;
    subjectId?: string;
  }
): ParsedPackResult {
  const trimmed = String(rawText || '').trim();
  const warnings: string[] = [];
  const now = Date.now();
  const packId = `pack_${now}_${Math.random().toString(36).slice(2, 6)}`;

  if (!trimmed) {
    throw new Error('Порожній текст пакета.');
  }

  // 1. Try JSON or YAML object/array
  if (
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    /^(title|packTitle|items|entries)\s*:/im.test(trimmed)
  ) {
    try {
      const parsed = yaml.load(trimmed) as any;
      if (parsed && typeof parsed === 'object') {
        const rawItems: any[] = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.items)
          ? parsed.items
          : Array.isArray(parsed.entries)
          ? parsed.entries
          : [];
        const lang = String(parsed.langCode || meta?.langCode || 'uk').trim() || 'uk';
        const cat = normalizeCategory(parsed.category || meta?.category, lang);
        const items: MicroCardPackItem[] = [];

        rawItems.forEach((entry, idx) => {
          if (!entry || typeof entry !== 'object') return;
          const word = String(entry.word || entry.term || '').trim();
          const meaning = String(entry.meaning || entry.translation || entry.explanation || '').trim();
          if (word && meaning) {
            items.push({
              id: entry.id || `${packId}_i${idx}`,
              kind: 'vocabulary_card',
              title: word,
              vocabulary: {
                word,
                langCode: String(entry.langCode || lang),
                transcriptionOrStress: entry.transcriptionOrStress || entry.stress || entry.transcription,
                meaning,
                usageExample: entry.usageExample || entry.example,
                synonymsOrNotes: entry.synonymsOrNotes || entry.note || entry.hint,
                practiceMode:
                  entry.practiceMode === 'choice_meaning' || entry.practiceMode === 'assemble_word'
                    ? entry.practiceMode
                    : 'flip_reveal',
                choiceOptions: Array.isArray(entry.choiceOptions) ? entry.choiceOptions : undefined,
                correctChoiceIndex:
                  typeof entry.correctChoiceIndex === 'number' ? entry.correctChoiceIndex : undefined,
                syllablesOrParts: Array.isArray(entry.syllablesOrParts)
                  ? entry.syllablesOrParts
                  : undefined,
              },
            });
          } else if (entry.title && (entry.associativeHook || entry.explanation)) {
            items.push({
              id: entry.id || `${packId}_i${idx}`,
              kind: entry.miniCheck ? 'quick_check' : 'associative_anchor',
              title: String(entry.title).trim(),
              associativeHook: String(entry.associativeHook || entry.explanation).trim(),
              explanation: String(entry.explanation || entry.associativeHook).trim(),
              miniCheck: entry.miniCheck,
            });
          }
        });

        if (items.length > 0) {
          return {
            pack: {
              id: parsed.id || packId,
              title: String(parsed.packTitle || parsed.title || meta?.title || 'Імпортований набір').trim(),
              description: parsed.description,
              category: cat,
              scope: meta?.scope || parsed.scope || 'global_category',
              langCode: lang,
              gradeId: meta?.gradeId || parsed.gradeId,
              subjectId: meta?.subjectId || parsed.subjectId,
              isEnabled: true,
              items: attachPackDistractors(items),
              createdAt: now,
              updatedAt: now,
            },
            warnings,
          };
        }
      }
    } catch {
      // Fall back to CSV/TSV parser
    }
  }

  // 2. CSV / TSV line-by-line (word ; meaning ; example ; stress_or_note ; category ; langCode)
  const rawLines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));
  const delimiter = detectDelimiter(rawLines);
  const items: MicroCardPackItem[] = [];
  const baseLang = meta?.langCode || 'uk';

  rawLines.forEach((line, idx) => {
    const cols = parseCsvLine(line, delimiter);
    if (cols.length < 2) {
      warnings.push(`Рядок ${idx + 1} пропущено: потрібно принаймні 2 колонки (слово та значення).`);
      return;
    }
    // Skip optional header row
    if (
      idx === 0 &&
      /^(word|слово|term|термін)$/i.test(cols[0]) &&
      /^(meaning|translation|переклад|значення|тлумачення)$/i.test(cols[1])
    ) {
      return;
    }

    const word = cols[0];
    const meaning = cols[1];
    const usageExample = cols[2] || undefined;
    const hintOrStress = cols[3] || undefined;
    const rowLang = (cols[5] || baseLang).trim() || 'uk';

    if (!word || !meaning) return;

    items.push({
      id: `${packId}_row${idx}`,
      kind: 'vocabulary_card',
      title: word,
      vocabulary: {
        word,
        langCode: rowLang,
        transcriptionOrStress: hintOrStress,
        meaning: meaning.slice(0, 140),
        usageExample: usageExample ? usageExample.slice(0, 110) : undefined,
        practiceMode: 'flip_reveal',
      },
    });
  });

  if (items.length === 0) {
    throw new Error('Не знайдено жодної коректної картки. Формат: слово;значення;приклад;наголос');
  }

  return {
    pack: {
      id: packId,
      title: meta?.title?.trim() || 'Імпортований словниковий набір',
      category: meta?.category || normalizeCategory('', baseLang),
      scope: meta?.scope || 'global_category',
      langCode: baseLang,
      gradeId: meta?.gradeId,
      subjectId: meta?.subjectId,
      isEnabled: true,
      items: attachPackDistractors(items),
      createdAt: now,
      updatedAt: now,
    },
    warnings,
  };
}

export function serializeMicroPackToCsv(pack: MicroCardPack): string {
  const esc = (v?: string) => `"${String(v || '').replace(/"/g, '""')}"`;
  const rows = ['word;meaning;example;stressOrTranscription;category;langCode'];
  for (const item of pack.items) {
    if (item.vocabulary) {
      const v = item.vocabulary;
      rows.push(
        [
          esc(v.word),
          esc(v.meaning),
          esc(v.usageExample),
          esc(v.transcriptionOrStress),
          esc(pack.category),
          esc(v.langCode || pack.langCode),
        ].join(';')
      );
    } else {
      rows.push(
        [
          esc(item.title),
          esc(item.explanation || item.associativeHook),
          esc(''),
          esc(item.associativeHook),
          esc(pack.category),
          esc(pack.langCode || 'uk'),
        ].join(';')
      );
    }
  }
  return rows.join('\n');
}

export function serializeMicroPackToYaml(pack: MicroCardPack): string {
  return yaml.dump(
    {
      packTitle: pack.title,
      category: pack.category,
      scope: pack.scope,
      langCode: pack.langCode || 'uk',
      items: pack.items.map((item) =>
        item.vocabulary
          ? {
              word: item.vocabulary.word,
              langCode: item.vocabulary.langCode,
              transcriptionOrStress: item.vocabulary.transcriptionOrStress,
              meaning: item.vocabulary.meaning,
              usageExample: item.vocabulary.usageExample,
              practiceMode: item.vocabulary.practiceMode,
            }
          : {
              title: item.title,
              associativeHook: item.associativeHook,
              explanation: item.explanation,
            }
      ),
    },
    { lineWidth: 100 }
  );
}

export function microPackItemToFrame(
  pack: MicroCardPack,
  item: MicroCardPackItem,
  idx: number
): MicroFrame {
  const gradeId = pack.gradeId || 'grade_5';
  const gradeLabel = pack.scope === 'global_category' ? 'Усі класи' : `${gradeId.replace(/\D+/g, '') || '5'} клас`;

  if (item.kind === 'vocabulary_card' && item.vocabulary) {
    return sanitizeMicroFrameDisplayLabels({
      id: `pack::${pack.id}::${item.id}`,
      kind: 'vocabulary_card',
      origin: 'vocabulary_pack',
      gradeId,
      gradeLabel,
      subjectId: pack.subjectId || `pack_${pack.category}`,
      subjectTitle: pack.title,
      chapterId: pack.id,
      chapterIndex: idx,
      chapterTitle: pack.title,
      estimatedSec: 15,
      headline: item.vocabulary.word,
      associativeHook: item.vocabulary.usageExample || item.vocabulary.meaning,
      bodyText: item.vocabulary.meaning,
      blockRoleTag: item.vocabulary.practiceMode === 'flip_reveal' ? 'theory' : 'practice_task',
      category: pack.category,
      packId: pack.id,
      interaction: {
        kind: 'vocabulary_card',
        vocabulary: item.vocabulary,
      },
    });
  }

  return sanitizeMicroFrameDisplayLabels({
    id: `pack::${pack.id}::${item.id}`,
    kind: item.miniCheck ? 'quick_check' : 'associative_anchor',
    origin: 'vocabulary_pack',
    gradeId,
    gradeLabel,
    subjectId: pack.subjectId || `pack_${pack.category}`,
    subjectTitle: pack.title,
    chapterId: pack.id,
    chapterIndex: idx,
    chapterTitle: pack.title,
    estimatedSec: 20,
    headline: item.title,
    associativeHook: item.associativeHook || item.title,
    bodyText: item.explanation || item.associativeHook || '',
    blockRoleTag: item.miniCheck ? 'practice_task' : 'theory',
    category: pack.category,
    packId: pack.id,
    interaction:
      item.miniCheck && item.miniCheck.options && item.miniCheck.options.length >= 2
        ? {
            kind: 'quick_check',
            question: item.miniCheck.question,
            options: item.miniCheck.options,
            correctIndex: item.miniCheck.correctIndex ?? 0,
            explanation: item.miniCheck.explanation || item.explanation || '',
          }
        : {
            kind: 'self_recall',
            prompt: item.title,
            revealText: item.explanation || item.associativeHook || '',
            actionLabel: 'Зрозумів, закріпити',
          },
  });
}

export function extractStressIndicesFromText(word: string, stressText?: string): number[] | undefined {
  const baseWord = String(word || '').trim();
  const source = String(stressText ?? (baseWord.includes('\u0301') ? baseWord : '')).trim();
  if (!baseWord || !source) return undefined;

  // 1. Explicit Unicode combining acute accent U+0301 in stressText (e.g. "листопа́д")
  const indices: number[] = [];
  if (source.includes('\u0301')) {
    let cleanIdx = -1;
    for (let i = 0; i < source.length; i++) {
      if (source[i] === '\u0301') {
        if (cleanIdx >= 0) indices.push(cleanIdx);
      } else {
        cleanIdx += 1;
      }
    }
    if (indices.length > 0) return indices;
  }

  // 2. Numeric index in stressText (e.g. "6")
  if (/^\d+$/.test(source)) {
    const n = Number(source);
    if (Number.isInteger(n) && n >= 0 && n < baseWord.length) return [n];
  }

  // 3. Single uppercase stressed vowel in stressText (e.g. "листопАд")
  const vowels = /[АЕЄИІЇОУЮЯ]/;
  let upperCount = 0;
  let upperIdx = -1;
  for (let i = 0; i < source.length; i++) {
    if (vowels.test(source[i])) {
      upperCount += 1;
      upperIdx = i;
    }
  }
  if (upperCount === 1 && upperIdx >= 0 && upperIdx < baseWord.length) {
    return [upperIdx];
  }

  return undefined;
}

export function packToDictionaryEntries(
  pack: MicroCardPack,
  dictKind: MicroDictionaryKind,
  licenseMeta?: { sourceName: string; licenseId: string; url?: string }
): StoredDictionaryEntry[] {
  const now = Date.now();
  return pack.items
    .filter((item) => item.kind === 'vocabulary_card' && item.vocabulary)
    .map((item, idx) => {
      const v = item.vocabulary!;
      const normalized = v.word.trim().toLowerCase();
      const stressIndices = extractStressIndicesFromText(v.word, v.transcriptionOrStress);
      return {
        id: `dict::${pack.id}::${item.id || idx}`,
        packId: pack.id,
        kind: dictKind,
        langCode: v.langCode || pack.langCode || 'uk',
        category: pack.category,
        word: v.word,
        normalizedWord: normalized,
        stressOrTranscription: v.transcriptionOrStress,
        stressIndices,
        meaning: v.meaning,
        example: v.usageExample,
        synonymsOrNotes: v.synonymsOrNotes,
        frequencyBand: 'school',
        ...(licenseMeta ? { licenseMeta } : {}),
        updatedAt: now,
      };
    });
}

import {
  LexiconLicenseMeta,
  MicroCardPack,
  MicroDictionaryKind,
  MicroFeedCategoryId,
  MicroFrame,
  MicroVocabularyPayload,
  StoredDictionaryEntry,
} from '../contracts/microFeed.contract';
import {
  packToDictionaryEntries,
  parseMicroPackText,
  serializeMicroPackToCsv,
  serializeMicroPackToYaml,
} from '../ingestion/microPackParser';
import { sanitizeMicroFrameDisplayLabels } from './microFeedDisplayLabels';
import { db } from '../storage/db';

export const DICTIONARY_KIND_LABELS: Record<MicroDictionaryKind, string> = {
  orthographic: 'Орфографічний (наголоси й написання)',
  explanatory: 'Тлумачний (значення слів)',
  phraseology: 'Фразеологічний (стійкі звороти)',
  foreign: 'Іноземно-український словник',
};

export function dictionaryEntriesToMicroFrames(
  entries: StoredDictionaryEntry[],
  practiceMode: MicroVocabularyPayload['practiceMode'] = 'flip_reveal',
  options?: { preferStressTap?: boolean }
): MicroFrame[] {
  const meaningsPool = entries.map((e) => ({ id: e.id, meaning: e.meaning }));

  return entries.map((entry, idx) => {
    const lang = entry.langCode || 'uk';
    const stressIdx =
      entry.stressIndices && entry.stressIndices.length > 0 ? entry.stressIndices[0] : undefined;

    if (
      options?.preferStressTap &&
      typeof stressIdx === 'number' &&
      stressIdx >= 0 &&
      stressIdx < entry.word.length
    ) {
      return sanitizeMicroFrameDisplayLabels({
        id: `dict_stress::${entry.id}`,
        kind: 'touch_micro',
        origin: 'dictionary_entry',
        gradeId: 'grade_5',
        gradeLabel: 'Словник',
        subjectId: `dict_${entry.kind}`,
        subjectTitle: DICTIONARY_KIND_LABELS[entry.kind],
        chapterId: entry.packId,
        chapterIndex: idx,
        chapterTitle: entry.word,
        estimatedSec: 15,
        headline: `Наголос: ${entry.word}`,
        associativeHook: entry.example || entry.meaning,
        bodyText: entry.meaning,
        blockRoleTag: 'practice_task',
        category: entry.category || (lang.startsWith('uk') ? 'uk_vocab' : 'foreign_vocab'),
        packId: entry.packId,
        interaction: {
          kind: 'touch_micro',
          mode: 'stress_tap',
          prompt: `Торкнись наголошеного голосного у слові (${entry.meaning}):`,
          explanation: entry.stressOrTranscription
            ? `${entry.stressOrTranscription} — ${entry.meaning}`
            : entry.meaning,
          stressWord: {
            word: entry.word.toLowerCase(),
            stressCharIndex: stressIdx,
          },
        },
      });
    }

    let choiceOptions: string[] | undefined;
    let correctChoiceIndex: number | undefined;
    if (practiceMode === 'choice_meaning' && meaningsPool.length >= 2) {
      const distractors = meaningsPool
        .filter((m) => m.id !== entry.id && m.meaning !== entry.meaning)
        .slice(0, 3)
        .map((m) => m.meaning);
      if (distractors.length > 0) {
        const insertAt = idx % (distractors.length + 1);
        choiceOptions = [...distractors];
        choiceOptions.splice(insertAt, 0, entry.meaning);
        correctChoiceIndex = insertAt;
      }
    }

    const vocab: MicroVocabularyPayload = {
      word: entry.word,
      langCode: lang,
      transcriptionOrStress: entry.stressOrTranscription,
      meaning: entry.meaning,
      usageExample: entry.example,
      synonymsOrNotes: entry.synonymsOrNotes,
      practiceMode: choiceOptions ? 'choice_meaning' : practiceMode,
      choiceOptions,
      correctChoiceIndex,
    };

    return sanitizeMicroFrameDisplayLabels({
      id: `dict::${entry.id}`,
      kind: 'vocabulary_card',
      origin: 'dictionary_entry',
      gradeId: 'grade_5',
      gradeLabel: 'Словник',
      subjectId: `dict_${entry.kind}`,
      subjectTitle: DICTIONARY_KIND_LABELS[entry.kind],
      chapterId: entry.packId,
      chapterIndex: idx,
      chapterTitle: entry.word,
      estimatedSec: 15,
      headline: entry.word,
      associativeHook: entry.example || entry.meaning,
      bodyText: entry.meaning,
      blockRoleTag: practiceMode === 'flip_reveal' ? 'theory' : 'practice_task',
      category: entry.category || (lang.startsWith('uk') ? 'uk_vocab' : 'foreign_vocab'),
      packId: entry.packId,
      interaction: {
        kind: 'vocabulary_card',
        vocabulary: vocab,
      },
    });
  });
}

export async function importPackWithOptionalDictionary(params: {
  rawText: string;
  title?: string;
  category?: MicroFeedCategoryId;
  langCode?: string;
  scope?: 'global_category' | 'grade_subject';
  gradeId?: string;
  subjectId?: string;
  indexIntoDictionaryKind?: MicroDictionaryKind | null;
  licenseMeta?: LexiconLicenseMeta;
}): Promise<{
  pack: MicroCardPack;
  warnings: string[];
  indexedCount: number;
}> {
  const { pack, warnings } = parseMicroPackText(params.rawText, {
    title: params.title,
    category: params.category,
    langCode: params.langCode,
    scope: params.scope,
    gradeId: params.gradeId,
    subjectId: params.subjectId,
  });

  await db.upsertMicroCardPack(pack);

  let indexedCount = 0;
  if (params.indexIntoDictionaryKind) {
    const entries = packToDictionaryEntries(
      pack,
      params.indexIntoDictionaryKind,
      params.licenseMeta
    );
    indexedCount = await db.importDictionaryEntriesChunked(entries);
  }

  return { pack, warnings, indexedCount };
}

export function exportPackAsFileContent(
  pack: MicroCardPack,
  format: 'csv' | 'yaml'
): { content: string; filename: string; mimeType: string } {
  const slug =
    pack.title
      .toLowerCase()
      .replace(/[^a-z0-9а-яіїєґ]+/gi, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'micro_pack';

  if (format === 'yaml') {
    return {
      content: serializeMicroPackToYaml(pack),
      filename: `${slug}.yaml`,
      mimeType: 'text/yaml;charset=utf-8',
    };
  }
  return {
    content: serializeMicroPackToCsv(pack),
    filename: `${slug}.csv`,
    mimeType: 'text/csv;charset=utf-8',
  };
}

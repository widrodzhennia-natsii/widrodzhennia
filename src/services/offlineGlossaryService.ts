import { db, StoredGlossaryTerm, StoredSrsCard } from '../core/storage/db';
import { ContentLoaderService } from './contentLoaderService';
import { DevelopmentalContentService } from './developmentalContentService';
import { stripInlineMarkup } from '../core/utils/stripInlineMarkup';
import { scheduleFsrsReview } from '../core/pedagogy/fsrsScheduler';
import { extractBracketOrthoVariants } from './pedagogy/curriculumContextBridge';
import {
  canonicalizeSubjectKey,
  canonicalizeSubjectRef,
} from '../core/pedagogy/subjectIdentity';

export type GlossaryCategory = StoredGlossaryTerm['category'];

const FALLBACK_GLOSSARY_SEEDS: Array<Omit<StoredGlossaryTerm, 'updatedAt'>> = [
  {
    id: 'math_perimeter_rect',
    term: 'Периметр прямокутника (P)',
    subjectId: 'math',
    category: 'formula',
    summary: 'Сума довжин усіх чотирьох сторін прямокутника: P = 2 · (a + b).',
    example: 'Якщо a = 8 м, b = 5 м, то P = 2 · (8 + 5) = 26 м.',
    feynmanPrompt: 'Поясніть так, ніби треба обійти город або обшити рамку по краю.',
    keywords: 'периметр прямокутник сторони рамка сума',
  },
];

function getBaseGlossarySeeds(): Array<Omit<StoredGlossaryTerm, 'updatedAt'>> {
  const fromYaml = DevelopmentalContentService.getGlossarySeeds();
  return fromYaml.length > 0 ? fromYaml : FALLBACK_GLOSSARY_SEEDS;
}

let seededOnce = false;

export function normalizeGlossaryQuery(rawQuery: string): string {
  const trimmed = String(rawQuery || '').trim();
  if (!trimmed) return '';
  if (/\[[^\]/]+\/[^\]]+\]/.test(trimmed)) {
    return extractBracketOrthoVariants(trimmed).cleaned.toLowerCase();
  }
  return trimmed.replace(/\[([^\]]+)\]/g, '$1').toLowerCase();
}

export function extractDynamicCurriculumTerms(): Array<Omit<StoredGlossaryTerm, 'updatedAt'>> {
  const extracted: Array<Omit<StoredGlossaryTerm, 'updatedAt'>> = [];
  const grades = ContentLoaderService.getGrades();
  const seenIds = new Set<string>(getBaseGlossarySeeds().map((s) => s.id));
  const seenNormalizedTerms = new Set<string>();

  const pushUnique = (item: Omit<StoredGlossaryTerm, 'updatedAt'>) => {
    if (seenIds.has(item.id)) return;
    seenIds.add(item.id);
    extracted.push(item);
  };

  for (const grade of grades) {
    if (!grade.subjects.length) continue;
    for (const subj of grade.subjects) {
      const catId = canonicalizeSubjectKey(subj.subjectCategory || subj.id);
      for (const ch of subj.chapters) {
        const blocks = ContentLoaderService.getPipelineForChapter(ch.id, subj.id) || [];
        for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
          const blk: any = blocks[bIdx];
          const blkId = String(blk.id || bIdx);
          const blkType = String(blk.type);

          // 1. Theory rules
          if (blkType === 'block_theory_rule' || blkType === 'theory') {
            const rawSummary = blk.ruleSummary || blk.summary || blk.text || '';
            const cleanSummary = stripInlineMarkup(rawSummary).slice(0, 260);
            if (cleanSummary || blk.formulaText) {
              pushUnique({
                id: `dyn_${ch.id}_${blkId}`,
                term: blk.title || ch.title,
                subjectId: catId,
                category: blk.formulaText ? 'formula' : 'rule',
                summary: [cleanSummary, blk.formulaText].filter(Boolean).join(' · '),
                example: Array.isArray(blk.stepByStepBreakdown)
                  ? stripInlineMarkup(blk.stepByStepBreakdown[0] || '')
                  : undefined,
                feynmanPrompt: `Поясніть правило «${blk.title || ch.title}» простими словами без підглядання у конспект.`,
                keywords: `${ch.title} ${blk.title || ''} ${blk.formulaText || ''}`.toLowerCase(),
              });
            }
          }

          // 2. Anchor facts with year or formula
          if (blkType === 'block_anchor_fact' && (blk.year || blk.formulaText || blk.contentSummary)) {
            const headline = stripInlineMarkup(String(blk.headline || ch.title)).slice(0, 100);
            const summary = stripInlineMarkup(String(blk.contentSummary || '')).slice(0, 260);
            if (headline && summary) {
              pushUnique({
                id: `dyn_fact_${ch.id}_${blkId}`,
                term: blk.year ? `${headline} (${blk.year})` : headline,
                subjectId: catId,
                category: blk.formulaText ? 'formula' : 'term',
                summary: blk.formulaText ? `${summary} · ${blk.formulaText}` : summary,
                example: blk.locationLabel ? `Контекст: ${blk.locationLabel}` : `Урок: ${ch.title}`,
                feynmanPrompt: `Як «${headline}» пов’язано з темою «${ch.title}»?`,
                keywords: `${headline} ${blk.year || ''} ${blk.formulaText || ''} ${ch.title}`.toLowerCase(),
              });
            }
          }

          // 3. Inline semantic tags (`[[ortho:...]]`, `[[morpheme...]]`, `[[thesis:...]]`, `[[law_warn:...]]`)
          const textFields = [
            blk.text,
            blk.ruleSummary,
            blk.contentSummary,
            blk.sentence,
            blk.prompt,
            blk.explanation,
          ].filter((v): v is string => typeof v === 'string' && v.includes('[['));

          for (const rawText of textFields) {
            // 3a. [[ortho:...]]
            const orthoRe = /\[\[ortho:((?:(?!\]\]).)+)\]\]/gi;
            let om: RegExpExecArray | null;
            while ((om = orthoRe.exec(rawText)) !== null) {
              const { display, cleaned, alternatives } = extractBracketOrthoVariants(om[1]);
              const dedupeKey = `ortho::${catId}::${cleaned.toLowerCase()}`;
              if (!cleaned || seenNormalizedTerms.has(dedupeKey)) continue;
              seenNormalizedTerms.add(dedupeKey);

              const cleanSentence = stripInlineMarkup(rawText).slice(0, 180);
              pushUnique({
                id: `dyn_ortho_${ch.id}_${blkId}_${extracted.length}`,
                term: display === cleaned ? cleaned : `${cleaned} (${display})`,
                subjectId: catId,
                category: 'orthogram',
                summary: `Орфограма з уроку «${ch.title}»: ${display}. Контекст: ${cleanSentence}`,
                example: `Правильне написання: ${cleaned}`,
                feynmanPrompt: `Чому слово «${cleaned}» пишеться саме так?`,
                keywords: `${alternatives.join(' ')} орфограма ${ch.title}`.toLowerCase(),
              });
            }

            // 3b. [[morpheme:...]] / [[morpheme_parts:...]] / [[morpheme_word:...]]
            const morphRe = /\[\[(?:morpheme_parts|morpheme_word|morpheme):((?:(?!\]\]).)+)\]\]/gi;
            let mm: RegExpExecArray | null;
            while ((mm = morphRe.exec(rawText)) !== null) {
              const parts = mm[1].split('|').map((p) => p.trim()).filter(Boolean);
              const cleanWord = parts
                .map((p) => (p.includes(':') ? p.slice(p.indexOf(':') + 1) : p))
                .join('')
                .trim();
              const dedupeKey = `morph::${catId}::${cleanWord.toLowerCase()}`;
              if (!cleanWord || seenNormalizedTerms.has(dedupeKey)) continue;
              seenNormalizedTerms.add(dedupeKey);

              const breakdown = parts
                .map((p) =>
                  p
                    .replace(/^prefix:/i, 'префікс: ')
                    .replace(/^root:/i, 'корінь: ')
                    .replace(/^suffix:/i, 'суфікс: ')
                    .replace(/^ending:/i, 'закінчення: ')
                )
                .join(' · ');

              pushUnique({
                id: `dyn_morph_${ch.id}_${blkId}_${extracted.length}`,
                term: `Будова слова: ${cleanWord}`,
                subjectId: catId,
                category: 'rule',
                summary: `Морфемний розбір («${ch.title}»): ${breakdown}`,
                example: cleanWord,
                feynmanPrompt: `Поясніть, які значущі частини утворюють слово «${cleanWord}».`,
                keywords: `${cleanWord} морфема будова слова корінь префікс суфікс закінчення ${ch.title}`.toLowerCase(),
              });
            }

            // 3c. [[thesis:...]] & [[law_warn:...]]
            const calloutRe = /\[\[(thesis|law_warn):((?:(?!\]\]).)+)\]\]/gi;
            let cm: RegExpExecArray | null;
            while ((cm = calloutRe.exec(rawText)) !== null) {
              const role = cm[1].toLowerCase();
              const cleanBody = stripInlineMarkup(cm[2]).trim();
              if (cleanBody.length < 8) continue;
              const dedupeKey = `${role}::${catId}::${cleanBody.slice(0, 40).toLowerCase()}`;
              if (seenNormalizedTerms.has(dedupeKey)) continue;
              seenNormalizedTerms.add(dedupeKey);

              const labelPrefix = role === 'thesis' ? 'Ключова теза' : 'Важливий виняток / правило';
              pushUnique({
                id: `dyn_${role}_${ch.id}_${blkId}_${extracted.length}`,
                term: `${labelPrefix}: ${cleanBody.slice(0, 48)}${cleanBody.length > 48 ? '…' : ''}`,
                subjectId: catId,
                category: 'rule',
                summary: `${cleanBody} (Урок: «${ch.title}»)`,
                feynmanPrompt: `Переформулюйте цю тезу своїми словами та наведіть власний приклад.`,
                keywords: `${cleanBody} ${labelPrefix} ${ch.title}`.toLowerCase(),
              });
            }
          }
        }
      }
    }
  }

  return extracted;
}

let lastIndexedCatalogVersion = '';
let cachedAllTerms: StoredGlossaryTerm[] | null = null;
let cachedDynamicCatalogVersion = '';
let cachedDynamicTerms: Array<Omit<StoredGlossaryTerm, 'updatedAt'>> = [];

export class OfflineGlossaryService {
  public static resetIndexCacheForTests(): void {
    seededOnce = false;
    lastIndexedCatalogVersion = '';
    cachedAllTerms = null;
    cachedDynamicCatalogVersion = '';
    cachedDynamicTerms = [];
  }

  public static async ensureIndexed(): Promise<StoredGlossaryTerm[]> {
    const currentVersion = ContentLoaderService.getCatalogVersion();
    if (seededOnce && lastIndexedCatalogVersion === currentVersion && cachedAllTerms) {
      return cachedAllTerms;
    }

    const now = Date.now();
    if (cachedDynamicCatalogVersion !== currentVersion) {
      cachedDynamicCatalogVersion = currentVersion;
      cachedDynamicTerms = extractDynamicCurriculumTerms();
    }

    const seeds = [...getBaseGlossarySeeds(), ...cachedDynamicTerms].map((item) => ({
      ...item,
      subjectId: canonicalizeSubjectKey(item.subjectId),
      updatedAt: now,
    }));

    if (!seededOnce || lastIndexedCatalogVersion !== currentVersion) {
      seededOnce = true;
      lastIndexedCatalogVersion = currentVersion;
      try {
        await db.upsertGlossaryTerms(seeds);
      } catch {
        // Fallback smoothly to in-memory seeds if IndexedDB unavailable
      }
    }

    try {
      const stored = await db.getAllGlossaryTerms();
      if (stored.length > 0) {
        cachedAllTerms = stored;
        return stored;
      }
    } catch {
      // Fallback
    }
    cachedAllTerms = seeds;
    return seeds;
  }

  public static async searchTerms(
    query: string,
    subjectFilter: string = 'all',
    categoryFilter: GlossaryCategory | 'all' = 'all'
  ): Promise<StoredGlossaryTerm[]> {
    const all = await this.ensureIndexed();
    const rawQ = query.trim().toLowerCase();
    const variantQs = rawQ
      ? Array.from(
          new Set([
            rawQ,
            normalizeGlossaryQuery(query),
            ...extractBracketOrthoVariants(query).alternatives.map((a) => a.toLowerCase()),
          ].filter(Boolean))
        )
      : [];
    const normalizedSubj =
      subjectFilter && subjectFilter !== 'all' ? canonicalizeSubjectKey(subjectFilter) : 'all';

    return all.filter((entry) => {
      if (normalizedSubj !== 'all' && canonicalizeSubjectKey(entry.subjectId) !== normalizedSubj) {
        return false;
      }
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
        return false;
      }
      if (variantQs.length === 0) return true;
      const haystack = `${entry.term} ${entry.summary} ${entry.example || ''} ${entry.keywords || ''}`.toLowerCase();
      return variantQs.some((vq) => haystack.includes(vq));
    });
  }

  public static async getSrsQueue(): Promise<StoredSrsCard[]> {
    try {
      return await db.getAllSrsCards();
    } catch {
      return [];
    }
  }

  public static async reviewSrsCardFsrs(params: {
    term: StoredGlossaryTerm;
    rating: 1 | 2 | 3 | 4;
    feynmanNote: string;
    checklistDoneCount: number;
  }): Promise<StoredSrsCard> {
    const now = Date.now();
    const existingList = await this.getSrsQueue();
    const prev = existingList.find((c) => c.termId === params.term.id);
    const fsrs = scheduleFsrsReview(prev, params.rating, now);

    const ref = canonicalizeSubjectRef(params.term.subjectId);
    const nextCard: StoredSrsCard = {
      id: prev?.id || `srs_${params.term.id}`,
      termId: params.term.id,
      termTitle: params.term.term,
      subjectId: ref.subjectKey,
      gradeId: ref.gradeId ?? prev?.gradeId,
      intervalDays: fsrs.intervalDays,
      repetitions: (prev?.repetitions || 0) + 1,
      feynmanNote: params.feynmanNote.trim() || prev?.feynmanNote || '',
      checklistDoneCount: params.checklistDoneCount,
      lastReviewedAt: now,
      nextReviewAt: fsrs.nextReviewAt,
      stability: fsrs.stability,
      difficulty: fsrs.difficulty,
      lapses: fsrs.lapses,
      state: fsrs.state,
      lastRating: fsrs.lastRating,
    };

    try {
      await db.upsertSrsCard(nextCard);
    } catch {
      // Safe fallback
    }
    return nextCard;
  }

  public static async scheduleSrsCard(params: {
    term: StoredGlossaryTerm;
    intervalDays: 1 | 3 | 7;
    feynmanNote: string;
    checklistDoneCount: number;
  }): Promise<StoredSrsCard> {
    const rating: 1 | 2 | 3 | 4 =
      params.intervalDays <= 1 ? 2 : params.intervalDays <= 3 ? 3 : 4;
    return this.reviewSrsCardFsrs({
      term: params.term,
      rating,
      feynmanNote: params.feynmanNote,
      checklistDoneCount: params.checklistDoneCount,
    });
  }
}

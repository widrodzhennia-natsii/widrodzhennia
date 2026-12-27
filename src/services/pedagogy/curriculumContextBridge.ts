import type { Chapter } from '../../curriculum/types';
import type { LifeCaseDomain } from '../../core/contracts/developmental.schema';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';
import { ContentLoaderService } from '../contentLoaderService';

export interface LessonContextKeyPair {
  id: string;
  left: string;
  right: string;
  sourceType: 'theory' | 'fact' | 'ortho' | 'morpheme' | 'thesis' | 'matching';
  hint?: string;
  conceptId?: string;
}

export interface LessonMisconceptionTarget {
  id: string;
  title: string;
  ruleSummary: string;
  formulaText?: string;
  traps: Array<{ tag: string; feedback: string }>;
  distractors: string[];
  conceptId?: string;
}

export function truncateAtWordBoundary(raw: string, maxLen: number): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.55) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[,;:—–-]+$/, '').trim()}…`;
}

export function normalizeSubjectCategory(subjectId?: string): string {
  if (!subjectId) return '';
  return subjectId.replace(/^grade_\d+_/, '').toLowerCase();
}

export function extractBracketOrthoVariants(rawInner: string): {
  display: string;
  cleaned: string;
  alternatives: string[];
} {
  const display = rawInner.trim();
  const match = display.match(/\[([^\]/]+)\/([^\]]+)\]/);
  if (!match) {
    const clean = display.replace(/\[[^\]]*\]/g, '');
    return { display, cleaned: clean, alternatives: [clean] };
  }
  const optA = match[1].trim();
  const optB = match[2].trim();
  const variantA = display.replace(match[0], optA);
  const variantB = display.replace(match[0], optB);
  return {
    display,
    cleaned: variantA,
    alternatives: Array.from(new Set([display, variantA, variantB].filter(Boolean))),
  };
}

type BlockRecord = Record<string, unknown>;

function getAllBlocksForChapter(questId?: string, subjectId?: string): BlockRecord[] {
  if (!questId) return [];
  const direct = ContentLoaderService.getPipelineForChapter(questId, subjectId);
  if (direct && direct.length > 0) return direct as unknown as BlockRecord[];
  return [];
}

function collectTextCandidatesFromBlock(blk: BlockRecord): string[] {
  const fields = [
    blk?.text,
    blk?.ruleSummary,
    blk?.contentSummary,
    blk?.sentence,
    blk?.prompt,
    blk?.question,
    blk?.notebookPrompt,
    blk?.explanation,
  ];
  return fields.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
}

export class CurriculumContextBridge {
  public static getChapterMeta(questId?: string, subjectId?: string): Chapter | undefined {
    if (!questId) return undefined;
    if (subjectId) {
      const chapters = ContentLoaderService.getChaptersForSubject(subjectId);
      const found = chapters.find((c) => c.id === questId);
      if (found) return found;
    }
    return ContentLoaderService.getChapters().find((c) => c.id === questId);
  }

  /**
   * Extracts clean Term ↔ Meaning / Formula / Orthogram / Morpheme pairs
   * from a lesson pipeline without coupling /content/developmental to YAML.
   */
  public static extractLessonKeyPairs(
    questId?: string,
    subjectId?: string
  ): LessonContextKeyPair[] {
    const blocks = getAllBlocksForChapter(questId, subjectId);
    if (blocks.length === 0) return [];

    const pairs: LessonContextKeyPair[] = [];
    const seenLeft = new Set<string>();

    const pushPair = (pair: LessonContextKeyPair) => {
      const key = pair.left.trim().toLowerCase();
      if (!key || !pair.right.trim() || seenLeft.has(key)) return;
      seenLeft.add(key);
      pairs.push(pair);
    };

    for (let idx = 0; idx < blocks.length; idx++) {
      const blk = blocks[idx];
      const bId = String(blk?.id || `blk_${idx}`);
      const t = String(blk?.type || '');

      const blkConceptId = typeof blk?.conceptId === 'string' ? blk.conceptId : undefined;

      if (t === 'block_matching_pairs' && Array.isArray(blk.pairs)) {
        blk.pairs.forEach((p: unknown, pIdx: number) => {
          const pRec = p && typeof p === 'object' ? (p as BlockRecord) : null;
          const left = truncateAtWordBoundary(stripInlineMarkup(String(pRec?.left || '')), 80);
          const right = truncateAtWordBoundary(stripInlineMarkup(String(pRec?.right || '')), 110);
          if (left && right) {
            pushPair({
              id: `${bId}_mp_${pIdx}`,
              left,
              right,
              sourceType: 'matching',
              conceptId: blkConceptId,
            });
          }
        });
      }

      if (t === 'block_theory_rule' || t === 'theory') {
        const left = truncateAtWordBoundary(stripInlineMarkup(String(blk.title || '')), 80);
        const formula = typeof blk.formulaText === 'string' ? blk.formulaText.trim() : '';
        const summary = truncateAtWordBoundary(stripInlineMarkup(String(blk.ruleSummary || '')), 120);
        const right = formula || summary;
        if (left && right) {
          pushPair({
            id: `${bId}_theory`,
            left,
            right,
            sourceType: 'theory',
            hint: summary || undefined,
            conceptId: blkConceptId,
          });
        }
      }

      if (t === 'block_anchor_fact') {
        const headline = truncateAtWordBoundary(stripInlineMarkup(String(blk.headline || '')), 80);
        const yearOrFormula = blk.year
          ? String(blk.year)
          : typeof blk.formulaText === 'string'
          ? blk.formulaText.trim()
          : '';
        const summary = truncateAtWordBoundary(stripInlineMarkup(String(blk.contentSummary || '')), 120);
        if (headline && (yearOrFormula || summary)) {
          pushPair({
            id: `${bId}_fact`,
            left: headline,
            right: yearOrFormula || summary,
            sourceType: 'fact',
            hint: summary || undefined,
            conceptId: blkConceptId,
          });
        }
      }

      // Extract inline semantic markers (`[[ortho:...]]`, `[[morpheme_parts:...]]`, `[[thesis:...]]`)
      for (const rawText of collectTextCandidatesFromBlock(blk)) {
        const orthoRe = /\[\[ortho:((?:(?!\]\]).)+)\]\]/gi;
        let om: RegExpExecArray | null;
        while ((om = orthoRe.exec(rawText)) !== null) {
          const { display, cleaned } = extractBracketOrthoVariants(om[1]);
          pushPair({
            id: `${bId}_ortho_${pairs.length}`,
            left: cleaned,
            right: `Орфограма: ${display}`,
            sourceType: 'ortho',
          });
        }

        const morphRe = /\[\[(?:morpheme_parts|morpheme_word|morpheme):((?:(?!\]\]).)+)\]\]/gi;
        let mm: RegExpExecArray | null;
        while ((mm = morphRe.exec(rawText)) !== null) {
          const rawBody = mm[1];
          const parts = rawBody.split('|').map((p) => p.trim()).filter(Boolean);
          const cleanWord = parts
            .map((p) => (p.includes(':') ? p.slice(p.indexOf(':') + 1) : p))
            .join('');
          const summaryParts = parts
            .map((p) => p.replace(/^prefix:/i, 'преф. ').replace(/^root:/i, 'кор. ').replace(/^suffix:/i, 'суф. ').replace(/^ending:/i, 'зак. '))
            .join(' + ');
          if (cleanWord && summaryParts) {
            pushPair({
              id: `${bId}_morph_${pairs.length}`,
              left: cleanWord,
              right: summaryParts.slice(0, 80),
              sourceType: 'morpheme',
            });
          }
        }

        const thesisRe = /\[\[thesis:((?:(?!\]\]).)+)\]\]/gi;
        let tm: RegExpExecArray | null;
        while ((tm = thesisRe.exec(rawText)) !== null) {
          const cleanThesis = stripInlineMarkup(tm[1]).slice(0, 85);
          if (cleanThesis.length > 8) {
            const chapterTitle = stripInlineMarkup(String(blk.title || blk.headline || 'Головна теза')).slice(0, 50);
            pushPair({
              id: `${bId}_thesis_${pairs.length}`,
              left: chapterTitle,
              right: cleanThesis,
              sourceType: 'thesis',
            });
          }
        }
      }
    }

    return pairs;
  }

  /**
   * Extracts key rules, formulas, diagnostic traps, and plausible distractors
   * from a lesson for contextual Captcha or ZPD coaching.
   */
  public static extractLessonMisconceptionTargets(
    questId?: string,
    subjectId?: string
  ): LessonMisconceptionTarget[] {
    const blocks = getAllBlocksForChapter(questId, subjectId);
    if (blocks.length === 0) return [];

    const targets: LessonMisconceptionTarget[] = [];

    for (let idx = 0; idx < blocks.length; idx++) {
      const blk = blocks[idx];
      const t = String(blk?.type || '');
      const traps = Array.isArray(blk.diagnosticTraps)
        ? blk.diagnosticTraps
            .map((tr: unknown) => {
              const tRec = tr && typeof tr === 'object' ? (tr as BlockRecord) : null;
              return {
                tag: String(tRec?.misconceptionTag || 'misconception'),
                feedback: String(tRec?.diagnosticFeedback || ''),
              };
            })
            .filter((tr: { feedback: string }) => Boolean(tr.feedback))
        : [];

      const distractors: string[] = [];
      if (Array.isArray(blk.options)) {
        blk.options.forEach((opt: unknown, oIdx: number) => {
          const optRec = opt && typeof opt === 'object' ? (opt as BlockRecord) : null;
          const text = typeof opt === 'string' ? opt : optRec?.text;
          const isCorr = optRec
            ? optRec.isCorrect === true || blk.correctIndex === oIdx
            : blk.correctIndex === oIdx;
          if (!isCorr && text) {
            distractors.push(truncateAtWordBoundary(stripInlineMarkup(String(text)), 110));
          }
        });
      }

      if (
        t === 'block_theory_rule' ||
        t === 'theory' ||
        traps.length > 0 ||
        typeof blk.formulaText === 'string'
      ) {
        const title = truncateAtWordBoundary(
          stripInlineMarkup(String(blk.title || blk.headline || blk.question || 'Правило уроку')),
          90
        );
        const ruleSummary = truncateAtWordBoundary(
          stripInlineMarkup(String(blk.ruleSummary || blk.contentSummary || blk.explanation || '')),
          145
        );
        const formulaText =
          typeof blk.formulaText === 'string' && blk.formulaText.trim()
            ? blk.formulaText.trim()
            : undefined;
        const conceptId = typeof blk.conceptId === 'string' ? blk.conceptId : undefined;

        if (ruleSummary || formulaText) {
          targets.push({
            id: String(blk.id || `target_${idx}`),
            title,
            ruleSummary: ruleSummary || formulaText || title,
            formulaText,
            traps,
            distractors,
            conceptId,
          });
        }
      }
    }

    return targets;
  }

  /**
   * Returns the first unfinished chapter for a given subject within the current grade.
   */
  public static getNextUnfinishedChapter(
    gradeId: string | number | undefined,
    subjectId: string,
    completedQuestIds: string[]
  ): Chapter | undefined {
    const normalizedGrade =
      gradeId !== undefined ? ContentLoaderService.normalizeGradeId(gradeId) : undefined;
    const chapters = ContentLoaderService.getChaptersForSubject(subjectId, normalizedGrade);
    if (chapters.length === 0) return undefined;
    return chapters.find((ch) => !completedQuestIds.includes(ch.id)) || chapters[0];
  }

  /**
   * Recommends relevant Life Cartridge / Developmental domains for a school subject or chapter hint.
   */
  public static getRecommendedLifeDomainsForSubject(
    subjectId?: string,
    questId?: string
  ): LifeCaseDomain[] {
    const meta = this.getChapterMeta(questId, subjectId);
    const cat = normalizeSubjectCategory(subjectId);
    const out: LifeCaseDomain[] = [];

    if (meta?.lifeDomainHint) {
      out.push(meta.lifeDomainHint);
    }

    if (cat.includes('science') || cat.includes('bio') || cat.includes('eco') || cat.includes('geo')) {
      out.push('ecology', 'valeology');
    } else if (cat.includes('ukrain') || cat.includes('lit') || cat.includes('foreign') || cat.includes('lang')) {
      out.push('diction', 'resilience');
    } else if (cat.includes('cyber') || cat.includes('histor') || cat.includes('civic')) {
      out.push('law', 'resilience');
    } else if (cat.includes('math') || cat.includes('phys') || cat.includes('inform') || cat.includes('tech')) {
      out.push('resilience', 'valeology');
    } else {
      out.push('resilience', 'law');
    }

    return Array.from(new Set(out));
  }
}

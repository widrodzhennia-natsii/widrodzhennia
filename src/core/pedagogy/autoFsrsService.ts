import { StoryBlock } from '../contracts/campaign.contract';
import { StoredSrsCard, db } from '../storage/db';
import { scheduleFsrsReview } from './fsrsScheduler';
import { canonicalizeSubjectRef } from './subjectIdentity';
import { deriveConceptId, deriveConceptLabel } from './conceptMasteryEngine';
import { stripInlineMarkup } from '../utils/stripInlineMarkup';
import { OfflineGlossaryService } from '../../services/offlineGlossaryService';

export interface AutoFsrsRuleCandidate {
  termId: string;
  termTitle: string;
  feynmanNote?: string;
}

export interface AutoFsrsEnrollDeps {
  getAllSrsCards: () => Promise<StoredSrsCard[]>;
  upsertSrsCard: (card: StoredSrsCard) => Promise<void>;
  getGlossaryTerms?: () => Promise<Array<{ id: string; term: string; subjectId: string; summary: string }>>;
}

function defaultDeps(): AutoFsrsEnrollDeps {
  return {
    getAllSrsCards: () => db.getAllSrsCards().catch(() => []),
    upsertSrsCard: (card) => db.upsertSrsCard(card).catch(() => undefined),
    getGlossaryTerms: () => OfflineGlossaryService.ensureIndexed().catch(() => []),
  };
}

function extractRuleCandidatesFromPipeline(
  steps: StoryBlock[],
  questId: string,
  subjectId: string,
  questTitle?: string
): AutoFsrsRuleCandidate[] {
  const candidates: AutoFsrsRuleCandidate[] = [];
  const seen = new Set<string>();

  for (let idx = 0; idx < steps.length; idx++) {
    const s = steps[idx] as unknown as Record<string, unknown>;
    const stepId = String(s.id || `step_${idx}`);
    if (
      s.type === 'block_theory_rule' ||
      s.type === 'theory' ||
      s.type === 'block_anchor_fact'
    ) {
      const termId = `dyn_${questId}_${stepId}`;
      if (seen.has(termId)) continue;
      seen.add(termId);
      const rawTitle = s.title || s.headline || questTitle || 'Ключове правило уроку';
      const rawSummary = s.ruleSummary || s.summary || s.contentSummary || s.text || '';
      const cleanSummary = stripInlineMarkup(String(rawSummary)).slice(0, 200);
      candidates.push({
        termId,
        termTitle: stripInlineMarkup(String(rawTitle)).slice(0, 96),
        feynmanNote:
          [cleanSummary, typeof s.formulaText === 'string' ? s.formulaText : '']
            .filter(Boolean)
            .join(' · ') || undefined,
      });
    }
  }

  // Fallback to at least one lesson-level concept if no explicit theory block was authored
  if (candidates.length === 0 && steps.length > 0) {
    const firstStep = steps[0] as unknown as Record<string, unknown>;
    const conceptId = deriveConceptId(firstStep, questId, subjectId);
    candidates.push({
      termId: `lesson_${questId}`,
      termTitle: questTitle || deriveConceptLabel(firstStep, 'Матеріал уроку'),
      feynmanNote: `Ключова ідея теми (${conceptId})`,
    });
  }

  return candidates.slice(0, 4);
}

/**
 * Gently enrolls key rules/terms from a finished lesson into FSRS.
 * - Clean completion (0 errors, 0 hints): calm first review in 3–7 days.
 * - Had errors or hints on the lesson/concept: higher initial difficulty & ~1 day interval.
 */
export async function autoEnrollFsrsAfterLesson(
  params: {
    questId: string;
    questTitle?: string;
    subjectId: string;
    gradeId?: string;
    steps: StoryBlock[];
    errorsCount: number;
    hintsCount: number;
    nowMs?: number;
  },
  injectedDeps?: Partial<AutoFsrsEnrollDeps>
): Promise<StoredSrsCard[]> {
  const deps = { ...defaultDeps(), ...(injectedDeps || {}) };
  const nowMs = params.nowMs ?? Date.now();
  const ref = canonicalizeSubjectRef(params.subjectId, params.gradeId);
  const candidates = extractRuleCandidatesFromPipeline(
    params.steps,
    params.questId,
    ref.subjectKey,
    params.questTitle
  );
  if (candidates.length === 0) return [];

  const existing = await deps.getAllSrsCards();
  const hasFriction = params.errorsCount > 0 || params.hintsCount > 0;
  // Clean -> rating 3 (3d) or 4 (7d when multi-step & spotless); friction -> rating 2 (~1.2d)
  const targetRating = hasFriction ? 2 : params.steps.length >= 4 ? 4 : 3;
  const saved: StoredSrsCard[] = [];

  for (const cand of candidates) {
    const prev = existing.find((c) => c.termId === cand.termId || c.id === cand.termId);
    // Do not downgrade an already actively reviewed card after a clean lesson pass
    if (prev && !hasFriction && (prev.repetitions || 0) >= 1) {
      continue;
    }

    const scheduled = scheduleFsrsReview(prev, targetRating, nowMs);
    const nextCard: StoredSrsCard = {
      id: prev?.id || `srs_${cand.termId}`,
      termId: cand.termId,
      termTitle: cand.termTitle,
      subjectId: ref.subjectKey,
      gradeId: ref.gradeId ?? prev?.gradeId,
      intervalDays: scheduled.intervalDays,
      repetitions: prev?.repetitions ?? 0,
      feynmanNote: prev?.feynmanNote || cand.feynmanNote || '',
      checklistDoneCount: prev?.checklistDoneCount ?? 0,
      lastReviewedAt: nowMs,
      nextReviewAt: scheduled.nextReviewAt,
      stability: scheduled.stability,
      difficulty: hasFriction
        ? Math.max(scheduled.difficulty, 6.2)
        : scheduled.difficulty,
      lapses: scheduled.lapses,
      state: prev && hasFriction ? 'learning' : prev ? scheduled.state : 'new',
      lastRating: targetRating,
    };

    await deps.upsertSrsCard(nextCard);
    saved.push(nextCard);
  }

  return saved;
}

/**
 * Enrolls or prioritizes a linked rule (`theoryRefId` or step concept) in FSRS
 * after 2+ mistakes in a lesson exercise, Question Bank, or Micro-Feed.
 */
export async function autoEnrollFsrsFromTaskErrors(
  params: {
    questId: string;
    subjectId: string;
    gradeId?: string;
    step: Partial<StoryBlock> | Record<string, unknown>;
    stepsInLesson?: StoryBlock[];
    errorCount: number;
    questTitle?: string;
    nowMs?: number;
  },
  injectedDeps?: Partial<AutoFsrsEnrollDeps>
): Promise<StoredSrsCard | null> {
  if (params.errorCount < 2) return null;

  const deps = { ...defaultDeps(), ...(injectedDeps || {}) };
  const nowMs = params.nowMs ?? Date.now();
  const ref = canonicalizeSubjectRef(params.subjectId, params.gradeId);
  const s = params.step as Record<string, unknown>;
  const theoryRefId = typeof s?.theoryRefId === 'string' ? s.theoryRefId.trim() : '';

  let targetTermId = '';
  let targetTitle = '';
  let targetNote = '';

  if (theoryRefId && Array.isArray(params.stepsInLesson)) {
    const linked = params.stepsInLesson.find(
      (st, idx) => (st.id || `step_${idx}`) === theoryRefId
    ) as unknown as Record<string, unknown> | undefined;
    if (linked) {
      targetTermId = `dyn_${params.questId}_${String(linked.id || theoryRefId)}`;
      targetTitle = stripInlineMarkup(
        String(linked.title || linked.headline || params.questTitle || 'Правило до задачі')
      ).slice(0, 96);
      targetNote = stripInlineMarkup(
        String(linked.ruleSummary || linked.summary || linked.contentSummary || linked.formulaText || '')
      ).slice(0, 200);
    }
  }

  if (!targetTermId && theoryRefId) {
    targetTermId = `dyn_${params.questId}_${theoryRefId}`;
  }

  if (!targetTermId) {
    const conceptId = deriveConceptId(params.step, params.questId, ref.subjectKey);
    targetTermId = `rule_${conceptId}`;
    targetTitle = deriveConceptLabel(params.step, params.questTitle || 'Правило для закріплення');
    targetNote = stripInlineMarkup(
      String(s?.explanation || s?.hint || s?.ruleSummary || '')
    ).slice(0, 200);
  }

  if (!targetTitle && deps.getGlossaryTerms) {
    const glossary = await deps.getGlossaryTerms();
    const matched = glossary.find((g) => g.id === targetTermId);
    if (matched) {
      targetTitle = matched.term;
      targetNote = targetNote || matched.summary;
    }
  }

  if (!targetTitle) {
    targetTitle = deriveConceptLabel(params.step, params.questTitle || 'Повторення правила');
  }

  const existing = await deps.getAllSrsCards();
  const prev = existing.find((c) => c.termId === targetTermId || c.id === `srs_${targetTermId}`);

  // Error escalation: schedule ~1 day with elevated difficulty & relearning/learning state
  const scheduled = scheduleFsrsReview(prev, 2, nowMs);
  const nextCard: StoredSrsCard = {
    id: prev?.id || `srs_${targetTermId}`,
    termId: targetTermId,
    termTitle: prev?.termTitle || targetTitle,
    subjectId: ref.subjectKey,
    gradeId: ref.gradeId ?? prev?.gradeId,
    intervalDays: Math.min(scheduled.intervalDays, 1.2),
    repetitions: prev?.repetitions ?? 0,
    feynmanNote: prev?.feynmanNote || targetNote,
    checklistDoneCount: prev?.checklistDoneCount ?? 0,
    lastReviewedAt: nowMs,
    nextReviewAt: nowMs + Math.round(Math.min(scheduled.intervalDays, 1.2) * 24 * 60 * 60 * 1000),
    stability: Math.min(scheduled.stability, 1.2),
    difficulty: Math.max(scheduled.difficulty, 6.4),
    lapses: (prev?.lapses ?? 0) + (prev ? 1 : 0),
    state: prev ? 'relearning' : 'learning',
    lastRating: 2,
  };

  await deps.upsertSrsCard(nextCard);
  return nextCard;
}

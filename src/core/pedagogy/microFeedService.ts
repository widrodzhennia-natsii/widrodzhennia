import { FsrsRating, StoredSrsCard, db } from '../storage/db';
import { MicroFeedCheckAttemptDetails, MicroFrame } from '../contracts/microFeed.contract';
import { scheduleFsrsReview, formatFsrsIntervalUk } from '../pedagogy/fsrsScheduler';
import {
  deriveConceptId,
  diagnoseTaskMisconception,
} from './conceptMasteryEngine';
import { canonicalizeSubjectRef } from './subjectIdentity';
import { autoEnrollFsrsFromTaskErrors } from './autoFsrsService';
import { useMasteryStore } from '../state/useMasteryStore';
import { useProfileStore } from '../state/useProfileStore';
import { useSessionStore } from '../state/useSessionStore';
import { ContentLoaderService } from '../../services/contentLoaderService';
import { ScenarioBuilderService } from '../../services/scenarioBuilderService';

const sessionMissCounts = new Map<string, number>();

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export async function recordMicroFeedFrameOutcome(
  frame: MicroFrame,
  outcome: 'viewed' | 'anchor_saved' | 'check_passed' | 'check_missed',
  nowMs: number = Date.now()
): Promise<{ rewardGranted: boolean }> {
  const existing = await db.microFeedProgress.get(frame.id).catch(() => undefined);
  const canReward =
    (outcome === 'check_passed' || outcome === 'anchor_saved') &&
    (!existing || existing.cooldownUntil <= nowMs);

  const nextCooldown = canReward ? nowMs + ONE_DAY_MS : existing?.cooldownUntil ?? nowMs;
  const ref = canonicalizeSubjectRef(frame.subjectId, frame.gradeId);
  await db.upsertMicroFeedProgress({
    frameId: frame.id,
    gradeId: ref.gradeId || frame.gradeId,
    subjectId: ref.subjectKey,
    chapterId: frame.chapterId,
    conceptId: frame.conceptId,
    chainId: frame.chainId,
    origin: frame.origin,
    seenCount: (existing?.seenCount || 0) + (outcome === 'viewed' ? 1 : 0),
    completedInteractiveCount:
      (existing?.completedInteractiveCount || 0) + (outcome === 'check_passed' ? 1 : 0),
    lastOutcome: outcome,
    lastSeenAt: nowMs,
    cooldownUntil: nextCooldown,
  });

  if (canReward) {
    useProfileStore.getState().addResources({ wood: 5, stone: 2, energy: 5 });
  }
  return { rewardGranted: canReward };
}

function buildSyntheticStepFromFrame(frame: MicroFrame): Record<string, any> {
  const inter = frame.interaction;
  if (inter.kind === 'quick_check') {
    return {
      id: frame.id,
      type: 'block_quiz',
      title: frame.headline,
      question: inter.question,
      options: inter.options,
      correctAnswer: inter.options[inter.correctIndex],
      diagnosticTraps: inter.diagnosticTraps?.map((t) => ({
        optionIndex: t.optionIndex,
        matchAnswer: t.matchAnswer,
        misconceptionTag: t.misconceptionTag,
        diagnosticFeedback: t.feedback,
      })),
    };
  }
  if (inter.kind === 'micro_cloze_input') {
    return {
      id: frame.id,
      type: 'block_cloze_fill',
      title: frame.headline,
      prompt: inter.prompt,
      correctAnswer: inter.expectedAnswer,
    };
  }
  return {
    id: frame.id,
    type: frame.kind,
    title: frame.headline,
    prompt: inter.kind === 'touch_micro' ? inter.prompt : frame.associativeHook,
  };
}

export async function recordMicroFeedInteractiveAttempt(params: {
  frame: MicroFrame;
  passed: boolean;
  firstTry: boolean;
  details?: MicroFeedCheckAttemptDetails;
  nowMs?: number;
}): Promise<{ rewardGranted: boolean; diagnosedTag?: string }> {
  const nowMs = params.nowMs ?? Date.now();
  const { frame, passed, firstTry, details } = params;
  const { rewardGranted } = await recordMicroFeedFrameOutcome(
    frame,
    passed ? 'check_passed' : 'check_missed',
    nowMs
  );

  const ref = canonicalizeSubjectRef(frame.subjectId, frame.gradeId);
  const conceptId =
    frame.conceptId ||
    deriveConceptId(
      { id: frame.id, type: frame.kind, title: frame.headline },
      frame.chapterId,
      ref.subjectKey
    );
  const conceptLabel = frame.conceptLabel || frame.headline;

  const masteryStore = useMasteryStore.getState();
  await masteryStore.recordConceptAttempt({
    conceptId,
    conceptLabel,
    subjectId: ref.subjectKey,
    gradeId: ref.gradeId || frame.gradeId,
    isCorrect: passed,
    firstTryClean: passed && firstTry,
    hintUsed: false,
    responseMs: details?.responseMs,
  });

  if (passed) {
    sessionMissCounts.delete(frame.id);
    return { rewardGranted };
  }

  const misses = (sessionMissCounts.get(frame.id) || 0) + 1;
  sessionMissCounts.set(frame.id, misses);

  const syntheticStep = buildSyntheticStepFromFrame(frame);
  const diagnosed = diagnoseTaskMisconception({
    step: syntheticStep,
    submittedRaw: details?.submittedRaw,
    selectedOptionIndex: details?.selectedOptionIndex,
    expectedAnswer: details?.expectedAnswer,
    vars:
      frame.interaction.kind === 'quick_check' || frame.interaction.kind === 'micro_cloze_input'
        ? (frame.interaction.vars as any)
        : undefined,
  });

  if (diagnosed) {
    await masteryStore.recordMisconceptionHit({
      misconceptionTag: diagnosed.misconceptionTag,
      title: diagnosed.title,
      explanation: diagnosed.explanation,
      subjectId: ref.subjectKey,
      gradeId: ref.gradeId || frame.gradeId,
      conceptId,
      sampleWrongAnswer: diagnosed.sampleWrongAnswer,
    });
  }

  if (misses >= 2 || !firstTry) {
    await autoEnrollFsrsFromTaskErrors({
      questId: frame.chapterId,
      subjectId: ref.subjectKey,
      gradeId: ref.gradeId || frame.gradeId,
      step: {
        ...syntheticStep,
        conceptId,
        conceptLabel,
        explanation: diagnosed?.explanation || frame.associativeHook,
      },
      errorCount: Math.max(2, misses),
      questTitle: frame.chapterTitle,
      nowMs,
    });
  }

  return { rewardGranted, diagnosedTag: diagnosed?.misconceptionTag };
}

export async function saveMicroFeedFsrsReview(
  frame: MicroFrame,
  rating: FsrsRating,
  nowMs: number = Date.now()
): Promise<{ intervalLabel: string }> {
  const termId = frame.srsTermId || `micro::${frame.id}`;
  const allCards = await db.getAllSrsCards().catch(() => []);
  const prevCard = allCards.find((c) => c.termId === termId || c.id === termId);
  const outcome = scheduleFsrsReview(prevCard, rating, nowMs);

  const ref = canonicalizeSubjectRef(frame.subjectId, frame.gradeId);
  const nextCard: StoredSrsCard = {
    id: prevCard?.id || termId,
    termId,
    termTitle: frame.headline,
    subjectId: ref.subjectKey,
    gradeId: ref.gradeId || frame.gradeId,
    intervalDays: outcome.intervalDays,
    repetitions: (prevCard?.repetitions || 0) + 1,
    feynmanNote: prevCard?.feynmanNote || frame.associativeHook,
    checklistDoneCount: prevCard?.checklistDoneCount || 1,
    lastReviewedAt: nowMs,
    nextReviewAt: outcome.nextReviewAt,
    stability: outcome.stability,
    difficulty: outcome.difficulty,
    lapses: outcome.lapses,
    state: outcome.state,
    lastRating: outcome.lastRating,
  };

  await db.upsertSrsCard(nextCard);
  await recordMicroFeedFrameOutcome(
    frame,
    rating >= 3 ? 'check_passed' : 'anchor_saved',
    nowMs
  );

  return { intervalLabel: formatFsrsIntervalUk(outcome.intervalDays) };
}

export async function jumpFromMicroFrameToLesson(frame: MicroFrame): Promise<boolean> {
  await ContentLoaderService.loadGradeContent(frame.gradeId);
  const subj = ContentLoaderService.getSubjectById(frame.subjectId, frame.gradeId);
  if (!subj || subj.chapters.length === 0) return false;

  const targetChapter =
    subj.chapters.find((c) => c.id === frame.chapterId) ||
    subj.chapters[Math.min(frame.chapterIndex, subj.chapters.length - 1)] ||
    subj.chapters[0];
  if (!targetChapter) return false;

  const session = useSessionStore.getState();
  const profile = useProfileStore.getState();
  const gradeNum = Number(frame.gradeId.replace(/\D+/g, '')) || 5;

  session.setSelectedGradeId(frame.gradeId);
  session.setSelectedSubjectId(subj.id);
  profile.setSelectedSubject(gradeNum, subj.id);
  profile.setSubjectChapterIndex(subj.id, Math.max(0, subj.chapters.indexOf(targetChapter)), 0);
  profile.markQuestStarted(targetChapter.id);

  ScenarioBuilderService.loadChapterScenario(targetChapter, subj.id);
  session.setPracticeModeOnly(false);
  session.setActiveView('game');
  if (typeof frame.stepIndex === 'number' && frame.stepIndex > 0) {
    session.goToStep(frame.stepIndex);
  }
  return true;
}

export async function logMicroFeedDiarySummary(params: {
  gradeLabel: string;
  seenCount: number;
  anchorsSaved: number;
  lessonJumps: number;
}): Promise<void> {
  if (params.seenCount < 3) return;
  const now = Date.now();
  const dateKey = new Date(now).toISOString().slice(0, 10);
  const id = `diary_micro_${now}`;
  try {
    await db.diaryEntries.put({
      id,
      dateKey,
      kind: 'auto_task',
      lessonTitle: 'Мікрострічка (5–60 сек)',
      summaryText: `Мікрострічка (${params.gradeLabel}): переглянуто ${params.seenCount} фреймів, закріплено ${params.anchorsSaved} якорів, переходів до уроку — ${params.lessonJumps}.`,
      createdAt: now,
      updatedAt: now,
    });
  } catch {
    // Non-blocking diary write
  }
}

import { StoryBlock } from '../contracts/campaign.contract';
import { StoredConceptMastery } from '../storage/db';
import { BlockAttemptStats } from '../../hooks/useAttemptTracker';
import { deriveConceptId, normalizeSubjectKey } from './conceptMasteryEngine';
import { limitToRichThesisBudget } from './microFeedRichText';
import { blockSupportsSyntheticVariability } from '../vars/variabilityStrategy';
import type { DepthMode } from '../state/comfort/comfortTypes';
import { resolveDepthBehavior } from './depthModeHelper';

export interface ZpdFastTrackOffer {
  targetIndex: number;
  targetTitle: string;
  confidencePct: number;
  reason: string;
}

export interface ZpdScaffoldSupport {
  headline: string;
  simplifiedTip: string;
  steps: string[];
  scaffoldStepIndex: number | null;
  theoryIndex: number | null;
  canSynthesizeScaffold?: boolean;
}

export interface ZpdEvaluation {
  currentConceptId: string;
  currentConceptMastery: number | null;
  recommendedDifficultyTier: 'scaffold' | 'core' | 'extension';
  fastTrackOffer: ZpdFastTrackOffer | null;
  scaffoldSupport: ZpdScaffoldSupport | null;
}

export function evaluateZpdState(params: {
  steps: StoryBlock[];
  safeIndex: number;
  questId: string;
  subjectId: string;
  conceptMastery: Record<string, StoredConceptMastery>;
  byBlock: Record<string, BlockAttemptStats>;
  completedBlockIds: string[];
  nearestTheoryIndex: number | null;
  cleanFirstTryStreakInLesson: number;
  depthMode?: DepthMode;
}): ZpdEvaluation {
  const {
    steps,
    safeIndex,
    questId,
    subjectId,
    conceptMastery,
    byBlock,
    completedBlockIds,
    nearestTheoryIndex,
    cleanFirstTryStreakInLesson,
    depthMode = 'standard',
  } = params;
  const depthBehavior = resolveDepthBehavior(depthMode);
  const scaffoldThreshold = depthBehavior.scaffoldErrorThreshold;

  const currentStep = steps[safeIndex];
  const blockId = currentStep?.id || `step_${safeIndex}`;
  const currentConceptId = deriveConceptId(currentStep || {}, questId, subjectId);
  const directConcept = conceptMastery[currentConceptId];
  const normSubj = normalizeSubjectKey(subjectId);

  const subjectConcepts = Object.values(conceptMastery).filter(
    (c) => normalizeSubjectKey(c.subjectId) === normSubj
  );
  const subjectAvg =
    subjectConcepts.length > 0
      ? subjectConcepts.reduce((acc, c) => acc + c.masteryScore, 0) / subjectConcepts.length
      : null;

  const effectiveMastery = directConcept ? directConcept.masteryScore : subjectAvg;
  const stats = byBlock[blockId];

  // 1. Scaffolding check: trigger on >= scaffoldThreshold consecutive errors on active block
  let scaffoldSupport: ZpdScaffoldSupport | null = null;
  if (currentStep && stats && stats.consecutiveErrors >= scaffoldThreshold) {
    const s = currentStep as unknown as Record<string, unknown>;
    const derivedSteps: string[] = [];

    if (Array.isArray(s.calculationSteps) && s.calculationSteps.length > 0) {
      s.calculationSteps.forEach((cs: unknown, idx: number) => {
        const csRec = cs && typeof cs === 'object' ? (cs as Record<string, unknown>) : null;
        if (csRec?.label) {
          derivedSteps.push(
            `Крок ${idx + 1}: ${String(csRec.label)}${csRec.hint ? ` — ${String(csRec.hint)}` : ''}`
          );
        }
      });
    } else if (Array.isArray(s.stepByStepBreakdown) && s.stepByStepBreakdown.length > 0) {
      (s.stepByStepBreakdown as unknown[]).slice(0, 3).forEach((line) => derivedSteps.push(String(line)));
    }

    if (typeof s.scaffoldTemplate === 'string' && s.scaffoldTemplate) {
      derivedSteps.push(`Шаблон запису: ${s.scaffoldTemplate}`);
    }

    if (nearestTheoryIndex !== null && steps[nearestTheoryIndex]) {
      const theory = steps[nearestTheoryIndex] as unknown as Record<string, unknown>;
      if (typeof theory.formulaText === 'string' && theory.formulaText) {
        derivedSteps.push(`Опорна формула: ${theory.formulaText}`);
      } else if (typeof theory.ruleSummary === 'string' && theory.ruleSummary) {
        derivedSteps.push(`Головне правило: ${limitToRichThesisBudget(theory.ruleSummary, 140, 2)}`);
      }
    }

    // Look for an explicit scaffold block nearby (previous or next)
    let scaffoldStepIndex: number | null = null;
    for (let i = 0; i < steps.length; i++) {
      if (i !== safeIndex && steps[i].difficultyTier === 'scaffold') {
        scaffoldStepIndex = i;
        break;
      }
    }

    const hintsArr = Array.isArray(s.hints) ? (s.hints as Array<{ explanation?: unknown }>) : undefined;
    const simplifiedTip =
      s.hint ||
      hintsArr?.[0]?.explanation ||
      s.copilotAdvice ||
      'Розбий завдання на менші кроки: спершу випиши відомі величини у чернетку, потім застосуй одне правило за раз.';

    const canSynthesizeScaffold =
      scaffoldStepIndex === null && blockSupportsSyntheticVariability(currentStep);

    scaffoldSupport = {
      headline: 'Підвідна опора (крок за кроком)',
      simplifiedTip: String(simplifiedTip),
      steps: derivedSteps,
      scaffoldStepIndex,
      theoryIndex: nearestTheoryIndex,
      canSynthesizeScaffold,
    };
  }

  // 2. Fast-Track check: when mastery >= 0.85 or strong clean streak >= 2, offer jump to extension/boss
  let fastTrackOffer: ZpdFastTrackOffer | null = null;
  const highMastery =
    (directConcept && directConcept.masteryScore >= 0.85) ||
    (subjectAvg !== null && subjectAvg >= 0.85 && cleanFirstTryStreakInLesson >= 1) ||
    cleanFirstTryStreakInLesson >= 2;

  const isAlreadyAdvanced =
    currentStep?.difficultyTier === 'extension' ||
    currentStep?.type === 'block_boss_challenge';

  if (highMastery && !isAlreadyAdvanced && (!stats || stats.consecutiveErrors === 0)) {
    let targetIdx = -1;
    for (let i = safeIndex + 2; i < steps.length; i++) {
      const st = steps[i];
      const stId = st.id || `step_${i}`;
      if (completedBlockIds.includes(stId)) continue;
      if (st.difficultyTier === 'extension' || st.type === 'block_boss_challenge') {
        targetIdx = i;
        break;
      }
    }

    if (targetIdx !== -1) {
      const targetStep = steps[targetIdx] as unknown as Record<string, unknown>;
      const pct = Math.round(
        Math.max(85, (effectiveMastery ?? 0.88) * 100)
      );
      fastTrackOffer = {
        targetIndex: targetIdx,
        targetTitle: String(targetStep.title || targetStep.headline || 'Поглиблене завдання'),
        confidencePct: Math.min(99, pct),
        reason:
          cleanFirstTryStreakInLesson >= 2
            ? `${cleanFirstTryStreakInLesson} чисті відповіді поспіль з першої спроби`
            : `Впевнена майстерність (${pct}%)`,
      };
    }
  }

  const hasPrevBlockErrors =
    safeIndex > 0 &&
    (() => {
      const prevStep = steps[safeIndex - 1];
      const prevId = prevStep?.id || `step_${safeIndex - 1}`;
      return (byBlock[prevId]?.consecutiveErrors ?? 0) >= scaffoldThreshold;
    })();

  const recommendedDifficultyTier: 'scaffold' | 'core' | 'extension' =
    (stats && stats.consecutiveErrors >= scaffoldThreshold) || hasPrevBlockErrors
      ? 'scaffold'
      : depthMode === 'support'
      ? cleanFirstTryStreakInLesson >= 3
        ? 'core'
        : 'scaffold'
      : depthMode === 'challenge'
      ? 'extension'
      : (directConcept && directConcept.masteryScore >= 0.85) || cleanFirstTryStreakInLesson >= 2
      ? 'extension'
      : 'core';

  return {
    currentConceptId,
    currentConceptMastery: directConcept ? directConcept.masteryScore : null,
    recommendedDifficultyTier,
    fastTrackOffer,
    scaffoldSupport,
  };
}

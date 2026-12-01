import { StoryBlock } from '../contracts/campaign.contract';
import { StoredConceptMastery } from '../storage/db';
import { normalizeSubjectKey } from './conceptMasteryEngine';

export type ChapterMasteryRecommendation = 'review' | 'confident' | null;

export interface ChapterMasterySummary {
  recommendation: ChapterMasteryRecommendation;
  avgScore: number | null;
  matchedCount: number;
}

export function getChapterMasterySummary(params: {
  chapterId: string;
  subjectId: string;
  pipeline: StoryBlock[];
  conceptMastery: Record<string, StoredConceptMastery>;
}): ChapterMasterySummary {
  const { chapterId, subjectId, pipeline, conceptMastery } = params;
  const normSubj = normalizeSubjectKey(subjectId);

  const explicitConceptIds = new Set<string>();
  for (const step of pipeline || []) {
    if (step?.conceptId) {
      explicitConceptIds.add(String(step.conceptId));
    }
  }

  const matchedScores: number[] = [];
  for (const record of Object.values(conceptMastery)) {
    const recSubj = normalizeSubjectKey(record.subjectId);
    if (normSubj && recSubj && recSubj !== normSubj) continue;

    const matchesExplicit = explicitConceptIds.has(record.conceptId);
    const matchesChapterPrefix =
      record.conceptId === chapterId ||
      record.conceptId.includes(`${chapterId}_`) ||
      record.conceptId.includes(`.${chapterId}`) ||
      record.conceptId.startsWith(`${normSubj}.${chapterId}`);

    if (matchesExplicit || matchesChapterPrefix) {
      matchedScores.push(record.masteryScore);
    }
  }

  if (matchedScores.length === 0) {
    return { recommendation: null, avgScore: null, matchedCount: 0 };
  }

  const avgScore = matchedScores.reduce((acc, v) => acc + v, 0) / matchedScores.length;
  if (avgScore < 0.45) {
    return { recommendation: 'review', avgScore, matchedCount: matchedScores.length };
  }
  if (avgScore >= 0.85) {
    return { recommendation: 'confident', avgScore, matchedCount: matchedScores.length };
  }
  return { recommendation: null, avgScore, matchedCount: matchedScores.length };
}

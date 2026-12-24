import {
  EarnedKeepsakeRecord,
  KEEPSAKE_AUTO_NOTES,
  KEEPSAKE_STAMP_LABELS,
  KeepsakeDefinition,
  KeepsakeStampKind,
  KeepsakeStampRecord,
  SYSTEM_KEEPSAKE_CATALOG,
} from '../contracts/keepsake.contract';
import { StoryBlock } from '../contracts/campaign.contract';
import { computeKeepsakeVisualSeed } from './keepsakeSvgBuilder';

export interface KeepsakeEvaluationInput {
  questId: string;
  questTitle?: string;
  subjectId?: string;
  subjectTitle?: string;
  profileSeed: string;
  lessonSteps: StoryBlock[];
  authoredKeepsakes?: KeepsakeDefinition[];
  byBlock: Record<string, { totalErrors?: number; consecutiveErrors?: number }>;
  deferredBlockIds: string[];
  completedBlockIds: string[];
  unlockedHintIds: string[];
  notesCount: number;
  extraVariantsCount: number;
  personalFact?: string;
  highlightedExcerpt?: string;
  now?: number;
}

export interface KeepsakeEvaluationResult {
  recordsToAward: EarnedKeepsakeRecord[];
  suggestedAutoNotes: string[];
}

function makeStamp(
  kind: KeepsakeStampKind,
  relicId: string,
  now: number,
  seedOffset: number
): KeepsakeStampRecord {
  const angleRaw = ((relicId.length * 7 + kind.length * 13 + seedOffset) % 15) - 7;
  return {
    kind,
    label: KEEPSAKE_STAMP_LABELS[kind],
    earnedAt: now,
    angleDeg: angleRaw === 0 ? -4 : angleRaw,
  };
}

function collectRunStats(input: KeepsakeEvaluationInput) {
  const stepIds = new Set(input.lessonSteps.map((s, i) => s.id || `step_${i}`));
  let totalErrors = 0;
  stepIds.forEach((id) => {
    totalErrors += input.byBlock[id]?.totalErrors || 0;
  });
  const deferredSolvedCount = input.deferredBlockIds.filter(
    (id) => stepIds.has(id) && input.completedBlockIds.includes(id)
  ).length;
  const completedInLesson = input.completedBlockIds.filter((id) => stepIds.has(id)).length;
  const hintsUsedInLesson = input.unlockedHintIds.filter((id) => stepIds.has(id)).length;
  const firstTryClean = completedInLesson > 0 && totalErrors === 0 && hintsUsedInLesson === 0;

  return {
    totalErrors,
    deferredSolvedCount,
    completedInLesson,
    hintsUsedInLesson,
    firstTryClean,
    runSignature: `e${totalErrors}_d${deferredSolvedCount}_c${completedInLesson}_v${input.extraVariantsCount}_n${input.notesCount}`,
  };
}

function buildEarnedRecordFromDef(
  def: KeepsakeDefinition,
  input: KeepsakeEvaluationInput,
  stats: ReturnType<typeof collectRunStats>,
  baseStamps: KeepsakeStampKind[],
  now: number
): EarnedKeepsakeRecord {
  const stampKinds = new Set<KeepsakeStampKind>(baseStamps);
  if (stats.firstTryClean) stampKinds.add('first_try');
  if (stats.totalErrors >= 2 && stats.completedInLesson > 0) stampKinds.add('effort_step_by_step');
  if (stats.deferredSolvedCount >= 1) stampKinds.add('after_pause');
  if (input.extraVariantsCount >= 1) stampKinds.add('exploration');
  if (input.notesCount >= 1) stampKinds.add('own_thought');

  const stamps = Array.from(stampKinds).map((kind, idx) =>
    makeStamp(kind, def.id, now, idx)
  );

  const dateObj = new Date(now);
  const dd = String(dateObj.getDate()).padStart(2, '0');
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const defaultFact =
    input.personalFact ||
    (stats.completedInLesson > 0
      ? `Кроків завершено: ${stats.completedInLesson} · ${dd}.${mm}`
      : `Збережено на маршруті · ${dd}.${mm}`);

  return {
    relicId: def.id,
    title: def.title,
    origin: def.origin,
    subjectId: def.subjectId || input.subjectId,
    subjectTitle: input.subjectTitle,
    chapterId: def.chapterId || input.questId,
    chapterTitle: input.questTitle,
    isKeyHallRelic: def.isKeyHallRelic,
    earnedAt: now,
    updatedAt: now,
    visualSeed: computeKeepsakeVisualSeed(input.profileSeed, def.id, stats.runSignature),
    visualPreset: def.visualPreset,
    storyCaption: def.storyCaption,
    memoryRuleLine: def.memoryRuleLine,
    excerptText: def.excerptText,
    iconEmoji: def.iconEmoji,
    svgAsset: def.svgAsset,
    profileTraitMarks: {
      attemptsCount: stats.completedInLesson + stats.totalErrors,
      deferredResolvedCount: stats.deferredSolvedCount,
      extraVariantsCount: input.extraVariantsCount,
      notesCount: input.notesCount,
    },
    stamps,
    personalFact: defaultFact,
    highlightedExcerpt: input.highlightedExcerpt || def.excerptText,
    sourceQuestId: input.questId,
    sourceLocation: input.questTitle,
  };
}

/**
 * Pure Stage 9 evaluator: awards authored story keepsakes for the quest/subject AND
 * positive, gender-neutral system keepsakes reflecting real study effort & pauses.
 * Safe and quiet when a subject has zero authored keepsakes.
 */
export function evaluateKeepsakesOnQuestEvent(
  input: KeepsakeEvaluationInput
): KeepsakeEvaluationResult {
  const now = input.now ?? Date.now();
  const stats = collectRunStats(input);
  const recordsToAward: EarnedKeepsakeRecord[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (rec: EarnedKeepsakeRecord) => {
    if (seenIds.has(rec.relicId)) return;
    seenIds.add(rec.relicId);
    recordsToAward.push(rec);
  };

  // 1. Authored keepsakes attached to blocks or lesson/subject
  const stepRelics: KeepsakeDefinition[] = [];
  input.lessonSteps.forEach((step) => {
    if (step.keepsake) {
      stepRelics.push(step.keepsake);
    } else if (step.keepsakeId && input.authoredKeepsakes) {
      const found = input.authoredKeepsakes.find((k) => k.id === step.keepsakeId);
      if (found) stepRelics.push(found);
    }
  });

  const matchingChapterRelics = (input.authoredKeepsakes || []).filter(
    (k) => !k.chapterId || k.chapterId === input.questId
  );

  [...stepRelics, ...matchingChapterRelics].forEach((def) => {
    pushUnique(buildEarnedRecordFromDef(def, input, stats, [], now));
  });

  // 2. Positive gender-neutral system keepsakes from real learning events
  const subjectSuffix = input.subjectId ? `_${input.subjectId.replace(/[^a-z0-9_-]/gi, '')}` : '';

  if (stats.totalErrors >= 3 && stats.completedInLesson > 0) {
    const def = SYSTEM_KEEPSAKE_CATALOG.perseverance_after_errors;
    const scopedDef: KeepsakeDefinition = {
      ...def,
      id: `${def.id}${subjectSuffix}`,
      subjectId: input.subjectId,
      chapterId: input.questId,
      storyCaption: `У темі «${input.questTitle || 'Урок'}» вдалося пройти ${stats.completedInLesson} етапів і довести рішення до кінця.`,
    };
    pushUnique(buildEarnedRecordFromDef(scopedDef, input, stats, ['effort_step_by_step'], now));
  }

  if (stats.deferredSolvedCount >= 1) {
    const def = SYSTEM_KEEPSAKE_CATALOG.resume_after_pause;
    const scopedDef: KeepsakeDefinition = {
      ...def,
      id: `${def.id}${subjectSuffix}`,
      subjectId: input.subjectId,
      chapterId: input.questId,
    };
    pushUnique(buildEarnedRecordFromDef(scopedDef, input, stats, ['after_pause'], now));
  }

  if (input.extraVariantsCount >= 2) {
    const def = SYSTEM_KEEPSAKE_CATALOG.extra_explorations;
    const scopedDef: KeepsakeDefinition = {
      ...def,
      id: `${def.id}${subjectSuffix}`,
      subjectId: input.subjectId,
      chapterId: input.questId,
    };
    pushUnique(buildEarnedRecordFromDef(scopedDef, input, stats, ['exploration'], now));
  }

  if (input.notesCount >= 2 && stats.completedInLesson > 0) {
    const def = SYSTEM_KEEPSAKE_CATALOG.own_reflection_streak;
    const scopedDef: KeepsakeDefinition = {
      ...def,
      id: `${def.id}${subjectSuffix}`,
      subjectId: input.subjectId,
      chapterId: input.questId,
    };
    pushUnique(buildEarnedRecordFromDef(scopedDef, input, stats, ['own_thought'], now));
  }

  const contextNote = input.questTitle
    ? `Цікава знахідка з теми «${input.questTitle}»!`
    : KEEPSAKE_AUTO_NOTES[1];

  return {
    recordsToAward,
    suggestedAutoNotes: [
      KEEPSAKE_AUTO_NOTES[0],
      contextNote,
      KEEPSAKE_AUTO_NOTES[2],
      KEEPSAKE_AUTO_NOTES[3],
    ],
  };
}

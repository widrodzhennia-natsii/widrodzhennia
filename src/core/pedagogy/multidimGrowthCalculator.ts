import type { StudentProfile } from '../contracts/profile.contract';
import type { SolutionLogEntry } from '../contracts/solutionLog.contract';
import type { StoredConceptMastery, StoredStudentNote } from '../storage/db';
import { normalizeGradeId } from '../../services/content/contentPathRouter';
import {
  canonicalizeSubjectKey,
  extractGradeIdFromSubjectRef,
} from './subjectIdentity';

export type GrowthDimensionId =
  | 'subject_knowledge'
  | 'life_literacy'
  | 'accuracy_logic'
  | 'resilience_strategy'
  | 'autonomy_thoughts';

export type GrowthScopeId = 'byTopic' | 'bySubject' | 'byGrade';

export interface GrowthDimensionMetric {
  id: GrowthDimensionId;
  title: string;
  icon: string;
  scorePct: number;
  countLabel: string;
  subtitle: string;
}

export interface ScopeSummaryReport {
  scopeId: GrowthScopeId;
  scopeLabel: string;
  title: string;
  solvedCount: number;
  firstTryCount: number;
  correctedAfterErrorCount: number;
  notesCount: number;
  lifeSkillCount: number;
  generatedVariantsCount: number;
  masteredConceptsCount: number;
  strengths: string[];
  reviewFocus: string[];
  summaryLine: string;
  dimensions: GrowthDimensionMetric[];
}

export interface MultidimGrowthReport {
  byTopic: ScopeSummaryReport;
  bySubject: ScopeSummaryReport;
  byGrade: ScopeSummaryReport;
}

export interface MultidimGrowthInput {
  profile?: Partial<StudentProfile> | null;
  conceptMastery?: Record<string, StoredConceptMastery> | null;
  solutionEntries?: SolutionLogEntry[] | null;
  notes?: StoredStudentNote[] | null;
  subjectId?: string;
  subjectCategory?: string;
  subjectTitle?: string;
  gradeId?: string;
  questId?: string;
  questTitle?: string;
  gradeLabel?: string;
  subjectQuestIds?: string[];
  subjectConceptIds?: string[];
  careSummary?: {
    completedPausesCount?: number;
    arenaSeriesCompleted?: number;
  };
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function isBareCanonicalSubject(rawId?: string): boolean {
  const cleaned = String(rawId || '').trim().toLowerCase();
  if (!cleaned) return false;
  return cleaned === canonicalizeSubjectKey(cleaned);
}

function countProgressForQuests(
  profile: Partial<StudentProfile> | null | undefined,
  allowedQuestIds: Set<string> | null
): { completedCount: number; deferredResolvedCount: number } {
  const map = profile?.questProgressMap;
  if (!map || typeof map !== 'object') {
    return { completedCount: 0, deferredResolvedCount: 0 };
  }
  const completedKeys = new Set<string>();
  let deferredResolvedCount = 0;

  for (const [questId, rec] of Object.entries(map)) {
    if (!rec) continue;
    if (allowedQuestIds && !allowedQuestIds.has(questId)) continue;
    const completedList = Array.isArray(rec.completedBlockIds) ? rec.completedBlockIds : [];
    const doneSet = new Set(completedList);
    for (const blockId of completedList) {
      completedKeys.add(`${questId}::${blockId}`);
    }
    if (Array.isArray(rec.deferredBlockIds)) {
      for (const defId of rec.deferredBlockIds) {
        if (doneSet.has(defId)) deferredResolvedCount += 1;
      }
    }
  }

  return { completedCount: completedKeys.size, deferredResolvedCount };
}

interface SubjectFilterContext {
  rawSubjectId: string;
  targetSubjectKey: string;
  rawIsSpecific: boolean;
  targetGradeId?: string;
  questIdSet: Set<string> | null;
  conceptIdSet: Set<string> | null;
}

function buildSubjectFilterContext(input: MultidimGrowthInput): SubjectFilterContext {
  const rawSubjectId = String(input.subjectId || '').trim();
  const categorySource = String(input.subjectCategory || rawSubjectId).trim();
  const targetSubjectKey = categorySource ? canonicalizeSubjectKey(categorySource) : '';
  const targetGradeId = input.gradeId
    ? normalizeGradeId(input.gradeId)
    : extractGradeIdFromSubjectRef(rawSubjectId);
  const questIdSet =
    Array.isArray(input.subjectQuestIds) ? new Set(input.subjectQuestIds.filter(Boolean)) : null;
  const conceptIdSet =
    Array.isArray(input.subjectConceptIds)
      ? new Set(input.subjectConceptIds.filter(Boolean))
      : null;

  return {
    rawSubjectId,
    targetSubjectKey,
    rawIsSpecific: Boolean(rawSubjectId) && !isBareCanonicalSubject(rawSubjectId),
    targetGradeId,
    questIdSet,
    conceptIdSet,
  };
}

function matchesEntryForSubject(entry: SolutionLogEntry, ctx: SubjectFilterContext): boolean {
  const entryGradeId = extractGradeIdFromSubjectRef(entry.subjectId, entry.gradeId);
  if (ctx.targetGradeId && entryGradeId && entryGradeId !== ctx.targetGradeId) {
    return false;
  }

  const candSubj = String(entry.subjectId || '').trim();
  const candIsSpecific = Boolean(candSubj) && !isBareCanonicalSubject(candSubj);

  // Two distinct specific books/languages/volumes (e.g. "grade_5_english" vs "grade_5_german",
  // or built-in "grade_5_art" vs imported "vol_art_2", or two custom books) must NEVER collide
  if (
    ctx.rawIsSpecific &&
    candIsSpecific &&
    candSubj.toLowerCase() !== ctx.rawSubjectId.toLowerCase()
  ) {
    return false;
  }

  // Subject key check
  if (ctx.targetSubjectKey && ctx.targetSubjectKey !== 'general') {
    if (!candSubj) {
      return Boolean(ctx.questIdSet && entry.questId && ctx.questIdSet.has(entry.questId));
    }
    if (canonicalizeSubjectKey(candSubj) !== ctx.targetSubjectKey) {
      return false;
    }
  } else if (ctx.rawSubjectId) {
    // Unknown/general/empty target subject: only match exact subjectId or exact quest membership
    const exactMatch = candSubj.toLowerCase() === ctx.rawSubjectId.toLowerCase();
    const questMatch = Boolean(ctx.questIdSet && entry.questId && ctx.questIdSet.has(entry.questId));
    if (!exactMatch && !questMatch) return false;
  }

  // When we know the active book's chapter IDs, block entries belonging to other books with the same category
  if (ctx.questIdSet) {
    const inBookChapters = Boolean(entry.questId && ctx.questIdSet.has(entry.questId));
    const exactBookId =
      Boolean(ctx.rawSubjectId) &&
      candSubj.toLowerCase() === ctx.rawSubjectId.toLowerCase();
    if (inBookChapters) return true;
    // Allow non-chapter entries (diagnostic / microfeed) ONLY when tagged with this exact book ID
    const isAuxiliaryEntry =
      !entry.questId ||
      entry.questId.startsWith('diagnostic') ||
      entry.questId.startsWith('microfeed');
    return exactBookId && isAuxiliaryEntry;
  }

  return true;
}

function matchesNoteForSubject(note: StoredStudentNote, ctx: SubjectFilterContext): boolean {
  const noteSubj = String(note.contextRef?.subjectId || '').trim();
  const noteLessonId = note.contextRef?.lessonId;
  const candIsSpecific = Boolean(noteSubj) && !isBareCanonicalSubject(noteSubj);

  if (
    ctx.rawIsSpecific &&
    candIsSpecific &&
    noteSubj.toLowerCase() !== ctx.rawSubjectId.toLowerCase()
  ) {
    return false;
  }

  if (ctx.targetSubjectKey && ctx.targetSubjectKey !== 'general') {
    if (!noteSubj) {
      return Boolean(ctx.questIdSet && noteLessonId && ctx.questIdSet.has(noteLessonId));
    }
    if (canonicalizeSubjectKey(noteSubj) !== ctx.targetSubjectKey) {
      return false;
    }
  } else if (ctx.rawSubjectId) {
    const exactMatch = noteSubj.toLowerCase() === ctx.rawSubjectId.toLowerCase();
    const questMatch = Boolean(ctx.questIdSet && noteLessonId && ctx.questIdSet.has(noteLessonId));
    if (!exactMatch && !questMatch) return false;
  }

  if (ctx.questIdSet && noteLessonId) {
    return (
      ctx.questIdSet.has(noteLessonId) ||
      (Boolean(ctx.rawSubjectId) && noteSubj.toLowerCase() === ctx.rawSubjectId.toLowerCase())
    );
  }

  return true;
}

function matchesConceptForSubject(
  concept: StoredConceptMastery,
  ctx: SubjectFilterContext,
  hasSubjectActivity: boolean
): boolean {
  if (ctx.targetGradeId && concept.gradeId) {
    if (normalizeGradeId(concept.gradeId) !== ctx.targetGradeId) {
      return false;
    }
  }

  if (!ctx.targetSubjectKey || ctx.targetSubjectKey === 'general') {
    return Boolean(ctx.conceptIdSet?.has(concept.conceptId));
  }

  if (canonicalizeSubjectKey(concept.subjectId) !== ctx.targetSubjectKey) {
    return false;
  }

  // Multi-book isolation: conceptMastery stores canonical subjectId (without book/volume ID),
  // so when viewing a specific book (questIdSet !== null), never leak concepts from another book
  // of the same category when this book has zero solved tasks and no matching chapter/concept IDs.
  if (ctx.questIdSet) {
    if (ctx.conceptIdSet?.has(concept.conceptId)) return true;
    for (const qId of ctx.questIdSet) {
      if (concept.conceptId.includes(qId)) return true;
    }
    if (!hasSubjectActivity) return false;
    // If conceptId is scoped to a specific chapter (`chapterId::blockId`) that is not ours, skip it
    if (concept.conceptId.includes('::')) return false;
  }

  return true;
}

function buildScopeReport(params: {
  scopeId: GrowthScopeId;
  scopeLabel: string;
  title: string;
  entries: SolutionLogEntry[];
  concepts: StoredConceptMastery[];
  notes: StoredStudentNote[];
  profile?: Partial<StudentProfile> | null;
  scopedCompletedCount?: number;
  scopedDeferredResolvedCount?: number;
  includeGlobalProfileBoost: boolean;
  careSummary?: {
    completedPausesCount?: number;
    arenaSeriesCompleted?: number;
  };
}): ScopeSummaryReport {
  const {
    scopeId,
    scopeLabel,
    title,
    entries,
    concepts,
    notes,
    profile,
    scopedCompletedCount = 0,
    scopedDeferredResolvedCount = 0,
    includeGlobalProfileBoost,
    careSummary,
  } = params;

  const traits = (profile?.traits && typeof profile.traits === 'object' ? profile.traits : {}) as Record<
    string,
    number
  >;
  const safeNum = (val: unknown, fallback = 0): number => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  };

  const completedTasksFallback = includeGlobalProfileBoost
    ? Array.isArray(profile?.completedTaskIds)
      ? profile!.completedTaskIds!.length
      : 0
    : scopedCompletedCount;
  const solvedCount = Math.max(entries.length, completedTasksFallback);
  const firstTryCount = entries.filter((e) => Boolean(e.firstTry)).length;
  const correctedAfterErrorCount = entries.filter((e) => !e.firstTry).length;
  const generatedVariantsCount = entries.filter(
    (e) => e.sourceKind === 'generated_variant'
  ).length;

  const arenaRoundsCount = entries.filter((e) => e.sourceKind === 'arena_round').length;
  const completedPausesCount = includeGlobalProfileBoost
    ? Math.max(0, safeNum(careSummary?.completedPausesCount))
    : 0;
  const arenaSeriesCount = includeGlobalProfileBoost
    ? Math.max(0, safeNum(careSummary?.arenaSeriesCompleted))
    : 0;

  const lifeSkillEntries = entries.filter((e) =>
    Boolean(
      e.sourceKind === 'arena_round' ||
        e.reflectionSummary?.thinkPrompt?.linkedLifeSkill ||
        e.reflectionSummary?.needVsWantComparison ||
        e.reflectionSummary?.summaryTable ||
        e.practicalOutcome ||
        (e.practicalTotals && Object.keys(e.practicalTotals).length > 0)
    )
  );
  const lifeSkillCount = lifeSkillEntries.length;
  const notesCount = notes.length;

  const masteredConcepts = concepts.filter((c) => safeNum(c.masteryScore) >= 0.7);
  const reviewConcepts = concepts
    .filter((c) => safeNum(c.attemptsCount) > 0 && safeNum(c.masteryScore) < 0.65)
    .sort((a, b) => safeNum(a.masteryScore) - safeNum(b.masteryScore));

  // Trait boosts above default 10 (only applied to the global grade overview, never leaked per-subject)
  const analyticsBoost = includeGlobalProfileBoost
    ? Math.max(0, safeNum(traits.analytics, 10) - 10)
    : 0;
  const criticalBoost = includeGlobalProfileBoost
    ? Math.max(0, safeNum(traits.criticalThinking, 10) - 10)
    : 0;
  const resilienceBoost = includeGlobalProfileBoost
    ? Math.max(0, safeNum(traits.resilience, 10) - 10)
    : 0;
  const curiosityBoost = includeGlobalProfileBoost
    ? Math.max(0, safeNum(traits.curiosity, 10) - 10)
    : 0;
  const deferredResolvedCount = includeGlobalProfileBoost
    ? countProgressForQuests(profile, null).deferredResolvedCount
    : scopedDeferredResolvedCount;

  const conceptFirstTrySum = concepts.reduce((acc, c) => acc + safeNum(c.firstTrySuccessCount), 0);
  const conceptAttemptsSum = concepts.reduce((acc, c) => acc + safeNum(c.attemptsCount), 0);
  const masteryAvg =
    concepts.length > 0
      ? concepts.reduce((acc, c) => acc + safeNum(c.masteryScore), 0) / concepts.length
      : 0;

  // 1. Знання предмета
  const knowledgeScore =
    solvedCount === 0 && concepts.length === 0
      ? 0
      : clampPct(
          masteryAvg * 60 +
            Math.min(40, solvedCount * 6 + masteredConcepts.length * 8)
        );

  // 2. Життєва / фінансова грамотність
  const lifeScore =
    lifeSkillCount === 0 && notesCount === 0
      ? 0
      : clampPct(Math.min(100, lifeSkillCount * 24 + Math.min(20, notesCount * 5)));

  // 3. Точність і логіка
  const cleanDenominator = Math.max(entries.length, conceptAttemptsSum);
  const cleanNumerator = Math.max(firstTryCount, conceptFirstTrySum);
  const accuracyRatio = cleanDenominator > 0 ? cleanNumerator / cleanDenominator : 0;
  const accuracyScore =
    cleanDenominator === 0 && analyticsBoost === 0 && criticalBoost === 0
      ? 0
      : clampPct(accuracyRatio * 80 + Math.min(20, (analyticsBoost + criticalBoost) * 0.6));

  // 4. Витримка й стратегія
  const hintsUsedTotal =
    entries.filter((e) => safeNum(e.hintLevelUsed) > 0).length +
    concepts.reduce((acc, c) => acc + safeNum(c.hintsUsedCount), 0);
  const resilienceScore =
    correctedAfterErrorCount === 0 &&
    deferredResolvedCount === 0 &&
    resilienceBoost === 0 &&
    solvedCount === 0 &&
    arenaRoundsCount === 0 &&
    completedPausesCount === 0 &&
    arenaSeriesCount === 0
      ? 0
      : clampPct(
          Math.min(
            100,
            correctedAfterErrorCount * 16 +
              deferredResolvedCount * 22 +
              Math.min(20, hintsUsedTotal * 6) +
              Math.min(35, resilienceBoost * 0.8) +
              Math.min(20, solvedCount * 3) +
              Math.min(18, arenaRoundsCount * 4 + arenaSeriesCount * 6) +
              Math.min(14, completedPausesCount * 2)
          )
        );

  // 5. Самостійність і думки
  const autonomyScore =
    generatedVariantsCount === 0 && notesCount === 0 && curiosityBoost === 0
      ? 0
      : clampPct(
          Math.min(
            100,
            generatedVariantsCount * 22 +
              notesCount * 18 +
              Math.min(30, curiosityBoost * 0.8)
          )
        );

  const dimensions: GrowthDimensionMetric[] = [
    {
      id: 'subject_knowledge',
      title: 'Знання предмета',
      icon: '📘',
      scorePct: knowledgeScore,
      countLabel:
        masteredConcepts.length > 0
          ? `${masteredConcepts.length} засвоєних понять · ${solvedCount} вправ`
          : `${solvedCount} виконаних вправ`,
      subtitle: 'Основні теми, теорія та поглиблені кроки',
    },
    {
      id: 'life_literacy',
      title: 'Життєва й фінансова грамотність',
      icon: '🌍',
      scorePct: lifeScore,
      countLabel: `${lifeSkillCount} життєвих кейсів`,
      subtitle: 'Задачі з практичним висновком і містком у побут',
    },
    {
      id: 'accuracy_logic',
      title: 'Точність і логіка',
      icon: '🎯',
      scorePct: accuracyScore,
      countLabel:
        entries.length > 0
          ? `${firstTryCount} з ${entries.length} з першої спроби`
          : `${cleanNumerator} чистих розв’язків`,
      subtitle: 'Уважні відповіді без вгадування з першої спроби',
    },
    {
      id: 'resilience_strategy',
      title: 'Витримка й стратегія',
      icon: '🛡️',
      scorePct: resilienceScore,
      countLabel:
        completedPausesCount > 0 || arenaRoundsCount > 0
          ? `${correctedAfterErrorCount} виправлено · ${arenaRoundsCount} Арени · ${completedPausesCount} пауз`
          : deferredResolvedCount > 0
          ? `${correctedAfterErrorCount} виправлено · ${deferredResolvedCount} повернень`
          : `${correctedAfterErrorCount} доведено після помилок`,
      subtitle: 'Робота з підказкою, паузами турботи й раундами Арени',
    },
    {
      id: 'autonomy_thoughts',
      title: 'Самостійність і думки',
      icon: '✍️',
      scorePct: autonomyScore,
      countLabel: `${notesCount} нотаток · ${generatedVariantsCount} нових варіантів`,
      subtitle: 'Власні висновки в записнику та додаткові варіанти',
    },
  ];

  // Calm, supportive highlights (never a "board of shame")
  const strengths: string[] = [];
  if (firstTryCount > 0) {
    strengths.push(`Точність із першої спроби: ${firstTryCount} впр.`);
  }
  if (masteredConcepts.length > 0) {
    const topNames = masteredConcepts
      .slice(0, 2)
      .map((c) => c.conceptLabel)
      .filter(Boolean);
    if (topNames.length > 0) {
      strengths.push(`Упевнено дається: ${topNames.join(', ')}`);
    }
  }
  if (lifeSkillCount > 0) {
    strengths.push(`Практичні життєві висновки: ${lifeSkillCount}`);
  }
  if (notesCount > 0) {
    strengths.push(`Власних думок і нотаток: ${notesCount}`);
  }
  if (correctedAfterErrorCount > 0) {
    strengths.push(`Доведено до розв’язку після уточнень: ${correctedAfterErrorCount}`);
  }
  if (strengths.length === 0) {
    strengths.push('Попереду перші кроки — тут з’являтимуться ваші сильні сторони.');
  }

  const reviewFocus: string[] = [];
  if (reviewConcepts.length > 0) {
    reviewFocus.push(
      `Спокійно переглянути: ${reviewConcepts
        .slice(0, 2)
        .map((c) => c.conceptLabel)
        .join(', ')}`
    );
  }
  const errorEntries = entries.filter((e) => !e.firstTry).slice(0, 2);
  if (reviewFocus.length === 0 && errorEntries.length > 0) {
    reviewFocus.push(
      `Ще раз поглянути на: ${errorEntries
        .map((e) => e.promptText.slice(0, 42) + (e.promptText.length > 42 ? '…' : ''))
        .join(' · ')}`
    );
  }
  if (notesCount === 0 && solvedCount > 0) {
    reviewFocus.push('Зафіксувати 1 короткий висновок власними словами у записнику.');
  }
  if (reviewFocus.length === 0) {
    reviewFocus.push(
      solvedCount > 0
        ? 'Усі поточні вправи цього зрізу йдуть рівно й упевнено.'
        : 'Оберіть тему або короткий скринінг у зручному темпі.'
    );
  }

  const summaryLine =
    solvedCount > 0
      ? `Реально виконано ${solvedCount} вправ · з першої спроби ${firstTryCount} · нотаток ${notesCount}.`
      : 'У цьому зрізі ще немає виконаних вправ — можна почати з «Легкого старту».';

  return {
    scopeId,
    scopeLabel,
    title,
    solvedCount,
    firstTryCount,
    correctedAfterErrorCount,
    notesCount,
    lifeSkillCount,
    generatedVariantsCount,
    masteredConceptsCount: masteredConcepts.length,
    strengths: strengths.slice(0, 3),
    reviewFocus: reviewFocus.slice(0, 2),
    summaryLine,
    dimensions,
  };
}

export function calculateMultidimGrowth(input: MultidimGrowthInput): MultidimGrowthReport {
  const entries = Array.isArray(input.solutionEntries) ? input.solutionEntries : [];
  const masteryMap =
    input.conceptMastery && typeof input.conceptMastery === 'object' ? input.conceptMastery : {};
  const allConcepts = Object.values(masteryMap);
  const allNotes = Array.isArray(input.notes) ? input.notes : [];

  const subjectCtx = buildSubjectFilterContext(input);

  // 1. By Subject (strictly scoped to this subject/book/grade — never leaks global completedTaskIds or sibling books)
  const subjectEntries = entries.filter((e) => matchesEntryForSubject(e, subjectCtx));
  const subjectNotes = allNotes.filter((n) => matchesNoteForSubject(n, subjectCtx));
  const subjectProgress = subjectCtx.questIdSet
    ? countProgressForQuests(input.profile, subjectCtx.questIdSet)
    : { completedCount: 0, deferredResolvedCount: 0 };
  const hasSubjectActivity =
    subjectEntries.length > 0 || subjectProgress.completedCount > 0;
  const subjectConcepts = allConcepts.filter((c) =>
    matchesConceptForSubject(c, subjectCtx, hasSubjectActivity)
  );

  const bySubject = buildScopeReport({
    scopeId: 'bySubject',
    scopeLabel: 'За предметом',
    title: input.subjectTitle || 'Обраний предмет',
    entries: subjectEntries,
    concepts: subjectConcepts,
    notes: subjectNotes,
    profile: input.profile,
    scopedCompletedCount: subjectProgress.completedCount,
    scopedDeferredResolvedCount: subjectProgress.deferredResolvedCount,
    includeGlobalProfileBoost: false,
  });

  // 2. By Topic (strictly scoped to active/latest quest inside this subject)
  const activeTopicQuestId = input.questId || subjectEntries[0]?.questId;
  const topicEntries = activeTopicQuestId
    ? subjectEntries.filter((e) => e.questId === activeTopicQuestId)
    : [];
  const topicNotes = activeTopicQuestId
    ? subjectNotes.filter((n) => n.contextRef?.lessonId === activeTopicQuestId)
    : [];
  const topicProgress = activeTopicQuestId
    ? countProgressForQuests(input.profile, new Set([activeTopicQuestId]))
    : { completedCount: 0, deferredResolvedCount: 0 };
  const topicConcepts = activeTopicQuestId
    ? subjectConcepts.filter((c) => c.conceptId.includes(activeTopicQuestId))
    : [];

  const byTopic = buildScopeReport({
    scopeId: 'byTopic',
    scopeLabel: 'За темою',
    title:
      input.questTitle ||
      (activeTopicQuestId ? 'Поточна чи остання тема' : 'Остання тема'),
    entries: topicEntries,
    concepts: topicConcepts.slice(0, 10),
    notes: topicNotes,
    profile: input.profile,
    scopedCompletedCount: topicProgress.completedCount,
    scopedDeferredResolvedCount: topicProgress.deferredResolvedCount,
    includeGlobalProfileBoost: false,
  });

  // 3. By Grade (whole student growth snapshot for the selected grade)
  const gradeTitle =
    input.gradeLabel ||
    (input.profile?.currentGrade ? `${input.profile.currentGrade} клас · загальний зріз` : 'Загальний зріз класу');

  const gradeEntries = subjectCtx.targetGradeId
    ? entries.filter((e) => {
        const entryGrade = extractGradeIdFromSubjectRef(e.subjectId, e.gradeId);
        return !entryGrade || entryGrade === subjectCtx.targetGradeId;
      })
    : entries;

  const gradeConcepts = subjectCtx.targetGradeId
    ? allConcepts.filter((c) => !c.gradeId || normalizeGradeId(c.gradeId) === subjectCtx.targetGradeId)
    : allConcepts;

  const profileGradeId = input.profile?.currentGrade
    ? normalizeGradeId(input.profile.currentGrade)
    : undefined;
  const includeGlobalForGrade =
    !subjectCtx.targetGradeId || !profileGradeId || profileGradeId === subjectCtx.targetGradeId;

  const byGrade = buildScopeReport({
    scopeId: 'byGrade',
    scopeLabel: 'Загальний зріз класу',
    title: gradeTitle,
    entries: gradeEntries,
    concepts: gradeConcepts,
    notes: allNotes,
    profile: input.profile,
    includeGlobalProfileBoost: includeGlobalForGrade,
    careSummary: input.careSummary,
  });

  return { byTopic, bySubject, byGrade };
}

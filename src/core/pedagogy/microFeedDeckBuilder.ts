import type { BlockRoleTag } from '../contracts/campaign.contract';
import {
  CustomMicroSlide,
  MicroCardPack,
  MicroFeedCategoryId,
  MicroFeedDeckOptions,
  MicroFrame,
  MicroFrameInteraction,
  StoredMicroFeedProgress,
} from '../contracts/microFeed.contract';
import { StoredConceptMastery, StoredMisconceptionRecord, StoredSrsCard } from '../storage/db';
import { computeRetrievability, normalizeLegacySrsCard } from './fsrsScheduler';
import { extractMicroFramesFromChapter } from './microFeedExtractor';
import { inferMicroFrameCategory } from './microFeedPresets';
import { microPackItemToFrame } from '../ingestion/microPackParser';
import { getInterdisciplinarySeedsForGrade } from './microFeedSeedPool';
import { ContentLoaderService } from '../../services/contentLoaderService';
import {
  resolveDisplayChapterTitle,
  resolveDisplayGradeLabel,
  resolveDisplayHeadline,
  resolveDisplaySubjectTitle,
  sanitizeMicroFrameDisplayLabels,
} from './microFeedDisplayLabels';
import {
  canonicalizeSubjectKey,
  matchesSubjectAndGradeFilter,
} from './subjectIdentity';

const CHAPTER_EXTRACT_CACHE = new Map<string, MicroFrame[]>();
const MAX_EXTRACT_CACHE_ENTRIES = 160;

export interface DeckBuilderDependencies {
  loadGradeContent: (gradeId: string) => Promise<void>;
  getGrades: () => ReturnType<typeof ContentLoaderService.getGrades>;
  getPipelineForChapter: (
    chapterId: string,
    subjectId?: string
  ) => ReturnType<typeof ContentLoaderService.getPipelineForChapter>;
  getSrsCards: () => Promise<StoredSrsCard[]>;
  getConceptMastery: () => Promise<StoredConceptMastery[]>;
  getMisconceptions: () => Promise<StoredMisconceptionRecord[]>;
  getMicroProgress: () => Promise<StoredMicroFeedProgress[]>;
  getMicroCardPacks: () => Promise<MicroCardPack[]>;
  getCompletedQuestIds: () => string[];
}

function getDefaultDeps(): DeckBuilderDependencies {
  return {
    loadGradeContent: (g) => ContentLoaderService.loadGradeContent(g),
    getGrades: () => ContentLoaderService.getGrades(),
    getPipelineForChapter: (cId, sId) => ContentLoaderService.getPipelineForChapter(cId, sId),
    getSrsCards: async () => {
      const { db } = await import('../storage/db');
      return db.getAllSrsCards();
    },
    getConceptMastery: async () => {
      const { db } = await import('../storage/db');
      return db.getAllConceptMastery();
    },
    getMisconceptions: async () => {
      const { db } = await import('../storage/db');
      return db.getAllMisconceptionLogs();
    },
    getMicroProgress: async () => {
      const { db } = await import('../storage/db');
      return db.getAllMicroFeedProgress();
    },
    getMicroCardPacks: async () => {
      const { db } = await import('../storage/db');
      return db.getAllMicroCardPacks();
    },
    getCompletedQuestIds: () => [],
  };
}

function formatGradeTitle(gradeId: string): string {
  return resolveDisplayGradeLabel(gradeId);
}

export function customSlideToMicroFrame(slide: CustomMicroSlide, idx: number): MicroFrame {
  let interaction: MicroFrameInteraction;
  if (
    slide.miniCheck?.question &&
    Array.isArray(slide.miniCheck.options) &&
    slide.miniCheck.options.length >= 2
  ) {
    interaction = {
      kind: 'quick_check',
      question: slide.miniCheck.question,
      options: slide.miniCheck.options,
      correctIndex: slide.miniCheck.correctIndex ?? 0,
      explanation: slide.miniCheck.explanation || slide.explanation || slide.associativeHook,
    };
  } else if (slide.miniCheck?.question && slide.miniCheck.expectedAnswer) {
    interaction = {
      kind: 'micro_cloze_input',
      prompt: slide.miniCheck.question,
      templateText: slide.miniCheck.question,
      expectedAnswer: slide.miniCheck.expectedAnswer,
      chips: [slide.miniCheck.expectedAnswer],
      explanation: slide.miniCheck.explanation || slide.explanation || slide.associativeHook,
    };
  } else {
    interaction = {
      kind: 'self_recall',
      prompt: `Ключовий образ слайда «${slide.title}»:`,
      revealText: slide.explanation || slide.associativeHook,
      actionLabel: 'Зрозумів, закріпити',
    };
  }

  return sanitizeMicroFrameDisplayLabels({
    id: `custom::${slide.id}`,
    kind: 'associative_anchor',
    origin: 'manual_yaml_anchor',
    gradeId: slide.gradeId,
    gradeLabel: resolveDisplayGradeLabel(slide.gradeId, slide.gradeLabel),
    subjectId: slide.subjectId || `${slide.gradeId}_custom`,
    subjectTitle: resolveDisplaySubjectTitle(slide.subjectId, slide.subjectTitle, undefined),
    chapterId: slide.chapterId || `custom_ch_${slide.id}`,
    chapterIndex: idx,
    chapterTitle: resolveDisplayChapterTitle(slide.chapterId, slide.chapterTitle, slide.title),
    estimatedSec: slide.estimatedSec || 25,
    headline: resolveDisplayHeadline(slide.title, 'Власний слайд'),
    associativeHook: slide.associativeHook,
    bodyText: slide.explanation,
    formulaText: slide.formulaText,
    illustrationKind: slide.illustrationKind,
    blockRoleTag: slide.miniCheck ? 'practice_task' : 'theory',
    category: slide.category || 'custom_topic',
    packId: slide.packId,
    interaction,
  });
}

function buildSrsAndMisconceptionFrames(
  srsCards: StoredSrsCard[],
  misconceptions: StoredMisconceptionRecord[],
  gradeId: string,
  gradeLabel: string,
  nowMs: number,
  subjectNameByKey?: Map<string, string>,
  filterOpts?: {
    subjectIdFilter?: string;
    targetGradeIds?: string[];
    subjectCategoryFilter?: string[];
    chapterIdFilter?: string;
    chapterConceptIds?: Set<string>;
  }
): MicroFrame[] {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const frames: MicroFrame[] = [];
  const safeGradeLabel = resolveDisplayGradeLabel(gradeId, gradeLabel);
  const matchesTopicFilter = (record: {
    subjectId?: string;
    gradeId?: string;
    conceptId?: string;
    termId?: string;
  }) => {
    if (
      !matchesSubjectAndGradeFilter({
        candidateSubjectId: record.subjectId,
        candidateGradeId: record.gradeId,
        subjectIdFilter: filterOpts?.subjectIdFilter,
        targetGradeIds: filterOpts?.targetGradeIds,
        subjectCategoryFilter: filterOpts?.subjectCategoryFilter,
      })
    ) {
      return false;
    }
    if (filterOpts?.chapterIdFilter) {
      const ch = filterOpts.chapterIdFilter;
      const termMatch = Boolean(record.termId && record.termId.includes(ch));
      const conceptMatch = Boolean(
        record.conceptId &&
          (record.conceptId.includes(ch) || filterOpts.chapterConceptIds?.has(record.conceptId))
      );
      if (!termMatch && !conceptMatch) {
        return false;
      }
    }
    return true;
  };

  misconceptions
    .filter((m) => !m.resolved && matchesTopicFilter(m))
    .slice(0, 4)
    .forEach((m) => {
      const canonKey = canonicalizeSubjectKey(m.subjectId);
      const knownSubj =
        subjectNameByKey?.get(m.subjectId) ||
        subjectNameByKey?.get(canonKey) ||
        subjectNameByKey?.get(m.subjectId.toLowerCase());
      const resolvedSubjectTitle = resolveDisplaySubjectTitle(m.subjectId, undefined, knownSubj);
      const resolvedChapterTitle = resolveDisplayChapterTitle(
        m.conceptId || m.id,
        m.title,
        'Робота над помилкою'
      );
      const resolvedHeadlineTitle = resolveDisplayHeadline(m.title, '');
      frames.push(
        sanitizeMicroFrameDisplayLabels(
          {
            id: `repair::${m.id}`,
            kind: 'associative_anchor',
            origin: 'misconception_repair',
            gradeId,
            gradeLabel: safeGradeLabel,
            subjectId: m.subjectId,
            subjectTitle: resolvedSubjectTitle,
            chapterId: m.conceptId || m.id,
            chapterIndex: 0,
            chapterTitle: resolvedChapterTitle,
            conceptId: m.conceptId,
            estimatedSec: 20,
            headline: resolvedHeadlineTitle
              ? `Точкове підсилення: ${resolvedHeadlineTitle}`
              : 'Точкове підсилення',
            associativeHook: m.explanation,
            bodyText: m.sampleWrongAnswer
              ? `Увага на пастку («${m.sampleWrongAnswer}»). ${m.explanation}`
              : m.explanation,
            interaction: {
              kind: 'self_recall',
              prompt: 'Перевір, чи вже впевнено уникаєш цієї помилки:',
              revealText: m.explanation,
              actionLabel: 'Так, зрозумів правило',
            },
          },
          knownSubj
        )
      );
    });

  const sortedSrs = srsCards
    .filter((card) => matchesTopicFilter(card))
    .sort((a, b) => {
      const normA = normalizeLegacySrsCard(a);
      const normB = normalizeLegacySrsCard(b);
      const rA = computeRetrievability(
        Math.max(0, (nowMs - normA.lastReviewedAt) / DAY_MS),
        normA.stability
      );
      const rB = computeRetrievability(
        Math.max(0, (nowMs - normB.lastReviewedAt) / DAY_MS),
        normB.stability
      );
      return rA - rB;
    });

  sortedSrs.slice(0, 8).forEach((card) => {
    const canonKey = canonicalizeSubjectKey(card.subjectId);
    const knownSubj =
      subjectNameByKey?.get(card.subjectId) ||
      subjectNameByKey?.get(canonKey) ||
      subjectNameByKey?.get(card.subjectId.toLowerCase());
    const resolvedSubjectTitle = resolveDisplaySubjectTitle(card.subjectId, undefined, knownSubj);
    const resolvedTermTitle = resolveDisplayHeadline(card.termTitle, 'Повторення поняття');
      const hasNote = Boolean(card.feynmanNote && card.feynmanNote.trim().length > 0);
      frames.push(
        sanitizeMicroFrameDisplayLabels(
          {
            id: `srs::${card.termId}`,
            kind: 'express_concept',
            origin: 'fsrs_due',
            gradeId,
            gradeLabel: safeGradeLabel,
            subjectId: card.subjectId,
            subjectTitle: resolvedSubjectTitle,
            chapterId: card.termId,
            chapterIndex: 0,
            chapterTitle: resolvedTermTitle,
            srsTermId: card.termId,
            estimatedSec: 15,
            headline: resolvedTermTitle,
            associativeHook:
              'Згадай пояснення цього поняття своїми словами за 10 секунд, а потім відкрий нотатку.',
            bodyText: '',
            interaction: {
              kind: 'self_recall',
              prompt: `Швидке пригадування (${resolvedTermTitle}):`,
              revealText: hasNote
                ? card.feynmanNote.trim()
                : 'Нотатку для цього терміна ще не записано — пригадай суть з уроку та оціни впевненість у FSRS нижче.',
              actionLabel: 'Перевірити свою нотатку',
            },
          },
          knownSubj
        )
      );
  });

  return frames;
}

/**
 * Interleaves frames across DISTINCT chapters & subjects so mixed decks
 * show varied topics rather than dumping one topic sequentially.
 */
function interleaveByChapterAndSubject(
  frames: MicroFrame[],
  limit: number,
  variantNonce: number = 0
): MicroFrame[] {
  if (frames.length <= 1 || limit <= 0) return frames.slice(0, limit);
  const result: MicroFrame[] = [];
  const usedIds = new Set<string>();
  const byChapter = new Map<string, MicroFrame[]>();

  frames.forEach((f) => {
    const key = `${f.subjectId}::${f.chapterId}`;
    const arr = byChapter.get(key);
    if (arr) arr.push(f);
    else byChapter.set(key, [f]);
  });

  const queues = Array.from(byChapter.values());
  const startOffset = queues.length > 0 ? variantNonce % queues.length : 0;
  let round = 0;

  while (result.length < limit && queues.some((q) => q.length > 0)) {
    for (let i = 0; i < queues.length && result.length < limit; i++) {
      const q = queues[(startOffset + i + round) % queues.length];
      if (q.length > 0) {
        const next = q.shift()!;
        if (!usedIds.has(next.id)) {
          usedIds.add(next.id);
          result.push(next);
        }
      }
    }
    round += 1;
  }
  return result;
}

export async function buildMicroFeedDeck(
  options: MicroFeedDeckOptions,
  injectedDeps?: Partial<DeckBuilderDependencies>
): Promise<MicroFrame[]> {
  const deps = { ...getDefaultDeps(), ...(injectedDeps || {}) };
  const nowMs = options.nowMs ?? Date.now();
  const variantNonce = options.variantNonce ?? 0;
  const count = Math.max(1, Math.min(50, options.count || 5));
  const targetGrades = options.targetGradeIds.length > 0 ? options.targetGradeIds : ['grade_5'];
  const sourceMode = options.contentSourceMode || 'all';
  const topicOrderMode =
    options.topicOrderMode ||
    (options.chapterIdFilter
      ? 'selected_topic'
      : options.preferSystemicChains
      ? 'mixed_topics'
      : 'mixed_topics');

  // 1. Convert user custom optimized slides matching filters
  const rawCustomFrames = (options.customSlides || [])
    .filter((slide) => {
      if (targetGrades.length > 0 && !targetGrades.includes(slide.gradeId)) return false;
      if (options.subjectIdFilter && slide.subjectId && slide.subjectId !== options.subjectIdFilter) {
        return false;
      }
      if (
        options.chapterIdFilter &&
        slide.chapterId &&
        slide.chapterId !== options.chapterIdFilter
      ) {
        return false;
      }
      return true;
    })
    .map((slide, idx) => customSlideToMicroFrame(slide, idx));

  if (sourceMode === 'custom_only') {
    return rawCustomFrames.slice(0, count);
  }

  // 2. Load offline grade content if scenarios are included
  const includeScenarios = sourceMode === 'all' || sourceMode === 'scenarios_and_custom';
  const includeSeeds =
    options.includeSeedsFallback !== false &&
    (sourceMode === 'all' || sourceMode === 'custom_and_seeds');

  const scenarioFrames: MicroFrame[] = [];
  if (includeScenarios) {
    await Promise.all(targetGrades.map((gId) => deps.loadGradeContent(gId)));
  }

  const [srsCards, masteryRows, misconceptions, progressRows, storedPacks] = await Promise.all([
    deps.getSrsCards(),
    deps.getConceptMastery(),
    deps.getMisconceptions(),
    deps.getMicroProgress(),
    options.customPacks ? Promise.resolve(options.customPacks) : deps.getMicroCardPacks(),
  ]);

  const packFrames: MicroFrame[] = [];
  for (const pack of storedPacks) {
    if (!pack.isEnabled) continue;
    if (
      pack.scope === 'grade_subject' &&
      pack.gradeId &&
      targetGrades.length > 0 &&
      !targetGrades.includes(pack.gradeId)
    ) {
      continue;
    }
    if (options.subjectIdFilter && pack.subjectId && pack.subjectId !== options.subjectIdFilter) {
      continue;
    }
    pack.items.forEach((item, idx) => {
      packFrames.push(microPackItemToFrame(pack, item, idx));
    });
  }

  const completedQuests = new Set(deps.getCompletedQuestIds());
  const progressById = new Map(progressRows.map((p) => [p.frameId, p]));
  const masteryByConcept = new Map(masteryRows.map((m) => [m.conceptId, m]));

  if (includeScenarios) {
    const gradesCatalog = deps.getGrades();
    type ChapterCandidate = {
      gradeId: string;
      gradeLabel: string;
      subjectId: string;
      subjectTitle: string;
      subjectCategory?: string;
      chapter: ReturnType<typeof deps.getGrades>[number]['subjects'][number]['chapters'][number];
      chapterIndex: number;
    };

    const subjectQueues: ChapterCandidate[][] = [];
    for (const gradeId of targetGrades) {
      const gradeEntry = gradesCatalog.find((g) => g.id === gradeId);
      const gradeLabel = gradeEntry?.name || formatGradeTitle(gradeId);
      const subjects = gradeEntry?.subjects || [];

      for (const subj of subjects) {
        if (options.subjectIdFilter && subj.id !== options.subjectIdFilter) continue;
        if (
          options.subjectCategoryFilter &&
          options.subjectCategoryFilter.length > 0 &&
          subj.subjectCategory &&
          !options.subjectCategoryFilter.includes(subj.subjectCategory)
        ) {
          continue;
        }

        const subjQueue: ChapterCandidate[] = [];
        subj.chapters.forEach((chapter, chapterIdx) => {
          if (options.chapterIdFilter && chapter.id !== options.chapterIdFilter) return;
          subjQueue.push({
            gradeId,
            gradeLabel,
            subjectId: subj.id,
            subjectTitle: subj.name,
            subjectCategory: subj.subjectCategory,
            chapter,
            chapterIndex: chapterIdx,
          });
        });

        if (subjQueue.length > 0) {
          // Put uncompleted chapters first, rotate offset by variantNonce for variety
          subjQueue.sort((a, b) => {
            const aDone = completedQuests.has(a.chapter.id) ? 1 : 0;
            const bDone = completedQuests.has(b.chapter.id) ? 1 : 0;
            return aDone - bDone || a.chapterIndex - b.chapterIndex;
          });
          if (variantNonce > 0 && subjQueue.length > 1 && !options.chapterIdFilter) {
            const shift = variantNonce % subjQueue.length;
            subjectQueues.push([...subjQueue.slice(shift), ...subjQueue.slice(0, shift)]);
          } else {
            subjectQueues.push(subjQueue);
          }
        }
      }
    }

    // Interleave extraction across subjects and stop early once buffer is well above `count`
    const targetBufferSize = options.chapterIdFilter
      ? Number.POSITIVE_INFINITY
      : Math.max(count * 3, 24);
    let matchingBuffered = 0;
    const queueOffsets = subjectQueues.map(() => 0);
    const startQueueIdx =
      subjectQueues.length > 0 && variantNonce > 0 ? variantNonce % subjectQueues.length : 0;

    let hasMoreCandidates = true;
    while (hasMoreCandidates && matchingBuffered < targetBufferSize) {
      hasMoreCandidates = false;
      for (let i = 0; i < subjectQueues.length && matchingBuffered < targetBufferSize; i++) {
        const qIdx = (startQueueIdx + i) % subjectQueues.length;
        const q = subjectQueues[qIdx];
        const pos = queueOffsets[qIdx];
        if (pos >= q.length) continue;
        hasMoreCandidates = true;
        queueOffsets[qIdx] = pos + 1;

        const item = q[pos];
        const pipeline = deps.getPipelineForChapter(item.chapter.id, item.subjectId) || [];
        if (
          pipeline.length === 0 &&
          (!item.chapter.microAnchors || item.chapter.microAnchors.length === 0)
        ) {
          continue;
        }
        const useSessionCache = !injectedDeps;
        const cacheKey = useSessionCache
          ? `${ContentLoaderService.getCatalogVersion()}::${item.gradeId}::${item.subjectId}::${item.chapter.id}::${variantNonce}::${options.includeSandboxStubs ? 1 : 0}`
          : '';
        let extracted = useSessionCache ? CHAPTER_EXTRACT_CACHE.get(cacheKey) : undefined;
        if (!extracted) {
          extracted = extractMicroFramesFromChapter({
            chapter: item.chapter,
            pipeline,
            gradeId: item.gradeId,
            gradeLabel: item.gradeLabel,
            subjectId: item.subjectId,
            subjectTitle: item.subjectTitle,
            subjectCategory: item.subjectCategory,
            chapterIndex: item.chapterIndex,
            variantNonce,
            includeSandboxStubs: options.includeSandboxStubs ?? false,
          });
          if (useSessionCache) {
            if (CHAPTER_EXTRACT_CACHE.size >= MAX_EXTRACT_CACHE_ENTRIES) {
              const firstKey = CHAPTER_EXTRACT_CACHE.keys().next().value;
              if (firstKey) CHAPTER_EXTRACT_CACHE.delete(firstKey);
            }
            CHAPTER_EXTRACT_CACHE.set(cacheKey, extracted);
          }
        }
        scenarioFrames.push(...extracted);

        for (const f of extracted) {
          const rec = progressById.get(f.id);
          if (rec && rec.cooldownUntil > nowMs) continue;
          if (
            options.focusMode === 'anchors_only' &&
            f.kind !== 'associative_anchor' &&
            f.kind !== 'express_concept'
          ) {
            continue;
          }
          if (
            options.categoryFilter &&
            options.categoryFilter.length > 0 &&
            !options.categoryFilter.includes(inferMicroFrameCategory(f))
          ) {
            continue;
          }
          matchingBuffered += 1;
        }
      }
    }
  }

  // 3. FSRS & Misconception pool (resolve subject names from catalog when available)
  const subjectNameByKey = new Map<string, string>();
  for (const gradeEntry of deps.getGrades()) {
    for (const subj of gradeEntry.subjects || []) {
      const displayName = resolveDisplaySubjectTitle(subj.id, subj.name);
      if (subj.id) {
        subjectNameByKey.set(subj.id, displayName);
        subjectNameByKey.set(subj.id.toLowerCase(), displayName);
        subjectNameByKey.set(canonicalizeSubjectKey(subj.id), displayName);
      }
      if (subj.subjectCategory) {
        subjectNameByKey.set(subj.subjectCategory, displayName);
        subjectNameByKey.set(subj.subjectCategory.toLowerCase(), displayName);
        subjectNameByKey.set(canonicalizeSubjectKey(subj.subjectCategory), displayName);
      }
    }
  }

  const chapterConceptIds = new Set<string>();
  if (options.chapterIdFilter) {
    scenarioFrames.forEach((f) => {
      if (f.chapterId === options.chapterIdFilter && f.conceptId) {
        chapterConceptIds.add(f.conceptId);
      }
    });
  }

  const primaryGrade = targetGrades[0];
  const srsFrames = buildSrsAndMisconceptionFrames(
    srsCards,
    misconceptions,
    primaryGrade,
    formatGradeTitle(primaryGrade),
    nowMs,
    subjectNameByKey,
    {
      subjectIdFilter: options.subjectIdFilter,
      targetGradeIds: targetGrades,
      subjectCategoryFilter: options.subjectCategoryFilter,
      chapterIdFilter: options.chapterIdFilter,
      chapterConceptIds,
    }
  );

  // 4. Seeds pool
  const seedFrames = includeSeeds
    ? getInterdisciplinarySeedsForGrade(
        primaryGrade,
        formatGradeTitle(primaryGrade),
        options.subjectCategoryFilter,
        {
          enableAnimatedComicCards: options.enableAnimatedComicCards,
          enablePlayfulComicHumor: options.enablePlayfulComicHumor,
        }
      )
    : [];

  const isNotOnCooldown = (f: MicroFrame) => {
    const rec = progressById.get(f.id);
    return !rec || rec.cooldownUntil <= nowMs;
  };

  const resolveFrameRole = (f: MicroFrame): BlockRoleTag => {
    if (f.blockRoleTag) return f.blockRoleTag;
    if (f.kind === 'associative_anchor' || f.kind === 'express_concept') return 'theory';
    if (f.kind === 'micro_sandbox' || f.interaction.kind === 'micro_sandbox') {
      const cfg = f.interaction.kind === 'micro_sandbox' ? f.interaction.config : undefined;
      return cfg?.isExternalGame || (f.interaction.kind === 'micro_sandbox' && f.interaction.sandboxPalette)
        ? 'sandbox_game'
        : 'engine_module';
    }
    return 'practice_task';
  };

  const activeRoleSet =
    options.roleTagFilter && options.roleTagFilter.length > 0
      ? new Set<BlockRoleTag>(options.roleTagFilter)
      : null;
  const activeCategorySet =
    options.categoryFilter && options.categoryFilter.length > 0
      ? new Set<MicroFeedCategoryId>(options.categoryFilter)
      : null;
  const activePackSet =
    options.packIdFilter && options.packIdFilter.length > 0
      ? new Set<string>(options.packIdFilter)
      : null;

  const matchesCategoryAndPack = (f: MicroFrame): boolean => {
    if (activeCategorySet && !activeCategorySet.has(inferMicroFrameCategory(f))) {
      return false;
    }
    if (activePackSet && f.packId && !activePackSet.has(f.packId)) {
      return false;
    }
    if (activePackSet && !f.packId && f.origin === 'vocabulary_pack') {
      return false;
    }
    return true;
  };

  const applyFocusAndRoleFilter = (pool: MicroFrame[]): MicroFrame[] => {
    let filtered = pool;
    if (options.focusMode === 'anchors_only') {
      filtered = filtered.filter(
        (f) => f.kind === 'associative_anchor' || f.kind === 'express_concept'
      );
    }
    if (activeRoleSet) {
      filtered = filtered.filter((f) => activeRoleSet.has(resolveFrameRole(f)));
    }
    if (activeCategorySet || activePackSet) {
      filtered = filtered.filter(matchesCategoryAndPack);
    }
    return filtered;
  };

  const filteredCustom = applyFocusAndRoleFilter([...rawCustomFrames, ...packFrames]);
  const filteredSrsFrames = applyFocusAndRoleFilter(srsFrames);
  const filteredSeeds = applyFocusAndRoleFilter(seedFrames);
  const freshScenario = applyFocusAndRoleFilter(scenarioFrames).filter(isNotOnCooldown);
  const scenarioPool =
    freshScenario.length > 0 ? freshScenario : applyFocusAndRoleFilter(scenarioFrames);

  const isColdStart =
    srsFrames.length === 0 && masteryRows.length === 0 && progressRows.length === 0;

  // Sort scenario frames within each chain
  const prioritizedScenario = [...scenarioPool].sort((a, b) => {
    if (a.chainId && a.chainId === b.chainId) {
      return (a.chainOrder || 1) - (b.chainOrder || 1);
    }
    const aDone = completedQuests.has(a.chapterId) ? 1 : 0;
    const bDone = completedQuests.has(b.chapterId) ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    const mA = a.conceptId ? masteryByConcept.get(a.conceptId)?.masteryScore ?? 0.4 : 0.4;
    const mB = b.conceptId ? masteryByConcept.get(b.conceptId)?.masteryScore ?? 0.4 : 0.4;
    if (mA !== mB) return mA - mB;
    return a.chapterIndex - b.chapterIndex;
  });

  // 5. Strategy Selection based on focusMode & topicOrderMode
  let selected: MicroFrame[] = [...filteredCustom];
  const remainingNeeded = () => Math.max(0, count - selected.length);

  if (options.focusMode === 'fsrs_review') {
    const dueAndMisc = filteredSrsFrames.filter(isNotOnCooldown);
    selected.push(...dueAndMisc.slice(0, remainingNeeded()));
    if (remainingNeeded() > 0) {
      const checks = prioritizedScenario.filter(
        (f) =>
          f.kind === 'quick_check' ||
          f.kind === 'micro_cloze_input' ||
          f.kind === 'touch_micro'
      );
      selected.push(...interleaveByChapterAndSubject(checks, remainingNeeded(), variantNonce));
    }
  } else if (topicOrderMode === 'selected_topic' || topicOrderMode === 'single_topic_chain') {
    if (prioritizedScenario.length > 0) {
      const targetChapterId =
        options.chapterIdFilter || prioritizedScenario[0].chapterId;
      const singleTopicFrames = prioritizedScenario.filter(
        (f) => f.chapterId === targetChapterId
      );
      selected.push(...singleTopicFrames.slice(0, remainingNeeded()));
      if (remainingNeeded() > 0) {
        const rest = prioritizedScenario.filter((f) => f.chapterId !== targetChapterId);
        selected.push(...interleaveByChapterAndSubject(rest, remainingNeeded(), variantNonce));
      }
    }
  } else if (options.focusMode === 'new_systemic' || isColdStart) {
    if (
      options.includeSeedsFallback !== false &&
      count >= 4 &&
      !prioritizedScenario.some((f) => f.kind === 'touch_micro')
    ) {
      const touchSeeds = filteredSeeds.filter((f) => f.kind === 'touch_micro');
      if (touchSeeds.length > 0) {
        selected.push(touchSeeds[variantNonce % touchSeeds.length]);
      }
    }
    selected.push(
      ...interleaveByChapterAndSubject(prioritizedScenario, remainingNeeded(), variantNonce)
    );
  } else if (options.focusMode === 'anchors_only') {
    const anchors = prioritizedScenario.filter(
      (f) => f.kind === 'associative_anchor' || f.kind === 'express_concept'
    );
    selected.push(...interleaveByChapterAndSubject(anchors, remainingNeeded(), variantNonce));
  } else {
    // balanced + mixed_topics: FSRS due + varied chapters across subjects
    const srsQuota =
      filteredSrsFrames.length > 0 ? Math.max(1, Math.round(remainingNeeded() * 0.4)) : 0;
    selected.push(...filteredSrsFrames.slice(0, srsQuota));
    if (
      options.includeSeedsFallback !== false &&
      remainingNeeded() >= 3 &&
      !prioritizedScenario.some((f) => f.kind === 'touch_micro')
    ) {
      const touchSeeds = filteredSeeds.filter((f) => f.kind === 'touch_micro');
      if (touchSeeds.length > 0) {
        selected.push(touchSeeds[variantNonce % touchSeeds.length]);
      }
    }
    selected.push(
      ...interleaveByChapterAndSubject(prioritizedScenario, remainingNeeded(), variantNonce)
    );
  }

  // Deduplicate & backfill with remaining scenarios / seeds if needed
  const seen = new Set<string>();
  const finalDeck: MicroFrame[] = [];
  const diversifiedTail = interleaveByChapterAndSubject(prioritizedScenario, count, variantNonce);
  const diversifiedSeeds = interleaveByChapterAndSubject(filteredSeeds, count, variantNonce);

  for (const frame of [...selected, ...diversifiedTail, ...diversifiedSeeds]) {
    if (seen.has(frame.id)) continue;
    if (activeRoleSet && !activeRoleSet.has(resolveFrameRole(frame))) continue;
    if (!matchesCategoryAndPack(frame)) continue;
    seen.add(frame.id);
    const knownSubj =
      subjectNameByKey.get(frame.subjectId) ||
      subjectNameByKey.get(frame.subjectId.toLowerCase());
    finalDeck.push(sanitizeMicroFrameDisplayLabels(frame, knownSubj));
    if (finalDeck.length >= count) break;
  }

  return finalDeck;
}

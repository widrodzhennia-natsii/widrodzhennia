import { StoryBlock } from '../../core/contracts/campaign.contract';
import { TextShorthandParser } from '../../core/ingestion/text-shorthand-parser';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';
import { Chapter } from '../../curriculum/types';
import { YamlCurriculumParser } from '../yamlCurriculumParser';
import { StoredCustomVolume, SubjectOverlay } from './contentTypes';

const CANONICAL_TYPES = new Set([
  'block_dialogue',
  'block_anchor_fact',
  'block_theory_rule',
  'block_interactive_sandbox',
  'block_recognition_quiz',
  'block_notebook_task',
  'block_boss_challenge',
  'block_text_marking',
  'block_logic_review',
  'block_somatic_pause',
  'task_ref',
  'world_event',
]);

const sanitizedPipelineCache = new WeakMap<
  StoryBlock[],
  Map<string, { blocks: StoryBlock[]; changed: boolean }>
>();

export function sanitizePipelineBlocks(
  blocks: StoryBlock[],
  chapterId: string = 'ch'
): { blocks: StoryBlock[]; changed: boolean } {
  if (!Array.isArray(blocks)) return { blocks: [], changed: true };
  let byChapter = sanitizedPipelineCache.get(blocks);
  const cached = byChapter?.get(chapterId);
  if (cached) return cached;

  let changed = false;
  const cleanedBlocks: StoryBlock[] = [];

  const pushSanitizedBlock = (rawBlock: StoryBlock | Record<string, unknown>, idx: number, wasMapped: boolean): boolean => {
    const block = rawBlock as Record<string, unknown>;
    let blockChanged = wasMapped;

    if ((block.type === 'block_dialogue' || block.type === 'dialogue') && typeof block.text === 'string') {
      const rawText = block.text.trim();
      if (TextShorthandParser.isTechnicalMetadataLine(rawText)) {
        return true;
      }
      const unwrapped = TextShorthandParser.unwrapYamlProseLine(rawText);
      if (unwrapped.text !== rawText) blockChanged = true;
      if (!unwrapped.text || TextShorthandParser.isTechnicalMetadataLine(unwrapped.text)) {
        return true;
      }
      if (unwrapped.field === 'formulatext' || unwrapped.field === 'formula') {
        const prev = cleanedBlocks[cleanedBlocks.length - 1] as unknown as Record<string, unknown> | undefined;
        if (prev && (prev.type === 'block_theory_rule' || prev.type === 'block_anchor_fact')) {
          prev.formulaText = unwrapped.text;
        } else {
          cleanedBlocks.push({
            id: typeof block.id === 'string' && block.id ? block.id : `formula_${chapterId}_${idx}`,
            type: 'block_theory_rule',
            title: 'Ключова формула',
            ruleSummary: `Формула: ${unwrapped.text}`,
            formulaText: unwrapped.text,
            stepByStepBreakdown: [],
          });
        }
        return true;
      }
      if (
        unwrapped.field === 'contentsummary' ||
        unwrapped.field === 'facttext' ||
        unwrapped.field === 'fact' ||
        unwrapped.field === 'context' ||
        unwrapped.field === 'contextstory' ||
        unwrapped.field === 'headline'
      ) {
        cleanedBlocks.push({
          id: typeof block.id === 'string' && block.id ? block.id : `fact_${chapterId}_${idx}`,
          type: 'block_anchor_fact',
          headline: 'Контекст уроку',
          contentSummary: unwrapped.text,
          locationLabel: 'Контекст уроку',
        });
        return true;
      }
      if (
        unwrapped.field === 'rulesummary' ||
        unwrapped.field === 'summary' ||
        unwrapped.field === 'theory' ||
        unwrapped.field === 'theorytext' ||
        unwrapped.field === 'rule' ||
        unwrapped.field === 'concept' ||
        unwrapped.field === 'definition' ||
        unwrapped.field === 'explanation' ||
        unwrapped.field === 'callout' ||
        unwrapped.field === 'example' ||
        unwrapped.field === 'details' ||
        unwrapped.field === 'notes' ||
        unwrapped.field === 'note' ||
        unwrapped.field === 'main'
      ) {
        cleanedBlocks.push({
          id: typeof block.id === 'string' && block.id ? block.id : `rule_${chapterId}_${idx}`,
          type: 'block_theory_rule',
          title: 'Опорний конспект',
          ruleSummary: unwrapped.text,
          stepByStepBreakdown: [],
        });
        return true;
      }
      if (unwrapped.field === 'notebookprompt' || unwrapped.field === 'prompt' || unwrapped.field === 'instruction') {
        cleanedBlocks.push({
          id: typeof block.id === 'string' && block.id ? block.id : `task_${chapterId}_${idx}`,
          type: 'block_notebook_task',
          title: 'Практичне завдання',
          notebookPrompt: unwrapped.text,
          reward: { wood: 25, stone: 10, energy: 15 },
        });
        return true;
      }
      if (unwrapped.field === 'question') {
        cleanedBlocks.push({
          id: typeof block.id === 'string' && block.id ? block.id : `q_note_${chapterId}_${idx}`,
          type: 'block_anchor_fact',
          headline: 'Запитання для осмислення',
          contentSummary: unwrapped.text,
          locationLabel: 'Перевірка розуміння',
        });
        return true;
      }
      cleanedBlocks.push({ ...(rawBlock as StoryBlock), type: 'block_dialogue', text: unwrapped.text } as StoryBlock);
      if (block.type !== 'block_dialogue') blockChanged = true;
      return blockChanged;
    }

    if (block.type === 'block_theory_rule') {
      const currentSummary = typeof block.ruleSummary === 'string' ? block.ruleSummary.trim() : '';
      if (!currentSummary) {
        const remapped = YamlCurriculumParser.mapObjectBlock(block, idx);
        blockChanged = true;
        if (remapped) {
          cleanedBlocks.push(remapped);
          return true;
        }
      }
    }

    if (block.type === 'block_anchor_fact') {
      const currentFact = typeof block.contentSummary === 'string' ? block.contentSummary.trim() : '';
      if (!currentFact) {
        const remapped = YamlCurriculumParser.mapObjectBlock(block, idx);
        blockChanged = true;
        if (remapped) {
          cleanedBlocks.push(remapped);
          return true;
        }
      }
    }

    cleanedBlocks.push(rawBlock as StoryBlock);
    return blockChanged;
  };

  blocks.forEach((rawBlock: StoryBlock, idx: number) => {
    if (!rawBlock || typeof rawBlock !== 'object') {
      changed = true;
      return;
    }

    if (!CANONICAL_TYPES.has(String(rawBlock.type || ''))) {
      const mappedList = YamlCurriculumParser.mapObjectBlocks(rawBlock as unknown as Record<string, unknown>, idx);
      if (mappedList.length > 0) {
        changed = true;
        mappedList.forEach((mapped) => {
          pushSanitizedBlock(mapped, idx, true);
        });
        return;
      }
    }

    if (pushSanitizedBlock(rawBlock, idx, false)) {
      changed = true;
    }
  });

  const result = { blocks: cleanedBlocks, changed };
  if (!byChapter) {
    byChapter = new Map();
    sanitizedPipelineCache.set(blocks, byChapter);
  }
  byChapter.set(chapterId, result);
  return result;
}

function repairChapterDescriptions(
  chapters: Chapter[],
  pipelines: Record<string, StoryBlock[]>
): { chapters: Chapter[]; changed: boolean } {
  let changed = false;
  const next = chapters.map((ch) => {
    const chPipeline = pipelines[ch.id] || [];
    const isGenericCount = !ch.description || /^Навчальний урок \(\d+ етапів\)\.?$/i.test(ch.description.trim());
    const hasRawMarkup = Boolean(ch.description && /\{\{|\[\[|<[a-zA-Z]/.test(ch.description));
    if (hasRawMarkup && !isGenericCount) {
      const cleanExisting = stripInlineMarkup(ch.description);
      if (cleanExisting && cleanExisting !== ch.description) {
        changed = true;
        return {
          ...ch,
          description: cleanExisting,
          lesson: ch.lesson ? { ...ch.lesson, description: cleanExisting } : ch.lesson,
        };
      }
    }
    if (isGenericCount && chPipeline.length > 0) {
      const infoBlock = chPipeline.find(
        (b) => b.type === 'block_anchor_fact' || b.type === 'block_theory_rule'
      ) as Record<string, unknown> | undefined;
      const rawSummaryText = infoBlock?.contentSummary || infoBlock?.ruleSummary || infoBlock?.text || '';
      const summaryText = stripInlineMarkup(String(rawSummaryText));
      if (summaryText) {
        changed = true;
        return {
          ...ch,
          description: summaryText,
          lesson: {
            ...ch.lesson,
            description: summaryText,
            storyText: summaryText,
          },
        };
      }
    }
    return ch;
  });
  return { chapters: next, changed };
}

export function sanitizeStoredVolumes(
  volumes: StoredCustomVolume[]
): { volumes: StoredCustomVolume[]; changed: boolean } {
  let anyChanged = false;
  const numberedIdRegex = /(?:lesson|chapter|quest|step|ch)[-_]?\d+|^\d+[-_]/i;

  const repaired = volumes.map((vol) => {
    let volChanged = false;
    const nextPipelines: Record<string, StoryBlock[]> = {};

    Object.entries(vol.pipelines || {}).forEach(([chId, blocks]) => {
      const { blocks: cleanedBlocks, changed } = sanitizePipelineBlocks(blocks, chId);
      if (changed) volChanged = true;
      nextPipelines[chId] = cleanedBlocks;
    });

    let nextChapters = Array.isArray(vol.chapters) ? [...vol.chapters] : [];
    if (nextChapters.length > 1 && nextChapters.every((c) => numberedIdRegex.test(c.id || ''))) {
      const sorted = [...nextChapters].sort((a, b) => YamlCurriculumParser.naturalCompare(a.id, b.id));
      if (sorted.some((c, i) => c.id !== nextChapters[i].id)) {
        nextChapters = sorted;
        volChanged = true;
      }
    }

    const descRes = repairChapterDescriptions(nextChapters, nextPipelines);
    if (descRes.changed) {
      nextChapters = descRes.chapters;
      volChanged = true;
    }

    let nextMap = vol.mapSchema;
    if (volChanged && nextChapters.length > 0) {
      nextMap = YamlCurriculumParser.generateNonOverlappingMapLayout(
        nextChapters,
        `Сюжетна мапа: ${vol.name}`
      );
    }

    if (volChanged) {
      anyChanged = true;
      return { ...vol, chapters: nextChapters, pipelines: nextPipelines, mapSchema: nextMap };
    }
    return vol;
  });

  return { volumes: repaired, changed: anyChanged };
}

export function sanitizeSubjectOverlays(overlays: Record<string, SubjectOverlay>): {
  overlays: Record<string, SubjectOverlay>;
  changed: boolean;
} {
  let anyChanged = false;
  const repaired: Record<string, SubjectOverlay> = {};

  Object.entries(overlays || {}).forEach(([key, ov]) => {
    if (!ov || typeof ov !== 'object') return;
    let ovChanged = false;

    const nextPipelines: Record<string, StoryBlock[]> = {};
    Object.entries(ov.pipelines || {}).forEach(([chId, blocks]) => {
      const { blocks: cleaned, changed } = sanitizePipelineBlocks(blocks, chId);
      if (changed) ovChanged = true;
      nextPipelines[chId] = cleaned;
    });

    const nextExtended: Record<string, StoryBlock[]> = {};
    Object.entries(ov.extendedBlocksByChapter || {}).forEach(([chId, blocks]) => {
      const { blocks: cleaned, changed } = sanitizePipelineBlocks(blocks, chId);
      if (changed) ovChanged = true;
      nextExtended[chId] = cleaned;
    });

    const descRes = Array.isArray(ov.appendedChapters)
      ? repairChapterDescriptions(ov.appendedChapters, nextPipelines)
      : { chapters: [], changed: false };
    if (descRes.changed) ovChanged = true;

    if (ovChanged) {
      anyChanged = true;
      repaired[key] = {
        ...ov,
        appendedChapters: descRes.chapters,
        pipelines: nextPipelines,
        extendedBlocksByChapter: nextExtended,
      };
    } else {
      repaired[key] = ov;
    }
  });

  return { overlays: repaired, changed: anyChanged };
}

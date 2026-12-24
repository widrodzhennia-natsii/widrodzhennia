import { BlockHintItem, StoryBlock } from '../../core/contracts/campaign.contract';
import { Blueprint } from '../../core/contracts/blueprint.schema';
import { LessonDefaults } from './yamlTypes';
import {
  asRecord,
  extractTextField,
  firstNonEmptyText,
  normalizeEmote,
  normalizeSomaticActivity,
  UnknownRecord,
} from './yamlFieldExtractors';

export interface BlockSharedMeta {
  blockId: string;
  hints?: BlockHintItem[];
  copilotAdvice?: string;
  codeSnippet?: string;
  codeLanguage?: string;
  formulaText?: string;
  extractedSteps: string[];
}

export function mapNarrativeOrFallbackBlock(
  blockType: string,
  raw: UnknownRecord,
  meta: BlockSharedMeta,
  defaults: LessonDefaults
): StoryBlock | null {
  const { blockId, hints, copilotAdvice, codeSnippet, codeLanguage, formulaText, extractedSteps } = meta;

  if (blockType === 'block_dialogue') {
    const textVal = firstNonEmptyText(
      raw.text,
      raw.content,
      raw.message,
      raw.body,
      raw.line,
      raw.speech,
      raw.narration,
      raw.dialogue,
      raw.replica,
      raw.quote
    );
    if (!textVal && !raw.title) return null;
    return {
      type: 'block_dialogue',
      id: blockId,
      speaker: String(raw.speaker || raw.character || raw.name || raw.author || defaults.speaker || 'Наставник'),
      avatar: String(raw.avatar || raw.speakerAvatar || raw.emoji || raw.icon || defaults.speakerAvatar || '👤'),
      text: textVal || String(raw.title || '...'),
      emote: normalizeEmote(raw.emote),
      copilotAdvice,
      hints,
    };
  }

  if (blockType === 'block_anchor_fact') {
    const summaryVal = firstNonEmptyText(
      raw.contentSummary,
      raw.content_summary,
      raw.factText,
      raw.fact_text,
      raw.fact,
      raw.text,
      raw.body,
      raw.main,
      raw.content,
      raw.markdown,
      raw.details,
      raw.summary,
      raw.description,
      raw.notes,
      raw.note,
      raw.story,
      raw.context,
      raw.background,
      raw.example,
      raw.keyPoints,
      raw.keyIdeas,
      raw.mainPoints,
      raw.points,
      raw.bullets,
      raw.facts,
      raw.paragraphs
    );
    const safeSummary =
      summaryVal ||
      (formulaText ? `Ключова формула: ${formulaText}` : '') ||
      (extractedSteps.length > 0 ? extractedSteps[0] : '') ||
      (codeSnippet ? 'Розгляньте наведений приклад нижче:' : '') ||
      String(raw.headline || raw.title || 'Теоретичні та контекстні відомості');

    const rawYear = raw.year ?? raw.epoch;
    return {
      type: 'block_anchor_fact',
      id: blockId,
      year:
        typeof rawYear === 'string' || typeof rawYear === 'number'
          ? rawYear
          : undefined,
      headline: String(raw.headline || raw.title || raw.topic || 'Теоретичні та контекстні відомості'),
      contentSummary: safeSummary,
      locationLabel: String(
        raw.locationLabel ||
          raw.location ||
          raw.era ||
          raw.contextLabel ||
          raw.speaker ||
          defaults.islandStageName ||
          'Контекст уроку'
      ),
      formulaText,
      stepByStepBreakdown: extractedSteps.length > 0 ? extractedSteps : undefined,
      codeSnippet,
      codeLanguage,
      blueprintId:
        typeof (raw.blueprintId ?? raw.blueprintRef) === 'string'
          ? String(raw.blueprintId ?? raw.blueprintRef)
          : undefined,
      blueprint: (asRecord(raw.blueprint) ?? undefined) as Blueprint | undefined,
      geometry: asRecord(raw.geometry) ?? undefined,
      hints,
      copilotAdvice,
    };
  }

  if (blockType === 'block_theory_rule') {
    const ruleVal = firstNonEmptyText(
      raw.ruleSummary,
      raw.rule_summary,
      raw.summary,
      raw.theory,
      raw.theoryText,
      raw.rule,
      raw.ruleText,
      raw.concept,
      raw.principle,
      raw.theorem,
      raw.explanation,
      raw.definition,
      raw.description,
      raw.text,
      raw.body,
      raw.main,
      raw.content,
      raw.contentSummary,
      raw.content_summary,
      raw.factText,
      raw.markdown,
      raw.details,
      raw.notes,
      raw.note,
      raw.callout,
      raw.example,
      raw.keyTakeaways,
      raw.paragraphs
    );
    const safeRuleSummary =
      ruleVal ||
      (formulaText ? `Основна формула: ${formulaText}` : '') ||
      (extractedSteps.length > 0 ? extractedSteps[0] : '') ||
      (codeSnippet ? 'Розгляньте наведений приклад нижче:' : '') ||
      String(raw.title || raw.headline || raw.topic || 'Теоретичне правило уроку');

    return {
      type: 'block_theory_rule',
      id: blockId,
      title: String(raw.title || raw.headline || raw.topic || 'Опорний конспект'),
      ruleSummary: safeRuleSummary,
      formulaText,
      codeSnippet,
      codeLanguage,
      stepByStepBreakdown: extractedSteps,
      blueprintId:
        typeof (raw.blueprintId ?? raw.blueprintRef) === 'string'
          ? String(raw.blueprintId ?? raw.blueprintRef)
          : undefined,
      blueprint: (asRecord(raw.blueprint) ?? undefined) as Blueprint | undefined,
      geometry: asRecord(raw.geometry) ?? undefined,
      hints,
      copilotAdvice,
    };
  }

  if (blockType === 'block_somatic_pause') {
    const act = normalizeSomaticActivity(raw.activityId || raw.activity);
    const parsedCues = Array.isArray(raw.cues)
      ? raw.cues.map((c: unknown) => String(c).trim()).filter(Boolean)
      : undefined;
    return {
      type: 'block_somatic_pause',
      id: blockId,
      activity: act,
      activityId: act,
      scenarioId: raw.scenarioId ? String(raw.scenarioId).trim() : undefined,
      scenarioCategory: raw.scenarioCategory ? String(raw.scenarioCategory).trim() : undefined,
      durationSec: Math.max(5, Number(raw.durationSec || raw.duration) || 30),
      guideVoiceText: raw.guideVoiceText ? String(raw.guideVoiceText) : undefined,
      inhaleSec: Number(raw.inhaleSec) > 0 ? Number(raw.inhaleSec) : undefined,
      holdSec: Number(raw.holdSec) >= 0 && raw.holdSec !== undefined ? Number(raw.holdSec) : undefined,
      exhaleSec: Number(raw.exhaleSec) > 0 ? Number(raw.exhaleSec) : undefined,
      restSec: Number(raw.restSec) >= 0 && raw.restSec !== undefined ? Number(raw.restSec) : undefined,
      cues: parsedCues && parsedCues.length > 0 ? parsedCues : undefined,
      copilotAdvice,
    };
  }

  const fallbackText = extractTextField(raw.text ?? raw.content ?? raw.description ?? raw.body ?? raw.summary);
  if (fallbackText || raw.title || raw.headline) {
    return {
      type: 'block_anchor_fact',
      id: blockId,
      headline: String(raw.headline || raw.title || 'Матеріал уроку'),
      contentSummary: fallbackText || String(raw.title || raw.headline || ''),
      locationLabel: defaults.islandStageName || 'Контекст уроку',
      codeSnippet,
      codeLanguage,
      hints,
      copilotAdvice,
    };
  }

  return null;
}

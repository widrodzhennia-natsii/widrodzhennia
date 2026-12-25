import { StoryBlock } from '../contracts/campaign.contract';
import {
  MicroAnchorSpec,
  MicroFrame,
  MicroFrameInteraction,
  MicroTouchTokenItem,
} from '../contracts/microFeed.contract';
import { Chapter } from '../../curriculum/types';
import { generateVarScope, interpolateVarTemplate, VarDefinition } from '../vars/var-engine';
import { resolveBlockVariability } from '../vars/variabilityStrategy';
import { buildQuizOptionsWithAntiGuessing, seededShuffle } from '../vars/distractorGenerator';
import {
  resolveDisplayChapterTitle,
  resolveDisplayGradeLabel,
  resolveDisplaySubjectTitle,
  sanitizeMicroFrameDisplayLabels,
} from './microFeedDisplayLabels';
import { resolveBlockRoleTag } from '../../features/story-player/blocks/blockCapabilities';
import {
  cleanPlainTextForHeadline,
  countVisualWidgets,
  extractAllVisualWidgets,
  extractFirstCompletedRichSentence,
  limitToRichThesisBudget,
  preserveRichTextForCard,
  splitRichSentences,
  toVisiblePlainText,
  truncateRichTextSafely,
} from './microFeedRichText';

const BRACKET_MARKER_RE =
  /\[\[(?:ortho|morpheme|thesis|term|rule|quote|warn|fact|cause|evidence|key_term|subj|pred|attr|obj|adv):(?:(?!\]\]).)+\]\]/i;

/**
 * Checks whether an untagged theory/anchor block exceeds the clean auto-micro density budget
 * (max 1 focused thought: <= 250 chars raw, <= 1 visual widget, <= 2 breakdown steps with formula, <= 3 sentences).
 */
interface MicroBlockOverloadShape {
  type?: unknown;
  microEligible?: unknown;
  microSummary?: unknown;
  ruleSummary?: unknown;
  contentSummary?: unknown;
  factText?: unknown;
  anchorVisualHint?: unknown;
  stepByStepBreakdown?: unknown;
  formulaText?: unknown;
}

export function isBlockOverloadedForAutoMicro(
  block: MicroBlockOverloadShape | null | undefined
): boolean {
  if (!block || typeof block !== 'object') return false;
  if (block.type !== 'block_theory_rule' && block.type !== 'block_anchor_fact') return false;
  if (block.microEligible === false) return false;
  if (typeof block.microSummary === 'string' && block.microSummary.trim().length > 0) {
    return false;
  }

  const rawBody = String(block.ruleSummary || block.contentSummary || block.factText || '');
  const rawVisual = String(block.anchorVisualHint || '');
  const cleanVisible = toVisiblePlainText(rawBody);
  const widgetCount = countVisualWidgets(rawBody) + countVisualWidgets(rawVisual);
  const stepsCount = Array.isArray(block.stepByStepBreakdown) ? block.stepByStepBreakdown.length : 0;
  const sentencesCount = splitRichSentences(preserveRichTextForCard(rawBody)).length;

  if (cleanVisible.length > 250) return true;
  if (widgetCount > 1) return true;
  if (block.formulaText && stepsCount > 2) return true;
  if (stepsCount > 3) return true;
  if (sentencesCount > 3) return true;
  return false;
}

export interface ChapterExtractInput {
  chapter: Pick<Chapter, 'id' | 'title' | 'description' | 'microAnchors'> & {
    lesson?: { storyText?: string };
  };
  pipeline: StoryBlock[];
  gradeId: string;
  gradeLabel: string;
  subjectId: string;
  subjectTitle: string;
  subjectCategory?: string;
  chapterIndex: number;
  variantNonce?: number;
  includeSandboxStubs?: boolean;
}

// Variability resolution delegated to shared resolveBlockVariability in ../vars/variabilityStrategy

function fromManualAnchor(
  spec: MicroAnchorSpec,
  idx: number,
  input: ChapterExtractInput,
  chainId: string
): MicroFrame[] {
  const baseId = spec.id || `${input.chapter.id}::anchor::${idx}`;
  const out: MicroFrame[] = [];
  const stepIdx =
    spec.sourceStepId
      ? Math.max(
          0,
          input.pipeline.findIndex((b) => b.id === spec.sourceStepId)
        )
      : 0;

  const safeGradeLabel = resolveDisplayGradeLabel(input.gradeId, input.gradeLabel);
  const safeSubjectTitle = resolveDisplaySubjectTitle(
    input.subjectId,
    input.subjectTitle
  );
  const safeChapterTitle = resolveDisplayChapterTitle(input.chapter.id, input.chapter.title);

  out.push(
    sanitizeMicroFrameDisplayLabels({
      id: baseId,
      kind: 'associative_anchor',
      origin: 'manual_yaml_anchor',
      gradeId: input.gradeId,
      gradeLabel: safeGradeLabel,
      subjectId: input.subjectId,
      subjectTitle: safeSubjectTitle,
      subjectCategory: input.subjectCategory,
      chapterId: input.chapter.id,
      chapterIndex: input.chapterIndex,
      chapterTitle: safeChapterTitle,
      stepIndex: stepIdx,
      conceptId: spec.targetConceptId,
      blockRoleTag: 'theory' as const,
      chainId,
      estimatedSec: spec.estimatedSec || 20,
      headline: cleanPlainTextForHeadline(spec.title, 76),
      associativeHook: preserveRichTextForCard(spec.associativeHook),
      bodyText: preserveRichTextForCard(spec.explanation || input.chapter.description || spec.associativeHook),
      fullBodyText: preserveRichTextForCard(
        spec.explanation || input.chapter.lesson?.storyText || input.chapter.description || spec.associativeHook
      ),
      illustrationKind: spec.illustrationKind,
      inlineWidgetMarkup: extractAllVisualWidgets(
        spec.anchorVisualHint,
        spec.explanation,
        input.chapter.lesson?.storyText
      ),
      interaction: {
        kind: 'self_recall',
        prompt: `Ключовий образ теми «${safeChapterTitle}»:`,
        revealText: preserveRichTextForCard(spec.explanation || spec.associativeHook),
        actionLabel: 'Зрозумів, закріпити образ',
      },
    })
  );

  if (spec.miniCheck) {
    const vars = spec.miniCheck.vars
      ? generateVarScope(spec.miniCheck.vars as Record<string, VarDefinition>, {
          seedContext: { lessonId: input.chapter.id, variantNonce: input.variantNonce || 0 },
        })
      : {};
    const qText = preserveRichTextForCard(interpolateVarTemplate(spec.miniCheck.question, vars));
    const hasOptions = Array.isArray(spec.miniCheck.options) && spec.miniCheck.options.length >= 2;
    const interaction: MicroFrameInteraction = hasOptions
      ? {
          kind: 'quick_check',
          question: qText,
          options: spec.miniCheck.options!.map((o) =>
            preserveRichTextForCard(interpolateVarTemplate(o, vars))
          ),
          correctIndex: spec.miniCheck.correctIndex ?? 0,
          explanation: preserveRichTextForCard(
            interpolateVarTemplate(
              spec.miniCheck.explanation || spec.explanation || spec.associativeHook,
              vars
            )
          ),
          vars: spec.miniCheck.vars,
          hasVarRegen: Boolean(spec.miniCheck.vars),
        }
      : {
          kind: 'micro_cloze_input',
          prompt: qText,
          templateText: qText,
          expectedAnswer: interpolateVarTemplate(spec.miniCheck.expectedAnswer || '', vars),
          chips: spec.miniCheck.expectedAnswer
            ? [interpolateVarTemplate(spec.miniCheck.expectedAnswer, vars)]
            : [],
          explanation: preserveRichTextForCard(
            interpolateVarTemplate(spec.miniCheck.explanation || spec.associativeHook, vars)
          ),
          vars: spec.miniCheck.vars,
          hasVarRegen: Boolean(spec.miniCheck.vars),
        };

    out.push({
      id: `${baseId}::check`,
      kind: hasOptions ? 'quick_check' : 'micro_cloze_input',
      origin: 'manual_yaml_anchor',
      gradeId: input.gradeId,
      gradeLabel: input.gradeLabel,
      subjectId: input.subjectId,
      subjectTitle: input.subjectTitle,
      subjectCategory: input.subjectCategory,
      chapterId: input.chapter.id,
      chapterIndex: input.chapterIndex,
      chapterTitle: input.chapter.title,
      stepIndex: stepIdx,
      conceptId: spec.targetConceptId,
      blockRoleTag: 'practice_task' as const,
      chainId,
      estimatedSec: 25,
      headline: cleanPlainTextForHeadline(`Перевірка: ${spec.title}`, 76),
      associativeHook: preserveRichTextForCard(spec.associativeHook),
      bodyText: qText,
      interaction,
    });
  }

  return out;
}

export function extractMicroFramesFromChapter(input: ChapterExtractInput): MicroFrame[] {
  const chainId = `chain::${input.chapter.id}`;
  const nonce = input.variantNonce ?? 0;

  const safeGradeLabel = resolveDisplayGradeLabel(input.gradeId, input.gradeLabel);
  const safeSubjectTitle = resolveDisplaySubjectTitle(
    input.subjectId,
    input.subjectTitle
  );
  const safeChapterTitle = resolveDisplayChapterTitle(input.chapter.id, input.chapter.title);

  // 1. Prioritize manual chapter microAnchors if authored
  const manualFrames: MicroFrame[] = [];
  if (Array.isArray(input.chapter.microAnchors) && input.chapter.microAnchors.length > 0) {
    input.chapter.microAnchors.forEach((spec, idx) => {
      manualFrames.push(...fromManualAnchor(spec, idx, input, chainId));
    });
  }

  // 2. Auto-extract candidates from lesson scenario blocks
  const autoFrames: MicroFrame[] = [];
  input.pipeline.forEach((rawBlock, stepIdx) => {
    if (rawBlock.microEligible === false) return;
    const variability = resolveBlockVariability(rawBlock, {
      recommendedTier: rawBlock.difficultyTier || 'core',
      questId: input.chapter.id,
      blockId: rawBlock.id || `step_${stepIdx}`,
      variantNonce: nonce,
      allowInverseOnExtension: false,
    });
    interface MicroBlockView {
      id?: string;
      type: string;
      title?: string;
      headline?: string;
      speaker?: string;
      text?: string;
      ruleSummary?: string;
      contentSummary?: string;
      factText?: string;
      microSummary?: string;
      microEligible?: boolean;
      associativeHook?: string;
      anchorVisualHint?: string;
      locationLabel?: string;
      formulaText?: string;
      stepByStepBreakdown?: string[];
      question?: string;
      prompt?: string;
      options?: Array<string | { text: string; isCorrect?: boolean }>;
      correctIndex?: number;
      correctIndices?: number[];
      multiSelect?: boolean;
      distractorSpecs?: StoryBlock['distractorSpecs'];
      theoryRefId?: string;
      explanation?: string;
      feedbackSuccess?: string;
      diagnosticTraps?: StoryBlock['diagnosticTraps'];
      vars?: Record<string, VarDefinition>;
      templateText?: string;
      wordBank?: string[];
      distractors?: string[];
      engineId?: string;
      instruction?: string;
      config?: Record<string, unknown>;
      engineConfig?: Record<string, unknown>;
      sandboxPalette?: 'combine_theme' | 'game_native';
      sentence?: string;
      availableTools?: string[];
      targetTokens?: Array<{ index: number; word: string; role: string }>;
    }
    const block = variability.step as unknown as MicroBlockView;
    const vars = variability.resolvedVars;
    const frameKey = `${input.chapter.id}::step_${stepIdx}::${rawBlock.type}`;
    const baseMeta = {
      id: frameKey,
      origin: 'extracted_scenario' as const,
      gradeId: input.gradeId,
      gradeLabel: safeGradeLabel,
      subjectId: input.subjectId,
      subjectTitle: safeSubjectTitle,
      subjectCategory: input.subjectCategory,
      chapterId: input.chapter.id,
      chapterIndex: input.chapterIndex,
      chapterTitle: safeChapterTitle,
      stepIndex: stepIdx,
      conceptId: rawBlock.conceptId,
      conceptLabel: rawBlock.conceptLabel,
      blockRoleTag: resolveBlockRoleTag(rawBlock),
      chainId: rawBlock.conceptId ? `chain::${input.chapter.id}::${rawBlock.conceptId}` : chainId,
    };

    if (block.type === 'block_anchor_fact') {
      const hasExplicitMicro =
        Boolean(block.microSummary && String(block.microSummary).trim()) ||
        (block.microEligible === true && Boolean(block.associativeHook));
      const overloaded = isBlockOverloadedForAutoMicro(block);
      const headline = cleanPlainTextForHeadline(
        interpolateVarTemplate(block.headline || input.chapter.title, vars),
        76
      );
      const rawSource = interpolateVarTemplate(
        block.microSummary || block.contentSummary || block.factText || '',
        vars
      );
      const fullSource = interpolateVarTemplate(
        block.contentSummary || block.factText || block.microSummary || '',
        vars
      );
      const summary = hasExplicitMicro
        ? truncateRichTextSafely(rawSource, 150)
        : overloaded
        ? extractFirstCompletedRichSentence(rawSource, 140)
        : limitToRichThesisBudget(rawSource, 150, 2);
      const summaryVisibleLen = toVisiblePlainText(summary).length;

      const visualWidgetCount =
        countVisualWidgets(rawSource) + countVisualWidgets(block.anchorVisualHint);
      const allWidgets = extractAllVisualWidgets(block.anchorVisualHint, fullSource, rawSource);
      const summaryWidgets = extractAllVisualWidgets(block.anchorVisualHint, summary);
      const fullVisibleLen = toVisiblePlainText(fullSource).length;
      const stepsCount = Array.isArray(block.stepByStepBreakdown)
        ? block.stepByStepBreakdown.length
        : 0;
      const sentencesCount = splitRichSentences(preserveRichTextForCard(fullSource)).length;
      const isHeavyProseOrSteps =
        fullVisibleLen > 250 ||
        stepsCount > 3 ||
        (Boolean(block.formulaText) && stepsCount > 2) ||
        sentencesCount > 3;

      const widget =
        overloaded && !hasExplicitMicro && visualWidgetCount > 1 && isHeavyProseOrSteps
          ? summaryWidgets
          : allWidgets;
      const fullWidgets = allWidgets && allWidgets !== widget ? allWidgets : undefined;

      const formula = block.formulaText ? interpolateVarTemplate(block.formulaText, vars) : undefined;
      if (!summary || (summaryVisibleLen < 24 && !widget && !formula)) return;
      if (overloaded && !hasExplicitMicro && summaryVisibleLen < 24) return;

      const hook = truncateRichTextSafely(block.associativeHook || summary, 150);
      const rawFull = preserveRichTextForCard(fullSource);
      const stepHighlights =
        overloaded && !hasExplicitMicro
          ? undefined
          : block.stepByStepBreakdown
              ?.slice(0, 3)
              .map((s: string) => truncateRichTextSafely(interpolateVarTemplate(s, vars), 120))
              .filter(Boolean);

      autoFrames.push({
        ...baseMeta,
        kind: 'associative_anchor',
        estimatedSec: 15,
        headline,
        associativeHook: hook,
        bodyText: summary,
        fullBodyText: rawFull && rawFull !== summary ? rawFull : undefined,
        formulaText: formula,
        inlineWidgetMarkup: widget,
        fullInlineWidgetMarkup: fullWidgets,
        stepHighlights: stepHighlights?.length ? stepHighlights : undefined,
        interaction: {
          kind: 'self_recall',
          prompt: `Згадай головний контекст (${block.locationLabel || 'Факт уроку'}):`,
          revealText: summary,
          actionLabel: 'Запам’ятати якір',
        },
      });
      return;
    }

    if (block.type === 'block_theory_rule') {
      const hasExplicitMicro =
        Boolean(block.microSummary && String(block.microSummary).trim()) ||
        (block.microEligible === true && Boolean(block.associativeHook));
      const overloaded = isBlockOverloadedForAutoMicro(block);
      const rawRule = interpolateVarTemplate(block.microSummary || block.ruleSummary || '', vars);
      const fullRuleSource = interpolateVarTemplate(
        block.ruleSummary || block.microSummary || '',
        vars
      );
      const summary = hasExplicitMicro
        ? truncateRichTextSafely(rawRule, 150)
        : overloaded
        ? extractFirstCompletedRichSentence(rawRule, 140)
        : limitToRichThesisBudget(rawRule, 150, 2);
      const summaryVisibleLen = toVisiblePlainText(summary).length;

      const visualWidgetCount =
        countVisualWidgets(rawRule) + countVisualWidgets(block.anchorVisualHint);
      const allWidgets = extractAllVisualWidgets(
        block.anchorVisualHint,
        fullRuleSource,
        rawRule
      );
      const summaryWidgets = extractAllVisualWidgets(block.anchorVisualHint, summary);
      const fullVisibleLen = toVisiblePlainText(fullRuleSource).length;
      const stepsCount = Array.isArray(block.stepByStepBreakdown)
        ? block.stepByStepBreakdown.length
        : 0;
      const sentencesCount = splitRichSentences(preserveRichTextForCard(fullRuleSource)).length;
      const isHeavyProseOrSteps =
        fullVisibleLen > 250 ||
        stepsCount > 3 ||
        (Boolean(block.formulaText) && stepsCount > 2) ||
        sentencesCount > 3;

      const widget =
        overloaded && !hasExplicitMicro && visualWidgetCount > 1 && isHeavyProseOrSteps
          ? summaryWidgets
          : allWidgets;
      const fullWidgets = allWidgets && allWidgets !== widget ? allWidgets : undefined;

      const formula = block.formulaText ? interpolateVarTemplate(block.formulaText, vars) : undefined;
      if (!summary || (summaryVisibleLen < 24 && !widget && !formula)) return;
      if (overloaded && !hasExplicitMicro && summaryVisibleLen < 24) return;

      const rawFullRule = preserveRichTextForCard(fullRuleSource);
      const stepHighlights =
        overloaded && !hasExplicitMicro
          ? undefined
          : block.stepByStepBreakdown
              ?.slice(0, 3)
              .map((s: string) => truncateRichTextSafely(interpolateVarTemplate(s, vars), 120))
              .filter(Boolean);

      autoFrames.push({
        ...baseMeta,
        kind: 'express_concept',
        estimatedSec: 20,
        headline: cleanPlainTextForHeadline(interpolateVarTemplate(block.title || '', vars), 76),
        associativeHook: truncateRichTextSafely(block.associativeHook || summary, 150),
        bodyText: summary,
        fullBodyText: rawFullRule && rawFullRule !== summary ? rawFullRule : undefined,
        formulaText: formula,
        inlineWidgetMarkup: widget,
        fullInlineWidgetMarkup: fullWidgets,
        stepHighlights: stepHighlights?.length ? stepHighlights : undefined,
        interaction: {
          kind: 'self_recall',
          prompt: 'Спробуй проговорити правило своїми словами, а потім перевір:',
          revealText: summary,
          actionLabel: 'Запам’ятати правило',
        },
      });
      return;
    }

    if (
      (block.type === 'block_dialogue' || block.type === 'dialogue') &&
      (block.microEligible === true ||
        block.associativeHook ||
        block.microSummary ||
        BRACKET_MARKER_RE.test(block.text || ''))
    ) {
      const fullDialogueSource = interpolateVarTemplate(
        block.text || block.microSummary || '',
        vars
      );
      const body = block.microSummary
        ? truncateRichTextSafely(interpolateVarTemplate(block.microSummary, vars), 145)
        : limitToRichThesisBudget(interpolateVarTemplate(block.text || '', vars), 145, 2);
      const rawFullDialogue = preserveRichTextForCard(fullDialogueSource);
      const dialogueWidgets = extractAllVisualWidgets(block.anchorVisualHint, fullDialogueSource);
      if (!body || toVisiblePlainText(body).length < 20) return;
      autoFrames.push({
        ...baseMeta,
        kind: 'associative_anchor',
        estimatedSec: 15,
        headline: cleanPlainTextForHeadline(`${block.speaker}: ключова думка`, 70),
        associativeHook: truncateRichTextSafely(block.associativeHook || body, 120),
        bodyText: body,
        fullBodyText: rawFullDialogue.length > body.length ? rawFullDialogue : undefined,
        inlineWidgetMarkup: dialogueWidgets,
        interaction: {
          kind: 'self_recall',
          prompt: `Опорна думка до теми «${input.chapter.title}»:`,
          revealText: body,
          actionLabel: 'Закріпити в пам’яті',
        },
      });
      return;
    }

    if (block.type === 'block_recognition_quiz') {
      const qRaw = block.question || block.prompt || '';
      const qText = truncateRichTextSafely(interpolateVarTemplate(qRaw, vars), 135);
      const domainDistractorSpecs = Array.isArray(variability.domainDistractors)
        ? variability.domainDistractors.map((d) => ({
            labelTemplate: d.value,
            misconceptionTag: d.misconceptionTag,
            feedback: d.feedback,
          }))
        : [];
      const combinedSpecs = [
        ...(Array.isArray(block.distractorSpecs) ? block.distractorSpecs : []),
        ...domainDistractorSpecs,
      ];
      if (!qText || !Array.isArray(block.options) || block.options.length + combinedSpecs.length < 2) return;
      const built = buildQuizOptionsWithAntiGuessing({
        rawOptions: block.options,
        correctIndex: block.correctIndex,
        correctIndices: block.correctIndices,
        multiSelect: block.multiSelect,
        distractorSpecs: combinedSpecs,
        vars,
        seed: `${input.chapter.id}::${block.id || stepIdx}::${nonce}`,
        defaultTheoryRefId: block.theoryRefId,
        maxWrongOptions: variability.maxWrongOptions,
      });
      if (built.options.length < 2) return;
      const options = built.options
        .slice(0, 5)
        .map((o) => truncateRichTextSafely(o.text, 70));
      const safeCorrect =
        built.correctIndex >= 0 && built.correctIndex < options.length ? built.correctIndex : 0;

      autoFrames.push({
        ...baseMeta,
        kind: 'quick_check',
        estimatedSec: 25,
        headline: cleanPlainTextForHeadline(input.chapter.title, 68),
        associativeHook: truncateRichTextSafely(
          block.associativeHook || 'Швидка перевірка без тиску:',
          110
        ),
        bodyText: qText,
        interaction: {
          kind: 'quick_check',
          question: qText,
          options,
          correctIndex: safeCorrect,
          explanation: truncateRichTextSafely(
            interpolateVarTemplate(
              block.explanation || block.feedbackSuccess || 'Чудово! Рухаємось далі.',
              vars
            ),
            150
          ),
          diagnosticTraps: block.diagnosticTraps?.map((t) => ({
            optionIndex: t.optionIndex,
            matchAnswer: t.matchAnswer,
            misconceptionTag: t.misconceptionTag,
            feedback: truncateRichTextSafely(interpolateVarTemplate(t.diagnosticFeedback, vars), 140),
          })),
          vars: block.vars,
          hasVarRegen: variability.hasVariability,
        },
      });
      return;
    }

    if (block.type === 'block_cloze_fill') {
      const template = interpolateVarTemplate(block.templateText || '', vars);
      const tokenMatch = template.match(/\[\[(?:gap:)?([^\]]+)\]\]/);
      if (!tokenMatch || toVisiblePlainText(template).length > 175) return;
      const expected = tokenMatch[1].split('|')[0].trim();
      const masked = truncateRichTextSafely(template.replace(tokenMatch[0], '___'), 160);
      const rawBank = [...(block.wordBank || []), ...(block.distractors || [])].filter(
        (w: string) => w && w.trim().toLowerCase() !== expected.toLowerCase()
      );
      const extras = rawBank.slice(0, variability.maxBankDistractors);
      const bank = [expected, ...extras].filter((v, i, arr) => v && arr.indexOf(v) === i);
      const chips = seededShuffle(bank, `${input.chapter.id}::cloze::${stepIdx}::${nonce}`);

      autoFrames.push({
        ...baseMeta,
        kind: 'micro_cloze_input',
        estimatedSec: 25,
        headline: cleanPlainTextForHeadline(block.title || input.chapter.title, 68),
        associativeHook: truncateRichTextSafely(
          block.associativeHook || block.prompt || 'Доповни пропуск у правилі:',
          110
        ),
        bodyText: masked,
        interaction: {
          kind: 'micro_cloze_input',
          prompt: truncateRichTextSafely(block.prompt || 'Обери або впиши пропуск:', 95),
          templateText: masked,
          expectedAnswer: expected,
          chips,
          explanation: truncateRichTextSafely(
            interpolateVarTemplate(block.explanation || `Правильно: ${expected}`, vars),
            145
          ),
          vars: block.vars,
          hasVarRegen: variability.hasVariability,
        },
      });
      return;
    }

    if (
      input.includeSandboxStubs &&
      (block.type === 'block_interactive_sandbox' || block.type === 'sandbox') &&
      block.engineId
    ) {
      const instruction = truncateRichTextSafely(
        interpolateVarTemplate(block.instruction || block.title || 'Міні-дія у лабораторії', vars),
        160
      );
      if (!instruction || toVisiblePlainText(instruction).length < 20) return;
      autoFrames.push({
        ...baseMeta,
        kind: 'micro_sandbox',
        estimatedSec: 30,
        headline: cleanPlainTextForHeadline(block.title || `Практика: ${input.chapter.title}`, 70),
        associativeHook: truncateRichTextSafely(
          block.associativeHook || 'Інтерактивна модель: відчуй правило на практиці.',
          120
        ),
        bodyText: instruction,
        interaction: {
          kind: 'micro_sandbox',
          engineId: block.engineId,
          instruction,
          config: (block.config || block.engineConfig || {}) as Record<string, unknown>,
          sandboxPalette: block.sandboxPalette,
        },
      });
      return;
    }

    if (block.type === 'block_text_marking' && block.sentence) {
      const parsedTokens = parseMarkingSentenceToMicroTokens(
        interpolateVarTemplate(block.sentence, vars),
        block.targetTokens
      );
      if (parsedTokens.length === 0 || parsedTokens.length > 14) return;
      const rawTools = Array.isArray(block.availableTools) ? block.availableTools : [];
      const toolIds = rawTools.slice(0, 5);
      if (toolIds.length === 0) return;
      const tools = toolIds.map((id: string) => resolveMicroToolMeta(id));
      const prompt = truncateRichTextSafely(
        interpolateVarTemplate(block.prompt || 'Торкнись слів і познач потрібні елементи:', vars),
        125
      );
      const explanation = truncateRichTextSafely(
        interpolateVarTemplate(block.explanation || 'Перевір підказки й зв’язок між словами.', vars),
        150
      );

      autoFrames.push({
        ...baseMeta,
        kind: 'touch_micro',
        estimatedSec: 30,
        headline: cleanPlainTextForHeadline(block.title || input.chapter.title, 70),
        associativeHook: truncateRichTextSafely(
          block.associativeHook || 'Сенсорний розбір у 2 дотики:',
          110
        ),
        bodyText: prompt,
        interaction: {
          kind: 'touch_micro',
          mode: 'token_mark_tap',
          prompt,
          explanation,
          tokenMarkingData: {
            tokens: parsedTokens,
            tools,
          },
        },
      });
    }
  });

  const combined = [...manualFrames, ...autoFrames].map((f) =>
    sanitizeMicroFrameDisplayLabels(f, safeSubjectTitle)
  );
  return assignChainOrdering(combined);
}

const MICRO_MARK_TOOLS: Record<string, { label: string; preview: string }> = {
  subj: { label: 'Підмет', preview: '───' },
  pred: { label: 'Присудок', preview: '═══' },
  attr: { label: 'Означення', preview: '〰' },
  obj: { label: 'Додаток', preview: '- - -' },
  adv: { label: 'Обставина', preview: '─·─·' },
  ortho: { label: 'Орфограма', preview: '[…]' },
  prefix: { label: 'Префікс', preview: '¬' },
  root: { label: 'Корінь', preview: '⌒' },
  suffix: { label: 'Суфікс', preview: '∧' },
  ending: { label: 'Закінч.', preview: '□' },
  stem: { label: 'Основа', preview: '⊔' },
  postfix: { label: 'Постфікс', preview: '⌝' },
  key_term: { label: 'Термін', preview: '◆' },
  thesis: { label: 'Теза', preview: '★' },
  fact: { label: 'Факт', preview: '◈' },
  cause: { label: 'Причина', preview: '→' },
  rule: { label: 'Правило', preview: '⚖️' },
  evidence: { label: 'Доказ', preview: '📌' },
  warn: { label: 'Ризик', preview: '⚠️' },
};

function resolveMicroToolMeta(id: string): { id: string; label: string; preview: string } {
  const norm = String(id || '').trim().toLowerCase();
  const found = MICRO_MARK_TOOLS[norm];
  if (found) return { id: norm, ...found };
  return {
    id: norm || 'mark',
    label: /[а-яА-ЯіІїЇєЄґҐ]/.test(id) ? id : norm || 'Мітка',
    preview: '•',
  };
}

function parseMarkingSentenceToMicroTokens(
  sentence: string,
  targetTokens?: Array<{ index: number; word: string; role: string }>
): MicroTouchTokenItem[] {
  const result: MicroTouchTokenItem[] = [];
  const markerRegex = /\[\[([a-zA-Z_][a-zA-Z0-9_]*):((?:(?!\]\]).)+)\]\]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushWords = (chunk: string, role: string | null) => {
    chunk
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w) => {
        if (role === null && /^[.,!?;:…—–-]+$/.test(w) && result.length > 0) {
          result[result.length - 1].text += w;
        } else {
          result.push({ text: w, targetRole: role });
        }
      });
  };

  while ((match = markerRegex.exec(sentence)) !== null) {
    if (match.index > lastIndex) {
      pushWords(sentence.slice(lastIndex, match.index), null);
    }
    const rawRole = match[1].trim().toLowerCase();
    const body = match[2];
    if (rawRole === 'morpheme_parts' || rawRole === 'morpheme_word') {
      const parts = body.split('|').map((p) => p.trim()).filter(Boolean);
      parts.forEach((part, pIdx) => {
        const cIdx = part.indexOf(':');
        const partRole = cIdx > 0 ? part.slice(0, cIdx).trim().toLowerCase() : 'root';
        const partText = cIdx > 0 ? part.slice(cIdx + 1) : part;
        result.push({
          text: partText,
          targetRole: partRole,
          joinWithNext: pIdx < parts.length - 1,
        });
      });
    } else {
      pushWords(body, rawRole);
    }
    lastIndex = markerRegex.lastIndex;
  }

  if (lastIndex < sentence.length) {
    pushWords(sentence.slice(lastIndex), null);
  }

  if (Array.isArray(targetTokens) && targetTokens.length > 0) {
    targetTokens.forEach((tt) => {
      if (result[tt.index]) {
        result[tt.index].targetRole = String(tt.role).trim().toLowerCase();
      }
    });
  }

  return result;
}

const KIND_ORDER: Record<MicroFrame['kind'], number> = {
  associative_anchor: 1,
  express_concept: 2,
  vocabulary_card: 2,
  quick_check: 3,
  micro_cloze_input: 3,
  touch_micro: 3,
  micro_sandbox: 4,
};

export function assignChainOrdering(frames: MicroFrame[]): MicroFrame[] {
  const byChain = new Map<string, MicroFrame[]>();
  frames.forEach((f) => {
    const cId = f.chainId || `single::${f.id}`;
    const list = byChain.get(cId);
    if (list) list.push(f);
    else byChain.set(cId, [f]);
  });

  const result: MicroFrame[] = [];
  byChain.forEach((group, cId) => {
    const sorted = [...group].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
    const total = sorted.length;
    sorted.forEach((f, idx) => {
      result.push({
        ...f,
        chainId: cId,
        chainOrder: idx + 1,
        chainTotal: total,
      });
    });
  });

  return result;
}

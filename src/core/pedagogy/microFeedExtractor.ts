import { StoryBlock } from '../contracts/campaign.contract';
import {
  MicroAnchorSpec,
  MicroFrame,
  MicroFrameInteraction,
  MicroTouchTokenItem,
} from '../contracts/microFeed.contract';
import { Chapter } from '../../curriculum/types';
import { generateVarScope, interpolateVarTemplate } from '../vars/var-engine';
import { resolveBlockVariability } from '../vars/variabilityStrategy';
import { buildQuizOptionsWithAntiGuessing, seededShuffle } from '../vars/distractorGenerator';
import {
  resolveDisplayChapterTitle,
  resolveDisplayGradeLabel,
  resolveDisplaySubjectTitle,
  sanitizeMicroFrameDisplayLabels,
} from './microFeedDisplayLabels';
import { resolveBlockRoleTag } from '../../features/story-player/blocks/blockCapabilities';

const WIDGET_TOKEN_RE = /\{\{[^{}]+\}\}/;
const WIDGET_TOKEN_GLOBAL_RE = /\{\{[^{}]+\}\}/g;
const BRACKET_MARKER_RE =
  /\[\[(?:ortho|morpheme|thesis|term|rule|quote|warn|fact|cause|evidence|key_term):([^\]]+)\]\]/gi;

function cleanFullTextForStudent(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let text = raw.replace(WIDGET_TOKEN_GLOBAL_RE, ' ');

  // Preserve $...$ / $$...$$ spans while stripping markdown ** and *
  const mathTokens: string[] = [];
  text = text.replace(/\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/g, (m) => {
    const idx = mathTokens.push(m) - 1;
    return `__MATH_TOK_${idx}__`;
  });

  text = text
    .replace(/\[\[([a-zA-Z_][a-zA-Z0-9_]*):((?:(?!\]\]).)+)\]\]/g, (_m, tag: string, body: string) => {
      if (tag.toLowerCase() === 'morpheme' && body.includes('|')) {
        return body
          .split('|')
          .map((part) => {
            const idx = part.indexOf(':');
            return idx > 0 ? part.slice(idx + 1) : part;
          })
          .join('');
      }
      return body.trim();
    })
    .replace(/\[\[((?:(?!\]\]).)+)\]\]/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1');

  text = text.replace(/__MATH_TOK_(\d+)__/g, (_m, idxStr: string) => mathTokens[Number(idxStr)] || '');

  return text.replace(/\s+/g, ' ').trim();
}

function cleanTextForStudent(raw: unknown, maxLen: number = 150): string {
  const cleaned = cleanFullTextForStudent(raw);
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;

  let cut = cleaned.slice(0, maxLen - 1);
  // Prevent truncating inside an inline/display math delimiter ($...$ or $$...$$)
  const dollarMatches = cut.match(/\$\$/g);
  const withoutDouble = cut.replace(/\$\$/g, '');
  const singleDollarCount = (withoutDouble.match(/\$/g) || []).length;
  if ((dollarMatches && dollarMatches.length % 2 === 1) || singleDollarCount % 2 === 1) {
    const lastDollar = cut.lastIndexOf('$');
    if (lastDollar > 12) {
      cut = cut.slice(0, lastDollar);
    } else {
      cut = cut.replace(/\$/g, '');
    }
  }
  return `${cut.trimEnd()}…`;
}

function extractInlineWidget(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const match = raw.match(WIDGET_TOKEN_RE);
  return match ? match[0] : undefined;
}

function countInlineWidgets(raw: unknown): number {
  if (typeof raw !== 'string' || !raw) return 0;
  const matches = raw.match(WIDGET_TOKEN_GLOBAL_RE);
  return matches ? matches.length : 0;
}

function splitSentences(text: string): string[] {
  if (!text) return [];
  return text
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractFirstCompletedSentence(raw: unknown, maxLen: number = 140): string {
  const cleaned = cleanFullTextForStudent(raw);
  if (!cleaned) return '';
  const sentences = splitSentences(cleaned);
  if (sentences.length === 0) return cleanTextForStudent(cleaned, maxLen);
  const first = sentences[0];
  if (first.length <= maxLen) return first;
  return cleanTextForStudent(first, maxLen);
}

function limitToThesisBudget(raw: unknown, maxLen: number = 150, maxSentences: number = 2): string {
  const cleaned = cleanFullTextForStudent(raw);
  if (!cleaned) return '';
  const sentences = splitSentences(cleaned);
  if (sentences.length <= maxSentences && cleaned.length <= maxLen) {
    return cleaned;
  }
  const picked: string[] = [];
  for (const s of sentences.slice(0, maxSentences)) {
    const candidate = [...picked, s].join(' ').trim();
    if (candidate.length <= maxLen || picked.length === 0) {
      picked.push(s);
    } else {
      break;
    }
  }
  return cleanTextForStudent(picked.join(' ') || cleaned, maxLen);
}

/**
 * Checks whether an untagged theory/anchor block exceeds the clean auto-micro density budget
 * (max 1 focused thought: <= 250 chars raw, <= 1 inline widget, <= 2 breakdown steps with formula, <= 3 sentences).
 */
export function isBlockOverloadedForAutoMicro(
  block: Record<string, any> | null | undefined
): boolean {
  if (!block || typeof block !== 'object') return false;
  if (block.type !== 'block_theory_rule' && block.type !== 'block_anchor_fact') return false;
  if (block.microEligible === false) return false;
  if (typeof block.microSummary === 'string' && block.microSummary.trim().length > 0) {
    return false;
  }

  const rawBody = String(block.ruleSummary || block.contentSummary || block.factText || '');
  const rawVisual = String(block.anchorVisualHint || '');
  const cleanFull = cleanFullTextForStudent(rawBody);
  const widgetCount = countInlineWidgets(rawBody) + countInlineWidgets(rawVisual);
  const stepsCount = Array.isArray(block.stepByStepBreakdown) ? block.stepByStepBreakdown.length : 0;
  const sentencesCount = splitSentences(cleanFull).length;

  if (cleanFull.length > 250) return true;
  if (widgetCount > 1) return true;
  if (block.formulaText && stepsCount > 2) return true;
  if (stepsCount > 3) return true;
  if (sentencesCount > 3) return true;
  return false;
}

export interface ChapterExtractInput {
  chapter: Chapter;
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
      headline: spec.title,
      associativeHook: spec.associativeHook,
      bodyText: spec.explanation || input.chapter.description || spec.associativeHook,
      fullBodyText: cleanFullTextForStudent(
        spec.explanation || input.chapter.lesson?.storyText || input.chapter.description || spec.associativeHook
      ),
      illustrationKind: spec.illustrationKind,
      inlineWidgetMarkup: extractInlineWidget(spec.anchorVisualHint),
      interaction: {
        kind: 'self_recall',
        prompt: `Ключовий образ теми «${safeChapterTitle}»:`,
        revealText: spec.explanation || spec.associativeHook,
        actionLabel: 'Зрозумів, закріпити образ',
      },
    })
  );

  if (spec.miniCheck) {
    const vars = spec.miniCheck.vars
      ? generateVarScope(spec.miniCheck.vars as any, {
          seedContext: { lessonId: input.chapter.id, variantNonce: input.variantNonce || 0 },
        })
      : {};
    const qText = interpolateVarTemplate(spec.miniCheck.question, vars);
    const hasOptions = Array.isArray(spec.miniCheck.options) && spec.miniCheck.options.length >= 2;
    const interaction: MicroFrameInteraction = hasOptions
      ? {
          kind: 'quick_check',
          question: qText,
          options: spec.miniCheck.options!.map((o) => interpolateVarTemplate(o, vars)),
          correctIndex: spec.miniCheck.correctIndex ?? 0,
          explanation: interpolateVarTemplate(
            spec.miniCheck.explanation || spec.explanation || spec.associativeHook,
            vars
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
          explanation: interpolateVarTemplate(
            spec.miniCheck.explanation || spec.associativeHook,
            vars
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
      headline: `Перевірка: ${spec.title}`,
      associativeHook: spec.associativeHook,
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
    const block = variability.step as any;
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
      const headline = cleanTextForStudent(
        interpolateVarTemplate(block.headline || input.chapter.title, vars),
        76
      );
      const rawSource = interpolateVarTemplate(
        block.microSummary || block.contentSummary || block.factText || '',
        vars
      );
      const summary = hasExplicitMicro
        ? cleanTextForStudent(rawSource, 150)
        : overloaded
        ? extractFirstCompletedSentence(rawSource, 140)
        : limitToThesisBudget(rawSource, 150, 2);

      const widgetCount = countInlineWidgets(rawSource) + countInlineWidgets(block.anchorVisualHint);
      const widget =
        overloaded && !hasExplicitMicro && widgetCount > 1
          ? undefined
          : extractInlineWidget(block.anchorVisualHint) || extractInlineWidget(rawSource);
      const formula = block.formulaText ? interpolateVarTemplate(block.formulaText, vars) : undefined;
      if (!summary || (summary.length < 24 && !widget && !formula)) return;
      if (overloaded && !hasExplicitMicro && summary.length < 24) return;

      const hook = cleanTextForStudent(
        block.associativeHook || summary,
        150
      );
      const rawFull = cleanFullTextForStudent(
        interpolateVarTemplate(
          block.contentSummary || block.factText || block.microSummary || '',
          vars
        )
      );
      const stepHighlights =
        overloaded && !hasExplicitMicro
          ? undefined
          : block.stepByStepBreakdown
              ?.slice(0, 3)
              .map((s: string) => cleanTextForStudent(interpolateVarTemplate(s, vars), 120))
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
      const rawRule = interpolateVarTemplate(block.microSummary || block.ruleSummary, vars);
      const summary = hasExplicitMicro
        ? cleanTextForStudent(rawRule, 150)
        : overloaded
        ? extractFirstCompletedSentence(rawRule, 140)
        : limitToThesisBudget(rawRule, 150, 2);

      const widgetCount = countInlineWidgets(rawRule) + countInlineWidgets(block.anchorVisualHint);
      const widget =
        overloaded && !hasExplicitMicro && widgetCount > 1
          ? undefined
          : extractInlineWidget(block.anchorVisualHint) || extractInlineWidget(rawRule);
      const formula = block.formulaText ? interpolateVarTemplate(block.formulaText, vars) : undefined;
      if (!summary || (summary.length < 24 && !widget && !formula)) return;
      if (overloaded && !hasExplicitMicro && summary.length < 24) return;

      const rawFullRule = cleanFullTextForStudent(
        interpolateVarTemplate(block.ruleSummary || block.microSummary || '', vars)
      );
      const stepHighlights =
        overloaded && !hasExplicitMicro
          ? undefined
          : block.stepByStepBreakdown
              ?.slice(0, 3)
              .map((s: string) => cleanTextForStudent(interpolateVarTemplate(s, vars), 120))
              .filter(Boolean);

      autoFrames.push({
        ...baseMeta,
        kind: 'express_concept',
        estimatedSec: 20,
        headline: cleanTextForStudent(interpolateVarTemplate(block.title, vars), 76),
        associativeHook: cleanTextForStudent(
          block.associativeHook || summary,
          150
        ),
        bodyText: summary,
        fullBodyText: rawFullRule && rawFullRule !== summary ? rawFullRule : undefined,
        formulaText: formula,
        inlineWidgetMarkup: widget,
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
      BRACKET_MARKER_RE.lastIndex = 0;
      const body = block.microSummary
        ? cleanTextForStudent(interpolateVarTemplate(block.microSummary, vars), 145)
        : limitToThesisBudget(interpolateVarTemplate(block.text, vars), 145, 2);
      const rawFullDialogue = cleanFullTextForStudent(
        interpolateVarTemplate(block.text || block.microSummary || '', vars)
      );
      if (!body || body.length < 20) return;
      autoFrames.push({
        ...baseMeta,
        kind: 'associative_anchor',
        estimatedSec: 15,
        headline: cleanTextForStudent(`${block.speaker}: ключова думка`, 70),
        associativeHook: cleanTextForStudent(block.associativeHook || body, 120),
        bodyText: body,
        fullBodyText: rawFullDialogue.length > body.length ? rawFullDialogue : undefined,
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
      const qText = cleanTextForStudent(interpolateVarTemplate(qRaw, vars), 135);
      if (!qText || !Array.isArray(block.options) || block.options.length < 2) return;
      const built = buildQuizOptionsWithAntiGuessing({
        rawOptions: block.options,
        correctIndex: block.correctIndex,
        correctIndices: block.correctIndices,
        multiSelect: block.multiSelect,
        distractorSpecs: block.distractorSpecs,
        vars,
        seed: `${input.chapter.id}::${block.id || stepIdx}::${nonce}`,
        defaultTheoryRefId: block.theoryRefId,
        maxWrongOptions: variability.maxWrongOptions,
      });
      const options = built.options.slice(0, 5).map((o) => cleanTextForStudent(o.text, 70));
      const safeCorrect =
        built.correctIndex >= 0 && built.correctIndex < options.length ? built.correctIndex : 0;

      autoFrames.push({
        ...baseMeta,
        kind: 'quick_check',
        estimatedSec: 25,
        headline: cleanTextForStudent(input.chapter.title, 68),
        associativeHook: cleanTextForStudent(
          block.associativeHook || 'Швидка перевірка без тиску:',
          110
        ),
        bodyText: qText,
        interaction: {
          kind: 'quick_check',
          question: qText,
          options,
          correctIndex: safeCorrect,
          explanation: cleanTextForStudent(
            interpolateVarTemplate(
              block.explanation || block.feedbackSuccess || 'Чудово! Рухаємось далі.',
              vars
            ),
            150
          ),
          diagnosticTraps: block.diagnosticTraps?.map((t: any) => ({
            optionIndex: t.optionIndex,
            matchAnswer: t.matchAnswer,
            misconceptionTag: t.misconceptionTag,
            feedback: cleanTextForStudent(interpolateVarTemplate(t.diagnosticFeedback, vars), 140),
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
      if (!tokenMatch || template.length > 175) return;
      const expected = tokenMatch[1].split('|')[0].trim();
      const masked = cleanTextForStudent(template.replace(tokenMatch[0], '___'), 160);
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
        headline: cleanTextForStudent(block.title || input.chapter.title, 68),
        associativeHook: cleanTextForStudent(
          block.associativeHook || block.prompt || 'Доповни пропуск у правилі:',
          110
        ),
        bodyText: masked,
        interaction: {
          kind: 'micro_cloze_input',
          prompt: cleanTextForStudent(block.prompt || 'Обери або впиши пропуск:', 95),
          templateText: masked,
          expectedAnswer: expected,
          chips,
          explanation: cleanTextForStudent(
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
      const instruction = cleanTextForStudent(
        interpolateVarTemplate(block.instruction || block.title || 'Міні-дія у лабораторії', vars),
        160
      );
      if (!instruction || instruction.length < 20) return;
      autoFrames.push({
        ...baseMeta,
        kind: 'micro_sandbox',
        estimatedSec: 30,
        headline: cleanTextForStudent(block.title || `Практика: ${input.chapter.title}`, 70),
        associativeHook: cleanTextForStudent(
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
      const prompt = cleanTextForStudent(
        interpolateVarTemplate(block.prompt || 'Торкнись слів і познач потрібні елементи:', vars),
        125
      );
      const explanation = cleanTextForStudent(
        interpolateVarTemplate(block.explanation || 'Перевір підказки й зв’язок між словами.', vars),
        150
      );

      autoFrames.push({
        ...baseMeta,
        kind: 'touch_micro',
        estimatedSec: 30,
        headline: cleanTextForStudent(block.title || input.chapter.title, 70),
        associativeHook: cleanTextForStudent(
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
  attr: { label: 'Означення', preview: '〰️' },
  obj: { label: 'Додаток', preview: '- -' },
  adv: { label: 'Обставина', preview: '─·' },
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

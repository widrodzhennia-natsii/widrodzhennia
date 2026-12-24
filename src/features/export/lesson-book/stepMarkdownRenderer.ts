import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { splitFormulaSegments } from '../../../core/utils/formatMathAndNewlines';
import { stripInlineMarkup } from '../../../core/utils/stripInlineMarkup';
import {
  extractAnchorFactSummary,
  extractFallbackBodyText,
  extractStepLabel,
  extractTheoryRuleSummary,
} from '../../story-player/blocks/blockCapabilities';
import { renderExportRichMarkdown } from '../rich-text';
import {
  buildBlueprintMarkdown,
  INTERACTIVE_APP_NOTE,
  resolveExportStep,
} from './stepExportHelpers';
import type { ExportAnswerKeyEntry } from './types';

interface ExportQuizOption {
  text?: string;
  isCorrect?: boolean;
}

interface ExportBranchChoice {
  label?: string;
  outcomeText?: string;
}

type ExportStepMarkdownView = StoryBlock & {
  speaker?: string;
  text?: string;
  content?: string;
  title?: string;
  headline?: string;
  locationLabel?: string;
  codeSnippet?: string;
  codeLanguage?: string;
  formulaText?: string;
  blueprint?: Record<string, unknown>;
  geometry?: Record<string, unknown>;
  stepByStepBreakdown?: string[];
  instruction?: string;
  prompt?: string;
  question?: string;
  options?: Array<string | ExportQuizOption>;
  correctIndices?: number[];
  correctIndex?: number;
  explanation?: string;
  feedbackSuccess?: string;
  scenarioPrompt?: string;
  choices?: ExportBranchChoice[];
  notebookPrompt?: string;
  contextStory?: string;
  correctAnswer?: string | number;
  expectedValue?: string | number;
  expected?: string | number;
  validation?: { expected?: string | number };
  unit?: string;
  [key: string]: unknown;
};

export function renderStepMarkdown(
  rawStep: StoryBlock,
  stepIdx: number,
  lessonId: string,
  collectedAnswers: ExportAnswerKeyEntry[],
  includeWidgetStoryboards = false
): string {
  const step = resolveExportStep(rawStep, lessonId, stepIdx);
  const s = step as unknown as ExportStepMarkdownView;
  const t = step.type;
  const parts: string[] = [];

  if (t === 'block_dialogue' || t === 'dialogue') {
    parts.push(`**💬 ${s.speaker || 'Наставник'}:** ${renderExportRichMarkdown(s.text || s.content || s.title || '', undefined, undefined, includeWidgetStoryboards)}`);
  } else if (t === 'block_anchor_fact') {
    parts.push(`### 📜 ${s.headline || s.locationLabel || `Етап ${stepIdx + 1}`}`);
    parts.push(renderExportRichMarkdown(extractAnchorFactSummary(s), s.codeSnippet, s.codeLanguage, includeWidgetStoryboards));
    if (s.formulaText) parts.push(`\n**Формула:** ${stripInlineMarkup(splitFormulaSegments(s.formulaText).join(' | '))}`);
    const bpMd = buildBlueprintMarkdown(s.blueprint || s.geometry);
    if (bpMd) parts.push(bpMd);
    if (Array.isArray(s.stepByStepBreakdown) && s.stepByStepBreakdown.length > 0) {
      parts.push(s.stepByStepBreakdown.map((item: string, i: number) => `${i + 1}. ${renderExportRichMarkdown(item, undefined, undefined, includeWidgetStoryboards)}`).join('\n'));
    }
  } else if (t === 'block_theory_rule') {
    parts.push(`### 📖 ${s.title || `Опорний конспект ${stepIdx + 1}`}`);
    parts.push(renderExportRichMarkdown(extractTheoryRuleSummary(s), s.codeSnippet, s.codeLanguage, includeWidgetStoryboards));
    if (s.formulaText) parts.push(`\n**Формула:** ${stripInlineMarkup(splitFormulaSegments(s.formulaText).join(' | '))}`);
    const bpMd = buildBlueprintMarkdown(s.blueprint || s.geometry);
    if (bpMd) parts.push(bpMd);
    if (Array.isArray(s.stepByStepBreakdown) && s.stepByStepBreakdown.length > 0) {
      parts.push('**Покроковий алгоритм:**\n' + s.stepByStepBreakdown.map((item: string, i: number) => `${i + 1}. ${renderExportRichMarkdown(item, undefined, undefined, includeWidgetStoryboards)}`).join('\n'));
    }
  } else if (t === 'block_interactive_sandbox' || t === 'sandbox') {
    parts.push(`### 🧪 Інтерактивна модель${s.title ? `: ${s.title}` : ''}`);
    parts.push(renderExportRichMarkdown(s.instruction || s.prompt || '', undefined, undefined, includeWidgetStoryboards));
    parts.push(`> *${INTERACTIVE_APP_NOTE}*`);
  } else if (t === 'block_recognition_quiz') {
    parts.push(`### 🎯 Тест (Крок ${stepIdx + 1}): ${renderExportRichMarkdown(s.question || s.prompt || '', s.codeSnippet, s.codeLanguage)}`);
    const opts = Array.isArray(s.options) ? s.options : [];
    const correctSet = new Set<number>(
      Array.isArray(s.correctIndices) ? s.correctIndices : typeof s.correctIndex === 'number' ? [s.correctIndex] : []
    );
    const correctLabels: string[] = [];
    opts.forEach((opt, idx) => {
      const txt = typeof opt === 'string' ? opt : opt?.text || '';
      const isOk = typeof opt === 'object' && opt?.isCorrect !== undefined ? Boolean(opt.isCorrect) : correctSet.has(idx);
      parts.push(`- ${String.fromCharCode(65 + idx)}. ${renderExportRichMarkdown(txt)}`);
      if (isOk) correctLabels.push(`${String.fromCharCode(65 + idx)}. ${txt}`);
    });
    if (correctLabels.length > 0 || s.explanation || s.feedbackSuccess) {
      collectedAnswers.push({
        stepNumber: stepIdx + 1,
        questionLabel: s.title || 'Тест',
        answerText: correctLabels.join('; '),
        explanation: s.explanation || s.feedbackSuccess,
      });
    }
  } else if (t === 'block_branching_decision') {
    parts.push(`### 🔀 ${s.title || 'Симуляція рішень'}`);
    parts.push(renderExportRichMarkdown(s.scenarioPrompt || ''));
    if (Array.isArray(s.choices)) {
      s.choices.forEach((ch, cIdx: number) => {
        parts.push(`- **Варіант ${cIdx + 1} (${ch.label}):** ${renderExportRichMarkdown(ch.outcomeText || '')}`);
      });
    }
  } else if (t === 'block_notebook_task' || t === 'block_boss_challenge') {
    parts.push(`### ${t === 'block_boss_challenge' ? '🏆 Самостійна робота' : '📝 Практичне завдання'} (Крок ${stepIdx + 1})${s.title ? `: ${s.title}` : ''}`);
    parts.push(renderExportRichMarkdown(s.notebookPrompt || s.instruction || s.prompt || s.contextStory || '', s.codeSnippet, s.codeLanguage));
    const bpMd = buildBlueprintMarkdown(s.blueprint || s.geometry);
    if (bpMd) parts.push(bpMd);
    const target = s.correctAnswer ?? s.expectedValue ?? s.expected ?? s.validation?.expected;
    if (target !== undefined && String(target).trim() !== '') {
      collectedAnswers.push({
        stepNumber: stepIdx + 1,
        questionLabel: s.title || 'Практичне завдання',
        answerText: `${target}${s.unit ? ` ${s.unit}` : ''}`,
      });
    }
  } else {
    const label = extractStepLabel(step);
    if (label) parts.push(`### ${label}`);
    const fb = extractFallbackBodyText(s);
    if (fb) parts.push(renderExportRichMarkdown(fb, s.codeSnippet, s.codeLanguage));
  }

  return parts.filter(Boolean).join('\n\n');
}

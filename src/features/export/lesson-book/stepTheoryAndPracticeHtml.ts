import { StoryBlock } from '../../../core/contracts/campaign.contract';
import {
  extractAnchorFactSummary,
  extractTheoryRuleSummary,
} from '../../story-player/blocks/blockCapabilities';
import { buildTaskIllustrationExportHtml } from '../../story-player/diagrams/taskIllustrationSvg';
import { ExportThemePalette } from '../exportThemeStyles';
import { escapeHtml, renderExportRichHtml } from '../rich-text';
import { buildStandaloneEngineSchematicSvg } from '../snapshotters';
import {
  buildBlueprintHtml,
  formatEnginePreviewList,
  INTERACTIVE_APP_NOTE,
  renderFormulaBlockHtml,
} from './stepExportHelpers';
import type { ExportAnswerKeyEntry } from './types';

import type { TaskIllustrationSpec } from '../../../core/contracts/campaign.contract';

interface ExportCoreQuizOption {
  text?: string;
  isCorrect?: boolean;
}

interface ExportCalcStep {
  label: string;
  prompt: string;
  correctAnswer?: string | number;
  unit?: string;
}

type ExportCoreStepView = StoryBlock & {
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
  illustration?: TaskIllustrationSpec;
  stepByStepBreakdown?: string[];
  engineId?: string;
  engineConfig?: Record<string, unknown>;
  config?: Record<string, unknown>;
  instruction?: string;
  prompt?: string;
  question?: string;
  options?: Array<string | ExportCoreQuizOption>;
  correctIndices?: number[];
  correctIndex?: number;
  explanation?: string;
  feedbackSuccess?: string;
  notebookPrompt?: string;
  contextStory?: string;
  calculationSteps?: ExportCalcStep[];
  scaffoldTemplate?: string;
  correctAnswer?: string | number;
  expectedValue?: string | number;
  expected?: string | number;
  validation?: { expected?: string | number };
  unit?: string;
  [key: string]: unknown;
};

export function renderCoreStepHtml(
  step: StoryBlock,
  stepIdx: number,
  visualHtml: string,
  collectedAnswers: ExportAnswerKeyEntry[],
  palette: ExportThemePalette,
  includeWidgetStoryboards: boolean
): string | null {
  const s = step as unknown as ExportCoreStepView;
  const t = step.type;

  if (t === 'block_dialogue' || t === 'dialogue') {
    return `
      <section class="export-step export-step--dialogue">
        <div class="export-step-tag">💬 ${escapeHtml(s.speaker || 'Наставник')}</div>
        <div class="export-step-body">${renderExportRichHtml(
          s.text || s.content || s.title || '',
          undefined,
          undefined,
          palette,
          includeWidgetStoryboards
        )}</div>
        ${visualHtml}
      </section>`;
  }

  if (t === 'block_anchor_fact') {
    const body = extractAnchorFactSummary(s);
    const stepsList = Array.isArray(s.stepByStepBreakdown) && s.stepByStepBreakdown.length > 0
      ? `<ol>${s.stepByStepBreakdown
          .map(
            (item: string) =>
              `<li>${renderExportRichHtml(item, undefined, undefined, palette, includeWidgetStoryboards)}</li>`
          )
          .join('')}</ol>`
      : '';
    return `
      <section class="export-step export-step--theory">
        <div class="export-step-tag">📜 ${escapeHtml(s.locationLabel || 'Контекст уроку')}</div>
        ${s.headline ? `<h3>${escapeHtml(s.headline)}</h3>` : ''}
        <div class="export-step-body">${renderExportRichHtml(
          body,
          s.codeSnippet,
          s.codeLanguage,
          palette,
          includeWidgetStoryboards
        )}</div>
        ${s.formulaText ? renderFormulaBlockHtml(String(s.formulaText), palette, includeWidgetStoryboards) : ''}
        ${buildBlueprintHtml(s.blueprint || s.geometry, palette)}
        ${stepsList}
        ${visualHtml}
      </section>`;
  }

  if (t === 'block_theory_rule') {
    const body = extractTheoryRuleSummary(s);
    const stepsList = Array.isArray(s.stepByStepBreakdown) && s.stepByStepBreakdown.length > 0
      ? `<div class="export-sublabel">Покроковий алгоритм:</div><ol>${s.stepByStepBreakdown
          .map(
            (item: string) =>
              `<li>${renderExportRichHtml(item, undefined, undefined, palette, includeWidgetStoryboards)}</li>`
          )
          .join('')}</ol>`
      : '';
    return `
      <section class="export-step export-step--theory">
        <div class="export-step-tag">📖 Опорний конспект</div>
        ${s.title ? `<h3>${escapeHtml(s.title)}</h3>` : ''}
        <div class="export-step-body">${renderExportRichHtml(
          body,
          s.codeSnippet,
          s.codeLanguage,
          palette,
          includeWidgetStoryboards
        )}</div>
        ${s.formulaText ? renderFormulaBlockHtml(String(s.formulaText), palette, includeWidgetStoryboards) : ''}
        ${buildBlueprintHtml(s.blueprint || s.geometry, palette)}
        ${buildTaskIllustrationExportHtml(s.illustration, palette)}
        ${stepsList}
        ${visualHtml}
      </section>`;
  }

  if (t === 'block_interactive_sandbox' || t === 'sandbox') {
    const fallbackEngineSvg = !visualHtml
      ? buildStandaloneEngineSchematicSvg(
          s.engineId,
          s.engineConfig || s.config,
          s.title,
          palette
        )
      : '';
    return `
      <section class="export-step export-step--task">
        <div class="export-step-tag">🧪 Інтерактивна модель${s.title ? `: ${escapeHtml(s.title)}` : ''}</div>
        <div class="export-step-body">${renderExportRichHtml(
          s.instruction || s.prompt || '',
          undefined,
          undefined,
          palette,
          includeWidgetStoryboards
        )}</div>
        ${
          visualHtml ||
          `<div class="export-layer-window">
            ${fallbackEngineSvg ? `<div class="export-svg-box">${fallbackEngineSvg}</div>` : ''}
            ${formatEnginePreviewList(s)}
            <div class="export-interactive-note">${INTERACTIVE_APP_NOTE}</div>
          </div>`
        }
      </section>`;
  }

  if (t === 'block_recognition_quiz') {
    const opts = Array.isArray(s.options) ? s.options : [];
    const correctSet = new Set<number>(
      Array.isArray(s.correctIndices) ? s.correctIndices : typeof s.correctIndex === 'number' ? [s.correctIndex] : []
    );

    const correctLabels: string[] = [];
    opts.forEach((opt, idx) => {
      const txt = typeof opt === 'string' ? opt : opt?.text || '';
      const isOk = typeof opt === 'object' && opt?.isCorrect !== undefined ? Boolean(opt.isCorrect) : correctSet.has(idx);
      if (isOk) {
        correctLabels.push(`${String.fromCharCode(65 + idx)}. ${txt}`);
      }
    });

    if (correctLabels.length > 0 || s.explanation || s.feedbackSuccess) {
      collectedAnswers.push({
        stepNumber: stepIdx + 1,
        questionLabel: s.title || s.question || 'Тестове питання',
        answerText: correctLabels.join('; ') || 'Див. пояснення',
        explanation: s.explanation || s.feedbackSuccess,
      });
    }

    const optionTexts = opts.map((opt) => (typeof opt === 'string' ? opt : String(opt?.text || '')));
    const maxOptionLen = optionTexts.reduce((max, tStr) => Math.max(max, tStr.trim().length), 0);
    const gridClass =
      opts.length >= 2 && maxOptionLen <= 68
        ? 'export-options-grid--2col'
        : 'export-options-grid--1col';

    return `
      <section class="export-step export-step--task">
        <div class="export-step-tag">🎯 Перевірка розуміння (Крок ${stepIdx + 1})</div>
        <div class="export-step-body">${renderExportRichHtml(s.question || s.prompt || '', s.codeSnippet, s.codeLanguage, palette)}</div>
        ${buildTaskIllustrationExportHtml(s.illustration, palette)}
        <ul class="export-options-list ${gridClass}">
          ${optionTexts
            .map((txt, idx) => {
              return `<li class="export-option-card"><span class="export-option-letter">${String.fromCharCode(65 + idx)}.</span><div class="export-option-body">${renderExportRichHtml(txt, undefined, undefined, palette)}</div></li>`;
            })
            .join('')}
        </ul>
      </section>`;
  }

  if (t === 'block_notebook_task' || t === 'block_boss_challenge') {
    const prompt = s.notebookPrompt || s.instruction || s.prompt || s.contextStory || '';
    const target = s.correctAnswer ?? s.expectedValue ?? s.expected ?? s.validation?.expected;
    const unit = s.unit ? ` ${s.unit}` : '';
    const stepAnswers: string[] = [];

    const calcHtml = Array.isArray(s.calculationSteps) && s.calculationSteps.length > 0
      ? `<ol>${s.calculationSteps
          .map((cs) => {
            if (cs.correctAnswer !== undefined) {
              stepAnswers.push(`${cs.label}: ${cs.correctAnswer}${cs.unit ? ` ${cs.unit}` : ''}`);
            }
            return `<li><strong>${escapeHtml(cs.label)}:</strong> ${renderExportRichHtml(cs.prompt, undefined, undefined, palette)}</li>`;
          })
          .join('')}</ol>`
      : '';

    const combinedTarget =
      target !== undefined && String(target).trim() !== ''
        ? `${target}${unit}`
        : stepAnswers.join('; ');
    if (combinedTarget) {
      collectedAnswers.push({
        stepNumber: stepIdx + 1,
        questionLabel: s.title || 'Практичне завдання',
        answerText: combinedTarget,
        explanation: s.explanation,
      });
    }

    return `
      <section class="export-step export-step--task">
        <div class="export-step-tag">${t === 'block_boss_challenge' ? '🏆 Самостійна робота' : '📝 Практичне завдання'} (Крок ${stepIdx + 1})</div>
        ${s.title ? `<h3>${escapeHtml(s.title)}</h3>` : ''}
        ${s.contextStory && s.contextStory !== prompt ? `<div class="export-meta-line">${renderExportRichHtml(s.contextStory, undefined, undefined, palette)}</div>` : ''}
        <div class="export-step-body">${renderExportRichHtml(prompt, s.codeSnippet, s.codeLanguage, palette)}</div>
        ${buildBlueprintHtml(s.blueprint || s.geometry, palette)}
        ${buildTaskIllustrationExportHtml(s.illustration, palette)}
        ${calcHtml}
        ${s.scaffoldTemplate ? `<div class="export-layer-window"><strong>Шаблон запису:</strong> ${renderExportRichHtml(s.scaffoldTemplate, undefined, undefined, palette)}</div>` : ''}
        ${visualHtml}
      </section>`;
  }

  return null;
}

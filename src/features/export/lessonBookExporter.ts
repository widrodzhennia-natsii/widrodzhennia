import { StoryBlock } from '../../core/contracts/campaign.contract';
import { StoredBookReaderMark, StoredStudentNote } from '../../core/storage/db';
import { applyVarsToValue, generateVarScope } from '../../core/vars/var-engine';
import { resolveDomainGenerator } from '../../core/vars/domainGenerators';
import { saveExportFileAcrossRuntimes } from '../../core/runtime/platformBridge';
import { splitFormulaSegments } from '../../core/utils/formatMathAndNewlines';
import { stripInlineMarkup } from '../../core/utils/stripInlineMarkup';
import {
  extractAnchorFactSummary,
  extractFallbackBodyText,
  extractStepLabel,
  extractTheoryRuleSummary,
} from '../story-player/blocks/blockCapabilities';
import {
  formatBlueprintSpec,
  isInternalBlueprintMetaKey,
} from '../story-player/diagrams/blueprintSpecMeta';
import { buildTaskIllustrationExportHtml } from '../story-player/diagrams/taskIllustrationSvg';
import { resolveMetricLabel } from '../story-player/blocks/BranchConsequenceMap';
import {
  escapeHtml,
  formatLatexMathToExportHtml,
  renderExportRichHtml,
  renderExportRichMarkdown,
} from './exportRichTextUnroller';
import {
  BW_PRINT_PALETTE,
  ExportColorTheme,
  ExportTextAiriness,
  ExportThemePalette,
  ExportTypographyOptions,
  buildExportDocumentCss,
  resolveExportThemePalette,
} from './exportThemeStyles';
import {
  StepVisualSnapshot,
  buildStandaloneBlueprintSvg,
  buildStandaloneEngineSchematicSvg,
} from './exportSvgSnapshotters';

export interface ExportLessonEntry {
  lessonId: string;
  title: string;
  description?: string;
  storyText?: string;
  subjectLabel?: string;
  gradeLabel?: string;
  steps: StoryBlock[];
  readerMarks?: StoredBookReaderMark[];
  studentNotes?: StoredStudentNote[];
  stepSnapshots?: Record<number, StepVisualSnapshot[]>;
}

export interface ExportBookInput {
  bookTitle: string;
  gradeLabel?: string;
  authorLabel?: string;
  subjectCategory?: string;
  courseSubtitle?: string;
  courseTraits?: string[];
  suggestedFilenameBase?: string;
  description?: string;
  lessons: ExportLessonEntry[];
}

export interface LessonBookExportOptions {
  includeStudentNotes: boolean;
  includeAnswerKeys: boolean;
  includeWidgetStoryboards?: boolean;
  colorTheme?: ExportColorTheme;
  paletteOverride?: Partial<ExportThemePalette>;
  preserveFontSettings?: boolean;
  fontScale?: number;
  easyReadingFont?: boolean;
  textAiriness?: ExportTextAiriness;
}

export function extractExportTypographyOptions(
  options?: Partial<LessonBookExportOptions>
): ExportTypographyOptions {
  return {
    preserveFontSettings: options?.preserveFontSettings,
    fontScale: options?.fontScale,
    easyReadingFont: options?.easyReadingFont,
    textAiriness: options?.textAiriness,
  };
}

export function resolvePaletteFromExportOptions(
  options?: Partial<LessonBookExportOptions>
): ExportThemePalette {
  return resolveExportThemePalette(
    options?.colorTheme ?? 'bw',
    options?.paletteOverride,
    extractExportTypographyOptions(options)
  );
}

export interface ExportAnswerKeyEntry {
  stepNumber: number;
  questionLabel: string;
  answerText: string;
  explanation?: string;
}

function renderSingleFormulaSegment(
  rawFormula: string,
  palette: ExportThemePalette,
  includeWidgetStoryboards = false
): string {
  const trimmed = String(rawFormula || '').trim();
  if (!trimmed) return '';
  if (trimmed.includes('{{') || trimmed.includes('[[')) {
    return renderExportRichHtml(trimmed, undefined, undefined, palette, includeWidgetStoryboards);
  }
  const stripped = trimmed.replace(/^\$\$?|\$\$?$/g, '').trim();
  return formatLatexMathToExportHtml(stripped);
}

function renderFormulaBlockHtml(
  rawFormula: string,
  palette: ExportThemePalette,
  includeWidgetStoryboards = false
): string {
  const trimmed = String(rawFormula || '').trim();
  if (!trimmed) return '';

  // Split multi-rule formula summaries separated by ` | ` or real/escaped newlines (`\n`, `/n`)
  if (!trimmed.includes('{{')) {
    const parts = splitFormulaSegments(trimmed);
    if (parts.length > 1) {
      return `<div class="export-formula-grid">${parts
        .map(
          (part) =>
            `<span class="export-formula-chip">${renderSingleFormulaSegment(
              part,
              palette,
              includeWidgetStoryboards
            )}</span>`
        )
        .join('')}</div>`;
    }
    if (parts.length === 1) {
      return `<div class="export-formula-box">${renderSingleFormulaSegment(
        parts[0],
        palette,
        includeWidgetStoryboards
      )}</div>`;
    }
  }

  return `<div class="export-formula-box">${renderSingleFormulaSegment(
    trimmed,
    palette,
    includeWidgetStoryboards
  )}</div>`;
}

const NOTE_TYPE_NAMES: Record<string, string> = {
  thought: 'Думка',
  rule: 'Правило своїми словами',
  question: 'Запитання',
  conclusion: 'Висновок',
  oral: 'Усна практика',
};

const INTERACTIVE_APP_NOTE =
  '🖱️ Інтерактивна взаємодія з цією моделлю доступна у застосунку.';

function resolveExportStep(rawStep: StoryBlock, lessonId: string, stepIdx: number): StoryBlock {
  const blockId = rawStep.id || `step_${stepIdx}`;
  const hasVars = Boolean(
    (rawStep.vars && Object.keys(rawStep.vars).length > 0) ||
      rawStep.difficultyProfiles ||
      rawStep.domainGenerator ||
      rawStep.generatorSpecs
  );
  if (!hasVars) return rawStep;

  const domainScope = resolveDomainGenerator(
    rawStep.domainGenerator,
    `export::${blockId}::${lessonId}`
  );
  const scope = generateVarScope(
    { ...(rawStep.generatorSpecs?.vars || {}), ...(rawStep.vars || {}) },
    {
      difficultyProfiles: rawStep.difficultyProfiles,
      tier: 'core',
      where: rawStep.generatorSpecs?.where,
      domainVars: domainScope.vars,
      seedContext: { profileSeed: 'export', lessonId: blockId, chapterId: lessonId, variantNonce: 0 },
    }
  );
  return Object.keys(scope).length > 0 ? applyVarsToValue(rawStep, scope) : rawStep;
}

function buildBlueprintHtml(bp: any, palette: ExportThemePalette = BW_PRINT_PALETTE): string {
  if (!bp || typeof bp !== 'object') return '';
  const bpSvg = buildStandaloneBlueprintSvg(bp, palette);
  const specs =
    bp.specs && typeof bp.specs === 'object'
      ? Object.entries(bp.specs).filter(([k]) => !isInternalBlueprintMetaKey(k))
      : [];
  if (!bp.title && specs.length === 0 && !bpSvg) return '';
  const items = specs
    .map(([k, v]) => {
      const formatted = formatBlueprintSpec(k, v);
      return `<li><strong>${escapeHtml(formatted.label)}:</strong> ${escapeHtml(formatted.value)}</li>`;
    })
    .join('');
  return `
    <div class="export-layer-window">
      <div class="export-layer-badge">📐 Креслення${bp.title ? `: ${escapeHtml(bp.title)}` : ''}</div>
      ${bpSvg ? `<div class="export-svg-box">${bpSvg}</div>` : ''}
      ${items ? `<ul>${items}</ul>` : ''}
    </div>`;
}

function buildBlueprintMarkdown(bp: any): string {
  if (!bp || typeof bp !== 'object') return '';
  const specs =
    bp.specs && typeof bp.specs === 'object'
      ? Object.entries(bp.specs).filter(([k]) => !isInternalBlueprintMetaKey(k))
      : [];
  if (!bp.title && specs.length === 0) return '';
  const lines = [`**📐 Креслення${bp.title ? `: ${bp.title}` : ''}**`];
  specs.forEach(([k, v]) => {
    const formatted = formatBlueprintSpec(k, v);
    lines.push(`- **${formatted.label}:** ${formatted.value}`);
  });
  return lines.join('\n');
}

function renderSnapshotsHtml(snapshots?: StepVisualSnapshot[]): string {
  if (!snapshots || snapshots.length === 0) return '';
  return snapshots
    .map((snap) => {
      if (snap.kind === 'canvas' && snap.dataUrl) {
        return `
          <figure class="export-canvas-frame">
            <img src="${snap.dataUrl}" alt="${escapeHtml(snap.caption || 'Візуалізація інтерактивної моделі')}" />
            <figcaption>${INTERACTIVE_APP_NOTE}</figcaption>
          </figure>`;
      }
      if (snap.kind === 'svg' && snap.svgMarkup) {
        return `
          <figure class="export-canvas-frame">
            <div class="export-svg-box">${snap.svgMarkup}</div>
            <figcaption>${INTERACTIVE_APP_NOTE}</figcaption>
          </figure>`;
      }
      return '';
    })
    .join('');
}

function formatEnginePreviewList(s: any): string {
  const cfg = s.engineConfig || s.config || {};
  const entries = Object.entries(cfg)
    .filter(([k, v]) => !k.startsWith('_') && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'))
    .slice(0, 6);
  if (entries.length === 0) return '';
  return `<ul>${entries
    .map(([k, v]) => {
      const formatted = formatBlueprintSpec(k, v);
      return `<li><strong>${escapeHtml(formatted.label)}:</strong> ${escapeHtml(formatted.value)}</li>`;
    })
    .join('')}</ul>`;
}

function renderStepHtml(
  rawStep: StoryBlock,
  stepIdx: number,
  lessonId: string,
  snapshots: StepVisualSnapshot[] | undefined,
  collectedAnswers: ExportAnswerKeyEntry[],
  palette: ExportThemePalette,
  includeWidgetStoryboards = false
): string {
  const step = resolveExportStep(rawStep, lessonId, stepIdx);
  const s = step as any;
  const label = extractStepLabel(step);
  const t = step.type;
  const visualHtml = renderSnapshotsHtml(snapshots);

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
    const opts: any[] = Array.isArray(s.options) ? s.options : [];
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

    // Never reveal quiz answers inline next to options — students inspect options cleanly on paper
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
          .map((cs: any) => {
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

  if (t === 'block_branching_decision') {
    const choices: any[] = Array.isArray(s.choices) ? s.choices : [];
    const metricsHtml = s.initialMetrics
      ? `<div class="export-layer-window">
          <div class="export-layer-badge">Початкові показники</div>
          <div class="export-chip-list">${Object.entries(s.initialMetrics)
            .map(
              ([k, v]) =>
                `<span class="export-chip-item"><strong>${escapeHtml(resolveMetricLabel(k, s.metricLabels).label)}:</strong> ${escapeHtml(v)}</span>`
            )
            .join('')}</div>
        </div>`
      : '';
    const branchesHtml = choices.length > 0
      ? `<div class="export-layer-group">
          <div class="export-layer-title">🔀 Гілки вибору (окремі сценарії)</div>
          <div class="export-layer-windows">
            ${choices
              .map(
                (ch, cIdx) => `
              <div class="export-layer-window">
                <div class="export-layer-badge">Варіант ${cIdx + 1}: ${escapeHtml(ch.label)}</div>
                ${
                  ch.outcomeText
                    ? `<div class="export-layer-body">${renderExportRichHtml(ch.outcomeText, undefined, undefined, palette)}</div>`
                    : ''
                }
              </div>`
              )
              .join('')}
          </div>
        </div>`
      : '';

    return `
      <section class="export-step export-step--task">
        <div class="export-step-tag">🔀 Ситуація вибору${s.title ? `: ${escapeHtml(s.title)}` : ''}</div>
        ${metricsHtml}
        <div class="export-step-body">${renderExportRichHtml(s.scenarioPrompt || '', undefined, undefined, palette)}</div>
        ${branchesHtml}
        ${visualHtml}
      </section>`;
  }

  if (t === 'block_matching_pairs') {
    const pairs: Array<{ left: string; right: string }> = Array.isArray(s.pairs) ? s.pairs : [];
    if (pairs.length > 0) {
      collectedAnswers.push({
        stepNumber: stepIdx + 1,
        questionLabel: s.title || 'Встановлення відповідностей',
        answerText: pairs.map((p, idx) => `${idx + 1}) ${p.left} ↔ ${p.right}`).join('; '),
      });
    }
    const rightOptions = pairs.map((p) => p.right);
    return `
      <section class="export-step export-step--task">
        <div class="export-step-tag">🔗 Встановлення відповідностей (Крок ${stepIdx + 1})</div>
        ${s.title ? `<h3>${escapeHtml(s.title)}</h3>` : ''}
        ${s.prompt ? `<div class="export-step-body">${renderExportRichHtml(s.prompt, undefined, undefined, palette)}</div>` : ''}
        <div class="export-layer-windows">
          <div class="export-layer-window">
            <div class="export-layer-badge">Ліва колонка</div>
            <ol>${pairs.map((p) => `<li>${renderExportRichHtml(p.left, undefined, undefined, palette)}</li>`).join('')}</ol>
          </div>
          <div class="export-layer-window">
            <div class="export-layer-badge">Варіанти для добору</div>
            <ul>${rightOptions.map((r, idx) => `<li>${String.fromCharCode(65 + idx)}. ${renderExportRichHtml(r, undefined, undefined, palette)}</li>`).join('')}</ul>
          </div>
        </div>
      </section>`;
  }

  if (t === 'block_ordering_sequence') {
    const items: string[] = Array.isArray(s.items) ? s.items : [];
    return `
      <section class="export-step export-step--task">
        <div class="export-step-tag">🔢 Послідовність дій (Крок ${stepIdx + 1})</div>
        ${s.title ? `<h3>${escapeHtml(s.title)}</h3>` : ''}
        ${s.prompt ? `<div class="export-step-body">${renderExportRichHtml(s.prompt, undefined, undefined, palette)}</div>` : ''}
        <ol>${items.map((it) => `<li>${renderExportRichHtml(it, undefined, undefined, palette)}</li>`).join('')}</ol>
      </section>`;
  }

  if (t === 'block_text_marking') {
    if (s.explanation) {
      collectedAnswers.push({
        stepNumber: stepIdx + 1,
        questionLabel: s.title || 'Аналітичний розбір тексту',
        answerText: s.explanation,
      });
    }
    return `
      <section class="export-step export-step--task">
        <div class="export-step-tag">✍️ Аналітичний розбір тексту (Крок ${stepIdx + 1})</div>
        ${s.title ? `<h3>${escapeHtml(s.title)}</h3>` : ''}
        <div class="export-step-body">${renderExportRichHtml(s.prompt, undefined, undefined, palette)}</div>
        <div class="export-layer-window">${renderExportRichHtml(s.sentence, undefined, undefined, palette)}</div>
      </section>`;
  }

  if (t === 'block_cloze_fill') {
    const clozeAnswers: string[] = [];
    const templateClean = String(s.templateText || '').replace(/\[\[gap:([^\]]+)\]\]/g, (_m, ans) => {
      clozeAnswers.push(String(ans).split('|')[0]);
      return '[ ______ ]';
    });
    if (clozeAnswers.length > 0) {
      collectedAnswers.push({
        stepNumber: stepIdx + 1,
        questionLabel: s.title || 'Завдання з пропусками',
        answerText: clozeAnswers.join(', '),
      });
    }
    return `
      <section class="export-step export-step--task">
        <div class="export-step-tag">🧩 Завдання з пропусками (Крок ${stepIdx + 1})</div>
        ${s.title ? `<h3>${escapeHtml(s.title)}</h3>` : ''}
        ${s.prompt ? `<div class="export-step-body">${renderExportRichHtml(s.prompt, undefined, undefined, palette)}</div>` : ''}
        <div class="export-layer-window">${escapeHtml(templateClean)}</div>
      </section>`;
  }

  if (t === 'block_logic_review' || t === 'block_bias_detector') {
    if (s.explanation) {
      collectedAnswers.push({
        stepNumber: stepIdx + 1,
        questionLabel: s.title || 'Критична перевірка даних',
        answerText: s.explanation,
      });
    }
    return `
      <section class="export-step export-step--task">
        <div class="export-step-tag">🧠 Критична перевірка даних (Крок ${stepIdx + 1})</div>
        ${s.title ? `<h3>${escapeHtml(s.title)}</h3>` : ''}
        ${buildBlueprintHtml(s.blueprint || s.geometry, palette)}
        <div class="export-step-body">${renderExportRichHtml(s.scenarioPrompt || s.claimText || '', undefined, undefined, palette)}</div>
      </section>`;
  }

  if (t === 'block_somatic_pause' || t === 'somatic_break') {
    return `
      <section class="export-step export-step--pause">
        <div class="export-step-tag">🌿 Пауза для відновлення уваги</div>
        <p>${escapeHtml(s.guideVoiceText || 'Зробіть 2–3 спокійні вдихи й короткий перепочинок для очей.')}</p>
      </section>`;
  }

  const fallback = extractFallbackBodyText(s);
  return `
    <section class="export-step">
      ${label ? `<h3>${escapeHtml(label)}</h3>` : ''}
      <div class="export-step-body">${renderExportRichHtml(fallback, s.codeSnippet, s.codeLanguage, palette)}</div>
      ${visualHtml}
    </section>`;
}

function renderAnswerKeysAppendixHtml(
  chapters: Array<{ title: string; answers: ExportAnswerKeyEntry[] }>,
  palette: ExportThemePalette
): string {
  const nonEmpty = chapters.filter((c) => c.answers.length > 0);
  if (nonEmpty.length === 0) return '';

  return `
    <aside class="export-answer-appendix">
      <h2>🔑 Ключ відповідей для самоперевірки</h2>
      <p class="export-meta-line">Винесено наприкінці документа, щоб не підказувати відповідь під час розв’язування вправ.</p>
      ${nonEmpty
        .map(
          (ch) => `
        <div class="export-layer-window">
          ${nonEmpty.length > 1 ? `<div class="export-layer-badge">${escapeHtml(ch.title)}</div>` : ''}
          <ol>
            ${ch.answers
              .map(
                (a) => `
              <li>
                <strong>Крок ${a.stepNumber} (${escapeHtml(a.questionLabel)}):</strong>
                ${escapeHtml(a.answerText)}
                ${a.explanation ? `<div class="export-meta-line">${renderExportRichHtml(a.explanation, undefined, undefined, palette)}</div>` : ''}
              </li>`
              )
              .join('')}
          </ol>
        </div>`
        )
        .join('')}
    </aside>`;
}

function renderStepMarkdown(
  rawStep: StoryBlock,
  stepIdx: number,
  lessonId: string,
  collectedAnswers: ExportAnswerKeyEntry[],
  includeWidgetStoryboards = false
): string {
  const step = resolveExportStep(rawStep, lessonId, stepIdx);
  const s = step as any;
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
    const opts: any[] = Array.isArray(s.options) ? s.options : [];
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
      s.choices.forEach((ch: any, cIdx: number) => {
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

function renderStudentAppendixHtml(lesson: ExportLessonEntry): string {
  const marks = lesson.readerMarks || [];
  const notes = lesson.studentNotes || [];
  if (marks.length === 0 && notes.length === 0) return '';

  const bookmarks = marks.filter((m) => m.kind === 'bookmark');
  const highlights = marks.filter((m) => m.kind === 'highlight');
  const margins = marks.filter((m) => m.kind === 'margin_note');

  return `
    <aside class="export-student-appendix">
      <h3>📓 Нотатки, виділення та закладки учня</h3>
      ${
        bookmarks.length > 0
          ? `<p><strong>Закладки:</strong> ${bookmarks.map((b) => `Абзац ${b.stepIndex + 1}`).join(', ')}</p>`
          : ''
      }
      ${
        highlights.length > 0
          ? `<div><strong>Виділені фрагменти:</strong><ul>${highlights
              .map((h) => `<li>[Абзац ${h.stepIndex + 1}] «${escapeHtml(h.highlightText || '')}»</li>`)
              .join('')}</ul></div>`
          : ''
      }
      ${
        margins.length > 0
          ? `<div><strong>Коментарі на полях:</strong><ul>${margins
              .map((m) => `<li>[Абзац ${m.stepIndex + 1}] ${escapeHtml(m.noteText || '')}</li>`)
              .join('')}</ul></div>`
          : ''
      }
      ${
        notes.length > 0
          ? `<div><strong>Записничок учня:</strong><ul>${notes
              .map(
                (n) =>
                  `<li><strong>${escapeHtml(NOTE_TYPE_NAMES[n.noteType] || 'Нотатка')}:</strong> ${escapeHtml(
                    n.text
                  )}</li>`
              )
              .join('')}</ul></div>`
          : ''
      }
    </aside>`;
}

function renderStudentAppendixMarkdown(lesson: ExportLessonEntry): string {
  const marks = lesson.readerMarks || [];
  const notes = lesson.studentNotes || [];
  if (marks.length === 0 && notes.length === 0) return '';
  const lines: string[] = ['#### 📓 Нотатки, маркери та закладки учня'];
  const bookmarks = marks.filter((m) => m.kind === 'bookmark');
  const highlights = marks.filter((m) => m.kind === 'highlight');
  const margins = marks.filter((m) => m.kind === 'margin_note');

  if (bookmarks.length > 0) lines.push(`- **Закладки:** ${bookmarks.map((b) => `Абзац ${b.stepIndex + 1}`).join(', ')}`);
  highlights.forEach((h) => lines.push(`- 🖍️ [Абзац ${h.stepIndex + 1}] «${h.highlightText || ''}»`));
  margins.forEach((m) => lines.push(`- 📝 [Абзац ${m.stepIndex + 1}] ${m.noteText || ''}`));
  notes.forEach((n) => lines.push(`- **${NOTE_TYPE_NAMES[n.noteType] || 'Нотатка'}:** ${n.text}`));
  return lines.join('\n');
}

function wrapStandaloneHtmlDocument(
  title: string,
  bodyHtml: string,
  options?: Partial<LessonBookExportOptions>
): string {
  const palette = resolvePaletteFromExportOptions(options);
  const css = buildExportDocumentCss(palette, false);
  return `<!DOCTYPE html>
<html lang="uk" data-export-theme="${escapeHtml(palette.mode)}" data-export-theme-id="${escapeHtml(palette.themeId)}" data-export-font-scale="${escapeHtml(palette.fontScale)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>${css}</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

export interface ExportRenderedChapterFragment {
  id: string;
  title: string;
  bodyHtml: string;
  answers: ExportAnswerKeyEntry[];
}

export function buildLessonBodyFragment(
  lesson: ExportLessonEntry,
  options: LessonBookExportOptions
): {
  headerHtml: string;
  stepsHtml: string;
  studentAppendixHtml: string;
  answersHtml: string;
  collectedAnswers: ExportAnswerKeyEntry[];
} {
  const palette = resolvePaletteFromExportOptions(options);
  const includeStoryboards = Boolean(options.includeWidgetStoryboards);
  const dateText = escapeHtml(new Date().toLocaleString('uk-UA'));
  const collectedAnswers: ExportAnswerKeyEntry[] = [];
  const stepsHtml = lesson.steps
    .map((st, idx) =>
      renderStepHtml(
        st,
        idx,
        lesson.lessonId,
        lesson.stepSnapshots?.[idx],
        collectedAnswers,
        palette,
        includeStoryboards
      )
    )
    .join('\n');

  const headerChips = [
    lesson.gradeLabel,
    lesson.subjectLabel,
    'Навчальний конспект уроку',
    `Сформовано: ${dateText}`,
  ].filter(Boolean);

  const headerHtml = `
    <header class="export-doc-header">
      <h1>${escapeHtml(lesson.title)}</h1>
      <div class="export-chip-list">
        ${headerChips.map((chip) => `<span class="export-chip-item">${escapeHtml(chip)}</span>`).join('')}
      </div>
      ${lesson.description ? `<div class="export-meta-line">${renderExportRichHtml(lesson.description, undefined, undefined, palette, includeStoryboards)}</div>` : ''}
      ${lesson.storyText ? `<div class="export-callout">${renderExportRichHtml(lesson.storyText, undefined, undefined, palette, includeStoryboards)}</div>` : ''}
    </header>`;

  const studentAppendixHtml = options.includeStudentNotes ? renderStudentAppendixHtml(lesson) : '';
  const answersHtml = options.includeAnswerKeys
    ? renderAnswerKeysAppendixHtml([{ title: lesson.title, answers: collectedAnswers }], palette)
    : '';

  return {
    headerHtml,
    stepsHtml,
    studentAppendixHtml,
    answersHtml,
    collectedAnswers,
  };
}

export function buildLessonExportHtml(
  lesson: ExportLessonEntry,
  options: LessonBookExportOptions
): string {
  const { headerHtml, stepsHtml, studentAppendixHtml, answersHtml } = buildLessonBodyFragment(
    lesson,
    options
  );
  const body = `
    ${headerHtml}
    ${stepsHtml}
    ${studentAppendixHtml}
    ${answersHtml}
  `;
  const docTitle = [lesson.title, lesson.subjectLabel, lesson.gradeLabel].filter(Boolean).join(' · ');
  return wrapStandaloneHtmlDocument(docTitle, body, options);
}

export function buildBookChapterFragments(
  book: ExportBookInput,
  options: LessonBookExportOptions
): {
  coverHeaderHtml: string;
  chapters: ExportRenderedChapterFragment[];
  answersHtml: string;
} {
  const palette = resolvePaletteFromExportOptions(options);
  const includeStoryboards = Boolean(options.includeWidgetStoryboards);
  const dateText = escapeHtml(new Date().toLocaleString('uk-UA'));
  const rawMetaParts = [
    book.gradeLabel,
    book.subjectCategory && !book.bookTitle.toLowerCase().includes(book.subjectCategory.toLowerCase())
      ? book.subjectCategory
      : undefined,
    ...(book.courseTraits || []),
    book.authorLabel && !(book.courseTraits || []).includes(book.authorLabel) ? book.authorLabel : undefined,
    `Сформовано: ${dateText}`,
  ].filter((x): x is string => Boolean(x && x.trim()));
  const metaParts = Array.from(new Set(rawMetaParts));

  const coverHeaderHtml = `
    <header class="export-doc-header">
      <h1>${escapeHtml(book.bookTitle)}</h1>
      <div class="export-chip-list">${metaParts
        .map((part) => `<span class="export-chip-item">${escapeHtml(part)}</span>`)
        .join('')}</div>
      ${book.description ? `<div class="export-meta-line">${renderExportRichHtml(book.description, undefined, undefined, palette, includeStoryboards)}</div>` : ''}
    </header>`;

  const bookAnswers: Array<{ title: string; answers: ExportAnswerKeyEntry[] }> = [];
  const chapters: ExportRenderedChapterFragment[] = book.lessons.map((lesson, idx) => {
    const chAnswers: ExportAnswerKeyEntry[] = [];
    const stepsHtml = lesson.steps
      .map((st, sIdx) =>
        renderStepHtml(
          st,
          sIdx,
          lesson.lessonId,
          lesson.stepSnapshots?.[sIdx],
          chAnswers,
          palette,
          includeStoryboards
        )
      )
      .join('\n');
    const chapterTitle = `Розділ ${idx + 1}. ${lesson.title}`;
    bookAnswers.push({ title: chapterTitle, answers: chAnswers });
    const bodyHtml = `
      <article id="chapter-${idx + 1}" class="export-chapter ${idx > 0 ? 'export-chapter--break' : ''}">
        <h2>${escapeHtml(chapterTitle)}</h2>
        ${lesson.description ? `<div class="export-meta-line">${renderExportRichHtml(lesson.description, undefined, undefined, palette, includeStoryboards)}</div>` : ''}
        ${lesson.storyText ? `<div class="export-callout">${renderExportRichHtml(lesson.storyText, undefined, undefined, palette, includeStoryboards)}</div>` : ''}
        ${stepsHtml || '<p class="export-meta-line">Матеріали цього розділу ще готуються.</p>'}
        ${options.includeStudentNotes ? renderStudentAppendixHtml(lesson) : ''}
      </article>`;
    return {
      id: `chapter-${idx + 1}`,
      title: chapterTitle,
      bodyHtml,
      answers: chAnswers,
    };
  });

  const answersHtml = options.includeAnswerKeys ? renderAnswerKeysAppendixHtml(bookAnswers, palette) : '';
  return { coverHeaderHtml, chapters, answersHtml };
}

export function buildBookExportHtml(
  book: ExportBookInput,
  options: LessonBookExportOptions
): string {
  const { coverHeaderHtml, chapters, answersHtml } = buildBookChapterFragments(book, options);
  const tocHtml = `
    <nav class="export-toc">
      <h3>📑 Зміст книги (${book.lessons.length} тем)</h3>
      <ol>
        ${book.lessons
          .map(
            (l, idx) =>
              `<li><a href="#chapter-${idx + 1}">${escapeHtml(l.title)}</a></li>`
          )
          .join('')}
      </ol>
    </nav>`;

  const body = `
    ${coverHeaderHtml}
    ${tocHtml}
    ${chapters.map((c) => c.bodyHtml).join('\n')}
    ${answersHtml}
  `;
  return wrapStandaloneHtmlDocument(book.bookTitle, body, options);
}

export function buildLessonExportMarkdown(
  lesson: ExportLessonEntry,
  options: LessonBookExportOptions
): string {
  const includeStoryboards = Boolean(options.includeWidgetStoryboards);
  const metaLine = [
    lesson.gradeLabel,
    lesson.subjectLabel,
    `Експортовано: ${new Date().toLocaleString('uk-UA')}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const lines: string[] = [
    `# ${lesson.title}`,
    `_${metaLine}_`,
    '',
  ];
  if (lesson.description) lines.push(renderExportRichMarkdown(lesson.description, undefined, undefined, includeStoryboards), '');
  if (lesson.storyText) lines.push(`> ${renderExportRichMarkdown(lesson.storyText, undefined, undefined, includeStoryboards)}`, '');

  const collectedAnswers: ExportAnswerKeyEntry[] = [];
  lesson.steps.forEach((st, idx) => {
    const stepMd = renderStepMarkdown(st, idx, lesson.lessonId, collectedAnswers, includeStoryboards);
    if (stepMd) lines.push(stepMd, '');
  });

  if (options.includeStudentNotes) {
    const appendix = renderStudentAppendixMarkdown(lesson);
    if (appendix) lines.push('---', appendix, '');
  }

  if (options.includeAnswerKeys && collectedAnswers.length > 0) {
    lines.push('---', '## 🔑 Ключ відповідей для самоперевірки', '');
    collectedAnswers.forEach((a) => {
      lines.push(`- **Крок ${a.stepNumber} (${a.questionLabel}):** ${a.answerText}${a.explanation ? ` — ${a.explanation}` : ''}`);
    });
    lines.push('');
  }

  return lines.join('\n');
}

export function buildBookExportMarkdown(
  book: ExportBookInput,
  options: LessonBookExportOptions
): string {
  const includeStoryboards = Boolean(options.includeWidgetStoryboards);
  const lines: string[] = [
    `# 📚 ${book.bookTitle}`,
    `_${Array.from(
      new Set([
        book.gradeLabel,
        ...(book.courseTraits || []),
        book.authorLabel,
        `Експортовано: ${new Date().toLocaleString('uk-UA')}`,
      ].filter(Boolean))
    ).join(' · ')}_`,
    '',
  ];
  if (book.description) lines.push(renderExportRichMarkdown(book.description, undefined, undefined, includeStoryboards), '');

  lines.push('## Зміст книги');
  book.lessons.forEach((l, idx) => lines.push(`${idx + 1}. ${l.title}`));
  lines.push('');

  const bookAnswers: Array<{ title: string; answers: ExportAnswerKeyEntry[] }> = [];

  book.lessons.forEach((lesson, idx) => {
    lines.push('---', '', `## Розділ ${idx + 1}. ${lesson.title}`, '');
    if (lesson.description) lines.push(renderExportRichMarkdown(lesson.description, undefined, undefined, includeStoryboards), '');
    if (lesson.storyText) lines.push(`> ${renderExportRichMarkdown(lesson.storyText, undefined, undefined, includeStoryboards)}`, '');
    const chAnswers: ExportAnswerKeyEntry[] = [];
    lesson.steps.forEach((st, sIdx) => {
      const stepMd = renderStepMarkdown(st, sIdx, lesson.lessonId, chAnswers, includeStoryboards);
      if (stepMd) lines.push(stepMd, '');
    });
    bookAnswers.push({ title: `Розділ ${idx + 1}. ${lesson.title}`, answers: chAnswers });
    if (options.includeStudentNotes) {
      const appendix = renderStudentAppendixMarkdown(lesson);
      if (appendix) lines.push(appendix, '');
    }
  });

  if (options.includeAnswerKeys && bookAnswers.some((c) => c.answers.length > 0)) {
    lines.push('---', '## 🔑 Ключ відповідей для самоперевірки', '');
    bookAnswers.forEach((ch) => {
      if (ch.answers.length === 0) return;
      lines.push(`### ${ch.title}`);
      ch.answers.forEach((a) => {
        lines.push(`- **Крок ${a.stepNumber} (${a.questionLabel}):** ${a.answerText}${a.explanation ? ` — ${a.explanation}` : ''}`);
      });
      lines.push('');
    });
  }

  return lines.join('\n');
}

export async function downloadTextFile(filename: string, content: string, mimeType: string): Promise<void> {
  await saveExportFileAcrossRuntimes(filename, content, mimeType);
}

/**
 * Attempts standalone iframe print only when browser supports it; prefer download PDF / HTML in embedded iframes.
 */
export function printHtmlDocument(html: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();

    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1200);
      }
    }, 120);
    return true;
  } catch {
    return false;
  }
}

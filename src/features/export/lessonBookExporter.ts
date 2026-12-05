import { StoryBlock } from '../../core/contracts/campaign.contract';
import { StoredBookReaderMark, StoredStudentNote } from '../../core/storage/db';
import { applyVarsToValue, generateVarScope } from '../../core/vars/var-engine';
import { resolveDomainGenerator } from '../../core/vars/domainGenerators';
import { saveExportFileAcrossRuntimes } from '../../core/runtime/platformBridge';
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
import { resolveMetricLabel } from '../story-player/blocks/BranchConsequenceMap';
import {
  escapeHtml,
  renderExportRichHtml,
  renderExportRichMarkdown,
} from './exportRichTextUnroller';
import { StepVisualSnapshot } from './exportSvgSnapshotters';

export interface ExportLessonEntry {
  lessonId: string;
  title: string;
  description?: string;
  storyText?: string;
  steps: StoryBlock[];
  readerMarks?: StoredBookReaderMark[];
  studentNotes?: StoredStudentNote[];
  stepSnapshots?: Record<number, StepVisualSnapshot[]>;
}

export interface ExportBookInput {
  bookTitle: string;
  gradeLabel?: string;
  authorLabel?: string;
  description?: string;
  lessons: ExportLessonEntry[];
}

export interface LessonBookExportOptions {
  includeStudentNotes: boolean;
  includeAnswerKeys: boolean;
}

interface ExportAnswerKeyEntry {
  stepNumber: number;
  questionLabel: string;
  answerText: string;
  explanation?: string;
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

function buildBlueprintHtml(bp: any): string {
  if (!bp || typeof bp !== 'object') return '';
  const specs =
    bp.specs && typeof bp.specs === 'object'
      ? Object.entries(bp.specs).filter(([k]) => !isInternalBlueprintMetaKey(k))
      : [];
  if (!bp.title && specs.length === 0) return '';
  const items = specs
    .map(([k, v]) => {
      const formatted = formatBlueprintSpec(k, v);
      return `<li><strong>${escapeHtml(formatted.label)}:</strong> ${escapeHtml(formatted.value)}</li>`;
    })
    .join('');
  return `
    <div class="export-layer-window">
      <div class="export-layer-badge">📐 Креслення${bp.title ? `: ${escapeHtml(bp.title)}` : ''}</div>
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
  collectedAnswers: ExportAnswerKeyEntry[]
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
        <div class="export-step-body">${renderExportRichHtml(s.text || s.content || s.title || '')}</div>
        ${visualHtml}
      </section>`;
  }

  if (t === 'block_anchor_fact') {
    const body = extractAnchorFactSummary(s);
    const stepsList = Array.isArray(s.stepByStepBreakdown) && s.stepByStepBreakdown.length > 0
      ? `<ol>${s.stepByStepBreakdown.map((item: string) => `<li>${renderExportRichHtml(item)}</li>`).join('')}</ol>`
      : '';
    return `
      <section class="export-step export-step--theory">
        <div class="export-step-tag">📜 ${escapeHtml(s.locationLabel || 'Контекст уроку')}</div>
        ${s.headline ? `<h3>${escapeHtml(s.headline)}</h3>` : ''}
        <div class="export-step-body">${renderExportRichHtml(body, s.codeSnippet, s.codeLanguage)}</div>
        ${s.formulaText ? `<div class="export-formula-box">${renderExportRichHtml(String(s.formulaText))}</div>` : ''}
        ${buildBlueprintHtml(s.blueprint || s.geometry)}
        ${stepsList}
        ${visualHtml}
      </section>`;
  }

  if (t === 'block_theory_rule') {
    const body = extractTheoryRuleSummary(s);
    const stepsList = Array.isArray(s.stepByStepBreakdown) && s.stepByStepBreakdown.length > 0
      ? `<div class="export-sublabel">Покроковий алгоритм:</div><ol>${s.stepByStepBreakdown
          .map((item: string) => `<li>${renderExportRichHtml(item)}</li>`)
          .join('')}</ol>`
      : '';
    return `
      <section class="export-step export-step--theory">
        <div class="export-step-tag">📖 Опорний конспект</div>
        ${s.title ? `<h3>${escapeHtml(s.title)}</h3>` : ''}
        <div class="export-step-body">${renderExportRichHtml(body, s.codeSnippet, s.codeLanguage)}</div>
        ${s.formulaText ? `<div class="export-formula-box">${renderExportRichHtml(String(s.formulaText))}</div>` : ''}
        ${buildBlueprintHtml(s.blueprint || s.geometry)}
        ${stepsList}
        ${visualHtml}
      </section>`;
  }

  if (t === 'block_interactive_sandbox' || t === 'sandbox') {
    return `
      <section class="export-step export-step--task">
        <div class="export-step-tag">🧪 Інтерактивна модель${s.title ? ` · ${escapeHtml(s.title)}` : ''}</div>
        <div class="export-step-body">${renderExportRichHtml(s.instruction || s.prompt || '')}</div>
        ${
          visualHtml ||
          `<div class="export-layer-window">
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

    // Never reveal quiz answers inline next to options — students inspect options cleanly on paper
    return `
      <section class="export-step export-step--task">
        <div class="export-step-tag">🎯 Перевірка розуміння (Крок ${stepIdx + 1})</div>
        <div class="export-step-body">${renderExportRichHtml(s.question || s.prompt || '', s.codeSnippet, s.codeLanguage)}</div>
        <ul class="export-options-list">
          ${opts
            .map((opt, idx) => {
              const txt = typeof opt === 'string' ? opt : opt?.text || '';
              return `<li><strong>${String.fromCharCode(65 + idx)}.</strong> ${renderExportRichHtml(txt)}</li>`;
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
            return `<li><strong>${escapeHtml(cs.label)}:</strong> ${renderExportRichHtml(cs.prompt)}</li>`;
          })
          .join('')}</ol>`
      : '';

    const combinedTarget =
      target !== undefined && String(target).trim() !== ''
        ? `${target}${unit}`
        : stepAnswers.join(' · ');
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
        ${s.contextStory && s.contextStory !== prompt ? `<div class="export-meta-line">${renderExportRichHtml(s.contextStory)}</div>` : ''}
        <div class="export-step-body">${renderExportRichHtml(prompt, s.codeSnippet, s.codeLanguage)}</div>
        ${buildBlueprintHtml(s.blueprint || s.geometry)}
        ${calcHtml}
        ${s.scaffoldTemplate ? `<div class="export-layer-window"><strong>Шаблон запису:</strong> ${renderExportRichHtml(s.scaffoldTemplate)}</div>` : ''}
        ${visualHtml}
      </section>`;
  }

  if (t === 'block_branching_decision') {
    const choices: any[] = Array.isArray(s.choices) ? s.choices : [];
    const metricsHtml = s.initialMetrics
      ? `<div class="export-meta-line">Початкові показники: ${Object.entries(s.initialMetrics)
          .map(([k, v]) => `${resolveMetricLabel(k, s.metricLabels).label}: ${v}`)
          .join(' · ')}</div>`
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
                    ? `<div class="export-layer-body">${renderExportRichHtml(ch.outcomeText)}</div>`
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
        <div class="export-step-tag">🔀 Ситуація вибору${s.title ? ` · ${escapeHtml(s.title)}` : ''}</div>
        ${metricsHtml}
        <div class="export-step-body">${renderExportRichHtml(s.scenarioPrompt || '')}</div>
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
        ${s.prompt ? `<div class="export-step-body">${renderExportRichHtml(s.prompt)}</div>` : ''}
        <div class="export-layer-windows">
          <div class="export-layer-window">
            <div class="export-layer-badge">Ліва колонка</div>
            <ol>${pairs.map((p) => `<li>${renderExportRichHtml(p.left)}</li>`).join('')}</ol>
          </div>
          <div class="export-layer-window">
            <div class="export-layer-badge">Варіанти для добору</div>
            <ul>${rightOptions.map((r, idx) => `<li>${String.fromCharCode(65 + idx)}. ${renderExportRichHtml(r)}</li>`).join('')}</ul>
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
        ${s.prompt ? `<div class="export-step-body">${renderExportRichHtml(s.prompt)}</div>` : ''}
        <ol>${items.map((it) => `<li>${renderExportRichHtml(it)}</li>`).join('')}</ol>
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
        <div class="export-step-body">${renderExportRichHtml(s.prompt)}</div>
        <div class="export-layer-window">${renderExportRichHtml(s.sentence)}</div>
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
        ${s.prompt ? `<div class="export-step-body">${renderExportRichHtml(s.prompt)}</div>` : ''}
        <div class="export-layer-window">${templateClean}</div>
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
        ${buildBlueprintHtml(s.blueprint || s.geometry)}
        <div class="export-step-body">${renderExportRichHtml(s.scenarioPrompt || s.claimText || '')}</div>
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
      <div class="export-step-body">${renderExportRichHtml(fallback, s.codeSnippet, s.codeLanguage)}</div>
      ${visualHtml}
    </section>`;
}

function renderAnswerKeysAppendixHtml(
  chapters: Array<{ title: string; answers: ExportAnswerKeyEntry[] }>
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
                ${a.explanation ? `<div class="export-meta-line">${renderExportRichHtml(a.explanation)}</div>` : ''}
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
  collectedAnswers: ExportAnswerKeyEntry[]
): string {
  const step = resolveExportStep(rawStep, lessonId, stepIdx);
  const s = step as any;
  const t = step.type;
  const parts: string[] = [];

  if (t === 'block_dialogue' || t === 'dialogue') {
    parts.push(`**💬 ${s.speaker || 'Наставник'}:** ${renderExportRichMarkdown(s.text || s.content || s.title || '')}`);
  } else if (t === 'block_anchor_fact') {
    parts.push(`### 📜 ${s.headline || s.locationLabel || `Етап ${stepIdx + 1}`}`);
    parts.push(renderExportRichMarkdown(extractAnchorFactSummary(s), s.codeSnippet, s.codeLanguage));
    if (s.formulaText) parts.push(`\n**Формула:** \`${s.formulaText}\``);
    const bpMd = buildBlueprintMarkdown(s.blueprint || s.geometry);
    if (bpMd) parts.push(bpMd);
    if (Array.isArray(s.stepByStepBreakdown) && s.stepByStepBreakdown.length > 0) {
      parts.push(s.stepByStepBreakdown.map((item: string, i: number) => `${i + 1}. ${renderExportRichMarkdown(item)}`).join('\n'));
    }
  } else if (t === 'block_theory_rule') {
    parts.push(`### 📖 ${s.title || `Опорний конспект ${stepIdx + 1}`}`);
    parts.push(renderExportRichMarkdown(extractTheoryRuleSummary(s), s.codeSnippet, s.codeLanguage));
    if (s.formulaText) parts.push(`\n**Формула:** \`${s.formulaText}\``);
    const bpMd = buildBlueprintMarkdown(s.blueprint || s.geometry);
    if (bpMd) parts.push(bpMd);
    if (Array.isArray(s.stepByStepBreakdown) && s.stepByStepBreakdown.length > 0) {
      parts.push('**Покроковий алгоритм:**\n' + s.stepByStepBreakdown.map((item: string, i: number) => `${i + 1}. ${renderExportRichMarkdown(item)}`).join('\n'));
    }
  } else if (t === 'block_interactive_sandbox' || t === 'sandbox') {
    parts.push(`### 🧪 Інтерактивна модель${s.title ? `: ${s.title}` : ''}`);
    parts.push(renderExportRichMarkdown(s.instruction || s.prompt || ''));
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

function wrapStandaloneHtmlDocument(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Noto Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
      color: #1e293b;
      background: #ffffff;
      line-height: 1.56;
      max-width: 820px;
      margin: 24px auto;
      padding: 0 18px 40px;
      font-size: 14px;
    }
    h1 { font-size: 23px; line-height: 1.25; margin: 0 0 6px; color: #0f172a; }
    h2 { font-size: 18px; margin: 24px 0 10px; padding-bottom: 5px; border-bottom: 2px solid #cbd5e1; color: #0f172a; }
    h3 { font-size: 15px; margin: 8px 0 6px; color: #0f172a; }
    h4 { font-size: 13.5px; margin: 8px 0 4px; color: #1e293b; }
    p { margin: 6px 0; }
    ul, ol { margin: 6px 0; padding-left: 22px; }
    li { margin: 4px 0; }
    .export-meta-line { font-size: 12px; color: #475569; margin-bottom: 8px; }
    .export-toc { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 16px; background: #f8fafc; margin: 14px 0 22px; }
    .export-toc h3 { margin-top: 0; }
    .export-toc a { color: #0f172a; text-decoration: none; }
    .export-toc a:hover { text-decoration: underline; }
    .export-chapter { margin-bottom: 28px; }
    .export-chapter--break { break-before: page; page-break-before: always; }
    .export-step {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 11px 14px;
      margin: 10px 0;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .export-step--theory { background: #f8fafc; border-left: 4px solid #334155; }
    .export-step--dialogue { background: #ffffff; border-left: 4px solid #64748b; }
    .export-step--task { background: #ffffff; border-left: 4px solid #0f172a; }
    .export-step-tag { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: #334155; margin-bottom: 4px; }
    .export-layer-group { margin: 10px 0; border: 1px dashed #94a3b8; border-radius: 8px; padding: 9px 11px; background: #f8fafc; }
    .export-layer-title { font-size: 12px; font-weight: 800; margin-bottom: 7px; color: #0f172a; }
    .export-layer-windows { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; }
    .export-layer-window { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #ffffff; margin: 5px 0; break-inside: avoid; }
    .export-layer-window--before { border-left: 3px solid #64748b; }
    .export-layer-window--after { border-left: 3px solid #0f172a; }
    .export-layer-window--callout { background: #f8fafc; border-left: 3px solid #475569; }
    .export-layer-badge { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #1e293b; margin-bottom: 4px; }
    .export-morpheme-row { display: flex; flex-wrap: wrap; gap: 6px; }
    .export-morpheme-cell { border: 1px solid #94a3b8; background: #ffffff; border-radius: 6px; padding: 5px 9px; display: inline-flex; flex-direction: column; align-items: center; min-width: 58px; }
    .export-morpheme-role { font-size: 10px; text-transform: uppercase; color: #475569; font-weight: 700; }
    .export-morpheme-val { font-size: 13.5px; color: #0f172a; }
    .export-morpheme-inline { display: inline-flex; flex-wrap: wrap; gap: 3px; vertical-align: baseline; }
    .export-morpheme-chip { border: 1px solid #94a3b8; border-radius: 4px; padding: 0 5px; background: #f8fafc; font-weight: 700; }
    .export-morpheme-chip sub { font-size: 9px; font-weight: 600; color: #475569; margin-left: 2px; }
    .export-sem-tag { font-size: 9.5px; font-weight: 700; color: #475569; margin-left: 2px; }
    .export-canvas-frame { margin: 10px 0; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px; background: #f8fafc; text-align: center; }
    .export-canvas-frame img { max-width: 100%; max-height: 360px; object-fit: contain; border-radius: 4px; border: 1px solid #e2e8f0; background: #ffffff; }
    .export-canvas-frame figcaption, .export-interactive-note { margin-top: 6px; font-size: 11px; font-weight: 700; color: #334155; }
    .export-svg-box { text-align: center; margin: 6px 0; }
    .export-table { width: 100%; border-collapse: collapse; font-size: 12.5px; background: #ffffff; }
    .export-table th, .export-table td { border: 1px solid #cbd5e1; padding: 4px 8px; text-align: left; }
    .export-table th { background: #f1f5f9; font-weight: 800; }
    .export-formula-box { border: 1px solid #94a3b8; background: #f8fafc; border-radius: 6px; padding: 8px 12px; margin: 8px 0; text-align: center; font-family: ui-monospace, monospace; }
    .export-math-inline { font-family: ui-monospace, monospace; font-weight: 700; padding: 0 3px; background: #f1f5f9; border-radius: 4px; }
    .export-math-block { font-family: ui-monospace, monospace; font-weight: 700; padding: 8px; margin: 8px 0; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; text-align: center; }
    .export-code-inline { font-family: ui-monospace, monospace; font-size: 0.9em; background: #f1f5f9; padding: 1px 5px; border-radius: 4px; border: 1px solid #cbd5e1; }
    .export-code-block { border: 1px solid #cbd5e1; border-radius: 6px; background: #f8fafc; margin: 8px 0; overflow: hidden; }
    .export-code-lang { font-size: 10.5px; font-weight: 700; padding: 4px 10px; border-bottom: 1px solid #cbd5e1; color: #475569; }
    .export-code-block pre { margin: 0; padding: 10px; white-space: pre-wrap; font-family: ui-monospace, monospace; font-size: 12px; }
    .export-callout { padding: 8px 10px; margin: 6px 0; border-radius: 6px; border: 1px solid #cbd5e1; background: #f8fafc; }
    .export-sem--subj { border-bottom: 2px solid #0f172a; font-weight: 700; }
    .export-sem--pred { border-bottom: 3px double #0f172a; font-weight: 700; }
    .export-sem--obj { border-bottom: 2px dashed #475569; }
    .export-sem--attr { text-decoration: underline wavy #334155; }
    .export-sem--adv { border-bottom: 2px dotted #334155; }
    .export-ortho { padding: 0 3px; border: 1px dashed #64748b; border-radius: 4px; font-weight: 700; }
    .export-inline-pill { padding: 1px 6px; border: 1px solid #94a3b8; border-radius: 4px; background: #f8fafc; }
    .export-student-appendix { margin-top: 14px; padding: 12px 14px; border: 1.5px solid #64748b; border-radius: 8px; background: #f8fafc; }
    .export-answer-appendix { margin-top: 24px; padding: 14px 16px; border: 2px solid #334155; border-radius: 8px; background: #f8fafc; break-before: page; page-break-before: always; }
    @media print {
      body { margin: 0; max-width: 100%; padding: 0; font-size: 11pt; }
      .export-step, .export-layer-window, .export-student-appendix, .export-answer-appendix { background: #ffffff !important; }
    }
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

export function buildLessonExportHtml(
  lesson: ExportLessonEntry,
  options: LessonBookExportOptions
): string {
  const dateText = escapeHtml(new Date().toLocaleString('uk-UA'));
  const collectedAnswers: ExportAnswerKeyEntry[] = [];
  const stepsHtml = lesson.steps
    .map((st, idx) =>
      renderStepHtml(st, idx, lesson.lessonId, lesson.stepSnapshots?.[idx], collectedAnswers)
    )
    .join('\n');

  const body = `
    <header>
      <h1>${escapeHtml(lesson.title)}</h1>
      <div class="export-meta-line">Навчальний конспект уроку · Сформовано: ${dateText}</div>
      ${lesson.description ? `<p>${renderExportRichHtml(lesson.description)}</p>` : ''}
      ${lesson.storyText ? `<div class="export-callout">${renderExportRichHtml(lesson.storyText)}</div>` : ''}
    </header>
    ${stepsHtml}
    ${options.includeStudentNotes ? renderStudentAppendixHtml(lesson) : ''}
    ${
      options.includeAnswerKeys
        ? renderAnswerKeysAppendixHtml([{ title: lesson.title, answers: collectedAnswers }])
        : ''
    }
  `;
  return wrapStandaloneHtmlDocument(lesson.title, body);
}

export function buildBookExportHtml(
  book: ExportBookInput,
  options: LessonBookExportOptions
): string {
  const dateText = escapeHtml(new Date().toLocaleString('uk-UA'));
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

  const bookAnswers: Array<{ title: string; answers: ExportAnswerKeyEntry[] }> = [];

  const chaptersHtml = book.lessons
    .map((lesson, idx) => {
      const chAnswers: ExportAnswerKeyEntry[] = [];
      const stepsHtml = lesson.steps
        .map((st, sIdx) =>
          renderStepHtml(st, sIdx, lesson.lessonId, lesson.stepSnapshots?.[sIdx], chAnswers)
        )
        .join('\n');
      bookAnswers.push({ title: `Розділ ${idx + 1}. ${lesson.title}`, answers: chAnswers });
      return `
        <article id="chapter-${idx + 1}" class="export-chapter ${idx > 0 ? 'export-chapter--break' : ''}">
          <h2>Розділ ${idx + 1}. ${escapeHtml(lesson.title)}</h2>
          ${lesson.description ? `<p class="export-meta-line">${renderExportRichHtml(lesson.description)}</p>` : ''}
          ${lesson.storyText ? `<div class="export-callout">${renderExportRichHtml(lesson.storyText)}</div>` : ''}
          ${stepsHtml || '<p class="export-meta-line">Матеріали цього розділу ще готуються.</p>'}
          ${options.includeStudentNotes ? renderStudentAppendixHtml(lesson) : ''}
        </article>`;
    })
    .join('\n');

  const metaParts = [book.gradeLabel, book.authorLabel, `Сформовано: ${dateText}`].filter(Boolean);
  const body = `
    <header>
      <h1>${escapeHtml(book.bookTitle)}</h1>
      <div class="export-meta-line">${escapeHtml(metaParts.join(' · '))}</div>
      ${book.description ? `<p>${renderExportRichHtml(book.description)}</p>` : ''}
    </header>
    ${tocHtml}
    ${chaptersHtml}
    ${options.includeAnswerKeys ? renderAnswerKeysAppendixHtml(bookAnswers) : ''}
  `;
  return wrapStandaloneHtmlDocument(book.bookTitle, body);
}

export function buildLessonExportMarkdown(
  lesson: ExportLessonEntry,
  options: LessonBookExportOptions
): string {
  const lines: string[] = [
    `# ${lesson.title}`,
    `_Експортовано: ${new Date().toLocaleString('uk-UA')}_`,
    '',
  ];
  if (lesson.description) lines.push(renderExportRichMarkdown(lesson.description), '');
  if (lesson.storyText) lines.push(`> ${renderExportRichMarkdown(lesson.storyText)}`, '');

  const collectedAnswers: ExportAnswerKeyEntry[] = [];
  lesson.steps.forEach((st, idx) => {
    const stepMd = renderStepMarkdown(st, idx, lesson.lessonId, collectedAnswers);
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
  const lines: string[] = [
    `# 📚 ${book.bookTitle}`,
    `_${[book.gradeLabel, book.authorLabel, `Експортовано: ${new Date().toLocaleString('uk-UA')}`]
      .filter(Boolean)
      .join(' · ')}_`,
    '',
  ];
  if (book.description) lines.push(renderExportRichMarkdown(book.description), '');

  lines.push('## Зміст книги');
  book.lessons.forEach((l, idx) => lines.push(`${idx + 1}. ${l.title}`));
  lines.push('');

  const bookAnswers: Array<{ title: string; answers: ExportAnswerKeyEntry[] }> = [];

  book.lessons.forEach((lesson, idx) => {
    lines.push('---', '', `## Розділ ${idx + 1}. ${lesson.title}`, '');
    if (lesson.description) lines.push(renderExportRichMarkdown(lesson.description), '');
    if (lesson.storyText) lines.push(`> ${renderExportRichMarkdown(lesson.storyText)}`, '');
    const chAnswers: ExportAnswerKeyEntry[] = [];
    lesson.steps.forEach((st, sIdx) => {
      const stepMd = renderStepMarkdown(st, sIdx, lesson.lessonId, chAnswers);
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

import { StoryBlock } from '../../../core/contracts/campaign.contract';
import {
  extractFallbackBodyText,
  extractStepLabel,
} from '../../story-player/blocks/blockCapabilities';
import { resolveMetricLabel } from '../../story-player/blocks/BranchConsequenceMap';
import { ExportThemePalette } from '../exportThemeStyles';
import { escapeHtml, renderExportRichHtml } from '../rich-text';
import type { StepVisualSnapshot } from '../snapshotters';
import {
  buildBlueprintHtml,
  renderSnapshotsHtml,
  resolveExportStep,
} from './stepExportHelpers';
import { renderCoreStepHtml } from './stepTheoryAndPracticeHtml';
import type { ExportAnswerKeyEntry } from './types';

export function renderStepHtml(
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
  const t = step.type;
  const visualHtml = renderSnapshotsHtml(snapshots);

  const coreHtml = renderCoreStepHtml(
    step,
    stepIdx,
    visualHtml,
    collectedAnswers,
    palette,
    includeWidgetStoryboards
  );
  if (coreHtml !== null) return coreHtml;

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

  const label = extractStepLabel(step);
  const fallback = extractFallbackBodyText(s);
  return `
    <section class="export-step">
      ${label ? `<h3>${escapeHtml(label)}</h3>` : ''}
      <div class="export-step-body">${renderExportRichHtml(fallback, s.codeSnippet, s.codeLanguage, palette)}</div>
      ${visualHtml}
    </section>`;
}

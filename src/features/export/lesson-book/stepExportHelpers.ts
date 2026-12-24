import { StoryBlock } from '../../../core/contracts/campaign.contract';
import { applyVarsToValue, generateVarScope } from '../../../core/vars/var-engine';
import { resolveDomainGenerator } from '../../../core/vars/domainGenerators';
import { splitFormulaSegments } from '../../../core/utils/formatMathAndNewlines';
import {
  formatBlueprintSpec,
  isInternalBlueprintMetaKey,
} from '../../story-player/diagrams/blueprintSpecMeta';
import { BW_PRINT_PALETTE, ExportThemePalette } from '../exportThemeStyles';
import {
  escapeHtml,
  formatLatexMathToExportHtml,
  renderExportRichHtml,
} from '../rich-text';
import { buildStandaloneBlueprintSvg, type StepVisualSnapshot } from '../snapshotters';

export const NOTE_TYPE_NAMES: Record<string, string> = {
  thought: 'Думка',
  rule: 'Правило своїми словами',
  question: 'Запитання',
  conclusion: 'Висновок',
  oral: 'Усна практика',
};

export const INTERACTIVE_APP_NOTE =
  '🖱️ Інтерактивна взаємодія з цією моделлю доступна у застосунку.';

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

export function renderFormulaBlockHtml(
  rawFormula: string,
  palette: ExportThemePalette,
  includeWidgetStoryboards = false
): string {
  const trimmed = String(rawFormula || '').trim();
  if (!trimmed) return '';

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

export function resolveExportStep(rawStep: StoryBlock, lessonId: string, stepIdx: number): StoryBlock {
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

export interface ExportBlueprintInput {
  id?: string;
  kind?: string;
  title?: string;
  geometry?: Record<string, unknown>;
  dimensions?: Record<string, unknown>;
  specs?: Record<string, unknown>;
  totalSpanMeters?: number | string;
  [key: string]: unknown;
}

export function buildBlueprintHtml(
  bp: ExportBlueprintInput | undefined,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): string {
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

export function buildBlueprintMarkdown(bp: ExportBlueprintInput | undefined): string {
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

export function renderSnapshotsHtml(snapshots?: StepVisualSnapshot[]): string {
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

export function formatEnginePreviewList(s: {
  engineConfig?: Record<string, unknown>;
  config?: Record<string, unknown>;
}): string {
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

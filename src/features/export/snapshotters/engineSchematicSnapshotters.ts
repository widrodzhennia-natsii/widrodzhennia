import { parseWidgetArgString } from '../../../components/widgets/widget.types';
import { BW_PRINT_PALETTE, type ExportThemePalette } from '../exportThemeStyles';
import { escapeXml, finiteNum } from './sharedSvgPrimitives';
import { renderMathGeometrySvg } from './mathGeometrySnapshotters';
import { renderMathModelsSvg } from './mathModelsSnapshotters';
import { renderScienceWidgetSvg } from './scienceSnapshotters';
import { renderHumanitiesAndFlowSvg } from './humanitiesSnapshotters';

export function renderRegisteredWidgetSvg(
  widgetType: string,
  rawArgs: string,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): string {
  const args = parseWidgetArgString(rawArgs);
  return (
    renderMathGeometrySvg(widgetType, args, palette) ??
    renderMathModelsSvg(widgetType, args, palette) ??
    renderScienceWidgetSvg(widgetType, args, palette) ??
    renderHumanitiesAndFlowSvg(widgetType, args, palette) ??
    ''
  );
}

/**
 * Generates deterministic standalone SVG diagrams for `block_interactive_sandbox` steps
 * when whole-book exports render steps offscreen without mounted canvases.
 */
export function buildStandaloneEngineSchematicSvg(
  engineId: string | undefined,
  rawConfig: Record<string, any> | undefined,
  title: string | undefined,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): string {
  const id = String(engineId || '').trim().toLowerCase();
  const cfg = rawConfig || {};
  const p = palette;

  if (id === 'fraction-slicer') {
    const num = finiteNum(cfg.targetNumerator) ?? 3;
    const den = finiteNum(cfg.targetDenominator) ?? 4;
    return renderRegisteredWidgetSvg('fraction', `num=${num};den=${den};mode="pie"`, p);
  }
  if (id === 'protractor-angle') {
    const deg = finiteNum(cfg.targetAngle) ?? 60;
    return renderRegisteredWidgetSvg('angle', `deg=${deg}`, p);
  }
  if (id === 'number-line') {
    const start = finiteNum(cfg.startNumber) ?? 3;
    const jump = finiteNum(cfg.addend) ?? 5;
    const max = finiteNum(cfg.max) ?? Math.max(12, start + Math.abs(jump) + 2);
    return renderRegisteredWidgetSvg('axis', `min=0;max=${max};start=${start};jump=${jump}`, p);
  }
  if (id === 'number-line-scales' || id === 'measurement-scales') {
    const scaleType = cfg.scaleType === 'beaker' ? 'beaker' : 'thermometer';
    const min = finiteNum(cfg.min) ?? (scaleType === 'thermometer' ? -10 : 0);
    const max = finiteNum(cfg.max) ?? (scaleType === 'thermometer' ? 40 : 100);
    const step = finiteNum(cfg.step) ?? (scaleType === 'beaker' ? 10 : 2);
    const val = finiteNum(cfg.targetValue) ?? finiteNum(cfg.initialValue) ?? 20;
    const unit = String(cfg.unit || (scaleType === 'beaker' ? 'мл' : '°C')).replace(/["';]/g, '');
    return renderRegisteredWidgetSvg(
      'scale_gauge',
      `type="${scaleType}";min=${min};max=${max};step=${step};value=${val};unit="${unit}"`,
      p
    );
  }
  if (id === 'balance-physics') {
    const leftC = finiteNum(cfg.leftConstant) ?? 4;
    const unk = finiteNum(cfg.unknownValue) ?? 6;
    const targetSum = finiteNum(cfg.targetSum) ?? leftC + unk;
    return renderRegisteredWidgetSvg(
      'balance',
      `leftVal=${targetSum};rightVal=${targetSum};leftExpr="x + ${leftC}";rightExpr="${targetSum}"`,
      p
    );
  }
  if (id === 'circuit-flashlight') {
    const u = finiteNum(cfg.sourceVoltage) ?? 9;
    const r =
      Array.isArray(cfg.availableResistorsOhm) && cfg.availableResistorsOhm.length > 0
        ? Number(cfg.availableResistorsOhm[0]) || 100
        : 100;
    return renderRegisteredWidgetSvg('circuit', `voltage=${u};resistance=${r};closed=1`, p);
  }
  if (id === 'multiplication-array-lab') {
    const rows = finiteNum(cfg.initialRows) ?? 3;
    const cols = finiteNum(cfg.initialCols) ?? 4;
    return renderRegisteredWidgetSvg('grid', `rows=${rows};cols=${cols}`, p);
  }
  if (id === 'clock-calendar-money-ua') {
    const h = finiteNum(cfg.startHour) ?? 9;
    const m = finiteNum(cfg.startMinute) ?? 15;
    return renderRegisteredWidgetSvg('clock_face', `hour=${h};minute=${m}`, p);
  }
  if (id === 'geoboard-area-lab') {
    const area = finiteNum(cfg.targetArea) ?? 12;
    const w = Math.max(2, Math.round(Math.sqrt(area)));
    const h = Math.max(1, Math.round(area / w));
    const unitSafe = String(cfg.unitLabel || 'см').replace(/["';]/g, '');
    return renderRegisteredWidgetSvg('rect_geo', `w=${w};h=${h};unit="${unitSafe}"`, p);
  }
  if (id === 'pythagoras_sandbox') {
    return renderRegisteredWidgetSvg('pythagoras_squares', 'a=3;b=4', p);
  }
  if (id === 'coordinate-plane') {
    const tx = finiteNum(cfg.targetPoint?.x) ?? 3;
    const ty = finiteNum(cfg.targetPoint?.y) ?? 2;
    const cx = 140;
    const cy = 90;
    const scale = 16;
    const px = cx + Math.max(-6, Math.min(6, tx)) * scale;
    const py = cy - Math.max(-4, Math.min(4, ty)) * scale;
    return `<svg viewBox="0 0 280 180" width="275" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="276" height="176" rx="6" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.2" />
      <line x1="12" y1="${cy}" x2="268" y2="${cy}" stroke="${p.textMuted}" stroke-width="1.6" />
      <line x1="${cx}" y1="10" x2="${cx}" y2="170" stroke="${p.textMuted}" stroke-width="1.6" />
      <line x1="${px}" y1="${cy}" x2="${px}" y2="${py}" stroke="${p.accent}" stroke-width="1.3" stroke-dasharray="3 3" />
      <line x1="${cx}" y1="${py}" x2="${px}" y2="${py}" stroke="${p.accent}" stroke-width="1.3" stroke-dasharray="3 3" />
      <circle cx="${px}" cy="${py}" r="5" fill="${p.accent}" stroke="${p.surface}" stroke-width="1.5" />
      <text x="${Math.min(220, px + 8)}" y="${Math.max(20, py - 6)}" font-size="10.5" font-weight="800" fill="${p.primaryDark}">(${tx}; ${ty})</text>
    </svg>`;
  }
  if (id === 'ballistic-trajectory' || id === 'geometry-cannon' || id === 'khortytsia-cannon') {
    const dist = finiteNum(cfg.targetDistanceMeters) ?? 120;
    return `<svg viewBox="0 0 320 120" width="310" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="316" height="116" rx="6" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.2" />
      <line x1="18" y1="96" x2="302" y2="96" stroke="${p.text}" stroke-width="2" />
      <path d="M 38 92 Q 160 12 276 94" fill="none" stroke="${p.accent}" stroke-width="2.4" stroke-dasharray="5 3" />
      <circle cx="38" cy="92" r="6" fill="${p.primaryDark}" />
      <polygon points="276,84 268,96 284,96" fill="${p.okBorder}" />
      <text x="160" y="109" text-anchor="middle" font-size="10" font-weight="800" fill="${p.primaryDark}">Ціль на відстані: ${dist} м</text>
    </svg>`;
  }
  if (id === 'optics-lens-lab') {
    const f = finiteNum(cfg.focalLengthCm) ?? 15;
    const d = finiteNum(cfg.objectDistanceCm) ?? 30;
    return `<svg viewBox="0 0 320 120" width="310" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="316" height="116" rx="6" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.2" />
      <line x1="14" y1="60" x2="306" y2="60" stroke="${p.textMuted}" stroke-width="1.4" stroke-dasharray="4 3" />
      <ellipse cx="160" cy="60" rx="9" ry="44" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="2" />
      <line x1="72" y1="60" x2="72" y2="30" stroke="${p.primaryDark}" stroke-width="3" />
      <line x1="72" y1="30" x2="160" y2="30" stroke="${p.accent}" stroke-width="1.8" />
      <line x1="160" y1="30" x2="252" y2="86" stroke="${p.accent}" stroke-width="1.8" />
      <line x1="72" y1="30" x2="252" y2="86" stroke="${p.okBorder}" stroke-width="1.5" stroke-dasharray="3 2" />
      <text x="160" y="111" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.primaryDark}">Збиральна лінза · F = ${f} см · d = ${d} см</text>
    </svg>`;
  }
  if (id === 'solar-orbit-phases') {
    return `<svg viewBox="0 0 300 124" width="290" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="296" height="120" rx="6" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1.2" />
      <ellipse cx="150" cy="62" rx="112" ry="38" fill="none" stroke="${p.borderHover}" stroke-width="1.5" stroke-dasharray="4 3" />
      <circle cx="150" cy="62" r="18" fill="${p.hlBg}" stroke="${p.hlBorder}" stroke-width="2" />
      <text x="150" y="66" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.hlText}">Сонце</text>
      <circle cx="256" cy="52" r="9" fill="${p.okBg}" stroke="${p.accent}" stroke-width="2" />
      <text x="256" y="76" text-anchor="middle" font-size="9" font-weight="800" fill="${p.primaryDark}">Земля</text>
      <circle cx="236" cy="36" r="4" fill="${p.surface}" stroke="${p.text}" stroke-width="1.5" />
    </svg>`;
  }
  if (id === 'timeline-compass-map' && Array.isArray(cfg.events) && cfg.events.length > 0) {
    return renderRegisteredWidgetSvg('timeline', `events="${cfg.events.slice(0, 5).join('|')}"`, p);
  }

  const label = escapeXml(String(title || engineId || 'Інтерактивна модель').slice(0, 34));
  return `<svg viewBox="0 0 320 76" width="300" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="4" width="312" height="68" rx="8" fill="${p.surfaceAlt}" stroke="${p.accent}" stroke-width="1.6" />
    <circle cx="32" cy="38" r="14" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.8" />
    <polygon points="28,31 40,38 28,45" fill="${p.accent}" />
    <text x="58" y="34" font-size="11.5" font-weight="800" fill="${p.primaryDark}">${label}</text>
    <text x="58" y="51" font-size="9.5" font-weight="600" fill="${p.textMuted}">Інтерактивна схема моделі</text>
  </svg>`;
}

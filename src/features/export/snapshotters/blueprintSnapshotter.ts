import { BW_PRINT_PALETTE, type ExportThemePalette } from '../exportThemeStyles';
import { escapeXml, finiteNum } from './sharedSvgPrimitives';

/**
 * Generates standalone EPUB/PDF-safe SVG technical blueprints for `block_theory_rule` / `block_anchor_fact` / `block_notebook_task`
 * when exported offline (without live DOM snapshot capture).
 */
export function buildStandaloneBlueprintSvg(
  bp: Record<string, any> | undefined,
  palette: ExportThemePalette = BW_PRINT_PALETTE
): string {
  if (!bp || typeof bp !== 'object') return '';
  const p = palette;
  const geo: Record<string, any> = bp.geometry && typeof bp.geometry === 'object' ? bp.geometry : bp;
  const idStr = String(bp.id || '').toLowerCase();
  const titleStr = String(bp.title || '').toLowerCase();
  const isGate =
    bp.kind === 'gate' ||
    idStr.includes('gate') ||
    titleStr.includes('брам') ||
    geo.doorLeftWidthCm !== undefined ||
    geo.archHeightCm !== undefined;
  const isBridge =
    bp.kind === 'bridge' ||
    idStr.includes('bridge') ||
    titleStr.includes('міст') ||
    geo.spanMeters !== undefined;

  if (isGate) {
    const beamW = finiteNum(geo.beamThicknessCm) ?? 30;
    const leftDoorW = finiteNum(geo.doorLeftWidthCm) ?? 160;
    const rightDoorW = finiteNum(geo.doorRightWidthCm) ?? leftDoorW;
    const fallbackSpanCm = bp.totalSpanMeters !== undefined ? Math.round(Number(bp.totalSpanMeters) * 100) : 480;
    const totalW = finiteNum(geo.totalWidthCm) ?? finiteNum(geo.totalWidth) ?? Math.max(fallbackSpanCm, leftDoorW + rightDoorW + beamW * 2);
    const archH = finiteNum(geo.archHeightCm) ?? finiteNum(geo.heightCm) ?? 540;
    const centerGapW = Math.max(0, totalW - (leftDoorW + rightDoorW + beamW * 2));

    const drawX0 = 56;
    const drawW = 430;
    const groundY = 230;
    const topArchY = 58;
    const scaleX = drawW / Math.max(totalW, 1);
    const pxBeam = Math.max(18, beamW * scaleX);
    const pxRem = drawW - pxBeam * 2;
    const rawRem = leftDoorW + rightDoorW + centerGapW;
    const pxLeft = rawRem > 0 ? (leftDoorW / rawRem) * pxRem : pxRem / 2;
    const pxRight = rawRem > 0 ? (rightDoorW / rawRem) * pxRem : pxRem / 2;
    const pxGap = Math.max(0, pxRem - pxLeft - pxRight);

    const xLB = drawX0;
    const xLD = xLB + pxBeam;
    const xGap = xLD + pxLeft;
    const xRD = xGap + pxGap;
    const xRB = xRD + pxRight;
    const xEnd = drawX0 + drawW;
    const doorTopY = topArchY + 42;
    const doorH = groundY - doorTopY;

    return `<svg viewBox="0 0 600 286" width="490" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="596" height="282" rx="8" fill="${p.surface}" stroke="${p.border}" stroke-width="1.3" />
      <line x1="${drawX0}" y1="30" x2="${xEnd}" y2="30" stroke="${p.text}" stroke-width="1.8" />
      <rect x="${drawX0 + drawW / 2 - 90}" y="18" width="180" height="22" rx="4" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.3" />
      <text x="${drawX0 + drawW / 2}" y="33" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">Ширина: ${totalW} см</text>
      <rect x="${xLB}" y="${topArchY + 22}" width="${pxBeam.toFixed(1)}" height="${groundY - topArchY - 22}" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />
      <rect x="${xRB}" y="${topArchY + 22}" width="${pxBeam.toFixed(1)}" height="${groundY - topArchY - 22}" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />
      <path d="M ${xLB} ${topArchY + 22} Q ${drawX0 + drawW / 2} ${topArchY - 10} ${xEnd} ${topArchY + 22} L ${xEnd} ${doorTopY} L ${xLB} ${doorTopY} Z" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />
      <rect x="${xLD}" y="${doorTopY}" width="${pxLeft.toFixed(1)}" height="${doorH}" fill="${p.hlBg}" stroke="${p.text}" stroke-width="1.8" />
      <text x="${(xLD + pxLeft / 2).toFixed(1)}" y="${doorTopY + doorH / 2 + 4}" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.primaryDark}">${leftDoorW} см</text>
      ${pxGap > 4 ? `<rect x="${xGap.toFixed(1)}" y="${doorTopY}" width="${pxGap.toFixed(1)}" height="${doorH}" fill="${p.bg}" stroke="${p.borderHover}" stroke-width="1.4" stroke-dasharray="4 3" /><text x="${(xGap + pxGap / 2).toFixed(1)}" y="${doorTopY + doorH / 2 + 4}" text-anchor="middle" font-size="10" font-weight="800" fill="${p.textMuted}">${centerGapW} см</text>` : ''}
      <rect x="${xRD.toFixed(1)}" y="${doorTopY}" width="${pxRight.toFixed(1)}" height="${doorH}" fill="${p.hlBg}" stroke="${p.text}" stroke-width="1.8" />
      <text x="${(xRD + pxRight / 2).toFixed(1)}" y="${doorTopY + doorH / 2 + 4}" text-anchor="middle" font-size="10.5" font-weight="800" fill="${p.primaryDark}">${rightDoorW} см</text>
      <line x1="36" y1="${groundY}" x2="${xEnd + 22}" y2="${groundY}" stroke="${p.text}" stroke-width="2.2" />
      <line x1="538" y1="${topArchY + 6}" x2="538" y2="${groundY}" stroke="${p.text}" stroke-width="1.8" />
      <rect x="496" y="${(topArchY + groundY) / 2 - 18}" width="88" height="36" rx="4" fill="${p.surfaceAlt}" stroke="${p.accent}" stroke-width="1.3" />
      <text x="540" y="${(topArchY + groundY) / 2 - 3}" text-anchor="middle" font-size="9" font-weight="700" fill="${p.textMuted}">Висота</text>
      <text x="540" y="${(topArchY + groundY) / 2 + 11}" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">${archH} см</text>
      <text x="${drawX0 + drawW / 2}" y="264" text-anchor="middle" font-size="10" font-weight="700" fill="${p.textMuted}">Балки по ${beamW} см · Опорне креслення</text>
    </svg>`;
  }

  if (isBridge) {
    const spanM = finiteNum(geo.spanMeters) ?? finiteNum(bp.totalSpanMeters) ?? 12;
    const heightM = finiteNum(geo.heightMeters) ?? finiteNum(geo.height) ?? 4.5;
    const pillars = finiteNum(geo.pillars) ?? 2;
    return `<svg viewBox="0 0 600 220" width="490" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="596" height="216" rx="8" fill="${p.surface}" stroke="${p.border}" stroke-width="1.3" />
      <line x1="64" y1="34" x2="494" y2="34" stroke="${p.text}" stroke-width="1.8" />
      <rect x="198" y="22" width="162" height="22" rx="4" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.3" />
      <text x="279" y="37" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">Проліт: ${spanM} м</text>
      <rect x="48" y="78" width="462" height="18" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="2" />
      <path d="M 88 184 Q 279 92 470 184" fill="none" stroke="${p.accent}" stroke-width="3" />
      <rect x="70" y="96" width="30" height="88" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />
      <rect x="458" y="96" width="30" height="88" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />
      ${pillars >= 3 ? `<rect x="264" y="96" width="30" height="88" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="1.8" />` : ''}
      <line x1="30" y1="184" x2="528" y2="184" stroke="${p.text}" stroke-width="2" />
      <line x1="544" y1="78" x2="544" y2="184" stroke="${p.text}" stroke-width="1.8" />
      <rect x="504" y="114" width="84" height="34" rx="4" fill="${p.surfaceAlt}" stroke="${p.accent}" stroke-width="1.3" />
      <text x="546" y="128" text-anchor="middle" font-size="9" font-weight="700" fill="${p.textMuted}">Висота</text>
      <text x="546" y="142" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">${heightM} м</text>
    </svg>`;
  }

  const dims = bp.dimensions || {};
  const w =
    finiteNum(dims.width) ??
    finiteNum(dims.length) ??
    finiteNum(geo.widthMm) ??
    finiteNum(geo.lengthMm) ??
    finiteNum(geo.width) ??
    finiteNum(geo.widthCm) ??
    finiteNum(geo.totalWidthCm) ??
    (bp.totalSpanMeters ? Math.round(Number(bp.totalSpanMeters) * 100) : 100);
  const h =
    finiteNum(dims.height) ??
    finiteNum(geo.heightMm) ??
    finiteNum(geo.height) ??
    finiteNum(geo.heightCm) ??
    60;
  const hasMm = geo.widthMm !== undefined || geo.heightMm !== undefined || geo.lengthMm !== undefined;
  const hasCm = geo.totalWidthCm !== undefined || geo.widthCm !== undefined || geo.heightCm !== undefined;
  const unitLabel = escapeXml(hasMm ? 'мм' : hasCm ? 'см' : bp.totalSpanMeters ? 'м' : 'од.');
  const titleLabel = escapeXml(String(bp.title || 'Схема конструкції').slice(0, 32));

  return `<svg viewBox="0 0 580 210" width="480" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="2" width="576" height="206" rx="8" fill="${p.surface}" stroke="${p.border}" stroke-width="1.3" />
    <line x1="80" y1="32" x2="450" y2="32" stroke="${p.text}" stroke-width="1.8" />
    <rect x="190" y="20" width="150" height="22" rx="4" fill="${p.hlBg}" stroke="${p.accent}" stroke-width="1.3" />
    <text x="265" y="35" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">Ширина: ${w} ${unitLabel}</text>
    <rect x="80" y="58" width="370" height="122" fill="${p.surfaceAlt}" stroke="${p.text}" stroke-width="2" />
    <rect x="96" y="74" width="338" height="90" fill="${p.surface}" stroke="${p.borderHover}" stroke-width="1.2" stroke-dasharray="5 3" />
    <line x1="265" y1="50" x2="265" y2="188" stroke="${p.textMuted}" stroke-width="1" stroke-dasharray="6 3 2 3" />
    <rect x="145" y="106" width="240" height="26" rx="4" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1" />
    <text x="265" y="123" text-anchor="middle" font-size="11.5" font-weight="800" fill="${p.primaryDark}">${titleLabel}</text>
    <line x1="504" y1="58" x2="504" y2="180" stroke="${p.text}" stroke-width="1.8" />
    <rect x="462" y="102" width="96" height="34" rx="4" fill="${p.surfaceAlt}" stroke="${p.accent}" stroke-width="1.3" />
    <text x="510" y="116" text-anchor="middle" font-size="9" font-weight="700" fill="${p.textMuted}">Висота</text>
    <text x="510" y="130" text-anchor="middle" font-size="11" font-weight="800" fill="${p.primaryDark}">${h} ${unitLabel}</text>
  </svg>`;
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EngineProps } from '../adapter';
import { Button } from '../../components/ui/Button';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { createCanvasHatchPattern, drawDualCodedMarker, readThemeColors } from '../../utils/themeColors';

export type BlueprintMode = 'projections' | 'cutting_layout';
export type PartProfile = 'block' | 'step_right' | 'step_left' | 'u_slot';
export type CuttingOrientation = '0_deg' | '90_deg' | 'mixed';

export interface BlueprintProjectionConfig {
  mode?: BlueprintMode | 'all';
  // Projections defaults & targets
  initialProfile?: PartProfile;
  initialL?: number;
  initialW?: number;
  initialH?: number;
  initialStepW?: number;
  initialStepH?: number;
  targetProfile?: PartProfile;
  targetL?: number;
  targetW?: number;
  targetH?: number;
  targetFrontArea?: number;
  // Cutting layout defaults & targets
  sheetW?: number;
  sheetH?: number;
  partW?: number;
  partH?: number;
  initialAllowanceMm?: number;
  initialOrientation?: CuttingOrientation;
  targetAllowanceMm?: number;
  minCount?: number;
  targetCount?: number;
  maxWastePct?: number;
  instruction?: string;
}

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(val)));

interface PlacedRect {
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
}

function computeCuttingLayout(
  sheetW: number,
  sheetH: number,
  blankW: number,
  blankH: number,
  orientation: CuttingOrientation
): { rects: PlacedRect[]; cols: number; rows: number } {
  if (blankW <= 0 || blankH <= 0 || blankW > sheetW && blankH > sheetW) {
    return { rects: [], cols: 0, rows: 0 };
  }

  const packGrid = (bw: number, bh: number, rotated: boolean): PlacedRect[] => {
    if (bw > sheetW || bh > sheetH) return [];
    const cols = Math.floor(sheetW / bw);
    const rows = Math.floor(sheetH / bh);
    const out: PlacedRect[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        out.push({ x: c * bw, y: r * bh, w: bw, h: bh, rotated });
      }
    }
    return out;
  };

  if (orientation === '0_deg') {
    const rects = packGrid(blankW, blankH, false);
    return {
      rects,
      cols: blankW <= sheetW ? Math.floor(sheetW / blankW) : 0,
      rows: blankH <= sheetH ? Math.floor(sheetH / blankH) : 0,
    };
  }

  if (orientation === '90_deg') {
    const rects = packGrid(blankH, blankW, true);
    return {
      rects,
      cols: blankH <= sheetW ? Math.floor(sheetW / blankH) : 0,
      rows: blankW <= sheetH ? Math.floor(sheetH / blankW) : 0,
    };
  }

  // Mixed: try primary rows along horizontal, then fill remaining right/bottom strips with rotated pieces
  const tryMixed = (bw: number, bh: number, firstRot: boolean): PlacedRect[] => {
    const base = packGrid(bw, bh, firstRot);
    const usedW = bw <= sheetW ? Math.floor(sheetW / bw) * bw : 0;
    const usedH = bh <= sheetH ? Math.floor(sheetH / bh) * bh : 0;

    // Remaining right strip: (sheetW - usedW) x sheetH using rotated (bh x bw)
    const remW = sheetW - usedW;
    if (bh <= remW && bw <= sheetH) {
      const rCols = Math.floor(remW / bh);
      const rRows = Math.floor(sheetH / bw);
      for (let r = 0; r < rRows; r++) {
        for (let c = 0; c < rCols; c++) {
          base.push({ x: usedW + c * bh, y: r * bw, w: bh, h: bw, rotated: !firstRot });
        }
      }
    }

    // Remaining bottom strip: usedW x (sheetH - usedH) using rotated (bh x bw)
    const remH = sheetH - usedH;
    if (bh <= usedW && bw <= remH) {
      const bCols = Math.floor(usedW / bh);
      const bRows = Math.floor(remH / bw);
      for (let r = 0; r < bRows; r++) {
        for (let c = 0; c < bCols; c++) {
          base.push({ x: c * bh, y: usedH + r * bw, w: bh, h: bw, rotated: !firstRot });
        }
      }
    }
    return base;
  };

  const candA = tryMixed(blankW, blankH, false);
  const candB = tryMixed(blankH, blankW, true);
  const best = candB.length > candA.length ? candB : candA;
  return { rects: best, cols: 0, rows: 0 };
}

export const BlueprintProjectionStudioEngine: React.FC<EngineProps<BlueprintProjectionConfig>> = ({
  config,
  onStateChange,
  onSubmitAnswer,
  isReadOnly = false,
}) => {
  const visualThemeKey = useVisualThemeKey();
  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;

  const [activeMode, setActiveMode] = useState<BlueprintMode>(lockedMode || 'projections');

  // Projections state (dimensions in mm)
  const [profile, setProfile] = useState<PartProfile>(config.initialProfile || 'step_right');
  const [lengthMm, setLengthMm] = useState<number>(() => clamp(config.initialL ?? 80, 30, 120));
  const [depthMm, setDepthMm] = useState<number>(() => clamp(config.initialW ?? 50, 20, 80));
  const [heightMm, setHeightMm] = useState<number>(() => clamp(config.initialH ?? 60, 20, 90));
  const [stepWMm, setStepWMm] = useState<number>(() => clamp(config.initialStepW ?? 30, 10, 60));
  const [stepHMm, setStepHMm] = useState<number>(() => clamp(config.initialStepH ?? 25, 10, 50));
  const [showDimensions, setShowDimensions] = useState(true);
  const [showIsometric, setShowIsometric] = useState(true);

  // Cutting layout state
  const sheetW = clamp(config.sheetW ?? 240, 80, 400);
  const sheetH = clamp(config.sheetH ?? 160, 60, 300);
  const partW = clamp(config.partW ?? 55, 15, 150);
  const partH = clamp(config.partH ?? 35, 15, 150);
  const [allowanceMm, setAllowanceMm] = useState<number>(() => clamp(config.initialAllowanceMm ?? 3, 0, 10));
  const [orientation, setOrientation] = useState<CuttingOrientation>(config.initialOrientation || '0_deg');

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    setProfile(config.initialProfile || 'step_right');
    setLengthMm(clamp(config.initialL ?? 80, 30, 120));
    setDepthMm(clamp(config.initialW ?? 50, 20, 80));
    setHeightMm(clamp(config.initialH ?? 60, 20, 90));
    setStepWMm(clamp(config.initialStepW ?? 30, 10, 60));
    setStepHMm(clamp(config.initialStepH ?? 25, 10, 50));
    setAllowanceMm(clamp(config.initialAllowanceMm ?? 3, 0, 10));
    setOrientation(config.initialOrientation || '0_deg');
    setFeedback(null);
    setIsSuccess(false);
  }, [config]);

  const effectiveStepW = Math.min(stepWMm, Math.max(10, lengthMm - 20));
  const effectiveStepH = Math.min(stepHMm, Math.max(10, heightMm - 15));

  const frontAreaMm2 = useMemo(() => {
    const full = lengthMm * heightMm;
    if (profile === 'block') return full;
    return full - effectiveStepW * effectiveStepH;
  }, [lengthMm, heightMm, profile, effectiveStepW, effectiveStepH]);

  const blankW = partW + 2 * allowanceMm;
  const blankH = partH + 2 * allowanceMm;

  const cuttingResult = useMemo(() => {
    const layout = computeCuttingLayout(sheetW, sheetH, blankW, blankH, orientation);
    const sheetArea = sheetW * sheetH;
    const netPartsArea = layout.rects.length * partW * partH;
    const blanksArea = layout.rects.length * blankW * blankH;
    const netEfficiencyPct = sheetArea > 0 ? Math.round((netPartsArea / sheetArea) * 100) : 0;
    const blankUsagePct = sheetArea > 0 ? Math.round((blanksArea / sheetArea) * 100) : 0;
    const wastePct = Math.max(0, 100 - netEfficiencyPct);
    return {
      ...layout,
      count: layout.rects.length,
      netEfficiencyPct,
      blankUsagePct,
      wastePct,
    };
  }, [sheetW, sheetH, blankW, blankH, partW, partH, orientation]);

  useEffect(() => {
    onStateChange?.({
      activeMode,
      profile,
      lengthMm,
      depthMm,
      heightMm,
      stepWMm: effectiveStepW,
      stepHMm: effectiveStepH,
      frontAreaMm2,
      allowanceMm,
      orientation,
      cuttingCount: cuttingResult.count,
      wastePct: cuttingResult.wastePct,
      netEfficiencyPct: cuttingResult.netEfficiencyPct,
    });
  }, [
    activeMode,
    profile,
    lengthMm,
    depthMm,
    heightMm,
    effectiveStepW,
    effectiveStepH,
    frontAreaMm2,
    allowanceMm,
    orientation,
    cuttingResult.count,
    cuttingResult.wastePct,
    cuttingResult.netEfficiencyPct,
    onStateChange,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = readThemeColors();
    const cw = canvas.width;
    const ch = canvas.height;

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, 0, cw, ch);

    if (activeMode === 'cutting_layout') {
      const padLeft = 48;
      const padTop = 36;
      const padRight = 24;
      const padBottom = 42;
      const availW = cw - padLeft - padRight;
      const availH = ch - padTop - padBottom;
      const scale = Math.min(availW / sheetW, availH / sheetH);

      const drawSheetW = sheetW * scale;
      const drawSheetH = sheetH * scale;
      const sx = padLeft + (availW - drawSheetW) / 2;
      const sy = padTop + (availH - drawSheetH) / 2;

      // Sheet waste background
      ctx.fillStyle = palette.surfaceAlt;
      ctx.fillRect(sx, sy, drawSheetW, drawSheetH);
      ctx.strokeStyle = palette.primaryDark;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, sy, drawSheetW, drawSheetH);

      // Sheet ruler dimensions
      ctx.fillStyle = palette.textMuted;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Лист заготовки: ${sheetW} × ${sheetH} мм`, sx + drawSheetW / 2, sy - 10);
      ctx.save();
      ctx.translate(sx - 14, sy + drawSheetH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`${sheetH} мм`, 0, 0);
      ctx.restore();

      const partPat = palette.useDualCoding
        ? createCanvasHatchPattern(ctx, palette.accent, palette.hlBg, 7, 1.2)
        : palette.hlBg;
      const rotPat = palette.useDualCoding
        ? createCanvasHatchPattern(ctx, palette.okBorder, palette.okBg, 9, 1.2)
        : palette.okBg;

      cuttingResult.rects.forEach((r, idx) => {
        const rx = sx + r.x * scale;
        const ry = sy + r.y * scale;
        const rw = r.w * scale;
        const rh = r.h * scale;

        // Allowance outer frame (blank)
        ctx.fillStyle = r.rotated ? rotPat : partPat;
        ctx.fillRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
        ctx.setLineDash([4, 2]);
        ctx.strokeStyle = r.rotated ? palette.okBorder : palette.accent;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
        ctx.setLineDash([]);

        // Finished net detail inside allowance
        const innerOff = allowanceMm * scale;
        if (rw > innerOff * 2 + 4 && rh > innerOff * 2 + 4) {
          ctx.strokeStyle = palette.primaryDark;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(rx + innerOff, ry + innerOff, rw - innerOff * 2, rh - innerOff * 2);
        }

        // Index label & optional dual marker
        if (rw >= 22 && rh >= 18) {
          ctx.fillStyle = palette.primaryDark;
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(idx + 1), rx + rw / 2, ry + rh / 2 + 4);
          if (palette.useDualCoding && rw >= 34) {
            drawDualCodedMarker(
              ctx,
              r.rotated ? 'diamond' : 'circle',
              rx + 9,
              ry + 9,
              3,
              r.rotated ? palette.okText : palette.accent
            );
          }
        }
      });

      // Footer summary on canvas
      ctx.fillStyle = palette.primaryDark;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Деталей: ${cuttingResult.count} шт. · Заготовка: ${blankW}×${blankH} мм (припуск ${allowanceMm} мм) · ККД матеріалу: ${cuttingResult.netEfficiencyPct}% · Відходи: ${cuttingResult.wastePct}%`,
        cw / 2,
        ch - 12
      );
      return;
    }

    // Projections mode: standard engineering drawing sheet grid + 3 orthographic views + optional isometric
    // Subtle blueprint grid
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 0.5;
    for (let gx = 16; gx < cw; gx += 16) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, ch);
      ctx.stroke();
    }
    for (let gy = 16; gy < ch; gy += 16) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(cw, gy);
      ctx.stroke();
    }

    // Border frame
    ctx.strokeStyle = palette.primaryDark;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(8, 8, cw - 16, ch - 16);

    // Axis projection crosslines
    const axisX = 278;
    const axisY = 160;
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = palette.textMuted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(axisX, 20);
    ctx.lineTo(axisX, ch - 20);
    ctx.moveTo(20, axisY);
    ctx.lineTo(cw - 20, axisY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Compute uniform engineering scale across all 3 views
    const pxScale = Math.min(130 / Math.max(lengthMm, 60), 92 / Math.max(heightMm, 50), 92 / Math.max(depthMm, 45));
    const L = lengthMm * pxScale;
    const W = depthMm * pxScale;
    const H = heightMm * pxScale;
    const sW = effectiveStepW * pxScale;
    const sH = effectiveStepH * pxScale;

    const frontFill = palette.useDualCoding
      ? createCanvasHatchPattern(ctx, palette.accent, palette.hlBg, 8, 1.1)
      : palette.hlBg;

    // 1. Front View (Вигляд спереду) - Top Left quadrant, anchored near (axisX - 28, axisY - 22)
    const fx = axisX - 36 - L;
    const fy = axisY - 24 - H;

    ctx.fillStyle = frontFill;
    ctx.strokeStyle = palette.primaryDark;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (profile === 'block') {
      ctx.rect(fx, fy, L, H);
    } else if (profile === 'step_right') {
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + (L - sW), fy);
      ctx.lineTo(fx + (L - sW), fy + sH);
      ctx.lineTo(fx + L, fy + sH);
      ctx.lineTo(fx + L, fy + H);
      ctx.lineTo(fx, fy + H);
      ctx.closePath();
    } else if (profile === 'step_left') {
      ctx.moveTo(fx, fy + sH);
      ctx.lineTo(fx + sW, fy + sH);
      ctx.lineTo(fx + sW, fy);
      ctx.lineTo(fx + L, fy);
      ctx.lineTo(fx + L, fy + H);
      ctx.lineTo(fx, fy + H);
      ctx.closePath();
    } else {
      // u_slot centered
      const slotLeft = fx + (L - sW) / 2;
      const slotRight = slotLeft + sW;
      ctx.moveTo(fx, fy);
      ctx.lineTo(slotLeft, fy);
      ctx.lineTo(slotLeft, fy + sH);
      ctx.lineTo(slotRight, fy + sH);
      ctx.lineTo(slotRight, fy);
      ctx.lineTo(fx + L, fy);
      ctx.lineTo(fx + L, fy + H);
      ctx.lineTo(fx, fy + H);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    // Label Front
    ctx.fillStyle = palette.primaryDark;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('1. Вигляд спереду (L × H)', 18, 24);

    // 2. Top View (Вигляд зверху) - Bottom Left quadrant aligned vertically with Front
    const tx = fx;
    const ty = axisY + 24;
    ctx.fillStyle = palette.surfaceAlt;
    ctx.fillRect(tx, ty, L, W);
    ctx.strokeStyle = palette.primaryDark;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(tx, ty, L, W);

    // Visible vertical step edges from above
    ctx.beginPath();
    if (profile === 'step_right') {
      ctx.moveTo(tx + (L - sW), ty);
      ctx.lineTo(tx + (L - sW), ty + W);
    } else if (profile === 'step_left') {
      ctx.moveTo(tx + sW, ty);
      ctx.lineTo(tx + sW, ty + W);
    } else if (profile === 'u_slot') {
      const slotLeft = tx + (L - sW) / 2;
      const slotRight = slotLeft + sW;
      ctx.moveTo(slotLeft, ty);
      ctx.lineTo(slotLeft, ty + W);
      ctx.moveTo(slotRight, ty);
      ctx.lineTo(slotRight, ty + W);
    }
    ctx.stroke();

    ctx.fillStyle = palette.primaryDark;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('2. Вигляд зверху (L × W)', 18, axisY + 16);

    // 3. Left Side View (Вигляд зліва, розміщений праворуч) - Top Right quadrant aligned with Front
    const sx = axisX + 34;
    const sy = fy;
    ctx.fillStyle = palette.surfaceAlt;
    ctx.fillRect(sx, sy, W, H);
    ctx.strokeStyle = palette.primaryDark;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(sx, sy, W, H);

    // Horizontal step line on Side View (viewed from Left):
    // Visible solid line when step is on the left (`step_left`), hidden dashed line when occluded (`step_right`, `u_slot`)!
    if (profile !== 'block') {
      const isVisibleFromLeft = profile === 'step_left';
      if (!isVisibleFromLeft) ctx.setLineDash([5, 3]);
      ctx.strokeStyle = isVisibleFromLeft ? palette.primaryDark : palette.accent;
      ctx.lineWidth = isVisibleFromLeft ? 2 : 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy + sH);
      ctx.lineTo(sx + W, sy + sH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = palette.primaryDark;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('3. Вигляд зліва (W × H)', axisX + 12, 24);

    // Projection alignment thin guide lines
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 0.7;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(fx, fy + H);
    ctx.lineTo(tx, ty);
    ctx.moveTo(fx + L, fy + H);
    ctx.lineTo(tx + L, ty);
    ctx.moveTo(fx + L, fy);
    ctx.lineTo(sx, sy);
    ctx.moveTo(fx + L, fy + H);
    ctx.lineTo(sx, sy + H);
    ctx.stroke();
    ctx.setLineDash([]);

    // Dimension lines (ЄСКД)
    if (showDimensions) {
      const drawDim = (x1: number, y1: number, x2: number, y2: number, text: string, offset: number, vertical: boolean) => {
        ctx.strokeStyle = palette.accent;
        ctx.fillStyle = palette.accent;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        if (!vertical) {
          const dy = y1 + offset;
          ctx.moveTo(x1, y1);
          ctx.lineTo(x1, dy + (offset > 0 ? 4 : -4));
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2, dy + (offset > 0 ? 4 : -4));
          ctx.moveTo(x1, dy);
          ctx.lineTo(x2, dy);
          ctx.stroke();
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(text, (x1 + x2) / 2, dy + (offset > 0 ? 12 : -4));
        } else {
          const dx = x1 + offset;
          ctx.moveTo(x1, y1);
          ctx.lineTo(dx + (offset > 0 ? 4 : -4), y1);
          ctx.moveTo(x2, y2);
          ctx.lineTo(dx + (offset > 0 ? 4 : -4), y2);
          ctx.moveTo(dx, y1);
          ctx.lineTo(dx, y2);
          ctx.stroke();
          ctx.save();
          ctx.translate(dx + (offset > 0 ? 11 : -4), (y1 + y2) / 2);
          ctx.rotate(-Math.PI / 2);
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(text, 0, 0);
          ctx.restore();
        }
      };

      drawDim(fx, fy, fx + L, fy, `L=${lengthMm}`, -14, false);
      drawDim(fx, fy, fx, fy + H, `H=${heightMm}`, -14, true);
      drawDim(tx, ty, tx, ty + W, `W=${depthMm}`, -14, true);
      if (profile !== 'block') {
        drawDim(sx + W, sy, sx + W, sy + sH, `h=${effectiveStepH}`, 12, true);
      }
    }

    // 4. Bottom Right quadrant: Isometric wireframe preview
    if (showIsometric) {
      ctx.fillStyle = palette.primaryDark;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Наочний 3D-вигляд (ізометрія)', axisX + 12, axisY + 16);

      const isoScale = Math.min(0.68, 72 / Math.max(lengthMm + depthMm * 0.7, heightMm + depthMm * 0.5));
      const ox = axisX + 54;
      const oy = ch - 36;
      // Cabinet / isometric helper: X right, Y up, Z up-right
      const proj = (xMm: number, yMm: number, zMm: number) => ({
        x: ox + (xMm + zMm * 0.55) * isoScale,
        y: oy - (yMm + zMm * 0.42) * isoScale,
      });

      const drawEdge = (p1: [number, number, number], p2: [number, number, number], dashed = false) => {
        const a = proj(...p1);
        const b = proj(...p2);
        ctx.beginPath();
        if (dashed) ctx.setLineDash([3, 3]);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        if (dashed) ctx.setLineDash([]);
      };

      // Build profile polygon points in XY front/back planes
      const frontPts: Array<[number, number]> =
        profile === 'block'
          ? [[0, 0], [lengthMm, 0], [lengthMm, heightMm], [0, heightMm]]
          : profile === 'step_right'
          ? [
              [0, 0],
              [lengthMm, 0],
              [lengthMm, heightMm - effectiveStepH],
              [lengthMm - effectiveStepW, heightMm - effectiveStepH],
              [lengthMm - effectiveStepW, heightMm],
              [0, heightMm],
            ]
          : profile === 'step_left'
          ? [
              [0, 0],
              [lengthMm, 0],
              [lengthMm, heightMm],
              [effectiveStepW, heightMm],
              [effectiveStepW, heightMm - effectiveStepH],
              [0, heightMm - effectiveStepH],
            ]
          : [
              [0, 0],
              [lengthMm, 0],
              [lengthMm, heightMm],
              [(lengthMm + effectiveStepW) / 2, heightMm],
              [(lengthMm + effectiveStepW) / 2, heightMm - effectiveStepH],
              [(lengthMm - effectiveStepW) / 2, heightMm - effectiveStepH],
              [(lengthMm - effectiveStepW) / 2, heightMm],
              [0, heightMm],
            ];

      // Fill front face
      ctx.fillStyle = palette.hlBg;
      ctx.beginPath();
      frontPts.forEach(([px, py], i) => {
        const pt = proj(px, py, 0);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fill();

      // Back outline (partially dashed)
      ctx.strokeStyle = palette.textMuted;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < frontPts.length; i++) {
        const a = frontPts[i];
        const b = frontPts[(i + 1) % frontPts.length];
        drawEdge([a[0], a[1], depthMm], [b[0], b[1], depthMm], false);
        drawEdge([a[0], a[1], 0], [a[0], a[1], depthMm], i === 0);
      }

      // Front thick outline
      ctx.strokeStyle = palette.primaryDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      frontPts.forEach(([px, py], i) => {
        const pt = proj(px, py, 0);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.stroke();

      if (palette.useDualCoding) {
        drawDualCodedMarker(ctx, 'target', ox + 8, oy - 8, 3.5, palette.accent);
      }
    }
  }, [
    activeMode,
    profile,
    lengthMm,
    depthMm,
    heightMm,
    effectiveStepW,
    effectiveStepH,
    showDimensions,
    showIsometric,
    sheetW,
    sheetH,
    partW,
    partH,
    blankW,
    blankH,
    allowanceMm,
    cuttingResult,
    visualThemeKey,
  ]);

  const handleVerify = () => {
    if (activeMode === 'cutting_layout') {
      const okAllowance =
        config.targetAllowanceMm !== undefined
          ? allowanceMm === config.targetAllowanceMm
          : allowanceMm >= 1;
      const okCount =
        config.targetCount !== undefined
          ? cuttingResult.count === config.targetCount
          : config.minCount !== undefined
          ? cuttingResult.count >= config.minCount
          : cuttingResult.count >= 4;
      const okWaste =
        config.maxWastePct === undefined || cuttingResult.wastePct <= config.maxWastePct;

      if (okAllowance && okCount && okWaste) {
        setIsSuccess(true);
        setFeedback(
          `✅ Економний розкрій виконано! Розміщено ${cuttingResult.count} заготовок (${blankW}×${blankH} мм із припуском ${allowanceMm} мм), ККД матеріалу ${cuttingResult.netEfficiencyPct}%.`
        );
        onSubmitAnswer?.({
          mode: 'cutting_layout',
          count: cuttingResult.count,
          allowanceMm,
          orientation,
          wastePct: cuttingResult.wastePct,
        });
      } else {
        setIsSuccess(false);
        const hints: string[] = [];
        if (!okAllowance) {
          hints.push(
            config.targetAllowanceMm !== undefined
              ? `припуск має бути ${config.targetAllowanceMm} мм`
              : 'додайте припуск ≥ 1 мм для обробки'
          );
        }
        if (!okCount) {
          hints.push(
            config.targetCount !== undefined
              ? `потрібно розмістити ${config.targetCount} шт.`
              : `потрібно щонайменше ${config.minCount ?? 4} шт.`
          );
        }
        if (!okWaste) {
          hints.push(`відходи мають бути ≤ ${config.maxWastePct}%`);
        }
        setFeedback(`📏 Перевірте розкрій (${cuttingResult.count} шт., відходи ${cuttingResult.wastePct}%): ${hints.join('; ')}.`);
      }
      return;
    }

    const okProfile = config.targetProfile === undefined || profile === config.targetProfile;
    const okL = config.targetL === undefined || lengthMm === config.targetL;
    const okW = config.targetW === undefined || depthMm === config.targetW;
    const okH = config.targetH === undefined || heightMm === config.targetH;
    const okArea = config.targetFrontArea === undefined || frontAreaMm2 === config.targetFrontArea;

    if (okProfile && okL && okW && okH && okArea) {
      setIsSuccess(true);
      setFeedback(
        `✅ Креслення у трьох проєкціях вірне! Габарити: ${lengthMm}×${depthMm}×${heightMm} мм, площа головного виду: ${frontAreaMm2} мм².`
      );
      onSubmitAnswer?.({
        mode: 'projections',
        profile,
        lengthMm,
        depthMm,
        heightMm,
        frontAreaMm2,
      });
    } else {
      setIsSuccess(false);
      const hints: string[] = [];
      if (!okProfile) hints.push(`форма профілю має відповідати умові`);
      if (!okL) hints.push(`L = ${config.targetL} мм`);
      if (!okW) hints.push(`W = ${config.targetW} мм`);
      if (!okH) hints.push(`H = ${config.targetH} мм`);
      if (!okArea) hints.push(`площа спереду = ${config.targetFrontArea} мм²`);
      setFeedback(`📐 Зараз ${lengthMm}×${depthMm}×${heightMm} мм (площа ${frontAreaMm2} мм²). Уточніть: ${hints.join(', ')}.`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs font-bold text-[var(--text)]">
        {config.instruction ||
          (activeMode === 'cutting_layout'
            ? '✂️ Розрахуйте економний розкрій листа з урахуванням припуску на обробку та орієнтації деталей.'
            : '📐 Побудуйте деталь у трьох ортогональних проєкціях (вигляд спереду, зверху та зліва) і проконтролюйте розміри та невидимі лінії.')}
      </div>

      {!lockedMode && (
        <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'projections' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('projections');
              setFeedback(null);
            }}
          >
            📐 Три проєкції креслення
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeMode === 'cutting_layout' ? 'accent' : 'outline'}
            onClick={() => {
              setActiveMode('cutting_layout');
              setFeedback(null);
            }}
          >
            ✂️ Розкрій та припуски
          </Button>
        </div>
      )}

      <SafeCanvasStage
        mobileHint={
          activeMode === 'cutting_layout'
            ? `${cuttingResult.count} шт. · ККД ${cuttingResult.netEfficiencyPct}%`
            : `${lengthMm}×${depthMm}×${heightMm} мм · S=${frontAreaMm2} мм²`
        }
        liveDescription={
          activeMode === 'cutting_layout'
            ? `Карта розкрою: вміщується ${cuttingResult.count} заготовок, корисне використання матеріалу ${cuttingResult.netEfficiencyPct}%.`
            : `Технічне креслення у трьох проєкціях: довжина ${lengthMm} мм, глибина ${depthMm} мм, висота ${heightMm} мм, площа спереду ${frontAreaMm2} мм².`
        }
        mobileFullHelp="У режимі креслення змінюйте габарити L, W, H та тип вирізу — усі три ортогональні проєкції й невидимі штрихові лінії оновлюються автоматично. У режимі розкрою підбирайте припуск та поворот на 90° для зменшення відходів."
      >
        <canvas
          ref={canvasRef}
          width={520}
          height={310}
          className="w-full max-w-full h-auto block bg-[var(--surface)]"
          aria-label="Технічне креслення у трьох проєкціях та карта розкрою"
        />
      </SafeCanvasStage>

      {activeMode === 'projections' ? (
        <div className="space-y-2.5">
          <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span>Профіль деталі:</span>
            {!isReadOnly && (
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                {(
                  [
                    { id: 'block', label: '▬ Брус' },
                    { id: 'step_right', label: '▛ Сходинка справа' },
                    { id: 'step_left', label: '▜ Сходинка зліва' },
                    { id: 'u_slot', label: '⊔ Паз зверху' },
                  ] as Array<{ id: PartProfile; label: string }>
                ).map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    size="sm"
                    variant={profile === item.id ? 'accent' : 'outline'}
                    onClick={() => {
                      setProfile(item.id);
                      setFeedback(null);
                      setIsSuccess(false);
                    }}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold">
              <span>Довжина L: <strong className="font-mono tabular-nums text-[var(--primary-dark)]">{lengthMm} мм</strong></span>
              {!isReadOnly && (
                <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                  <Button type="button" size="sm" variant="outline" onClick={() => setLengthMm((v) => clamp(v - 10, 30, 120))}>−10</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setLengthMm((v) => clamp(v + 10, 30, 120))}>+10</Button>
                </div>
              )}
            </div>

            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold">
              <span>Ширина W: <strong className="font-mono tabular-nums text-[var(--primary-dark)]">{depthMm} мм</strong></span>
              {!isReadOnly && (
                <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                  <Button type="button" size="sm" variant="outline" onClick={() => setDepthMm((v) => clamp(v - 5, 20, 80))}>−5</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setDepthMm((v) => clamp(v + 5, 20, 80))}>+5</Button>
                </div>
              )}
            </div>

            <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold">
              <span>Висота H: <strong className="font-mono tabular-nums text-[var(--primary-dark)]">{heightMm} мм</strong></span>
              {!isReadOnly && (
                <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                  <Button type="button" size="sm" variant="outline" onClick={() => setHeightMm((v) => clamp(v - 5, 20, 90))}>−5</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setHeightMm((v) => clamp(v + 5, 20, 90))}>+5</Button>
                </div>
              )}
            </div>
          </div>

          {profile !== 'block' && !isReadOnly && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold">
                <span>Ширина вирізу: <strong className="font-mono tabular-nums text-[var(--primary-dark)]">{effectiveStepW} мм</strong></span>
                <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                  <Button type="button" size="sm" variant="outline" onClick={() => setStepWMm((v) => clamp(v - 5, 10, 60))}>−5</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setStepWMm((v) => clamp(v + 5, 10, 60))}>+5</Button>
                </div>
              </div>
              <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold">
                <span>Глибина вирізу: <strong className="font-mono tabular-nums text-[var(--primary-dark)]">{effectiveStepH} мм</strong></span>
                <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                  <Button type="button" size="sm" variant="outline" onClick={() => setStepHMm((v) => clamp(v - 5, 10, 50))}>−5</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setStepHMm((v) => clamp(v + 5, 10, 50))}>+5</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span>
              Припуск на обробку: <strong className="font-mono tabular-nums text-[var(--primary-dark)]">{allowanceMm} мм</strong>
              <span className="ml-1 text-[var(--text-muted)]">({blankW}×{blankH})</span>
            </span>
            {!isReadOnly && (
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                <Button type="button" size="sm" variant="outline" onClick={() => setAllowanceMm((v) => clamp(v - 1, 0, 10))}>−1</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setAllowanceMm((v) => clamp(v + 1, 0, 10))}>+1</Button>
              </div>
            )}
          </div>

          <div className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span>Орієнтація розкрою:</span>
            {!isReadOnly && (
              <div className="flex flex-wrap gap-1 min-w-0 max-w-full">
                <Button
                  type="button"
                  size="sm"
                  variant={orientation === '0_deg' ? 'accent' : 'outline'}
                  onClick={() => setOrientation('0_deg')}
                >
                  0° Вздовж
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={orientation === '90_deg' ? 'accent' : 'outline'}
                  onClick={() => setOrientation('90_deg')}
                >
                  90° Поперек
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={orientation === 'mixed' ? 'accent' : 'outline'}
                  onClick={() => setOrientation('mixed')}
                >
                  Комбінований
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {!isReadOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {activeMode === 'projections' && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant={showDimensions ? 'accent' : 'outline'}
                  onClick={() => setShowDimensions((v) => !v)}
                >
                  {showDimensions ? '📏 Розміри: увімкн.' : '📏 Розміри: вимкн.'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={showIsometric ? 'accent' : 'outline'}
                  onClick={() => setShowIsometric((v) => !v)}
                >
                  {showIsometric ? '🧊 Ізометрія: так' : '🧊 Ізометрія: ні'}
                </Button>
              </>
            )}
          </div>
          <Button type="button" size="md" variant="accent" onClick={handleVerify}>
            ✓ Перевірити креслення
          </Button>
        </div>
      )}

      {feedback && (
        <div className={`status-panel ${isSuccess ? 'status-panel--success' : 'status-panel--warning'}`}>
          {feedback}
        </div>
      )}
    </div>
  );
};

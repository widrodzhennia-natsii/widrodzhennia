import {
  createCanvasHatchPattern,
  drawDualCodedMarker,
  readThemeColors,
} from '../../utils/themeColors';
import type { PartProfile } from './types';

export interface DrawProjectionsCanvasParams {
  ctx: CanvasRenderingContext2D;
  cw: number;
  ch: number;
  profile: PartProfile;
  lengthMm: number;
  depthMm: number;
  heightMm: number;
  effectiveStepW: number;
  effectiveStepH: number;
  showDimensions: boolean;
  showIsometric: boolean;
}

export function drawOrthographicProjectionsCanvas({
  ctx,
  cw,
  ch,
  profile,
  lengthMm,
  depthMm,
  heightMm,
  effectiveStepW,
  effectiveStepH,
  showDimensions,
  showIsometric,
}: DrawProjectionsCanvasParams): void {
  const palette = readThemeColors();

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

  ctx.strokeStyle = palette.primaryDark;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(8, 8, cw - 16, ch - 16);

  const axisX = 278;
  const axisY = Math.round(ch * 0.516);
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

  const pxScale = Math.min(
    130 / Math.max(lengthMm, 60),
    Math.max(80, axisY - 58) / Math.max(heightMm, 50),
    Math.max(80, ch - axisY - 58) / Math.max(depthMm, 45)
  );
  const L = lengthMm * pxScale;
  const W = depthMm * pxScale;
  const H = heightMm * pxScale;
  const sW = effectiveStepW * pxScale;
  const sH = effectiveStepH * pxScale;

  const frontFill = palette.useDualCoding
    ? createCanvasHatchPattern(ctx, palette.accent, palette.hlBg, 8, 1.1)
    : palette.hlBg;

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

  ctx.fillStyle = palette.primaryDark;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('1. Вигляд спереду (L × H)', 18, 24);

  const tx = fx;
  const ty = axisY + 24;
  ctx.fillStyle = palette.surfaceAlt;
  ctx.fillRect(tx, ty, L, W);
  ctx.strokeStyle = palette.primaryDark;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(tx, ty, L, W);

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

  const sx = axisX + 34;
  const sy = fy;
  ctx.fillStyle = palette.surfaceAlt;
  ctx.fillRect(sx, sy, W, H);
  ctx.strokeStyle = palette.primaryDark;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(sx, sy, W, H);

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

  if (showDimensions) {
    const drawDim = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      text: string,
      offset: number,
      vertical: boolean
    ) => {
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

  if (showIsometric) {
    ctx.fillStyle = palette.primaryDark;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Наочний 3D-вигляд (ізометрія)', axisX + 12, axisY + 16);

    const isoScale = Math.min(0.68, 72 / Math.max(lengthMm + depthMm * 0.7, heightMm + depthMm * 0.5));
    const ox = axisX + 54;
    const oy = ch - 36;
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

    ctx.fillStyle = palette.hlBg;
    ctx.beginPath();
    frontPts.forEach(([px, py], i) => {
      const pt = proj(px, py, 0);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = palette.textMuted;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < frontPts.length; i++) {
      const a = frontPts[i];
      const b = frontPts[(i + 1) % frontPts.length];
      drawEdge([a[0], a[1], depthMm], [b[0], b[1], depthMm], false);
      drawEdge([a[0], a[1], 0], [a[0], a[1], depthMm], i === 0);
    }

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
}

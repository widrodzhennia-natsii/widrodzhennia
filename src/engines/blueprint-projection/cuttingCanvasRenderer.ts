import {
  createCanvasHatchPattern,
  drawDualCodedMarker,
  readThemeColors,
} from '../../utils/themeColors';
import type { PlacedRect } from './types';

export interface DrawCuttingCanvasParams {
  ctx: CanvasRenderingContext2D;
  cw: number;
  ch: number;
  sheetW: number;
  sheetH: number;
  blankW: number;
  blankH: number;
  allowanceMm: number;
  rects: PlacedRect[];
  count: number;
  netEfficiencyPct: number;
  wastePct: number;
}

export function drawCuttingLayoutCanvas({
  ctx,
  cw,
  ch,
  sheetW,
  sheetH,
  blankW,
  blankH,
  allowanceMm,
  rects,
  count,
  netEfficiencyPct,
  wastePct,
}: DrawCuttingCanvasParams): void {
  const palette = readThemeColors();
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

  ctx.fillStyle = palette.surfaceAlt;
  ctx.fillRect(sx, sy, drawSheetW, drawSheetH);
  ctx.strokeStyle = palette.primaryDark;
  ctx.lineWidth = 2;
  ctx.strokeRect(sx, sy, drawSheetW, drawSheetH);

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

  rects.forEach((r, idx) => {
    const rx = sx + r.x * scale;
    const ry = sy + r.y * scale;
    const rw = r.w * scale;
    const rh = r.h * scale;

    ctx.fillStyle = r.rotated ? rotPat : partPat;
    ctx.fillRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
    ctx.setLineDash([4, 2]);
    ctx.strokeStyle = r.rotated ? palette.okBorder : palette.accent;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
    ctx.setLineDash([]);

    const innerOff = allowanceMm * scale;
    if (rw > innerOff * 2 + 4 && rh > innerOff * 2 + 4) {
      ctx.strokeStyle = palette.primaryDark;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(rx + innerOff, ry + innerOff, rw - innerOff * 2, rh - innerOff * 2);
    }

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

  ctx.fillStyle = palette.primaryDark;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `Деталей: ${count} шт. · Заготовка: ${blankW}×${blankH} мм (припуск ${allowanceMm} мм) · ККД матеріалу: ${netEfficiencyPct}% · Відходи: ${wastePct}%`,
    cw / 2,
    ch - 12
  );
}

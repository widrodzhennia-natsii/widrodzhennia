import { MicroFrame } from '../../contracts/microFeed.contract';
import { drawRoundedRect } from './primitives';
import type { InlineWidgetParsed, StageRipplePoint } from './stageStemWidgets';
import type { CanvasThemePalette, EvaluatedTimelineState } from './types';

export function drawInlineWidgetStage(
  ctx: CanvasRenderingContext2D,
  frame: MicroFrame,
  state: EvaluatedTimelineState,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette,
  hasRecordedActions: boolean,
  inlineWidget: InlineWidgetParsed
): { handled: boolean; rippleTarget: StageRipplePoint | null } {
  if (inlineWidget?.type === 'perspective_guide') {
    const hPct = Math.max(
      20,
      Math.min(80, state.animatedWidgetParams.horizon ?? Number(inlineWidget.params.horizon ?? inlineWidget.params.h ?? 40))
    );
    const vPct = Math.max(
      15,
      Math.min(85, state.animatedWidgetParams.vanishing ?? Number(inlineWidget.params.vanishing ?? inlineWidget.params.f ?? 50))
    );
    const hy = y + (h * hPct) / 100;
    const vx = x + (w * vPct) / 100;

    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(x + 14, hy);
    ctx.lineTo(x + w - 14, hy);
    ctx.strokeStyle = theme.primaryDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(vx, hy);
    ctx.lineTo(x + w * 0.16, y + h - 12);
    ctx.lineTo(x + w * 0.84, y + h - 12);
    ctx.closePath();
    ctx.fillStyle = theme.surfaceAlt;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const targets: Array<[number, number]> = [
      [x + 16, y + h - 16],
      [x + w - 16, y + h - 16],
      [x + 28, y + 18],
      [x + w - 28, y + 18],
    ];
    targets.forEach(([tx, ty]) => {
      ctx.beginPath();
      ctx.moveTo(vx, hy);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });

    ctx.beginPath();
    ctx.arc(vx, hy, 7, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.strokeStyle = theme.surface;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `800 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText(`Горизонт ${Math.round(hPct)}% · F(${Math.round(vPct)}%)`, x + 18, y + 26);
    return { handled: true, rippleTarget: { rx: vx, ry: hy } };
  }

  if (inlineWidget?.type === 'angle') {
    const deg = Math.max(
      5,
      Math.min(180, state.animatedWidgetParams.deg ?? Number(inlineWidget.params.deg ?? inlineWidget.params.angle ?? 60))
    );
    const rad = (deg * Math.PI) / 180;
    const cx = x + w * 0.5;
    const cy = y + h * 0.78;
    const r = Math.min(w * 0.34, h * 0.58);
    const x2 = cx + r * Math.cos(rad);
    const y2 = cy - r * Math.sin(rad);

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, Math.PI, 0, false);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + r, cy);
    ctx.strokeStyle = theme.text;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = deg > 90 ? theme.accent : Math.abs(deg - 90) <= 2 ? theme.okBorder : theme.primaryDark;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.font = `800 18px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText(`Кут: ${Math.round(deg)}°`, x + 18, y + 32);
    return { handled: true, rippleTarget: { rx: x2, ry: y2 } };
  }

  if (inlineWidget?.type === 'scale_gauge') {
    const minV = Number(inlineWidget.params.min ?? -10);
    const maxV = Number(inlineWidget.params.max ?? 40);
    const val = Math.max(minV, Math.min(maxV, state.animatedWidgetParams.value ?? 20));
    const frac = Math.max(0, Math.min(1, (val - minV) / Math.max(1, maxV - minV)));
    const barX = x + 36;
    const barW = w - 72;
    const barY = y + h * 0.5;
    drawRoundedRect(ctx, barX, barY, barW, 24, 12);
    ctx.fillStyle = theme.surfaceAlt;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.stroke();
    const fillW = Math.max(14, barW * frac);
    drawRoundedRect(ctx, barX, barY, fillW, 24, 12);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.font = `800 18px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText(`Шкала: ${Math.round(val * 10) / 10}`, x + 22, y + 38);
    return { handled: true, rippleTarget: { rx: barX + fillW, ry: barY + 12 } };
  }

  if (inlineWidget?.type === 'binary_bits') {
    const val = Math.max(0, Math.min(255, Math.round(state.animatedWidgetParams.value ?? 10)));
    const cellW = Math.min(34, (w - 56) / 8);
    const startX = x + (w - cellW * 8) / 2;
    const cellY = y + h * 0.44;
    for (let i = 0; i < 8; i++) {
      const bitOn = ((val >> (7 - i)) & 1) === 1;
      drawRoundedRect(ctx, startX + i * cellW + 2, cellY, cellW - 4, 34, 6);
      ctx.fillStyle = bitOn ? theme.accent : theme.surfaceAlt;
      ctx.fill();
      ctx.strokeStyle = bitOn ? theme.accent : theme.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = `800 14px ${theme.fontFamily}`;
      ctx.fillStyle = bitOn ? theme.accentText : theme.text;
      ctx.fillText(bitOn ? '1' : '0', startX + i * cellW + cellW * 0.36, cellY + 22);
    }
    ctx.font = `800 15px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText(`Двійковий код = ${val}`, x + 20, y + 32);
    return { handled: true, rippleTarget: { rx: startX + cellW * 4, ry: cellY + 17 } };
  }

  if (inlineWidget?.type === 'color_wheel' || inlineWidget?.type === 'color_mix') {
    const cx = x + w * 0.34;
    const cy = y + h * 0.52;
    const r = Math.min(w * 0.24, h * 0.35);
    const colors = ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6'];
    colors.forEach((col, i) => {
      const a0 = -Math.PI / 2 + (i * Math.PI * 2) / colors.length;
      const a1 = -Math.PI / 2 + ((i + 1) * Math.PI * 2) / colors.length;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = theme.surface;
    ctx.fill();
    ctx.font = `800 14px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText('Спектр і змішування', x + w * 0.62, cy);
    return { handled: true, rippleTarget: { rx: cx + r * 0.6, ry: cy } };
  }

  if (
    inlineWidget?.type === 'number_line' ||
    (frame.interaction.kind === 'touch_micro' && frame.interaction.mode === 'svg_axis_drag' && frame.interaction.axisData)
  ) {
    const axis = frame.interaction.kind === 'touch_micro' ? frame.interaction.axisData : undefined;
    const minV = axis?.min ?? Number(inlineWidget?.params.min ?? 0);
    const maxV = axis?.max ?? Number(inlineWidget?.params.max ?? 10);
    const targetV = axis?.target ?? Number(inlineWidget?.params.target ?? (minV + maxV) / 2);
    const span = Math.max(1, maxV - minV);
    const currentVal =
      hasRecordedActions && state.animatedWidgetParams.axisValue !== undefined
        ? state.animatedWidgetParams.axisValue
        : minV + (targetV - minV) * Math.min(1, state.segmentProgress * 1.25);

    const lineX1 = x + 30;
    const lineX2 = x + w - 30;
    const lineY = y + h * 0.56;
    ctx.beginPath();
    ctx.moveTo(lineX1, lineY);
    ctx.lineTo(lineX2, lineY);
    ctx.strokeStyle = theme.text;
    ctx.lineWidth = 3;
    ctx.stroke();

    const stepCount = Math.min(10, Math.max(4, Math.round(span)));
    for (let i = 0; i <= stepCount; i++) {
      const tx = lineX1 + ((lineX2 - lineX1) * i) / stepCount;
      ctx.beginPath();
      ctx.moveTo(tx, lineY - 7);
      ctx.lineTo(tx, lineY + 7);
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const markerFrac = Math.max(0, Math.min(1, (currentVal - minV) / span));
    const mx = lineX1 + (lineX2 - lineX1) * markerFrac;
    ctx.beginPath();
    ctx.arc(mx, lineY, 10, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.font = `800 18px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText(`${minV} … [ ${Math.round(currentVal * 10) / 10} ] … ${maxV}`, x + 24, y + 36);
    return { handled: true, rippleTarget: { rx: mx, ry: lineY } };
  }

  return { handled: false, rippleTarget: null };
}

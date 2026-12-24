import { MicroFrame } from '../../contracts/microFeed.contract';
import { drawRoundedRect } from './primitives';
import type { CanvasThemePalette, EvaluatedTimelineState } from './types';

export type InlineWidgetParsed = {
  type: string;
  params: Record<string, string>;
} | null;

export interface StageRipplePoint {
  rx: number;
  ry: number;
}

export function drawStemVisualStage(
  ctx: CanvasRenderingContext2D,
  frame: MicroFrame,
  state: EvaluatedTimelineState,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette,
  hasRecordedActions: boolean,
  resolvedIllust: string | null,
  inlineWidget: InlineWidgetParsed
): { handled: boolean; rippleTarget: StageRipplePoint | null } {
  const sceneType = frame.comicScene?.sceneType;

  if (sceneType === 'angle_humor') {
    const deg = Math.max(10, Math.min(175, state.interpolatedParam));
    const displayDeg = Math.round(deg);
    const rad = (deg * Math.PI) / 180;
    const cx = x + w * 0.5;
    const cy = y + h * 0.78;
    const r = Math.min(w * 0.34, h * 0.58);
    const x2 = cx + r * Math.cos(rad);
    const y2 = cy - r * Math.sin(rad);
    const isRight = Math.abs(deg - 90) <= 2.5;
    const isObtuse = deg > 90;
    const rayColor = isObtuse ? theme.accent : isRight ? theme.okBorder : theme.primaryDark;

    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, Math.PI, 0, false);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    if (isRight) {
      const sq = Math.max(18, r * 0.24);
      ctx.moveTo(cx + sq, cy);
      ctx.lineTo(cx + sq, cy - sq);
      ctx.lineTo(cx, cy - sq);
      ctx.lineTo(cx, cy);
    } else {
      const arcR = r * 0.38;
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, arcR, 0, -rad, true);
      ctx.closePath();
    }
    ctx.fillStyle = theme.hlBg;
    ctx.fill();
    ctx.strokeStyle = rayColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + r, cy);
    ctx.strokeStyle = theme.text;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = rayColor;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent;
    ctx.fill();

    ctx.font = `800 ${Math.round(Math.max(16, h * 0.1))}px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText(state.activeSegment.keyframe.label, x + 18, y + 32);

    ctx.font = `800 ${Math.round(Math.max(20, h * 0.13))}px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(`${displayDeg}${state.activeSegment.keyframe.unit}`, x + 18, y + 60);
    return { handled: true, rippleTarget: { rx: x2, ry: y2 } };
  }

  if (sceneType === 'pendulum_motion') {
    const deg = Math.max(-45, Math.min(45, state.interpolatedParam));
    const rad = (deg * Math.PI) / 180;
    const pivotX = x + w * 0.5;
    const pivotY = y + h * 0.16;
    const len = Math.min(w * 0.42, h * 0.64);
    const bobX = pivotX + len * Math.sin(rad);
    const bobY = pivotY + len * Math.cos(rad);

    ctx.beginPath();
    ctx.moveTo(pivotX - 70, pivotY);
    ctx.lineTo(pivotX + 70, pivotY);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, len, Math.PI * 0.3, Math.PI * 0.7, false);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(bobX, bobY);
    ctx.strokeStyle = theme.text;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bobX, bobY, 16, 0, Math.PI * 2);
    ctx.fillStyle = Math.abs(deg) < 2 ? theme.okBorder : theme.accent;
    ctx.fill();
    ctx.strokeStyle = theme.surface;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = `800 ${Math.round(Math.max(16, h * 0.1))}px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText(state.activeSegment.keyframe.label, x + 18, y + 34);

    ctx.font = `800 ${Math.round(Math.max(19, h * 0.12))}px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(`${Math.round(deg)}${state.activeSegment.keyframe.unit}`, x + 18, y + 60);
    return { handled: true, rippleTarget: { rx: bobX, ry: bobY } };
  }

  if (
    resolvedIllust === 'fraction_pie' ||
    inlineWidget?.type === 'fraction' ||
    (frame.interaction.kind === 'touch_micro' &&
      frame.interaction.mode === 'svg_fraction_tap' &&
      frame.interaction.fractionData)
  ) {
    const fData =
      frame.interaction.kind === 'touch_micro' ? frame.interaction.fractionData : undefined;
    const den = Math.max(
      2,
      Math.min(12, Math.round(state.animatedWidgetParams.den ?? fData?.den ?? Number(inlineWidget?.params.den ?? 4)))
    );
    const targetNum = Math.max(
      0,
      Math.min(den, Math.round(state.animatedWidgetParams.num ?? fData?.targetNum ?? Number(inlineWidget?.params.num ?? 3)))
    );
    const activeSlices =
      hasRecordedActions && state.animatedWidgetParams.shaded !== undefined
        ? Math.max(0, Math.min(den, Math.round(state.animatedWidgetParams.shaded)))
        : hasRecordedActions && state.animatedWidgetParams.num !== undefined
        ? Math.max(0, Math.min(den, Math.round(state.animatedWidgetParams.num)))
        : inlineWidget?.type === 'fraction'
        ? targetNum
        : state.inOutro || state.segmentProgress >= 0.45
        ? targetNum
        : Math.max(1, Math.min(targetNum, Math.ceil(targetNum * state.segmentProgress)));

    if (fData?.shape === 'bar') {
      const barX = x + w * 0.1;
      const barW = w * 0.8;
      const barY = y + h * 0.44;
      const barH = Math.min(54, h * 0.28);
      const cellW = barW / den;
      for (let i = 0; i < den; i++) {
        drawRoundedRect(ctx, barX + i * cellW + 2, barY, cellW - 4, barH, 6);
        ctx.fillStyle = i < activeSlices ? theme.accent : theme.hlBg;
        ctx.fill();
        ctx.strokeStyle = theme.text;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.font = `800 22px ${theme.fontFamily}`;
      ctx.fillStyle = theme.primaryDark;
      ctx.fillText(`${activeSlices}/${den}`, x + 20, y + 38);
      return {
        handled: true,
        rippleTarget: { rx: barX + Math.max(0, activeSlices - 0.5) * cellW, ry: barY + barH / 2 },
      };
    }

    const cx = x + w * 0.34;
    const cy = y + h * 0.54;
    const r = Math.min(w * 0.26, h * 0.36);
    for (let i = 0; i < den; i++) {
      const a0 = -Math.PI / 2 + (i * Math.PI * 2) / den;
      const a1 = -Math.PI / 2 + ((i + 1) * Math.PI * 2) / den;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = i < activeSlices ? theme.accent : theme.hlBg;
      ctx.fill();
      ctx.strokeStyle = theme.text;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const fx = x + w * 0.7;
    ctx.font = `800 28px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(String(activeSlices), fx, cy - 12);
    ctx.beginPath();
    ctx.moveTo(fx - 10, cy);
    ctx.lineTo(fx + 28, cy);
    ctx.strokeStyle = theme.text;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = theme.text;
    ctx.fillText(String(den), fx, cy + 30);

    ctx.font = `700 12px ${theme.fontFamily}`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText('чисельник / знаменник', x + 18, y + 28);
    return { handled: true, rippleTarget: { rx: cx + r * 0.45, ry: cy - r * 0.25 } };
  }

  return { handled: false, rippleTarget: null };
}

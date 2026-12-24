import { MicroFrame } from '../../contracts/microFeed.contract';
import {
  drawRoundedRect,
  formatCleanFormula,
  getCumulativeRecordedActions,
  parseInlineWidgetMarkup,
  resolveCanvasIllustrationKind,
  wrapTextLines,
} from './primitives';
import {
  drawCompactBirdCafeVisual,
  drawCompactFractionPieVisual,
} from './stageIllustrations';
import { drawComicVisualStage } from './stageInteractiveComic';
import { drawAuthenticInteractionPanel } from './authenticInteractionExtended';
import type {
  CanvasThemePalette,
  EvaluatedTimelineState,
  MicroCardExportTimeline,
} from './types';

function drawVisualIllustrationStageOnly(
  ctx: CanvasRenderingContext2D,
  frame: MicroFrame,
  state: EvaluatedTimelineState,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette,
  hasRecordedActions = false
): void {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.border;
  ctx.stroke();
  ctx.clip();

  const resolvedIllust = resolveCanvasIllustrationKind(frame);
  const inlineWidget = parseInlineWidgetMarkup(frame.inlineWidgetMarkup);

  if (resolvedIllust === 'bird_cafe') {
    drawCompactBirdCafeVisual(ctx, x, y, w, h, theme);
  } else if (resolvedIllust === 'fraction_pie') {
    drawCompactFractionPieVisual(ctx, frame, x, y, w, h, theme);
  } else if (
    resolvedIllust === 'olga_scroll' ||
    resolvedIllust === 'leaf_sun' ||
    resolvedIllust === 'ski_pressure' ||
    inlineWidget
  ) {
    drawComicVisualStage(ctx, frame, state, x, y, w, h, theme, hasRecordedActions);
  }
  ctx.restore();
}

export function drawAuthenticMicroCardScene(
  ctx: CanvasRenderingContext2D,
  timeline: MicroCardExportTimeline,
  state: EvaluatedTimelineState,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette,
  isPortrait: boolean,
  isLandscape: boolean
): void {
  const { frame } = timeline;
  const resolvedIllust = resolveCanvasIllustrationKind(frame);
  const inlineWidget = parseInlineWidgetMarkup(frame.inlineWidgetMarkup);
  const isTouchSvgMode =
    frame.interaction.kind === 'touch_micro' &&
    (frame.interaction.mode === 'svg_fraction_tap' || frame.interaction.mode === 'svg_axis_drag');
  const hasTopVisual = !isTouchSvgMode && Boolean(resolvedIllust || inlineWidget);
  const isVocabCard = frame.interaction.kind === 'vocabulary_card';
  const cumulativeActions = getCumulativeRecordedActions(timeline, state.activeSegment.index);

  if (isLandscape && !isVocabCard) {
    const leftW = Math.round(w * 0.44);
    const rightX = x + leftW + 18;
    const rightW = w - leftW - 18;
    let leftY = y;

    if (hasTopVisual) {
      const visH = Math.min(132, Math.round(h * 0.48));
      drawVisualIllustrationStageOnly(ctx, frame, state, x, leftY, leftW, visH, theme, timeline.recordedActionCount > 0);
      leftY += visH + 10;
    }

    drawRoundedRect(ctx, x, leftY, leftW, Math.max(70, y + h - leftY), 14);
    ctx.fillStyle = theme.surfaceAlt;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    const hookFontPx = 13.5;
    ctx.font = `600 ${hookFontPx}px ${theme.fontFamily}`;
    ctx.fillStyle = theme.text;
    const hookMaxLines = frame.formulaText ? 4 : 7;
    const hookLines = wrapTextLines(ctx, frame.associativeHook, leftW - 24, hookMaxLines);
    hookLines.forEach((line, idx) => {
      ctx.fillText(line, x + 12, leftY + 22 + idx * (hookFontPx + 5));
    });

    if (frame.formulaText) {
      const fY = leftY + 28 + hookLines.length * (hookFontPx + 5);
      const fH = Math.max(30, y + h - fY - 10);
      if (fH >= 28) {
        drawRoundedRect(ctx, x + 10, fY, leftW - 20, Math.min(42, fH), 8);
        ctx.fillStyle = theme.hlBg;
        ctx.fill();
        ctx.font = `800 13px ${theme.fontFamily}`;
        ctx.fillStyle = theme.primaryDark;
        ctx.fillText(formatCleanFormula(frame.formulaText).slice(0, 38), x + 18, fY + 23);
      }
    }

    drawAuthenticInteractionPanel(
      ctx,
      timeline,
      state,
      cumulativeActions,
      rightX,
      y,
      rightW,
      h,
      theme,
      false
    );
    return;
  }

  let curY = y;

  if (!isVocabCard) {
    if (hasTopVisual) {
      const visH = isPortrait ? 128 : 96;
      drawVisualIllustrationStageOnly(ctx, frame, state, x, curY, w, visH, theme, timeline.recordedActionCount > 0);
      curY += visH + 12;
    }

    const hookFontPx = isPortrait ? 15.5 : 14;
    ctx.font = `600 ${hookFontPx}px ${theme.fontFamily}`;
    ctx.fillStyle = theme.text;
    const hookMaxLines = isPortrait ? (hasTopVisual ? 4 : 5) : 3;
    const hookLines = wrapTextLines(ctx, frame.associativeHook, w - 4, hookMaxLines);
    hookLines.forEach((line, idx) => {
      ctx.fillText(line, x + 2, curY + hookFontPx + idx * (hookFontPx + 5));
    });
    curY += hookLines.length * (hookFontPx + 5) + 10;

    if (frame.formulaText) {
      const formulaH = isPortrait ? 40 : 34;
      drawRoundedRect(ctx, x, curY, w, formulaH, 10);
      ctx.fillStyle = theme.surfaceAlt;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = theme.border;
      ctx.stroke();

      ctx.font = `800 ${isPortrait ? 15 : 13.5}px ${theme.fontFamily}`;
      ctx.fillStyle = theme.primaryDark;
      const formulaLines = wrapTextLines(ctx, formatCleanFormula(frame.formulaText), w - 24, 1);
      ctx.fillText(formulaLines[0] || '', x + 12, curY + Math.round(formulaH * 0.65));
      curY += formulaH + 10;
    }

    const norm = (s?: string) => (s || '').replace(/\s+/g, ' ').trim();
    if (
      frame.interaction.kind === 'self_recall' &&
      norm(frame.bodyText) &&
      norm(frame.bodyText) !== norm(frame.associativeHook)
    ) {
      const bodyFontPx = isPortrait ? 14 : 13;
      ctx.font = `500 ${bodyFontPx}px ${theme.fontFamily}`;
      ctx.fillStyle = theme.textMuted;
      const bodyLines = wrapTextLines(ctx, frame.bodyText, w - 4, isPortrait ? 4 : 2);
      bodyLines.forEach((line, idx) => {
        ctx.fillText(line, x + 2, curY + bodyFontPx + idx * (bodyFontPx + 4));
      });
      curY += bodyLines.length * (bodyFontPx + 4) + 10;
    }

    ctx.beginPath();
    ctx.moveTo(x, curY);
    ctx.lineTo(x + w, curY);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    curY += 12;
  }

  const remainH = Math.max(120, y + h - curY);
  drawAuthenticInteractionPanel(
    ctx,
    timeline,
    state,
    cumulativeActions,
    x,
    curY,
    w,
    remainH,
    theme,
    isPortrait
  );
}

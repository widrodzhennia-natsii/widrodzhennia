import { drawAuthenticMicroCardScene } from './authenticCardRenderer';
import { drawRoundedRect, wrapTextLines } from './primitives';
import { drawSpeechAndAvatarArea } from './speechBubbleRenderer';
import { drawComicVisualStage } from './stageInteractiveComic';
import { EXPORT_ASPECT_DIMENSIONS } from './themes';
import {
  evaluateBatchTimelineAt,
  evaluateExportTimelineAt,
  evaluateStaticSnapshotState,
  resolveStaticSnapshotTimeMs,
} from './timelineEvaluator';
import type {
  CanvasThemePalette,
  DrawSceneFrameOptions,
  ExportCanvasDimensions,
  MicroBatchExportTimeline,
  MicroCardExportTimeline,
} from './types';

export function drawMicroCardSceneFrame(
  ctx: CanvasRenderingContext2D,
  timeline: MicroCardExportTimeline,
  timeMs: number,
  dims: ExportCanvasDimensions,
  theme: CanvasThemePalette,
  batchBadge?: string,
  options?: DrawSceneFrameOptions
): void {
  const baseDims = EXPORT_ASPECT_DIMENSIONS[dims.aspectRatio];
  const scaleX = dims.width / baseDims.width;
  const scaleY = dims.height / baseDims.height;

  ctx.save();
  if (scaleX !== 1 || scaleY !== 1) {
    ctx.scale(scaleX, scaleY);
  }

  const { width, height } = baseDims;
  const { frame } = timeline;
  const isStaticSnapshot = Boolean(options?.staticSnapshot);
  const state = isStaticSnapshot
    ? evaluateStaticSnapshotState(timeline)
    : evaluateExportTimelineAt(timeline, timeMs);
  const isLandscape = baseDims.aspectRatio === '16:9';
  const isPortrait = baseDims.aspectRatio === '9:16';

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  const outerPad = isPortrait ? 24 : 20;
  const cardX = outerPad;
  const cardY = outerPad;
  const cardW = width - outerPad * 2;
  const cardH = height - outerPad * 2;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  const innerPad = isPortrait ? 26 : 22;
  const contentX = cardX + innerPad;
  const contentW = cardW - innerPad * 2;

  const trackY = cardY + 20;
  drawRoundedRect(ctx, contentX, trackY, contentW, 8, 4);
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fill();
  drawRoundedRect(ctx, contentX, trackY, Math.max(12, contentW * state.progress), 8, 4);
  ctx.fillStyle = theme.accent;
  ctx.fill();

  const metaY = trackY + 34;
  ctx.font = `700 ${isPortrait ? 15 : 14}px ${theme.fontFamily}`;
  ctx.fillStyle = theme.textMuted;
  const metaPrefix = batchBadge ? `[${batchBadge}] ` : '';
  const metaText = `${metaPrefix}${frame.gradeLabel} · ${frame.subjectTitle} · ${frame.chapterTitle}`;
  const metaLines = wrapTextLines(ctx, metaText, contentW - 8, 1);
  ctx.fillText(metaLines[0] || frame.subjectTitle, contentX, metaY);

  const headY = metaY + (isPortrait ? 38 : 30);
  const headFontPx = isPortrait ? 26 : isLandscape ? 23 : 24;
  ctx.font = `800 ${headFontPx}px ${theme.fontFamily}`;
  ctx.fillStyle = theme.primaryDark;
  const headLines = wrapTextLines(ctx, frame.headline, contentW, 2);
  headLines.forEach((line, i) => {
    ctx.fillText(line, contentX, headY + i * (headFontPx + 6));
  });
  const afterHeadlineY = headY + headLines.length * (headFontPx + 6) + 8;

  const footerH = isPortrait ? 74 : 58;
  const footerY = cardY + cardH - innerPad - footerH;
  const bodyAvailH = Math.max(180, footerY - afterHeadlineY - 12);
  const hasActions = timeline.recordedActionCount > 0;
  const isComicCard = timeline.presentationMode === 'comic_dialogue';

  if (isComicCard) {
    if (isLandscape) {
      const stageW = Math.round(contentW * 0.44);
      const rightX = contentX + stageW + 18;
      const rightW = contentW - stageW - 18;

      drawComicVisualStage(
        ctx,
        frame,
        state,
        contentX,
        afterHeadlineY,
        stageW,
        bodyAvailH,
        theme,
        hasActions
      );
      drawSpeechAndAvatarArea(
        ctx,
        frame,
        state,
        rightX,
        afterHeadlineY,
        rightW,
        bodyAvailH,
        theme,
        16
      );
    } else {
      const stageH = isPortrait ? Math.round(bodyAvailH * 0.48) : Math.round(bodyAvailH * 0.46);
      drawComicVisualStage(
        ctx,
        frame,
        state,
        contentX,
        afterHeadlineY,
        contentW,
        stageH,
        theme,
        hasActions
      );

      const speechY = afterHeadlineY + stageH + 16;
      const speechH = Math.max(110, footerY - speechY - 14);
      drawSpeechAndAvatarArea(
        ctx,
        frame,
        state,
        contentX,
        speechY,
        contentW,
        speechH,
        theme,
        isPortrait ? 18 : 15
      );
    }
  } else {
    drawAuthenticMicroCardScene(
      ctx,
      timeline,
      state,
      contentX,
      afterHeadlineY,
      contentW,
      bodyAvailH,
      theme,
      isPortrait,
      isLandscape
    );
  }

  drawRoundedRect(ctx, contentX, footerY, contentW, footerH, 14);
  ctx.fillStyle = state.inOutro ? theme.primaryDark : theme.surfaceAlt;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = state.inOutro ? theme.primaryDark : theme.border;
  ctx.stroke();

  ctx.font = `800 ${isPortrait ? 15 : 14}px ${theme.fontFamily}`;
  ctx.fillStyle = state.inOutro ? theme.accentText : theme.primaryDark;
  const ctaText = state.inOutro
    ? `✨ Закріпи у повному уроці · ${frame.subjectTitle}`
    : `${frame.subjectTitle} · ${state.activeSegment.keyframe.label}`;
  ctx.fillText(ctaText.slice(0, 48), contentX + 16, footerY + Math.round(footerH * 0.44));

  ctx.font = `600 ${isPortrait ? 13 : 12}px ${theme.fontFamily}`;
  ctx.fillStyle = state.inOutro ? theme.accentText : theme.textMuted;
  const latestActionText = state.activeSegment.recordedAction?.label;
  const footerSub =
    timeline.recordedActionCount > 0
      ? isStaticSnapshot
        ? `✓ Виконано дій: ${timeline.recordedActionCount}${
            latestActionText ? ` · ${latestActionText}` : ''
          }`.slice(0, 58)
        : latestActionText
        ? `${frame.gradeLabel} · Дія: ${latestActionText}`.slice(0, 56)
        : `${frame.gradeLabel} · Записано дій: ${timeline.recordedActionCount}`
      : isStaticSnapshot
      ? `${frame.gradeLabel} · Картка уроку`
      : `${frame.gradeLabel} · Мікрокартка уроку`;
  ctx.fillText(footerSub, contentX + 16, footerY + Math.round(footerH * 0.78));

  ctx.restore();
}

export function drawMicroCardStaticSnapshot(
  ctx: CanvasRenderingContext2D,
  timeline: MicroCardExportTimeline,
  dims: ExportCanvasDimensions,
  theme: CanvasThemePalette,
  batchBadge?: string
): void {
  drawMicroCardSceneFrame(
    ctx,
    timeline,
    resolveStaticSnapshotTimeMs(timeline),
    dims,
    theme,
    batchBadge,
    { staticSnapshot: true }
  );
}

export function drawBatchMicroCardSceneFrame(
  ctx: CanvasRenderingContext2D,
  batchTimeline: MicroBatchExportTimeline,
  timeMs: number,
  dims: ExportCanvasDimensions,
  theme: CanvasThemePalette
): void {
  const { slot, localTimeMs } = evaluateBatchTimelineAt(batchTimeline, timeMs);
  drawMicroCardSceneFrame(
    ctx,
    slot.timeline,
    localTimeMs,
    dims,
    theme,
    `${slot.index + 1}/${batchTimeline.frameCount}`
  );

  if (batchTimeline.frameCount > 1) {
    const slotDur = Math.max(1, slot.endMs - slot.startMs);
    const fadeEdgeMs = 160;
    let fadeAlpha = 0;
    if (slot.index > 0 && localTimeMs < fadeEdgeMs) {
      fadeAlpha = (1 - localTimeMs / fadeEdgeMs) * 0.65;
    } else if (slot.index < batchTimeline.frameCount - 1 && slotDur - localTimeMs < fadeEdgeMs) {
      fadeAlpha = (1 - (slotDur - localTimeMs) / fadeEdgeMs) * 0.65;
    }
    if (fadeAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = fadeAlpha;
      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, dims.width, dims.height);
      ctx.restore();
    }
  }
}

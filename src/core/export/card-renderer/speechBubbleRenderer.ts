import { MicroFrame } from '../../contracts/microFeed.contract';
import {
  drawRoundedRect,
  EMOTE_GLYPHS,
  wrapTextLines,
} from './primitives';
import type { CanvasThemePalette, EvaluatedTimelineState } from './types';

export function drawSpeechAndAvatarArea(
  ctx: CanvasRenderingContext2D,
  frame: MicroFrame,
  state: EvaluatedTimelineState,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette,
  fontPx: number
): void {
  drawRoundedRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  const speakerName = frame.comicScene?.speaker || frame.subjectTitle;
  const avatar = frame.comicScene?.avatar || '📚';
  const avatarSize = 52;
  const ax = x + 14;
  const ay = y + 14;

  // Avatar frame
  drawRoundedRect(ctx, ax, ay, avatarSize, avatarSize, 12);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  ctx.font = `28px ${theme.fontFamily}`;
  ctx.fillStyle = theme.text;
  ctx.fillText(avatar, ax + 11, ay + 36);

  if (state.emote) {
    drawRoundedRect(ctx, ax + avatarSize - 18, ay - 6, 24, 24, 8);
    ctx.fillStyle = theme.hlBg;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `13px ${theme.fontFamily}`;
    ctx.fillText(EMOTE_GLYPHS[state.emote], ax + avatarSize - 13, ay + 11);
  }

  // Speaker badge & parameter readout
  const textX = ax + avatarSize + 14;
  const textW = Math.max(80, w - (textX - x) - 14);
  ctx.font = `800 14px ${theme.fontFamily}`;
  ctx.fillStyle = theme.primaryDark;
  const speakerLines = wrapTextLines(ctx, speakerName, textW, 1);
  ctx.fillText(speakerLines[0] || speakerName, textX, ay + 18);

  const paramText = `${state.activeSegment.keyframe.paramLabel}: ${Math.round(
    state.interpolatedParam
  )}${state.activeSegment.keyframe.unit}`;
  if (state.activeSegment.keyframe.unit || frame.comicScene) {
    ctx.font = `800 14px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(paramText.slice(0, 32), textX, ay + 38);
  } else if (state.activeSegment.keyframe.label) {
    ctx.font = `700 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(state.activeSegment.keyframe.label.slice(0, 32), textX, ay + 38);
  }

  // Bubble box inside area
  const bubbleY = ay + avatarSize + 12;
  const bubbleH = Math.max(64, y + h - bubbleY - 14);
  drawRoundedRect(ctx, x + 14, bubbleY, w - 28, bubbleH, 12);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  ctx.font = `600 ${fontPx}px ${theme.fontFamily}`;
  ctx.fillStyle = theme.text;
  const bubbleLines = wrapTextLines(
    ctx,
    state.visibleBubbleText,
    w - 52,
    Math.max(2, Math.floor((bubbleH - 18) / (fontPx + 6)))
  );
  bubbleLines.forEach((line, idx) => {
    const isLast = idx === bubbleLines.length - 1;
    const suffix = isLast && state.isSpeakingCharBoundary ? ' |' : '';
    ctx.fillText(`${line}${suffix}`, x + 26, bubbleY + 12 + fontPx + idx * (fontPx + 6));
  });
}

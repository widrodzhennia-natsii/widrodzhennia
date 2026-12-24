import { MicroFrame } from '../../contracts/microFeed.contract';
import {
  drawRoundedRect,
  drawTouchRipple,
  parseInlineWidgetMarkup,
  resolveCanvasIllustrationKind,
  wrapTextLines,
} from './primitives';
import {
  drawBirdCafeComicStage,
  drawLeafSunIllustration,
  drawOlgaScrollIllustration,
  drawSkiPressureIllustration,
} from './stageIllustrations';
import { drawStemVisualStage, type StageRipplePoint } from './stageStemWidgets';
import { drawInlineWidgetStage } from './stageInlineWidgets';
import type { CanvasThemePalette, EvaluatedTimelineState } from './types';

function drawInteractionOrDialogueComicStage(
  ctx: CanvasRenderingContext2D,
  frame: MicroFrame,
  state: EvaluatedTimelineState,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette
): StageRipplePoint | null {
  const sceneType = frame.comicScene?.sceneType;

  if (frame.interaction.kind === 'quick_check') {
    const qc = frame.interaction;
    const revealCorrect = state.inOutro || state.segmentProgress >= 0.62;
    ctx.font = `800 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    const qLines = wrapTextLines(ctx, qc.question || frame.headline, w - 36, 2);
    qLines.forEach((line, idx) => {
      ctx.fillText(line, x + 18, y + 26 + idx * 17);
    });

    const opts = qc.options.slice(0, 4);
    const startOptY = y + 32 + qLines.length * 17 + 6;
    const rowH = Math.max(24, Math.min(34, (y + h - startOptY - 12) / Math.max(1, opts.length) - 6));
    let rippleTarget: StageRipplePoint | null = null;
    opts.forEach((opt, i) => {
      const oy = startOptY + i * (rowH + 6);
      const isCorrect = i === qc.correctIndex && revealCorrect;
      drawRoundedRect(ctx, x + 18, oy, w - 36, rowH, 8);
      ctx.fillStyle = isCorrect ? theme.hlBg : theme.surfaceAlt;
      ctx.fill();
      ctx.strokeStyle = isCorrect ? theme.okBorder : theme.border;
      ctx.lineWidth = isCorrect ? 2 : 1.2;
      ctx.stroke();

      ctx.font = `${isCorrect ? '800' : '600'} 13px ${theme.fontFamily}`;
      ctx.fillStyle = isCorrect ? theme.okBorder : theme.text;
      const prefix = String.fromCharCode(65 + i);
      ctx.fillText(`${prefix}. ${opt}`.slice(0, 38), x + 28, oy + rowH * 0.66);
      if (isCorrect) {
        rippleTarget = { rx: x + w - 42, ry: oy + rowH * 0.5 };
      }
    });
    return rippleTarget;
  }

  if (frame.interaction.kind === 'touch_micro') {
    const tm = frame.interaction;
    ctx.font = `800 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(tm.prompt.slice(0, 38), x + 18, y + 28);

    const revealAnswer = state.inOutro || state.segmentProgress >= 0.58;
    if (tm.mode === 'stress_tap' && tm.stressWord?.word) {
      const sWord = tm.stressWord.word;
      const sIdx = tm.stressWord.stressCharIndex;
      ctx.font = `800 ${Math.round(Math.max(24, h * 0.16))}px ${theme.fontFamily}`;
      ctx.fillStyle = theme.primaryDark;
      ctx.fillText(sWord.slice(0, 24), x + 20, y + h * 0.58);
      if (revealAnswer && sIdx >= 0 && sWord[sIdx]) {
        ctx.font = `800 14px ${theme.fontFamily}`;
        ctx.fillStyle = theme.okBorder;
        ctx.fillText(`✓ Наголошена голосна: «${sWord[sIdx].toUpperCase()}»`, x + 20, y + h * 0.82);
        return { rx: x + w * 0.45, ry: y + h * 0.52 };
      }
    } else if (tm.mode === 'pair_canvas' && tm.pairData?.pairs && tm.pairData.pairs.length > 0) {
      tm.pairData.pairs.slice(0, 3).forEach((pair, idx) => {
        const py = y + 46 + idx * 34;
        drawRoundedRect(ctx, x + 18, py, w - 36, 28, 8);
        ctx.fillStyle = revealAnswer ? theme.hlBg : theme.surfaceAlt;
        ctx.fill();
        ctx.strokeStyle = revealAnswer ? theme.okBorder : theme.border;
        ctx.stroke();
        ctx.font = `700 13px ${theme.fontFamily}`;
        ctx.fillStyle = theme.text;
        ctx.fillText(`${pair.left} ↔ ${pair.right}`.slice(0, 36), x + 28, py + 19);
      });
    } else if (tm.punctuationData?.tokens && tm.punctuationData.tokens.length > 0) {
      ctx.font = `700 15px ${theme.fontFamily}`;
      ctx.fillStyle = theme.text;
      ctx.fillText(tm.punctuationData.tokens.join(' · ').slice(0, 40), x + 18, y + h * 0.54);
    } else if (tm.tokenMarkingData?.tokens && tm.tokenMarkingData.tokens.length > 0) {
      ctx.font = `700 15px ${theme.fontFamily}`;
      ctx.fillStyle = theme.text;
      ctx.fillText(
        tm.tokenMarkingData.tokens.map((t) => t.text).join(' · ').slice(0, 40),
        x + 18,
        y + h * 0.54
      );
    } else if (tm.orthoData?.segments && tm.orthoData.segments.length > 0) {
      ctx.font = `800 18px ${theme.fontFamily}`;
      ctx.fillStyle = theme.primaryDark;
      ctx.fillText(
        tm.orthoData.segments
          .map((s) => (revealAnswer && s.correctOption ? s.correctOption : s.text))
          .join('')
          .slice(0, 32),
        x + 18,
        y + h * 0.54
      );
    }
    return null;
  }

  if (frame.interaction.kind === 'micro_cloze_input') {
    const mc = frame.interaction;
    const filled = state.inOutro || state.segmentProgress >= 0.58;
    const resolvedText = (mc.templateText || mc.prompt).replace(
      /___+|\[___\]/,
      filled ? `[ ${mc.expectedAnswer || '…'} ]` : '___'
    );
    ctx.font = `800 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText('Заповни пропуск:', x + 18, y + 30);
    ctx.font = `700 16px ${theme.fontFamily}`;
    ctx.fillStyle = filled ? theme.okBorder : theme.primaryDark;
    const clozeLines = wrapTextLines(ctx, resolvedText, w - 36, 4);
    clozeLines.forEach((line, idx) => {
      ctx.fillText(line, x + 18, y + 60 + idx * 24);
    });
    return filled ? { rx: x + w * 0.5, ry: y + 64 } : null;
  }

  if (frame.interaction.kind === 'vocabulary_card') {
    const v = frame.interaction.vocabulary;
    ctx.font = `800 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(`📖 ${v.langCode.toUpperCase()}`, x + 20, y + 32);

    ctx.font = `800 ${Math.round(Math.max(22, h * 0.14))}px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    const wordLines = wrapTextLines(ctx, v.word, w - 40, 2);
    wordLines.forEach((line, idx) => {
      ctx.fillText(line, x + 20, y + 66 + idx * 30);
    });

    if (v.transcriptionOrStress) {
      ctx.font = `600 15px ${theme.fontFamily}`;
      ctx.fillStyle = theme.textMuted;
      ctx.fillText(v.transcriptionOrStress.slice(0, 34), x + 20, y + h * 0.66);
    }
    if (state.inOutro || state.segmentProgress > 0.55) {
      ctx.font = `700 14px ${theme.fontFamily}`;
      ctx.fillStyle = theme.okBorder;
      ctx.fillText(v.meaning.slice(0, 38), x + 20, y + h * 0.84);
    }
    return null;
  }

  if (sceneType === 'dialogue_sequence') {
    const keyframes = frame.comicScene?.keyframes || [];
    const totalSteps = Math.max(1, keyframes.length);
    const activeIdx = Math.min(totalSteps - 1, Math.max(0, state.activeSegment.index));

    ctx.font = `800 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText(
      `💬 ${state.activeSegment.keyframe.label} · крок ${activeIdx + 1}/${totalSteps}`.slice(0, 44),
      x + 20,
      y + 32
    );

    const barGap = 6;
    const barAreaW = w - 40;
    const pillW = Math.max(14, (barAreaW - barGap * (totalSteps - 1)) / totalSteps);
    for (let i = 0; i < totalSteps; i++) {
      const px = x + 20 + i * (pillW + barGap);
      drawRoundedRect(ctx, px, y + 44, pillW, 7, 3.5);
      ctx.fillStyle = i < activeIdx ? theme.okBorder : i === activeIdx ? theme.accent : theme.border;
      ctx.fill();
    }

    const waveBars = 11;
    const barW = 10;
    const waveGap = Math.max(6, Math.min(14, Math.floor((w - 80 - waveBars * barW) / (waveBars - 1))));
    const totalWaveW = waveBars * barW + (waveBars - 1) * waveGap;
    const waveStartX = x + Math.round((w - totalWaveW) / 2);
    const waveCenterY = y + h * 0.62;
    const maxBarH = Math.max(32, Math.round(h * 0.36));

    for (let i = 0; i < waveBars; i++) {
      const envelope = 1 - Math.abs(i - (waveBars - 1) / 2) / ((waveBars + 1) / 2);
      const pulse = state.isSpeakingCharBoundary
        ? 0.35 + 0.65 * Math.abs(Math.sin(state.segmentProgress * Math.PI * 10 + i * 0.9))
        : 0.22;
      const bh = Math.max(8, Math.round(maxBarH * envelope * pulse));
      drawRoundedRect(ctx, waveStartX + i * (barW + waveGap), waveCenterY - bh / 2, barW, bh, 5);
      ctx.fillStyle = state.isSpeakingCharBoundary ? theme.accent : theme.border;
      ctx.fill();
    }

    ctx.font = `700 12.5px ${theme.fontFamily}`;
    ctx.fillStyle = theme.textMuted;
    const statusLine = state.inOutro
      ? '✓ Діалог завершено'
      : state.isSpeakingCharBoundary
      ? `Озвучення тексту · темп ${state.typingSpeedMs} мс`
      : 'Пауза між репліками…';
    ctx.fillText(statusLine, x + 20, y + h - 18);
    return null;
  }

  ctx.font = `800 ${Math.round(Math.max(17, h * 0.1))}px ${theme.fontFamily}`;
  ctx.fillStyle = theme.primaryDark;
  const badgeLines = wrapTextLines(ctx, frame.chapterTitle, w - 40, 1);
  badgeLines.forEach((line, idx) => {
    ctx.fillText(line, x + 20, y + 34 + idx * 22);
  });

  if (frame.formulaText) {
    drawRoundedRect(ctx, x + 20, y + h * 0.38, w - 40, 46, 10);
    ctx.fillStyle = theme.hlBg;
    ctx.fill();
    ctx.font = `800 18px ${theme.fontFamily}`;
    ctx.fillStyle = theme.text;
    const cleanFormula = frame.formulaText
      .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
      .replace(/\\/g, '');
    ctx.fillText(cleanFormula.slice(0, 38), x + 32, y + h * 0.38 + 29);
  } else if (frame.stepHighlights && frame.stepHighlights.length > 0) {
    ctx.font = `600 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.text;
    frame.stepHighlights.slice(0, 3).forEach((step, idx) => {
      ctx.fillText(`• ${step}`.slice(0, 42), x + 20, y + 72 + idx * 22);
    });
  } else {
    const distinctText =
      frame.bodyText && frame.bodyText !== state.activeSegment.keyframe.bubbleText
        ? frame.bodyText
        : frame.headline;
    ctx.font = `600 14px ${theme.fontFamily}`;
    ctx.fillStyle = theme.textMuted;
    const hookLines = wrapTextLines(ctx, distinctText, w - 40, 3);
    hookLines.forEach((line, idx) => {
      ctx.fillText(line, x + 20, y + 72 + idx * 20);
    });
  }
  return null;
}

export function drawComicVisualStage(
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
  drawRoundedRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.border;
  ctx.stroke();
  ctx.clip();

  const resolvedIllust = resolveCanvasIllustrationKind(frame);
  const inlineWidget = parseInlineWidgetMarkup(frame.inlineWidgetMarkup);
  let rippleTarget: StageRipplePoint | null = null;

  const stemResult = drawStemVisualStage(
    ctx,
    frame,
    state,
    x,
    y,
    w,
    h,
    theme,
    hasRecordedActions,
    resolvedIllust,
    inlineWidget
  );

  if (stemResult.handled) {
    rippleTarget = stemResult.rippleTarget;
  } else if (resolvedIllust === 'bird_cafe') {
    drawBirdCafeComicStage(ctx, x, y, w, h, theme);
  } else if (resolvedIllust === 'olga_scroll') {
    drawOlgaScrollIllustration(ctx, x, y, w, h, theme);
  } else if (resolvedIllust === 'leaf_sun') {
    drawLeafSunIllustration(ctx, x, y, w, h, theme);
  } else if (resolvedIllust === 'ski_pressure') {
    drawSkiPressureIllustration(ctx, x, y, w, h, theme);
  } else {
    const widgetRes = drawInlineWidgetStage(
      ctx,
      frame,
      state,
      x,
      y,
      w,
      h,
      theme,
      hasRecordedActions,
      inlineWidget
    );
    if (widgetRes.handled) {
      rippleTarget = widgetRes.rippleTarget;
    } else {
      rippleTarget = drawInteractionOrDialogueComicStage(ctx, frame, state, x, y, w, h, theme);
    }
  }

  const activeActType = state.activeSegment.recordedAction?.actionType;
  const shouldDrawStageRipple =
    hasRecordedActions &&
    state.activeSegment.index > 0 &&
    (activeActType === 'widget_param' ||
      activeActType === 'comic_step' ||
      activeActType === 'touch_step' ||
      Boolean(inlineWidget));
  if (shouldDrawStageRipple && rippleTarget) {
    drawTouchRipple(ctx, rippleTarget.rx, rippleTarget.ry, state.segmentProgress, theme);
  }

  ctx.restore();
}

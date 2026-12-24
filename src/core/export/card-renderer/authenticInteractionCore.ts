import { MicroRecordedAction } from '../../contracts/microFeed.contract';
import {
  drawRoundedRect,
  wrapTextLines,
} from './primitives';
import { drawComicVisualStage } from './stageInteractiveComic';
import type { StageRipplePoint } from './stageStemWidgets';
import type {
  CanvasThemePalette,
  EvaluatedTimelineState,
  MicroCardExportTimeline,
} from './types';

export function drawCoreAuthenticInteraction(
  ctx: CanvasRenderingContext2D,
  timeline: MicroCardExportTimeline,
  state: EvaluatedTimelineState,
  cumulativeActions: MicroRecordedAction[],
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette,
  isPortrait: boolean
): { handled: boolean; rippleTarget: StageRipplePoint | null } {
  const { frame } = timeline;
  const inter = frame.interaction;
  const hasRecorded = timeline.recordedActionCount > 0;
  const activeAct = state.activeSegment.recordedAction;
  let rippleTarget: StageRipplePoint | null = null;

  if (inter.kind === 'quick_check') {
    const qFont = isPortrait ? 15 : 13.5;
    ctx.font = `800 ${qFont}px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    const qLines = wrapTextLines(ctx, inter.question || frame.headline, w - 4, 2);
    qLines.forEach((line, idx) => {
      ctx.fillText(line, x + 2, y + qFont + idx * (qFont + 4));
    });
    const optY = y + qLines.length * (qFont + 4) + 10;

    const latestQuizAct = [...cumulativeActions].reverse().find((a) => a.actionType === 'quiz_pick');
    const pickedIdx: number | null = hasRecorded
      ? latestQuizAct && latestQuizAct.value !== undefined
        ? Number(latestQuizAct.value)
        : null
      : (state.activeSegment.index >= 1 && state.segmentProgress >= 0.25) || state.inOutro
      ? inter.correctIndex
      : null;

    const showRippleNow =
      activeAct?.actionType === 'quiz_pick' ||
      (!hasRecorded && state.activeSegment.index >= 1 && state.segmentProgress >= 0.25 && state.segmentProgress <= 0.82);

    const opts = inter.options.slice(0, 4);
    const reserveFeedbackH = pickedIdx !== null ? (isPortrait ? 78 : 62) : 0;
    const availForOpts = Math.max(96, y + h - optY - reserveFeedbackH - 8);
    const optGap = isPortrait ? 8 : 6;
    const optH = Math.max(
      28,
      Math.min(44, Math.floor((availForOpts - optGap * Math.max(0, opts.length - 1)) / Math.max(1, opts.length)))
    );

    opts.forEach((opt, idx) => {
      const oy = optY + idx * (optH + optGap);
      const isPicked = pickedIdx === idx;
      const isOptionCorrect = idx === inter.correctIndex;
      drawRoundedRect(ctx, x, oy, w, optH, 10);
      ctx.fillStyle = isPicked ? theme.hlBg : theme.surfaceAlt;
      ctx.fill();
      ctx.lineWidth = isPicked ? 2.2 : 1.2;
      ctx.strokeStyle = isPicked
        ? isOptionCorrect
          ? theme.okBorder
          : theme.accent
        : theme.border;
      ctx.stroke();

      const oFont = isPortrait ? 14 : 12.5;
      ctx.font = `${isPicked ? '800' : '600'} ${oFont}px ${theme.fontFamily}`;
      ctx.fillStyle = isPicked
        ? isOptionCorrect
          ? theme.okBorder
          : theme.accent
        : theme.text;
      const prefixLabel = isPicked ? (isOptionCorrect ? `✓ ${idx + 1}.` : `◐ ${idx + 1}.`) : `${idx + 1}.`;
      const optLines = wrapTextLines(ctx, `${prefixLabel} ${opt}`, w - 22, 1);
      ctx.fillText(optLines[0] || `${idx + 1}. ${opt}`, x + 12, oy + Math.round(optH * 0.62));

      if (isPicked && showRippleNow) {
        rippleTarget = { rx: x + w - 26, ry: oy + optH * 0.5 };
      }
    });

    const afterOptsY = optY + opts.length * (optH + optGap) + 6;
    const fbH = y + h - afterOptsY;
    if (pickedIdx !== null && fbH >= 42) {
      const isCorrect = pickedIdx === inter.correctIndex;
      const trap = !isCorrect
        ? inter.diagnosticTraps?.find((t) => t.optionIndex === pickedIdx)
        : undefined;
      drawRoundedRect(ctx, x, afterOptsY, w, Math.min(92, fbH), 10);
      ctx.fillStyle = isCorrect ? theme.hlBg : theme.surfaceAlt;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = isCorrect ? theme.okBorder : theme.accent;
      ctx.stroke();

      ctx.font = `800 ${isPortrait ? 13 : 12}px ${theme.fontFamily}`;
      ctx.fillStyle = isCorrect ? theme.okBorder : theme.accent;
      ctx.fillText(isCorrect ? '✓ Правильно!' : '◐ Перевірмо логіку:', x + 12, afterOptsY + 20);

      ctx.font = `600 ${isPortrait ? 13 : 11.5}px ${theme.fontFamily}`;
      ctx.fillStyle = theme.text;
      const fbLines = wrapTextLines(ctx, trap?.feedback || inter.explanation, w - 24, 2);
      fbLines.forEach((line, i) => {
        ctx.fillText(line, x + 12, afterOptsY + 38 + i * 16);
      });
    }
    return { handled: true, rippleTarget };
  }

  if (inter.kind === 'self_recall') {
    const isNoteRecall = frame.origin === 'fsrs_due';
    const hasRevealAct = cumulativeActions.some(
      (a) => a.actionType === 'reveal_anchor' || a.actionType === 'reveal_note'
    );
    const isRevealed = hasRecorded
      ? hasRevealAct
      : (state.activeSegment.index >= 1 && state.segmentProgress >= 0.2) || state.inOutro;

    const btnH = isPortrait ? 42 : 36;
    drawRoundedRect(ctx, x, y, Math.min(w, isPortrait ? 320 : 280), btnH, 10);
    ctx.fillStyle = isRevealed ? theme.accent : theme.primaryDark;
    ctx.fill();
    ctx.font = `800 ${isPortrait ? 14 : 13}px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accentText;
    const btnText = isRevealed
      ? isNoteRecall
        ? 'Нотатку відкрито'
        : '✓ Образ закріплено'
      : inter.actionLabel;
    ctx.fillText(btnText.slice(0, 32), x + 14, y + Math.round(btnH * 0.64));

    if (
      activeAct?.actionType === 'reveal_anchor' ||
      activeAct?.actionType === 'reveal_note' ||
      (!hasRecorded && state.activeSegment.index >= 1 && state.segmentProgress >= 0.18 && state.segmentProgress <= 0.7)
    ) {
      rippleTarget = { rx: x + 120, ry: y + btnH * 0.5 };
    }

    const boxY = y + btnH + 10;
    const boxH = y + h - boxY;
    if (isRevealed && boxH >= 48) {
      drawRoundedRect(ctx, x, boxY, w, Math.min(180, boxH), 12);
      ctx.fillStyle = theme.hlBg;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = theme.okBorder;
      ctx.stroke();

      ctx.font = `800 13px ${theme.fontFamily}`;
      ctx.fillStyle = theme.okBorder;
      ctx.fillText(
        isNoteRecall ? 'Твоя нотатка / пояснення:' : 'Опорне пояснення:',
        x + 12,
        boxY + 22
      );

      ctx.font = `600 ${isPortrait ? 14 : 12.5}px ${theme.fontFamily}`;
      ctx.fillStyle = theme.text;
      const revLines = wrapTextLines(ctx, inter.revealText || frame.bodyText, w - 24, 3);
      revLines.forEach((line, i) => {
        ctx.fillText(line, x + 12, boxY + 42 + i * 18);
      });

      if (frame.stepHighlights && frame.stepHighlights.length > 0 && boxH >= 110) {
        const stepStartY = boxY + 46 + revLines.length * 18;
        ctx.font = `600 12px ${theme.fontFamily}`;
        ctx.fillStyle = theme.primaryDark;
        frame.stepHighlights.slice(0, 2).forEach((step, idx) => {
          const sLines = wrapTextLines(ctx, `• ${step}`, w - 24, 1);
          ctx.fillText(sLines[0] || '', x + 12, stepStartY + idx * 17);
        });
      }
    }
    return { handled: true, rippleTarget };
  }

  if (inter.kind === 'touch_micro') {
    ctx.font = `800 ${isPortrait ? 14.5 : 13}px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    const pLines = wrapTextLines(ctx, inter.prompt, w - 4, 2);
    pLines.forEach((line, idx) => {
      ctx.fillText(line, x + 2, y + 16 + idx * 18);
    });
    const stageY = y + pLines.length * 18 + 8;
    const stageH = Math.max(84, y + h - stageY);
    const hasTouchAct = cumulativeActions.some((a) => a.actionType === 'touch_step');
    const revealAnswer = hasRecorded
      ? hasTouchAct
      : (state.activeSegment.index >= 1 && state.segmentProgress >= 0.25) || state.inOutro;

    drawRoundedRect(ctx, x, stageY, w, Math.min(stageH, isPortrait ? 190 : 145), 12);
    ctx.fillStyle = theme.surfaceAlt;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = revealAnswer ? theme.okBorder : theme.border;
    ctx.stroke();

    if (inter.mode === 'stress_tap' && inter.stressWord?.word) {
      const sWord = inter.stressWord.word;
      const sIdx = inter.stressWord.stressCharIndex;
      ctx.font = `800 ${isPortrait ? 24 : 20}px ${theme.fontFamily}`;
      ctx.fillStyle = theme.primaryDark;
      ctx.fillText(sWord, x + 16, stageY + 48);
      if (revealAnswer && sWord[sIdx]) {
        ctx.font = `800 14px ${theme.fontFamily}`;
        ctx.fillStyle = theme.okBorder;
        ctx.fillText(`✓ Наголошена літера: «${sWord[sIdx].toUpperCase()}»`, x + 16, stageY + 84);
        if (activeAct?.actionType === 'touch_step' || !hasRecorded) {
          rippleTarget = { rx: x + 90, ry: stageY + 42 };
        }
      }
    } else if (inter.mode === 'ortho_toggle_tap' && inter.orthoData?.segments) {
      const wordText = inter.orthoData.segments
        .map((s) => (revealAnswer && s.correctOption ? s.correctOption : s.options ? `[${s.options[0]}]` : s.text))
        .join('');
      ctx.font = `800 ${isPortrait ? 22 : 18}px ${theme.fontFamily}`;
      ctx.fillStyle = revealAnswer ? theme.okBorder : theme.primaryDark;
      ctx.fillText(wordText.slice(0, 32), x + 16, stageY + 48);
      if (revealAnswer) {
        ctx.font = `600 13px ${theme.fontFamily}`;
        ctx.fillStyle = theme.text;
        const expLines = wrapTextLines(ctx, inter.explanation, w - 32, 2);
        expLines.forEach((l, i) => ctx.fillText(l, x + 16, stageY + 78 + i * 17));
        rippleTarget = { rx: x + 80, ry: stageY + 44 };
      }
    } else if (inter.mode === 'svg_fraction_tap' && inter.fractionData) {
      drawComicVisualStage(ctx, frame, state, x, stageY, w, Math.min(stageH, isPortrait ? 190 : 145), theme, hasRecorded);
    } else if (inter.mode === 'svg_axis_drag' && inter.axisData) {
      drawComicVisualStage(ctx, frame, state, x, stageY, w, Math.min(stageH, isPortrait ? 190 : 145), theme, hasRecorded);
    } else if (inter.mode === 'pair_canvas' && inter.pairData?.pairs) {
      inter.pairData.pairs.slice(0, 3).forEach((pair, idx) => {
        const py = stageY + 12 + idx * 32;
        drawRoundedRect(ctx, x + 12, py, w - 24, 26, 7);
        ctx.fillStyle = revealAnswer ? theme.hlBg : theme.surface;
        ctx.fill();
        ctx.strokeStyle = revealAnswer ? theme.okBorder : theme.border;
        ctx.stroke();
        ctx.font = `700 12.5px ${theme.fontFamily}`;
        ctx.fillStyle = theme.text;
        ctx.fillText(`${pair.left} ↔ ${pair.right}`.slice(0, 40), x + 20, py + 17);
      });
    } else {
      const previewStr =
        inter.punctuationData?.tokens.join(' · ') ||
        inter.tokenMarkingData?.tokens.map((t) => t.text).join(' ') ||
        inter.explanation;
      ctx.font = `700 14px ${theme.fontFamily}`;
      ctx.fillStyle = theme.text;
      const lines = wrapTextLines(ctx, previewStr, w - 28, 3);
      lines.forEach((l, i) => ctx.fillText(l, x + 14, stageY + 32 + i * 20));
    }
    return { handled: true, rippleTarget };
  }

  return { handled: false, rippleTarget: null };
}

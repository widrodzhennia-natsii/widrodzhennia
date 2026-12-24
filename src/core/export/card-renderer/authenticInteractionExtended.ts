import { MicroRecordedAction } from '../../contracts/microFeed.contract';
import {
  drawRoundedRect,
  drawTouchRipple,
  wrapTextLines,
} from './primitives';
import { drawCoreAuthenticInteraction } from './authenticInteractionCore';
import type { StageRipplePoint } from './stageStemWidgets';
import type {
  CanvasThemePalette,
  EvaluatedTimelineState,
  MicroCardExportTimeline,
} from './types';

export function drawAuthenticInteractionPanel(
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
): void {
  const { frame } = timeline;
  const inter = frame.interaction;
  const hasRecorded = timeline.recordedActionCount > 0;
  const activeAct = state.activeSegment.recordedAction;
  const rippleProgress = state.segmentProgress;

  const coreRes = drawCoreAuthenticInteraction(
    ctx,
    timeline,
    state,
    cumulativeActions,
    x,
    y,
    w,
    h,
    theme,
    isPortrait
  );

  let rippleTarget: StageRipplePoint | null = coreRes.rippleTarget;

  if (!coreRes.handled) {
    if (inter.kind === 'micro_cloze_input') {
      const latestCloze = [...cumulativeActions].reverse().find((a) => a.actionType === 'cloze_submit');
      const isSubmitted = hasRecorded
        ? Boolean(latestCloze)
        : (state.activeSegment.index >= 1 && state.segmentProgress >= 0.25) || state.inOutro;
      const shownVal = latestCloze?.value !== undefined ? String(latestCloze.value) : inter.expectedAnswer;
      const resolvedText = (inter.templateText || inter.prompt).replace(
        /___+|\[___\]/,
        isSubmitted ? `[ ${shownVal} ]` : '___'
      );

      ctx.font = `700 ${isPortrait ? 15 : 13.5}px ${theme.fontFamily}`;
      ctx.fillStyle = theme.primaryDark;
      const tmplLines = wrapTextLines(ctx, resolvedText, w - 4, 3);
      tmplLines.forEach((l, idx) => {
        ctx.fillText(l, x + 2, y + 18 + idx * 20);
      });

      let curY = y + tmplLines.length * 20 + 12;
      if (inter.chips.length > 0) {
        let cx = x;
        inter.chips.slice(0, 4).forEach((chip) => {
          const cw = Math.min(130, Math.max(66, chip.length * 10 + 24));
          if (cx + cw <= x + w) {
            const isPickedChip = isSubmitted && chip.toLowerCase() === shownVal.toLowerCase();
            drawRoundedRect(ctx, cx, curY, cw, 32, 8);
            ctx.fillStyle = isPickedChip ? theme.primaryDark : theme.surfaceAlt;
            ctx.fill();
            ctx.strokeStyle = isPickedChip ? theme.primaryDark : theme.border;
            ctx.stroke();
            ctx.font = `700 13px ${theme.fontFamily}`;
            ctx.fillStyle = isPickedChip ? theme.accentText : theme.text;
            ctx.fillText(chip.slice(0, 14), cx + 10, curY + 21);
            if (isPickedChip && activeAct?.actionType === 'cloze_submit') {
              rippleTarget = { rx: cx + cw * 0.5, ry: curY + 16 };
            }
            cx += cw + 8;
          }
        });
        curY += 42;
      }

      if (isSubmitted && y + h - curY >= 44) {
        const ok = !latestCloze || latestCloze.passed !== false;
        drawRoundedRect(ctx, x, curY, w, Math.min(72, y + h - curY), 10);
        ctx.fillStyle = ok ? theme.hlBg : theme.surfaceAlt;
        ctx.fill();
        ctx.strokeStyle = ok ? theme.okBorder : theme.accent;
        ctx.stroke();
        ctx.font = `600 13px ${theme.fontFamily}`;
        ctx.fillStyle = theme.text;
        const eLines = wrapTextLines(ctx, `${ok ? '✓ ' : '◐ '}${inter.explanation}`, w - 24, 2);
        eLines.forEach((l, i) => ctx.fillText(l, x + 12, curY + 24 + i * 18));
      }
    } else if (inter.kind === 'vocabulary_card') {
      const v = inter.vocabulary;
      const stageH = isPortrait ? 112 : 90;
      drawRoundedRect(ctx, x, y, w, stageH, 14);
      ctx.fillStyle = theme.surfaceAlt;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = theme.border;
      ctx.stroke();

      ctx.font = `800 12px ${theme.fontFamily}`;
      ctx.fillStyle = theme.textMuted;
      ctx.fillText(`${v.langCode.toUpperCase()} · Словникова картка`, x + 14, y + 24);

      ctx.font = `800 ${isPortrait ? 24 : 20}px ${theme.fontFamily}`;
      ctx.fillStyle = theme.primaryDark;
      ctx.fillText(v.word.slice(0, 30), x + 14, y + 58);

      if (v.transcriptionOrStress) {
        ctx.font = `700 14px ${theme.fontFamily}`;
        ctx.fillStyle = theme.accent;
        ctx.fillText(v.transcriptionOrStress.slice(0, 34), x + 14, y + 84);
      }

      const belowY = y + stageH + 12;
      const latestVocabChoice = [...cumulativeActions].reverse().find((a) => a.actionType === 'vocab_choice');
      const hasVocabFlip = cumulativeActions.some((a) => a.actionType === 'vocab_flip');
      const hasVocabAssemble = cumulativeActions.some((a) => a.actionType === 'vocab_assemble');

      if (v.practiceMode === 'choice_meaning' && v.choiceOptions && v.choiceOptions.length >= 2) {
        const correctIdx = v.correctChoiceIndex ?? 0;
        const pickedChoice = hasRecorded
          ? latestVocabChoice?.value !== undefined
            ? Number(latestVocabChoice.value)
            : null
          : (state.activeSegment.index >= 1 && state.segmentProgress >= 0.25) || state.inOutro
          ? correctIdx
          : null;

        ctx.font = `700 13px ${theme.fontFamily}`;
        ctx.fillStyle = theme.textMuted;
        ctx.fillText('Обери правильне значення слова:', x + 2, belowY + 12);

        const opts = v.choiceOptions.slice(0, 4);
        const optStart = belowY + 22;
        const optGap = 6;
        const optH = Math.max(28, Math.min(38, Math.floor((y + h - optStart - 54) / opts.length) - optGap));
        opts.forEach((opt, i) => {
          const oy = optStart + i * (optH + optGap);
          const isPicked = pickedChoice === i;
          const ok = i === correctIdx;
          drawRoundedRect(ctx, x, oy, w, optH, 9);
          ctx.fillStyle = isPicked ? theme.hlBg : theme.surfaceAlt;
          ctx.fill();
          ctx.strokeStyle = isPicked ? (ok ? theme.okBorder : theme.accent) : theme.border;
          ctx.lineWidth = isPicked ? 2 : 1.2;
          ctx.stroke();
          ctx.font = `${isPicked ? '800' : '600'} 13px ${theme.fontFamily}`;
          ctx.fillStyle = isPicked ? (ok ? theme.okBorder : theme.accent) : theme.text;
          ctx.fillText(`${i + 1}. ${opt}`.slice(0, 42), x + 12, oy + Math.round(optH * 0.64));
          if (isPicked && (activeAct?.actionType === 'vocab_choice' || !hasRecorded)) {
            rippleTarget = { rx: x + w - 24, ry: oy + optH * 0.5 };
          }
        });
      } else {
        const isFlipped = hasRecorded
          ? hasVocabFlip || hasVocabAssemble
          : (state.activeSegment.index >= 1 && state.segmentProgress >= 0.2) || state.inOutro;

        if (isFlipped) {
          drawRoundedRect(ctx, x, belowY, w, Math.min(140, y + h - belowY), 12);
          ctx.fillStyle = theme.hlBg;
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = theme.okBorder;
          ctx.stroke();
          ctx.font = `800 15px ${theme.fontFamily}`;
          ctx.fillStyle = theme.primaryDark;
          const mLines = wrapTextLines(ctx, v.meaning, w - 24, 2);
          mLines.forEach((l, i) => ctx.fillText(l, x + 12, belowY + 26 + i * 20));
          if (v.usageExample) {
            ctx.font = `600 13px ${theme.fontFamily}`;
            ctx.fillStyle = theme.text;
            const exLines = wrapTextLines(ctx, `«${v.usageExample}»`, w - 24, 2);
            exLines.forEach((l, i) => ctx.fillText(l, x + 12, belowY + 36 + mLines.length * 20 + i * 17));
          }
        } else {
          drawRoundedRect(ctx, x, belowY, Math.min(w, 290), 40, 10);
          ctx.fillStyle = theme.primaryDark;
          ctx.fill();
          ctx.font = `800 14px ${theme.fontFamily}`;
          ctx.fillStyle = theme.accentText;
          ctx.fillText('Показати значення та приклад', x + 14, belowY + 25);
        }
      }
    } else {
      const inst = inter.kind === 'micro_sandbox' ? inter.instruction : frame.bodyText;
      ctx.font = `600 14px ${theme.fontFamily}`;
      ctx.fillStyle = theme.text;
      const lines = wrapTextLines(ctx, inst, w - 4, 4);
      lines.forEach((l, idx) => ctx.fillText(l, x + 2, y + 18 + idx * 20));

      const btnY = y + lines.length * 20 + 14;
      if (btnY + 38 <= y + h) {
        drawRoundedRect(ctx, x, btnY, Math.min(w, 270), 38, 10);
        ctx.fillStyle = theme.primaryDark;
        ctx.fill();
        ctx.font = `800 13.5px ${theme.fontFamily}`;
        ctx.fillStyle = theme.accentText;
        ctx.fillText('🔬 Відкрити у повному уроці', x + 14, btnY + 24);
      }
    }
  }

  const fsrsAct = [...cumulativeActions].reverse().find((a) => a.actionType === 'fsrs_rate');
  if (fsrsAct) {
    const badgeY = y + h - 28;
    drawRoundedRect(ctx, x, badgeY, Math.min(w, 230), 26, 8);
    ctx.fillStyle = theme.hlBg;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = `800 12px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText(`✓ ${fsrsAct.label}`, x + 10, badgeY + 17);
  }

  if (rippleTarget) {
    drawTouchRipple(ctx, rippleTarget.rx, rippleTarget.ry, rippleProgress, theme);
  }
}

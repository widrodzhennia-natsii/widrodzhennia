import { MicroFrame, MicroRecordedAction } from '../../contracts/microFeed.contract';
import { extractBaseWidgetNumericParams } from './primitives';
import {
  buildMicroCardExportTimeline,
  clampExportTypingSpeedMs,
} from './timelineBuilder';
import type {
  BatchCardTimelineSlot,
  BuildTimelineOptions,
  EvaluatedTimelineState,
  MicroBatchExportTimeline,
  MicroCardExportTimeline,
} from './types';

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

export function evaluateExportTimelineAt(
  timeline: MicroCardExportTimeline,
  timeMs: number
): EvaluatedTimelineState {
  const t = Math.max(0, Math.min(timeline.totalDurationMs, timeMs));
  const progress = timeline.totalDurationMs > 0 ? t / timeline.totalDurationMs : 1;

  let activeSeg = timeline.segments[timeline.segments.length - 1];
  for (const seg of timeline.segments) {
    if (t <= seg.endMs) {
      activeSeg = seg;
      break;
    }
  }

  const segDuration = Math.max(1, activeSeg.endMs - activeSeg.startMs);
  const segElapsed = Math.max(0, Math.min(segDuration, t - activeSeg.startMs));
  const segmentProgress = segElapsed / segDuration;

  // Smooth transition in the first 520ms of each segment
  const motionFraction = easeOutCubic(Math.min(1, segElapsed / 520));
  const interpolatedParam =
    activeSeg.prevParamValue +
    (activeSeg.keyframe.paramValue - activeSeg.prevParamValue) * motionFraction;

  // Coupled typing speed reveal while guaranteeing a calm hold before segment switch
  const fullText = activeSeg.keyframe.bubbleText || '';
  const speedMs = clampExportTypingSpeedMs(timeline.typingSpeedMs);
  const holdMs = Math.min(750, Math.max(400, Math.round(segDuration * 0.24)));
  const revealWindowMs = Math.max(380, segDuration - holdMs);
  const targetTypingMs = Math.min(revealWindowMs, Math.max(380, fullText.length * speedMs));
  const revealFraction = Math.min(1, segElapsed / targetTypingMs);
  const charCount = Math.max(1, Math.round(fullText.length * revealFraction));
  const visibleBubbleText = fullText.slice(0, charCount);

  const inOutro = t >= timeline.outroStartMs;
  const outroDuration = Math.max(1, timeline.totalDurationMs - timeline.outroStartMs);
  const outroProgress = inOutro ? Math.min(1, (t - timeline.outroStartMs) / outroDuration) : 0;

  // Build smoothly interpolated widget / touch canvas parameter snapshot up to active segment
  const baseWidgetParams = extractBaseWidgetNumericParams(timeline.frame);
  let prevSnap: Record<string, number> = { ...baseWidgetParams };
  let currSnap: Record<string, number> = { ...baseWidgetParams };
  const animatedWidgetParams: Record<string, number> = { ...baseWidgetParams };
  const paramEase = easeOutCubic(
    Math.min(1, segElapsed / Math.min(720, Math.max(380, segDuration * 0.65)))
  );

  for (const seg of timeline.segments) {
    if (seg.index === activeSeg.index) {
      if (seg.recordedAction?.paramSnapshot) {
        const nextSnap = { ...currSnap, ...seg.recordedAction.paramSnapshot };
        for (const [k, targetVal] of Object.entries(nextSnap)) {
          const fromVal = prevSnap[k] ?? targetVal;
          animatedWidgetParams[k] = fromVal + (targetVal - fromVal) * paramEase;
        }
      } else {
        Object.assign(animatedWidgetParams, currSnap);
      }
      break;
    }
    if (seg.recordedAction?.paramSnapshot) {
      currSnap = { ...currSnap, ...seg.recordedAction.paramSnapshot };
      prevSnap = currSnap;
    }
  }

  return {
    progress,
    activeSegment: activeSeg,
    segmentProgress,
    interpolatedParam,
    visibleBubbleText,
    isSpeakingCharBoundary: charCount < fullText.length,
    emote: activeSeg.keyframe.emote || timeline.frame.comicScene?.defaultEmote,
    inOutro,
    outroProgress,
    typingSpeedMs: speedMs,
    animatedWidgetParams,
  };
}

export function resolveStaticSnapshotTimeMs(timeline: MicroCardExportTimeline): number {
  return Math.max(0, timeline.outroStartMs - 1);
}

export function evaluateStaticSnapshotState(
  timeline: MicroCardExportTimeline
): EvaluatedTimelineState {
  const lastSeg = timeline.segments[timeline.segments.length - 1];
  const baseEval = evaluateExportTimelineAt(timeline, resolveStaticSnapshotTimeMs(timeline));
  return {
    ...baseEval,
    progress: 1,
    activeSegment: lastSeg,
    segmentProgress: 1,
    interpolatedParam: lastSeg.keyframe.paramValue,
    visibleBubbleText: lastSeg.keyframe.bubbleText || '',
    isSpeakingCharBoundary: false,
    inOutro: false,
    outroProgress: 0,
  };
}

export function buildBatchMicroCardTimeline(
  items: Array<{ frame: MicroFrame; recordedActions?: MicroRecordedAction[] }>,
  options?: BuildTimelineOptions
): MicroBatchExportTimeline {
  const slots: BatchCardTimelineSlot[] = [];
  let cursorMs = 0;

  items.forEach((item, index) => {
    const timeline = buildMicroCardExportTimeline(item.frame, item.recordedActions, options);
    slots.push({
      index,
      startMs: cursorMs,
      endMs: cursorMs + timeline.totalDurationMs,
      timeline,
    });
    cursorMs += timeline.totalDurationMs;
  });

  return {
    slots,
    totalDurationMs: Math.max(1, cursorMs),
    frameCount: slots.length,
  };
}

export function evaluateBatchTimelineAt(
  batch: MicroBatchExportTimeline,
  timeMs: number
): { slot: BatchCardTimelineSlot; localTimeMs: number; state: EvaluatedTimelineState } {
  const clamped = Math.max(0, Math.min(batch.totalDurationMs, timeMs));
  let activeSlot = batch.slots[batch.slots.length - 1];
  for (const slot of batch.slots) {
    if (clamped <= slot.endMs) {
      activeSlot = slot;
      break;
    }
  }
  const localTimeMs = Math.max(
    0,
    Math.min(activeSlot.timeline.totalDurationMs, clamped - activeSlot.startMs)
  );
  return {
    slot: activeSlot,
    localTimeMs,
    state: evaluateExportTimelineAt(activeSlot.timeline, localTimeMs),
  };
}

import {
  MicroComicEmote,
  MicroComicKeyframe,
  MicroExportResolutionScale,
  MicroFrame,
  MicroRecordedAction,
} from '../contracts/microFeed.contract';
import { sanitizeMicroFrameDisplayLabels } from '../pedagogy/microFeedDisplayLabels';
import { stripInlineMarkup } from '../utils/stripInlineMarkup';

export type ExportAspectRatio = '9:16' | '1:1' | '16:9';

export interface ExportCanvasDimensions {
  width: number;
  height: number;
  aspectRatio: ExportAspectRatio;
  label: string;
}

export const EXPORT_ASPECT_DIMENSIONS: Record<ExportAspectRatio, ExportCanvasDimensions> = {
  '9:16': { width: 540, height: 960, aspectRatio: '9:16', label: '9:16 (Сторіз / Reels)' },
  '1:1': { width: 640, height: 640, aspectRatio: '1:1', label: '1:1 (Квадрат)' },
  '16:9': { width: 960, height: 540, aspectRatio: '16:9', label: '16:9 (Відео / Екран)' },
};

const EXPORT_DIMENSIONS_BY_SCALE: Record<
  MicroExportResolutionScale,
  Record<ExportAspectRatio, ExportCanvasDimensions>
> = {
  compact: {
    '9:16': { width: 540, height: 960, aspectRatio: '9:16', label: '9:16 (540p · Сторіз / Reels)' },
    '1:1': { width: 540, height: 540, aspectRatio: '1:1', label: '1:1 (540p · Квадрат)' },
    '16:9': { width: 960, height: 540, aspectRatio: '16:9', label: '16:9 (540p · Відео / Екран)' },
  },
  standard: {
    '9:16': { width: 720, height: 1280, aspectRatio: '9:16', label: '9:16 (720p · Сторіз / Reels)' },
    '1:1': { width: 720, height: 720, aspectRatio: '1:1', label: '1:1 (720p · Квадрат)' },
    '16:9': { width: 1280, height: 720, aspectRatio: '16:9', label: '16:9 (720p · Відео / Екран)' },
  },
  hd: {
    '9:16': { width: 1080, height: 1920, aspectRatio: '9:16', label: '9:16 (1080p Full HD)' },
    '1:1': { width: 1080, height: 1080, aspectRatio: '1:1', label: '1:1 (1080p Full HD)' },
    '16:9': { width: 1920, height: 1080, aspectRatio: '16:9', label: '16:9 (1080p Full HD)' },
  },
};

export function resolveExportDimensions(
  aspectRatio: ExportAspectRatio,
  resolutionScale: MicroExportResolutionScale = 'standard'
): ExportCanvasDimensions {
  const scaleMap = EXPORT_DIMENSIONS_BY_SCALE[resolutionScale] || EXPORT_DIMENSIONS_BY_SCALE.standard;
  return scaleMap[aspectRatio] || EXPORT_ASPECT_DIMENSIONS[aspectRatio];
}

export interface CanvasThemePalette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primaryDark: string;
  accent: string;
  accentText: string;
  okBorder: string;
  hlBg: string;
  fontFamily: string;
}

const DEFAULT_THEME: CanvasThemePalette = {
  bg: '#f5f2eb',
  surface: '#ffffff',
  surfaceAlt: '#f9f6f0',
  border: '#d6cfc2',
  text: '#1f2937',
  textMuted: '#5b6472',
  primaryDark: '#1d4d3e',
  accent: '#d97706',
  accentText: '#ffffff',
  okBorder: '#15803d',
  hlBg: '#fef3c7',
  fontFamily: 'system-ui, -apple-system, "Noto Sans", sans-serif',
};

export function resolveActiveCanvasTheme(): CanvasThemePalette {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return DEFAULT_THEME;
  }
  const styles = window.getComputedStyle(document.documentElement);
  const readVar = (name: string, fallback: string) => {
    const val = styles.getPropertyValue(name).trim();
    return val || fallback;
  };
  return {
    bg: readVar('--bg', DEFAULT_THEME.bg),
    surface: readVar('--surface', DEFAULT_THEME.surface),
    surfaceAlt: readVar('--surface-alt', DEFAULT_THEME.surfaceAlt),
    border: readVar('--border', DEFAULT_THEME.border),
    text: readVar('--text', DEFAULT_THEME.text),
    textMuted: readVar('--text-muted', DEFAULT_THEME.textMuted),
    primaryDark: readVar('--primary-dark', DEFAULT_THEME.primaryDark),
    accent: readVar('--accent', DEFAULT_THEME.accent),
    accentText: readVar('--accent-text', DEFAULT_THEME.accentText),
    okBorder: readVar('--ok-border', DEFAULT_THEME.okBorder),
    hlBg: readVar('--hl-bg', DEFAULT_THEME.hlBg),
    fontFamily: DEFAULT_THEME.fontFamily,
  };
}

export function cssColorToRgbTuple(color: string): [number, number, number] | null {
  const c = color.trim();
  const hexMatch = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    const hex = hexMatch[1];
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
      ];
    }
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  const rgbMatch = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return null;
}

export function extractThemeSeedColors(theme: CanvasThemePalette): Array<[number, number, number]> {
  const candidates = [
    theme.bg,
    theme.surface,
    theme.surfaceAlt,
    theme.border,
    theme.text,
    theme.textMuted,
    theme.primaryDark,
    theme.accent,
    theme.accentText,
    theme.okBorder,
    theme.hlBg,
  ];
  const out: Array<[number, number, number]> = [];
  for (const col of candidates) {
    const rgb = cssColorToRgbTuple(col);
    if (rgb) out.push(rgb);
  }
  return out;
}

export type MicroExportPresentationMode = 'auto' | 'authentic' | 'comic_dialogue';

export const DEFAULT_EXPORT_TYPING_SPEED_MS = 50;

export function clampExportTypingSpeedMs(ms?: number): number {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_EXPORT_TYPING_SPEED_MS;
  return Math.max(20, Math.min(90, Math.round(n)));
}

export function computeExportMurmurCadenceMs(typingSpeedMs?: number): number {
  const speed = clampExportTypingSpeedMs(typingSpeedMs);
  return Math.max(68, Math.min(185, Math.round(speed * 2.1)));
}

export interface TimelineSegment {
  index: number;
  startMs: number;
  endMs: number;
  keyframe: MicroComicKeyframe;
  prevParamValue: number;
  recordedAction?: MicroRecordedAction;
}

export interface MicroCardExportTimeline {
  frame: MicroFrame;
  segments: TimelineSegment[];
  outroStartMs: number;
  totalDurationMs: number;
  recordedActionCount: number;
  presentationMode: 'authentic' | 'comic_dialogue';
  typingSpeedMs: number;
}

export interface EvaluatedTimelineState {
  progress: number;
  activeSegment: TimelineSegment;
  segmentProgress: number;
  interpolatedParam: number;
  visibleBubbleText: string;
  isSpeakingCharBoundary: boolean;
  emote?: MicroComicEmote;
  inOutro: boolean;
  outroProgress: number;
  typingSpeedMs: number;
  animatedWidgetParams: Record<string, number>;
}

export interface BatchCardTimelineSlot {
  index: number;
  startMs: number;
  endMs: number;
  timeline: MicroCardExportTimeline;
}

export interface MicroBatchExportTimeline {
  slots: BatchCardTimelineSlot[];
  totalDurationMs: number;
  frameCount: number;
}

export interface BuildTimelineOptions {
  compressLongPauses?: boolean;
  presentationMode?: MicroExportPresentationMode;
  typingSpeedMs?: number;
}

const EMOTE_GLYPHS: Record<MicroComicEmote, string> = {
  idea: '💡',
  sweat: '💧',
  question: '❓',
  joy: '✨',
};

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

export function computeAdaptiveSegmentDurationMs(
  text: string,
  minMs = 2100,
  maxMs = 6400,
  typingSpeedMs = DEFAULT_EXPORT_TYPING_SPEED_MS
): number {
  const len = (text || '').trim().length;
  const speed = clampExportTypingSpeedMs(typingSpeedMs);
  const ratio = speed / DEFAULT_EXPORT_TYPING_SPEED_MS;
  const scaledMin = Math.round(minMs * Math.max(0.6, Math.min(1.6, ratio)));
  const scaledMax = Math.round(maxMs * Math.max(0.65, Math.min(1.75, ratio)));
  return Math.max(
    scaledMin,
    Math.min(scaledMax, Math.round(len * speed + 1150 * Math.max(0.7, ratio)))
  );
}

interface BuiltRecordedKeyframeEntry {
  keyframe: MicroComicKeyframe;
  recordedAction?: MicroRecordedAction;
}

function buildRecordedActionKeyframes(
  frame: MicroFrame,
  recordedActions: MicroRecordedAction[],
  compressLongPauses = true,
  typingSpeedMs = DEFAULT_EXPORT_TYPING_SPEED_MS
): BuiltRecordedKeyframeEntry[] {
  const capped = recordedActions.slice(0, 10);
  const promptText =
    frame.interaction.kind === 'vocabulary_card'
      ? `${frame.interaction.vocabulary.word}${
          frame.interaction.vocabulary.transcriptionOrStress
            ? ` (${frame.interaction.vocabulary.transcriptionOrStress})`
            : ''
        }`
      : frame.associativeHook || frame.bodyText || frame.headline;

  const firstOffsetDelta = capped[0]?.offsetMs ?? 1800;
  const introDuration = compressLongPauses
    ? computeAdaptiveSegmentDurationMs(promptText, 1750, 2500, typingSpeedMs)
    : Math.max(1600, Math.min(6000, firstOffsetDelta));

  const initialComicVal = frame.comicScene?.keyframes[0]?.paramValue ?? 0;
  const hasComicSteps = capped.some((a) => a.actionType === 'comic_step');

  const entries: BuiltRecordedKeyframeEntry[] = [
    {
      keyframe: {
        label: 'Завдання / Фокус',
        paramLabel: hasComicSteps ? frame.comicScene?.keyframes[0]?.paramLabel || 'Кут' : 'Крок',
        paramValue: hasComicSteps ? initialComicVal : 0,
        unit: hasComicSteps ? frame.comicScene?.keyframes[0]?.unit || '' : `/${capped.length}`,
        bubbleText: promptText,
        emote: 'question',
        durationMs: introDuration,
      },
    },
  ];

  capped.forEach((act, idx) => {
    const statusBadge =
      act.passed === true ? '✓ Успішно' : act.passed === false ? '↻ Інший варіант' : '';
    const skipRawValue =
      act.actionType === 'widget_param' ||
      act.actionType === 'comic_step' ||
      act.actionType === 'touch_step';
    const detail =
      !skipRawValue && act.value !== undefined && String(act.value).trim() ? `: ${act.value}` : '';
    const text = [act.label + detail, statusBadge].filter(Boolean).join(' · ');
    const nextOffset = capped[idx + 1]?.offsetMs;
    const rawDelta =
      typeof nextOffset === 'number' ? Math.max(1500, nextOffset - act.offsetMs) : 1900;
    const stepDuration = compressLongPauses
      ? computeAdaptiveSegmentDurationMs(text, 1800, 2700, typingSpeedMs)
      : Math.max(1600, Math.min(6000, rawDelta));

    const numericComicParam =
      act.actionType === 'comic_step' && Number.isFinite(Number(act.value))
        ? Number(act.value)
        : idx + 1;

    entries.push({
      keyframe: {
        label: `Крок ${idx + 1}`,
        paramLabel: act.actionType === 'comic_step' ? frame.comicScene?.keyframes[0]?.paramLabel || 'Параметр' : 'Дія',
        paramValue: numericComicParam,
        unit: act.actionType === 'comic_step' ? frame.comicScene?.keyframes[0]?.unit || '' : `/${capped.length}`,
        bubbleText: text,
        emote: act.passed === false ? 'sweat' : act.passed === true ? 'joy' : 'idea',
        durationMs: stepDuration,
      },
      recordedAction: act,
    });
  });

  return entries;
}

export interface StandaloneTextDialogueInput {
  title?: string;
  speaker?: string;
  avatar?: string;
  emote?: MicroComicEmote;
  text: string;
  splitBySingleLine?: boolean;
  typingSpeedMs?: number;
}

function splitLongParagraphForBubble(paragraph: string, maxChunkLen = 155): string[] {
  const clean = paragraph.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChunkLen) return [clean];

  const sentences = clean.split(/(?<=[.!?…])\s+/).filter(Boolean);
  const out: string[] = [];
  let buf = '';
  for (const s of sentences) {
    if (!buf) {
      buf = s;
    } else if (buf.length + 1 + s.length <= maxChunkLen) {
      buf = `${buf} ${s}`;
    } else {
      out.push(buf);
      buf = s;
    }
  }
  if (buf) out.push(buf);
  return out.length > 0 ? out : [clean];
}

export function buildStandaloneTextDialogueFrame(input: StandaloneTextDialogueInput): MicroFrame {
  const raw = String(input.text || '').trim();
  const baseBlocks = (
    input.splitBySingleLine ? raw.split(/\r?\n+/) : raw.split(/\r?\n\s*\r?\n+/)
  )
    .map((b) => b.trim())
    .filter(Boolean);

  const chunks = baseBlocks.flatMap((b) => splitLongParagraphForBubble(b)).slice(0, 10);
  const finalChunks = chunks.length > 0 ? chunks : ['Додай текст, щоб озвучити діалог у відео.'];

  const speaker = (input.speaker || '').trim() || 'Сова Софія';
  const avatar = (input.avatar || '').trim() || '🦉';
  const title = (input.title || '').trim() || 'Мурмотливий діалог';
  const baseEmote = input.emote || 'idea';
  const typingSpeed = clampExportTypingSpeedMs(input.typingSpeedMs);

  const keyframes: MicroComicKeyframe[] = finalChunks.map((chunk, idx) => ({
    label: finalChunks.length > 1 ? `Репліка ${idx + 1}/${finalChunks.length}` : 'Діалог',
    paramLabel: 'Репліка',
    paramValue: idx + 1,
    unit: `/${finalChunks.length}`,
    bubbleText: chunk,
    emote: idx === finalChunks.length - 1 && finalChunks.length > 1 ? 'joy' : baseEmote,
    durationMs: computeAdaptiveSegmentDurationMs(chunk, 1900, 6200, typingSpeed),
  }));

  return {
    id: `standalone_dialogue_${Date.now()}`,
    kind: 'express_concept',
    origin: 'interdisciplinary_seed',
    gradeId: 'grade_5',
    gradeLabel: 'Власний текст',
    subjectId: 'dialogue_text',
    subjectTitle: speaker,
    chapterId: 'custom_dialogue',
    chapterIndex: 0,
    chapterTitle: 'Текстовий ролик',
    estimatedSec: Math.max(8, Math.round(finalChunks.length * 4)),
    headline: title,
    associativeHook: finalChunks[0],
    bodyText: finalChunks.slice(1).join(' ') || finalChunks[0],
    comicScene: {
      sceneType: 'dialogue_sequence',
      speaker,
      avatar,
      defaultEmote: baseEmote,
      keyframes,
    },
    interaction: {
      kind: 'self_recall',
      prompt: title,
      revealText: finalChunks.join(' '),
      actionLabel: 'Прочитано',
    },
  };
}

export function buildMicroCardExportTimeline(
  rawFrame: MicroFrame,
  recordedActions?: MicroRecordedAction[],
  options?: BuildTimelineOptions
): MicroCardExportTimeline {
  const frame = sanitizeMicroFrameDisplayLabels(rawFrame);
  const outroDurationMs = 1300;
  const compressLongPauses = options?.compressLongPauses ?? true;
  const typingSpeedMs = clampExportTypingSpeedMs(options?.typingSpeedMs);
  const speedRatio = typingSpeedMs / DEFAULT_EXPORT_TYPING_SPEED_MS;
  const actions = Array.isArray(recordedActions) ? recordedActions : [];

  const presentationMode: 'authentic' | 'comic_dialogue' =
    options?.presentationMode === 'comic_dialogue'
      ? 'comic_dialogue'
      : options?.presentationMode === 'authentic'
      ? 'authentic'
      : frame.comicScene
      ? 'comic_dialogue'
      : 'authentic';

  let entries: BuiltRecordedKeyframeEntry[];
  let hasExplicitKeyframeTiming = false;

  if (actions.length > 0) {
    entries = buildRecordedActionKeyframes(frame, actions, compressLongPauses, typingSpeedMs);
    hasExplicitKeyframeTiming = true;
  } else if (frame.comicScene && frame.comicScene.keyframes.length > 0) {
    entries = frame.comicScene.keyframes.map((kf) => ({
      keyframe:
        speedRatio === 1
          ? kf
          : {
              ...kf,
              durationMs: Math.round(
                (kf.durationMs || computeAdaptiveSegmentDurationMs(kf.bubbleText || '')) *
                  speedRatio
              ),
            },
    }));
    hasExplicitKeyframeTiming = true;
  } else if (frame.interaction.kind === 'vocabulary_card') {
    const v = frame.interaction.vocabulary;
    const step1Text = v.transcriptionOrStress ? `${v.word} (${v.transcriptionOrStress})` : v.word;
    const step2Text = v.usageExample ? `${v.meaning} — «${v.usageExample}»` : v.meaning;
    entries = [
      {
        keyframe: {
          label: 'Слово / Вираз',
          paramLabel: v.langCode.toUpperCase(),
          paramValue: 1,
          unit: '/2',
          bubbleText: step1Text,
          emote: 'idea',
          durationMs: computeAdaptiveSegmentDurationMs(step1Text, 2100, 4400, typingSpeedMs),
        },
      },
      {
        keyframe: {
          label: 'Значення та приклад',
          paramLabel: 'Словник',
          paramValue: 2,
          unit: '/2',
          bubbleText: step2Text,
          emote: 'joy',
          durationMs: computeAdaptiveSegmentDurationMs(step2Text, 2300, 5600, typingSpeedMs),
        },
      },
    ];
  } else {
    const hookText = frame.associativeHook || frame.headline;
    const ruleText =
      frame.interaction.kind === 'self_recall' && frame.origin === 'fsrs_due'
        ? frame.interaction.revealText || frame.headline
        : frame.interaction.kind === 'quick_check'
        ? `${frame.interaction.question} ${
            frame.interaction.options[frame.interaction.correctIndex]
              ? `→ ${frame.interaction.options[frame.interaction.correctIndex]}. `
              : ''
          }${frame.interaction.explanation || ''}`.trim()
        : frame.bodyText || frame.associativeHook;

    entries = [
      {
        keyframe: {
          label: 'Образ і завдання',
          paramLabel: frame.subjectTitle,
          paramValue: 1,
          unit: '',
          bubbleText: hookText,
          emote: 'idea',
          durationMs: computeAdaptiveSegmentDurationMs(hookText, 2200, 6200, typingSpeedMs),
        },
      },
      {
        keyframe: {
          label: 'Перевірка і висновок',
          paramLabel: frame.chapterTitle,
          paramValue: 2,
          unit: '',
          bubbleText: ruleText,
          emote: 'joy',
          durationMs: computeAdaptiveSegmentDurationMs(ruleText, 2400, 6200, typingSpeedMs),
        },
      },
    ];
  }

  const segments: TimelineSegment[] = [];
  let cursorMs = 0;
  entries.forEach((entry, idx) => {
    const kf = entry.keyframe;
    const baseDur =
      typeof kf.durationMs === 'number' && kf.durationMs > 0
        ? kf.durationMs
        : computeAdaptiveSegmentDurationMs(kf.bubbleText || '', 2100, 6400, typingSpeedMs);
    const minClamp = speedRatio < 1 ? 1100 : 1500;
    const maxClamp = speedRatio > 1 ? 10500 : 8000;
    const dur = hasExplicitKeyframeTiming
      ? Math.max(minClamp, Math.min(maxClamp, baseDur))
      : Math.max(minClamp, Math.min(maxClamp, baseDur));
    const prevVal = idx > 0 ? entries[idx - 1].keyframe.paramValue : kf.paramValue;
    segments.push({
      index: idx,
      startMs: cursorMs,
      endMs: cursorMs + dur,
      keyframe: kf,
      prevParamValue: prevVal,
      recordedAction: entry.recordedAction,
    });
    cursorMs += dur;
  });

  const outroStartMs = cursorMs;
  const totalDurationMs = outroStartMs + outroDurationMs;

  return {
    frame,
    segments,
    outroStartMs,
    totalDurationMs,
    recordedActionCount: actions.length,
    presentationMode,
    typingSpeedMs,
  };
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
  const paramEase = easeOutCubic(Math.min(1, segElapsed / Math.min(720, Math.max(380, segDuration * 0.65))));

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
  const localTimeMs = Math.max(0, Math.min(activeSlot.timeline.totalDurationMs, clamped - activeSlot.startMs));
  return {
    slot: activeSlot,
    localTimeMs,
    state: evaluateExportTimelineAt(activeSlot.timeline, localTimeMs),
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = stripInlineMarkup(String(text || ''))
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = words[i];
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ') !== lines.join(' ')) {
    const last = lines[maxLines - 1];
    if (!last.endsWith('…')) {
      lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, -1)}…` : `${last}…`;
    }
  }
  return lines;
}

function resolveCanvasIllustrationKind(
  frame: MicroFrame
): 'bird_cafe' | 'fraction_pie' | 'olga_scroll' | 'leaf_sun' | 'ski_pressure' | null {
  if (frame.illustrationKind) return frame.illustrationKind;
  if (frame.id.includes('cafe_ptah')) return 'bird_cafe';
  if (frame.id.includes('math_fractions')) return 'fraction_pie';
  if (frame.id.includes('physics_pressure')) return 'ski_pressure';
  if (frame.id.includes('bio_chlorophyll')) return 'leaf_sun';
  if (frame.id.includes('olga')) return 'olga_scroll';
  return null;
}

function parseInlineWidgetMarkup(markup?: string): {
  type: string;
  params: Record<string, string>;
} | null {
  if (!markup) return null;
  const m = markup.match(/\{\{\s*([a-z0-9_]+)\s*(?::([^}]+))?\}\}/i);
  if (!m) return null;
  const type = m[1].toLowerCase();
  const params: Record<string, string> = {};
  const raw = (m[2] || '').trim();
  if (raw) {
    raw.split(/[;|,]/).forEach((part) => {
      const eq = part.indexOf('=');
      if (eq > 0) {
        const k = part.slice(0, eq).trim().toLowerCase();
        const v = part.slice(eq + 1).trim();
        if (k) params[k] = v;
      }
    });
  }
  return { type, params };
}

function extractBaseWidgetNumericParams(frame: MicroFrame): Record<string, number> {
  const out: Record<string, number> = {};
  const parsed = parseInlineWidgetMarkup(frame.inlineWidgetMarkup);
  if (parsed) {
    for (const [k, rawVal] of Object.entries(parsed.params)) {
      const num = Number(rawVal);
      if (Number.isFinite(num)) out[k] = num;
    }
    if (parsed.type === 'perspective_guide') {
      out.horizon = Number.isFinite(Number(parsed.params.horizon ?? parsed.params.h))
        ? Number(parsed.params.horizon ?? parsed.params.h)
        : 40;
      out.vanishing = Number.isFinite(
        Number(parsed.params.vanishing ?? parsed.params.f ?? parsed.params.v)
      )
        ? Number(parsed.params.vanishing ?? parsed.params.f ?? parsed.params.v)
        : 50;
    } else if (parsed.type === 'angle') {
      out.deg = Number.isFinite(Number(parsed.params.deg ?? parsed.params.angle ?? parsed.params.a))
        ? Number(parsed.params.deg ?? parsed.params.angle ?? parsed.params.a)
        : 60;
    } else if (parsed.type === 'fraction') {
      out.den = Number.isFinite(Number(parsed.params.den ?? parsed.params.d))
        ? Number(parsed.params.den ?? parsed.params.d)
        : 4;
      out.num = Number.isFinite(Number(parsed.params.num ?? parsed.params.n))
        ? Number(parsed.params.num ?? parsed.params.n)
        : 3;
    } else if (parsed.type === 'scale_gauge') {
      out.value = Number.isFinite(Number(parsed.params.value ?? parsed.params.val))
        ? Number(parsed.params.value ?? parsed.params.val)
        : 20;
    } else if (parsed.type === 'binary_bits') {
      out.value = parsed.params.bits
        ? parseInt(parsed.params.bits, 2) || 0
        : Number.isFinite(Number(parsed.params.value ?? parsed.params.val ?? parsed.params.n))
        ? Number(parsed.params.value ?? parsed.params.val ?? parsed.params.n)
        : 10;
    } else if (parsed.type === 'music_rhythm') {
      out.bpm = Number.isFinite(Number(parsed.params.bpm ?? parsed.params.tempo))
        ? Number(parsed.params.bpm ?? parsed.params.tempo)
        : 96;
    }
  }
  if (frame.interaction.kind === 'touch_micro') {
    if (frame.interaction.fractionData) {
      out.shaded = frame.interaction.fractionData.initialNum ?? 0;
    }
    if (frame.interaction.axisData) {
      out.axisValue = frame.interaction.axisData.start ?? frame.interaction.axisData.min;
    }
  }
  return out;
}

function drawTouchRipple(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  progress: number,
  theme: CanvasThemePalette
) {
  const p = Math.max(0, Math.min(1, progress));
  if (p > 0.85) return;
  const radius = 10 + p * 26;
  ctx.save();
  ctx.globalAlpha = Math.max(0.1, 0.85 * (1 - p / 0.85));
  ctx.beginPath();
  ctx.arc(rx, ry, radius, 0, Math.PI * 2);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(rx, ry, 7, 0, Math.PI * 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  ctx.restore();
}

function drawComicVisualStage(
  ctx: CanvasRenderingContext2D,
  frame: MicroFrame,
  state: EvaluatedTimelineState,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette,
  hasRecordedActions = false
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.border;
  ctx.stroke();
  ctx.clip();

  const sceneType = frame.comicScene?.sceneType;
  const resolvedIllust = resolveCanvasIllustrationKind(frame);
  const inlineWidget = parseInlineWidgetMarkup(frame.inlineWidgetMarkup);
  let rippleTarget: { rx: number; ry: number } | null = null;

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
    rippleTarget = { rx: x2, ry: y2 };
  } else if (sceneType === 'pendulum_motion') {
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
    rippleTarget = { rx: bobX, ry: bobY };
  } else if (
    resolvedIllust === 'fraction_pie' ||
    inlineWidget?.type === 'fraction' ||
    (frame.interaction.kind === 'touch_micro' && frame.interaction.mode === 'svg_fraction_tap' && frame.interaction.fractionData)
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
      rippleTarget = { rx: barX + (Math.max(0, activeSlices - 0.5)) * cellW, ry: barY + barH / 2 };
    } else {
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

      // Fraction notation & labels matching SVG card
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
      rippleTarget = { rx: cx + r * 0.45, ry: cy - r * 0.25 };
    }
  } else if (resolvedIllust === 'bird_cafe') {
    // Awning & cafe wall on left
    const cafeX = x + 18;
    const cafeY = y + h * 0.22;
    const cafeW = Math.min(w * 0.44, 200);
    const cafeH = h * 0.62;

    ctx.beginPath();
    ctx.moveTo(cafeX, cafeY);
    ctx.lineTo(cafeX + cafeW, cafeY);
    ctx.lineTo(cafeX + cafeW - 10, cafeY + 28);
    ctx.lineTo(cafeX + 10, cafeY + 28);
    ctx.closePath();
    ctx.fillStyle = theme.hlBg;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    drawRoundedRect(ctx, cafeX + 12, cafeY + 28, cafeW - 24, cafeH - 28, 8);
    ctx.fillStyle = theme.surfaceAlt;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.font = `800 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.text;
    ctx.fillText('КАФЕ', cafeX + cafeW * 0.36, cafeY + 20);

    // Stylized bird
    const birdX = cafeX + cafeW * 0.68;
    const birdY = cafeY + cafeH * 0.44;
    ctx.beginPath();
    ctx.ellipse(birdX, birdY, 20, 14, 0, 0, Math.PI * 2);
    ctx.fillStyle = theme.hlBg;
    ctx.fill();
    ctx.strokeStyle = theme.okBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(birdX + 14, birdY - 12, 9, 0, Math.PI * 2);
    ctx.fillStyle = theme.surface;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(birdX + 23, birdY - 13);
    ctx.lineTo(birdX + 32, birdY - 10);
    ctx.lineTo(birdX + 23, birdY - 7);
    ctx.closePath();
    ctx.fillStyle = theme.accent;
    ctx.fill();

    // Right mnemonic signboard
    const signX = cafeX + cafeW + 14;
    const signW = Math.max(90, x + w - signX - 18);
    drawRoundedRect(ctx, signX, cafeY - 6, signW, cafeH + 10, 10);
    ctx.fillStyle = theme.surfaceAlt;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.font = `800 14px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText('Префікс «С-»', signX + 12, cafeY + 22);
    ctx.font = `700 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.text;
    ctx.fillText('Сизий ПТаХ', signX + 12, cafeY + 46);
    ctx.font = `800 15px ${theme.fontFamily}`;
    ctx.fillStyle = theme.okBorder;
    ctx.fillText('К · П · Т · Ф · Х', signX + 12, cafeY + 72);
    ctx.font = `600 11px ${theme.fontFamily}`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText('усі інші — префікс З-', signX + 12, cafeY + 94);
  } else if (resolvedIllust === 'olga_scroll') {
    const gap = 14;
    const cardW = (w - 44 - gap) / 2;
    const cardY = y + h * 0.2;
    const cardH = h * 0.6;

    drawRoundedRect(ctx, x + 22, cardY, cardW, cardH, 12);
    ctx.fillStyle = theme.hlBg;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `800 15px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText('УРОКИ', x + 36, cardY + cardH * 0.42);
    ctx.font = `600 12px ${theme.fontFamily}`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText('точна міра данини', x + 36, cardY + cardH * 0.64);

    // Wax seal accent
    ctx.beginPath();
    ctx.arc(x + 22 + cardW - 18, cardY + 20, 8, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent;
    ctx.fill();

    const rightX = x + 22 + cardW + gap;
    drawRoundedRect(ctx, rightX, cardY, cardW, cardH, 12);
    ctx.fillStyle = theme.surfaceAlt;
    ctx.fill();
    ctx.strokeStyle = theme.okBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `800 15px ${theme.fontFamily}`;
    ctx.fillStyle = theme.okBorder;
    ctx.fillText('ПОГОСТИ', rightX + 14, cardY + cardH * 0.42);
    ctx.font = `600 12px ${theme.fontFamily}`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText('пункти збору і торгу', rightX + 14, cardY + cardH * 0.64);
  } else if (resolvedIllust === 'leaf_sun') {
    const sunX = x + w * 0.18;
    const sunY = y + h * 0.34;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
    ctx.fillStyle = theme.hlBg;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.font = `800 12px ${theme.fontFamily}`;
    ctx.fillStyle = theme.text;
    ctx.fillText('Сонце', sunX - 18, sunY + 4);

    // Sun ray dashed line
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sunX + 26, sunY + 6);
    ctx.lineTo(x + w * 0.36, y + h * 0.46);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    // Leaf shape
    const lx = x + w * 0.38;
    const ly = y + h * 0.52;
    const lw = w * 0.28;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.bezierCurveTo(lx + lw * 0.25, ly - 44, lx + lw * 0.85, ly - 44, lx + lw, ly);
    ctx.bezierCurveTo(lx + lw * 0.85, ly + 44, lx + lw * 0.25, ly + 44, lx, ly);
    ctx.closePath();
    ctx.fillStyle = theme.surfaceAlt;
    ctx.fill();
    ctx.strokeStyle = theme.okBorder;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = `800 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText('Листок', lx + lw * 0.24, ly + 4);

    // Output badge
    const outX = x + w * 0.72;
    const outW = w * 0.24;
    drawRoundedRect(ctx, outX, y + h * 0.28, outW, 38, 8);
    ctx.fillStyle = theme.hlBg;
    ctx.fill();
    ctx.strokeStyle = theme.okBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `800 12px ${theme.fontFamily}`;
    ctx.fillStyle = theme.okBorder;
    ctx.fillText('O₂ + цукор', outX + 10, y + h * 0.28 + 23);

    ctx.font = `700 12px ${theme.fontFamily}`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText('H₂O + CO₂ → Енергія', x + 20, y + h * 0.84);
  } else if (resolvedIllust === 'ski_pressure') {
    const midX = x + w * 0.5;
    const snowY = y + h * 0.62;

    // Left: high pressure (narrow support sinks)
    ctx.fillStyle = theme.surfaceAlt;
    ctx.fillRect(x + 20, snowY, w * 0.4 - 20, 28);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(x + w * 0.2 - 10, snowY - 38, 20, 48);
    ctx.font = `800 12px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText('Мала S → тиск ↑', x + 22, snowY + 48);

    // Right: low pressure (wide ski glides)
    ctx.fillStyle = theme.surfaceAlt;
    ctx.fillRect(midX + 16, snowY + 4, w * 0.44 - 16, 24);
    ctx.fillStyle = theme.okBorder;
    ctx.fillRect(midX + w * 0.22 - 8, snowY - 40, 16, 40);
    ctx.fillStyle = theme.primaryDark;
    drawRoundedRect(ctx, midX + 22, snowY - 2, w * 0.38, 8, 4);
    ctx.fill();
    ctx.font = `800 12px ${theme.fontFamily}`;
    ctx.fillStyle = theme.okBorder;
    ctx.fillText('Широка S → тиск ↓', midX + 20, snowY + 48);
  } else if (inlineWidget?.type === 'perspective_guide') {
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

    // Horizon line
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(x + 14, hy);
    ctx.lineTo(x + w - 14, hy);
    ctx.strokeStyle = theme.primaryDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Perspective floor cone + corner rays converging on vanishing point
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

    // Vanishing point dot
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
    rippleTarget = { rx: vx, ry: hy };
  } else if (inlineWidget?.type === 'angle') {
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
    rippleTarget = { rx: x2, ry: y2 };
  } else if (inlineWidget?.type === 'scale_gauge') {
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
    rippleTarget = { rx: barX + fillW, ry: barY + 12 };
  } else if (inlineWidget?.type === 'binary_bits') {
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
    rippleTarget = { rx: startX + cellW * 4, ry: cellY + 17 };
  } else if (inlineWidget?.type === 'color_wheel' || inlineWidget?.type === 'color_mix') {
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
    rippleTarget = { rx: cx + r * 0.6, ry: cy };
  } else if (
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
    rippleTarget = { rx: mx, ry: lineY };
  } else if (frame.interaction.kind === 'quick_check') {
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
  } else if (frame.interaction.kind === 'touch_micro') {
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
        rippleTarget = { rx: x + w * 0.45, ry: y + h * 0.52 };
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
        tm.tokenMarkingData.tokens
          .map((t) => t.text)
          .join(' · ')
          .slice(0, 40),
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
  } else if (frame.interaction.kind === 'micro_cloze_input') {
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
    if (filled) {
      rippleTarget = { rx: x + w * 0.5, ry: y + 64 };
    }
  } else if (frame.interaction.kind === 'vocabulary_card') {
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
  } else if (sceneType === 'dialogue_sequence') {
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

    // Step progress pills
    const barGap = 6;
    const barAreaW = w - 40;
    const pillW = Math.max(14, (barAreaW - barGap * (totalSteps - 1)) / totalSteps);
    for (let i = 0; i < totalSteps; i++) {
      const px = x + 20 + i * (pillW + barGap);
      drawRoundedRect(ctx, px, y + 44, pillW, 7, 3.5);
      ctx.fillStyle = i < activeIdx ? theme.okBorder : i === activeIdx ? theme.accent : theme.border;
      ctx.fill();
    }

    // Animated murmur soundwave bars synced with typing speech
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
  } else {
    // Clean didactic visual badge + key steps/formula/quiz options (no duplicate bubble text)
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
  }

  // Recorded user gesture / touch ripple indicator during active canvas/widget steps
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

export interface DrawSceneFrameOptions {
  staticSnapshot?: boolean;
}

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

  // Background fill
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  const outerPad = isPortrait ? 24 : 20;
  const cardX = outerPad;
  const cardY = outerPad;
  const cardW = width - outerPad * 2;
  const cardH = height - outerPad * 2;

  // Main surface card
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  const innerPad = isPortrait ? 26 : 22;
  const contentX = cardX + innerPad;
  const contentW = cardW - innerPad * 2;

  // Single top progress track
  const trackY = cardY + 20;
  drawRoundedRect(ctx, contentX, trackY, contentW, 8, 4);
  ctx.fillStyle = theme.surfaceAlt;
  ctx.fill();
  drawRoundedRect(ctx, contentX, trackY, Math.max(12, contentW * state.progress), 8, 4);
  ctx.fillStyle = theme.accent;
  ctx.fill();

  // Header metadata row (guaranteed clean Ukrainian labels)
  const metaY = trackY + 34;
  ctx.font = `700 ${isPortrait ? 15 : 14}px ${theme.fontFamily}`;
  ctx.fillStyle = theme.textMuted;
  const metaPrefix = batchBadge ? `[${batchBadge}] ` : '';
  const metaText = `${metaPrefix}${frame.gradeLabel} · ${frame.subjectTitle} · ${frame.chapterTitle}`;
  const metaLines = wrapTextLines(ctx, metaText, contentW - 8, 1);
  ctx.fillText(metaLines[0] || frame.subjectTitle, contentX, metaY);

  // Headline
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

  // Bottom Endplate / Lesson CTA Banner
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

function getCumulativeRecordedActions(
  timeline: MicroCardExportTimeline,
  activeSegmentIndex: number
): MicroRecordedAction[] {
  const out: MicroRecordedAction[] = [];
  for (const seg of timeline.segments) {
    if (seg.index <= activeSegmentIndex && seg.recordedAction) {
      out.push(seg.recordedAction);
    }
  }
  return out;
}

function formatCleanFormula(raw: string): string {
  return raw
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\%/g, '%')
    .replace(/\\/g, '')
    .trim();
}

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
    const cafeX = x + 14;
    const cafeY = y + Math.max(18, h * 0.16);
    const cafeW = Math.min(w * 0.42, 180);
    const cafeH = h - (cafeY - y) - 12;

    ctx.beginPath();
    ctx.moveTo(cafeX, cafeY);
    ctx.lineTo(cafeX + cafeW, cafeY);
    ctx.lineTo(cafeX + cafeW - 8, cafeY + 22);
    ctx.lineTo(cafeX + 8, cafeY + 22);
    ctx.closePath();
    ctx.fillStyle = theme.hlBg;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    drawRoundedRect(ctx, cafeX + 10, cafeY + 22, cafeW - 20, Math.max(28, cafeH - 22), 7);
    ctx.fillStyle = theme.surface;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.font = `800 12px ${theme.fontFamily}`;
    ctx.fillStyle = theme.text;
    ctx.fillText('КАФЕ', cafeX + cafeW * 0.34, cafeY + 16);

    const birdX = cafeX + cafeW * 0.65;
    const birdY = cafeY + 22 + Math.max(18, (cafeH - 22) * 0.48);
    ctx.beginPath();
    ctx.ellipse(birdX, birdY, 16, 11, 0, 0, Math.PI * 2);
    ctx.fillStyle = theme.hlBg;
    ctx.fill();
    ctx.strokeStyle = theme.okBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(birdX + 12, birdY - 9, 7, 0, Math.PI * 2);
    ctx.fillStyle = theme.surface;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(birdX + 19, birdY - 10);
    ctx.lineTo(birdX + 26, birdY - 7);
    ctx.lineTo(birdX + 19, birdY - 4);
    ctx.closePath();
    ctx.fillStyle = theme.accent;
    ctx.fill();

    const signX = cafeX + cafeW + 12;
    const signW = Math.max(90, x + w - signX - 14);
    drawRoundedRect(ctx, signX, y + 10, signW, h - 20, 10);
    ctx.fillStyle = theme.surface;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.font = `800 13px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText('Префікс «С-»', signX + 12, y + 32);
    ctx.font = `700 12px ${theme.fontFamily}`;
    ctx.fillStyle = theme.text;
    ctx.fillText('Сизий ПТаХ', signX + 12, y + 52);
    ctx.font = `800 14px ${theme.fontFamily}`;
    ctx.fillStyle = theme.okBorder;
    ctx.fillText('К · П · Т · Ф · Х', signX + 12, y + 74);
    ctx.font = `600 11px ${theme.fontFamily}`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText('усі інші — префікс З-', signX + 12, Math.min(y + h - 14, y + 94));
  } else if (resolvedIllust === 'fraction_pie') {
    const fData =
      frame.interaction.kind === 'touch_micro' ? frame.interaction.fractionData : undefined;
    const den = Math.max(2, Math.min(12, fData?.den ?? 4));
    const targetNum = Math.max(1, Math.min(den, fData?.targetNum ?? 3));
    const cx = x + w * 0.34;
    const cy = y + h * 0.54;
    const r = Math.min(w * 0.22, h * 0.36);
    for (let i = 0; i < den; i++) {
      const a0 = -Math.PI / 2 + (i * Math.PI * 2) / den;
      const a1 = -Math.PI / 2 + ((i + 1) * Math.PI * 2) / den;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = i < targetNum ? theme.accent : theme.hlBg;
      ctx.fill();
      ctx.strokeStyle = theme.text;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    const fx = x + w * 0.68;
    ctx.font = `800 22px ${theme.fontFamily}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(String(targetNum), fx, cy - 8);
    ctx.beginPath();
    ctx.moveTo(fx - 8, cy);
    ctx.lineTo(fx + 22, cy);
    ctx.strokeStyle = theme.text;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = theme.text;
    ctx.fillText(String(den), fx, cy + 24);
  } else if (resolvedIllust === 'olga_scroll' || resolvedIllust === 'leaf_sun' || resolvedIllust === 'ski_pressure' || inlineWidget) {
    // Reuse existing rich vector stage drawer cleanly without interactive text fallback
    drawComicVisualStage(ctx, frame, state, x, y, w, h, theme, hasRecordedActions);
  }
  ctx.restore();
}

function drawAuthenticMicroCardScene(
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

    // Hook & formula in left column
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

  // Stacked vertical card layout (9:16 and 1:1) and landscape vocabulary cards
  let curY = y;

  if (!isVocabCard) {
    if (hasTopVisual) {
      const visH = isPortrait ? 128 : 96;
      drawVisualIllustrationStageOnly(ctx, frame, state, x, curY, w, visH, theme, timeline.recordedActionCount > 0);
      curY += visH + 12;
    }

    // Real associative hook from the card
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

    // Subtle divider matching real card border-t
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

function drawAuthenticInteractionPanel(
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
  let rippleTarget: { rx: number; ry: number } | null = null;
  let rippleProgress = state.segmentProgress;

  if (inter.kind === 'quick_check') {
    const qFont = isPortrait ? 15 : 13.5;
    ctx.font = `800 ${qFont}px ${theme.fontFamily}`;
    ctx.fillStyle = theme.primaryDark;
    const qLines = wrapTextLines(ctx, inter.question || frame.headline, w - 4, 2);
    qLines.forEach((line, idx) => {
      ctx.fillText(line, x + 2, y + qFont + idx * (qFont + 4));
    });
    let optY = y + qLines.length * (qFont + 4) + 10;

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
    const optH = Math.max(28, Math.min(44, Math.floor((availForOpts - optGap * Math.max(0, opts.length - 1)) / Math.max(1, opts.length))));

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
  } else if (inter.kind === 'self_recall') {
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
  } else if (inter.kind === 'touch_micro') {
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
  } else if (inter.kind === 'micro_cloze_input') {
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
    // micro_sandbox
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

  // Recorded FSRS rating badge if replaying an FSRS action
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

  // Subtle fade transition between cards (~160ms edge blend)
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

function drawSpeechAndAvatarArea(
  ctx: CanvasRenderingContext2D,
  frame: MicroFrame,
  state: EvaluatedTimelineState,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: CanvasThemePalette,
  fontPx: number
) {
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

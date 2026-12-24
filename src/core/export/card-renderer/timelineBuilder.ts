import {
  MicroComicKeyframe,
  MicroFrame,
  MicroRecordedAction,
} from '../../contracts/microFeed.contract';
import { sanitizeMicroFrameDisplayLabels } from '../../pedagogy/microFeedDisplayLabels';
import type {
  BuildTimelineOptions,
  MicroCardExportTimeline,
  StandaloneTextDialogueInput,
  TimelineSegment,
} from './types';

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

  if (actions.length > 0) {
    entries = buildRecordedActionKeyframes(frame, actions, compressLongPauses, typingSpeedMs);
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
    const dur = Math.max(minClamp, Math.min(maxClamp, baseDur));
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

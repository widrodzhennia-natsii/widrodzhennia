import {
  MicroComicEmote,
  MicroComicKeyframe,
  MicroFrame,
  MicroRecordedAction,
} from '../../contracts/microFeed.contract';

export type ExportAspectRatio = '9:16' | '1:1' | '16:9';

export interface ExportCanvasDimensions {
  width: number;
  height: number;
  aspectRatio: ExportAspectRatio;
  label: string;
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

export type MicroExportPresentationMode = 'auto' | 'authentic' | 'comic_dialogue';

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

export interface StandaloneTextDialogueInput {
  title?: string;
  speaker?: string;
  avatar?: string;
  emote?: MicroComicEmote;
  text: string;
  splitBySingleLine?: boolean;
  typingSpeedMs?: number;
}

export interface DrawSceneFrameOptions {
  staticSnapshot?: boolean;
}

import {
  MicroExportResolutionScale,
  MicroFrame,
  MicroRecordedAction,
} from '../contracts/microFeed.contract';
import { advancedFormantSynth } from '../audio/formant-synth';
import {
  buildBatchMicroCardTimeline,
  buildMicroCardExportTimeline,
  clampExportTypingSpeedMs,
  computeExportMurmurCadenceMs,
  drawBatchMicroCardSceneFrame,
  drawMicroCardSceneFrame,
  drawMicroCardStaticSnapshot,
  evaluateBatchTimelineAt,
  evaluateExportTimelineAt,
  ExportAspectRatio,
  ExportCanvasDimensions,
  extractThemeSeedColors,
  MicroBatchExportTimeline,
  MicroExportPresentationMode,
  resolveActiveCanvasTheme,
  resolveExportDimensions,
} from './microCardCanvasRenderer';
import { encodeCanvasFramesToGif, GifFrameInput } from './offlineGifEncoder';

export type MicroCardExportFormat = 'video' | 'gif' | 'image';
export type BatchExportMode = 'single_combined_video' | 'separate_per_card';

export interface MicroCardExportOptions {
  frame: MicroFrame;
  format: MicroCardExportFormat;
  aspectRatio: ExportAspectRatio;
  resolutionScale?: MicroExportResolutionScale;
  recordedActions?: MicroRecordedAction[];
  compressLongPauses?: boolean;
  presentationMode?: MicroExportPresentationMode;
  typingSpeedMs?: number;
  includeAudio: boolean;
  onProgress?: (pct: number, statusLabel: string) => void;
  signal?: AbortSignal;
}

export interface BatchMicroCardExportOptions {
  items: Array<{ frame: MicroFrame; recordedActions?: MicroRecordedAction[] }>;
  mode: BatchExportMode;
  format: MicroCardExportFormat;
  aspectRatio: ExportAspectRatio;
  resolutionScale?: MicroExportResolutionScale;
  compressLongPauses?: boolean;
  presentationMode?: MicroExportPresentationMode;
  typingSpeedMs?: number;
  includeAudio: boolean;
  onProgress?: (pct: number, statusLabel: string) => void;
  signal?: AbortSignal;
}

export interface MicroCardExportResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  format: MicroCardExportFormat;
  durationMs: number;
  width: number;
  height: number;
}

function pickSupportedVideoMimeType(): { mimeType: string; ext: 'mp4' | 'webm' } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const item of candidates) {
    if (typeof MediaRecorder.isTypeSupported !== 'function' || MediaRecorder.isTypeSupported(item.mimeType)) {
      return item;
    }
  }
  return null;
}

export function isVideoRecordingSupported(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function' &&
    pickSupportedVideoMimeType() !== null
  );
}

function buildExportFilename(frame: MicroFrame, aspectRatio: ExportAspectRatio, ext: string): string {
  const ratioSlug = aspectRatio.replace(':', 'x');
  const rawSlug = `${frame.subjectTitle}_${frame.headline}`
    .toLowerCase()
    .replace(/[^a-z0-9а-яіїєґ]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  return `mikrokartka_${rawSlug || 'urok'}_${ratioSlug}.${ext}`;
}

function buildBatchExportFilename(count: number, aspectRatio: ExportAspectRatio, ext: string): string {
  const ratioSlug = aspectRatio.replace(':', 'x');
  return `mikrostrichka_seriya_${count}kartok_${ratioSlug}.${ext}`;
}

export async function exportMicroCardMedia(
  options: MicroCardExportOptions
): Promise<MicroCardExportResult> {
  const {
    frame,
    format,
    aspectRatio,
    resolutionScale = 'standard',
    recordedActions,
    compressLongPauses = true,
    presentationMode = 'auto',
    typingSpeedMs,
    includeAudio,
    onProgress,
    signal,
  } = options;
  if (typeof document === 'undefined') {
    throw new Error('Експорт полотна доступний лише в середовищі браузера.');
  }

  const resolvedSpeedMs = clampExportTypingSpeedMs(typingSpeedMs);
  const dims = resolveExportDimensions(aspectRatio, resolutionScale);
  const theme = resolveActiveCanvasTheme();
  const timeline = buildMicroCardExportTimeline(frame, recordedActions, {
    compressLongPauses,
    presentationMode,
    typingSpeedMs: resolvedSpeedMs,
  });

  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Не вдалося ініціалізувати 2D-контекст полотна.');
  }

  if (format === 'image') {
    return exportTimelineAsPngImage(
      canvas,
      ctx,
      () => drawMicroCardStaticSnapshot(ctx, timeline, dims, theme),
      buildExportFilename(timeline.frame, dims.aspectRatio, 'png'),
      dims,
      onProgress,
      signal
    );
  }

  if (format === 'gif') {
    return exportTimelineAsOfflineGif(
      canvas,
      ctx,
      timeline.totalDurationMs,
      (tMs) => drawMicroCardSceneFrame(ctx, timeline, tMs, dims, theme),
      buildExportFilename(timeline.frame, dims.aspectRatio, 'gif'),
      dims,
      theme,
      onProgress,
      signal
    );
  }

  return exportTimelineAsVideoWithAudio(
    canvas,
    ctx,
    timeline.totalDurationMs,
    (tMs) => drawMicroCardSceneFrame(ctx, timeline, tMs, dims, theme),
    (tMs) => {
      const st = evaluateExportTimelineAt(timeline, tMs);
      return {
        state: st,
        speaker: timeline.frame.comicScene?.speaker || timeline.frame.subjectTitle,
      };
    },
    (ext) => buildExportFilename(timeline.frame, dims.aspectRatio, ext),
    dims,
    includeAudio,
    resolvedSpeedMs,
    onProgress,
    signal
  );
}

export async function exportBatchMicroCardsMedia(
  options: BatchMicroCardExportOptions
): Promise<MicroCardExportResult[]> {
  const {
    items,
    mode,
    format,
    aspectRatio,
    resolutionScale = 'standard',
    compressLongPauses = true,
    presentationMode = 'auto',
    typingSpeedMs,
    includeAudio,
    onProgress,
    signal,
  } = options;
  const resolvedSpeedMs = clampExportTypingSpeedMs(typingSpeedMs);

  if (typeof document === 'undefined') {
    throw new Error('Експорт полотна доступний лише в середовищі браузера.');
  }
  if (items.length === 0) {
    throw new Error('Немає карток для пакетного експорту.');
  }

  if (mode === 'separate_per_card') {
    const results: MicroCardExportResult[] = [];
    for (let i = 0; i < items.length; i++) {
      if (signal?.aborted) {
        throw new DOMException('Експорт скасовано', 'AbortError');
      }
      const item = items[i];
      const res = await exportMicroCardMedia({
        frame: item.frame,
        recordedActions: item.recordedActions,
        format,
        aspectRatio,
        resolutionScale,
        compressLongPauses,
        presentationMode,
        typingSpeedMs: resolvedSpeedMs,
        includeAudio,
        signal,
        onProgress: (subPct, subLabel) => {
          const overall = Math.round(((i + subPct / 100) / items.length) * 100);
          onProgress?.(overall, `Картка ${i + 1}/${items.length}: ${subLabel}`);
        },
      });
      results.push(res);
    }
    onProgress?.(100, `Збережено окремі файли (${results.length} шт.)!`);
    return results;
  }

  // single_combined_video
  const dims = resolveExportDimensions(aspectRatio, resolutionScale);
  const theme = resolveActiveCanvasTheme();
  const batchTimeline: MicroBatchExportTimeline = buildBatchMicroCardTimeline(items, {
    compressLongPauses,
    presentationMode,
    typingSpeedMs: resolvedSpeedMs,
  });

  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Не вдалося ініціалізувати 2D-контекст полотна.');
  }

  if (format === 'image') {
    const count = batchTimeline.slots.length;
    const cols = count <= 2 ? count : Math.min(3, Math.ceil(Math.sqrt(count)));
    const rows = Math.ceil(count / cols);
    const gap = 24;
    const rawTileW = dims.width;
    const rawTileH = dims.height;
    const maxSheetW = 2400;
    const maxSheetH = 3840;
    const scaleFactor = Math.min(
      1,
      (maxSheetW - gap * (cols + 1)) / (cols * rawTileW),
      (maxSheetH - gap * (rows + 1)) / (rows * rawTileH)
    );
    const tileW = Math.max(180, Math.round(rawTileW * scaleFactor));
    const tileH = Math.max(180, Math.round(rawTileH * scaleFactor));
    const sheetW = gap + cols * (tileW + gap);
    const sheetH = gap + rows * (tileH + gap);

    canvas.width = sheetW;
    canvas.height = sheetH;
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, sheetW, sheetH);

    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = dims.width;
    tileCanvas.height = dims.height;
    const tileCtx = tileCanvas.getContext('2d');
    if (!tileCtx) {
      throw new Error('Не вдалося ініціалізувати 2D-контекст для композиції зображень.');
    }

    batchTimeline.slots.forEach((slot, idx) => {
      if (signal?.aborted) {
        throw new DOMException('Експорт скасовано', 'AbortError');
      }
      drawMicroCardStaticSnapshot(
        tileCtx,
        slot.timeline,
        dims,
        theme,
        `${idx + 1}/${count}`
      );
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const dx = gap + col * (tileW + gap);
      const dy = gap + row * (tileH + gap);
      ctx.drawImage(tileCanvas, dx, dy, tileW, tileH);
      onProgress?.(
        Math.round(((idx + 1) / count) * 85),
        `Рендер картки ${idx + 1}/${count}…`
      );
    });

    const sheetDims: ExportCanvasDimensions = {
      ...dims,
      width: sheetW,
      height: sheetH,
    };
    const res = await exportTimelineAsPngImage(
      canvas,
      ctx,
      () => {},
      buildBatchExportFilename(batchTimeline.frameCount, dims.aspectRatio, 'png'),
      sheetDims,
      onProgress,
      signal,
      true
    );
    return [res];
  }

  if (format === 'gif') {
    const res = await exportTimelineAsOfflineGif(
      canvas,
      ctx,
      batchTimeline.totalDurationMs,
      (tMs) => drawBatchMicroCardSceneFrame(ctx, batchTimeline, tMs, dims, theme),
      buildBatchExportFilename(batchTimeline.frameCount, dims.aspectRatio, 'gif'),
      dims,
      theme,
      onProgress,
      signal
    );
    return [res];
  }

  const res = await exportTimelineAsVideoWithAudio(
    canvas,
    ctx,
    batchTimeline.totalDurationMs,
    (tMs) => drawBatchMicroCardSceneFrame(ctx, batchTimeline, tMs, dims, theme),
    (tMs) => {
      const evaluated = evaluateBatchTimelineAt(batchTimeline, tMs);
      const fr = evaluated.slot.timeline.frame;
      return {
        state: evaluated.state,
        speaker: fr.comicScene?.speaker || fr.subjectTitle,
        slotIndex: evaluated.slot.index,
      };
    },
    (ext) => buildBatchExportFilename(batchTimeline.frameCount, dims.aspectRatio, ext),
    dims,
    includeAudio,
    resolvedSpeedMs,
    onProgress,
    signal
  );
  return [res];
}

async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (blob) return blob;
  }
  const dataUrl = canvas.toDataURL('image/png');
  const commaIdx = dataUrl.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'image/png' });
}

async function exportTimelineAsPngImage(
  canvas: HTMLCanvasElement,
  _ctx: CanvasRenderingContext2D,
  drawSnapshot: () => void,
  filename: string,
  dims: ExportCanvasDimensions,
  onProgress?: (pct: number, statusLabel: string) => void,
  signal?: AbortSignal,
  alreadyDrawn = false
): Promise<MicroCardExportResult> {
  if (signal?.aborted) {
    throw new DOMException('Експорт скасовано', 'AbortError');
  }
  onProgress?.(35, 'Малюємо зображення картки з виконаними діями…');
  if (!alreadyDrawn) {
    drawSnapshot();
  }
  if (signal?.aborted) {
    throw new DOMException('Експорт скасовано', 'AbortError');
  }
  onProgress?.(80, 'Зберігаємо PNG без втрати якості…');
  const blob = await canvasToPngBlob(canvas);
  onProgress?.(100, 'Зображення PNG готове до збереження!');
  return {
    blob,
    filename,
    mimeType: 'image/png',
    format: 'image',
    durationMs: 0,
    width: dims.width,
    height: dims.height,
  };
}

async function exportTimelineAsOfflineGif(
  _canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  totalDurationMs: number,
  drawAtMs: (tMs: number) => void,
  filename: string,
  dims: ExportCanvasDimensions,
  theme: ReturnType<typeof resolveActiveCanvasTheme>,
  onProgress?: (pct: number, statusLabel: string) => void,
  signal?: AbortSignal
): Promise<MicroCardExportResult> {
  const fps = 10;
  const frameIntervalMs = Math.round(1000 / fps);
  const totalFrames = Math.max(12, Math.ceil(totalDurationMs / frameIntervalMs));
  const captured: GifFrameInput[] = [];

  for (let i = 0; i < totalFrames; i++) {
    if (signal?.aborted) {
      throw new DOMException('Експорт скасовано', 'AbortError');
    }
    const tMs = Math.min(totalDurationMs, i * frameIntervalMs);
    drawAtMs(tMs);
    const imgData = ctx.getImageData(0, 0, dims.width, dims.height);
    captured.push({
      width: dims.width,
      height: dims.height,
      rgba: imgData.data,
      delayMs: i === totalFrames - 1 ? 800 : frameIntervalMs,
    });

    if (i % 4 === 0 || i === totalFrames - 1) {
      onProgress?.(
        Math.round(((i + 1) / totalFrames) * 75),
        `Рендер кадрів GIF (${i + 1}/${totalFrames})…`
      );
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  if (signal?.aborted) {
    throw new DOMException('Експорт скасовано', 'AbortError');
  }

  onProgress?.(85, 'Стиснення GIF89a без інтернету…');
  const seedColors = extractThemeSeedColors(theme);
  const gifBytes = encodeCanvasFramesToGif(captured, { themeSeedColors: seedColors, repeat: 0 });
  const copy = new Uint8Array(gifBytes.byteLength);
  copy.set(gifBytes);
  const blob = new Blob([copy.buffer], { type: 'image/gif' });
  onProgress?.(100, 'GIF готовий до збереження!');

  return {
    blob,
    filename,
    mimeType: 'image/gif',
    format: 'gif',
    durationMs: totalDurationMs,
    width: dims.width,
    height: dims.height,
  };
}

async function exportTimelineAsVideoWithAudio(
  canvas: HTMLCanvasElement,
  _ctx: CanvasRenderingContext2D,
  totalDurationMs: number,
  drawAtMs: (tMs: number) => void,
  evalSpeechAtMs: (tMs: number) => {
    state: ReturnType<typeof evaluateExportTimelineAt>;
    speaker: string;
    slotIndex?: number;
  },
  buildFilename: (ext: 'mp4' | 'webm') => string,
  dims: ExportCanvasDimensions,
  includeAudio: boolean,
  typingSpeedMs?: number,
  onProgress?: (pct: number, statusLabel: string) => void,
  signal?: AbortSignal
): Promise<MicroCardExportResult> {
  const murmurIntervalMs = computeExportMurmurCadenceMs(typingSpeedMs);
  const resolvedSpeedMs = clampExportTypingSpeedMs(typingSpeedMs);
  const charStep = resolvedSpeedMs <= 34 ? 2 : 3;
  const mimeChoice = pickSupportedVideoMimeType();
  if (!mimeChoice || typeof canvas.captureStream !== 'function') {
    throw new Error(
      'Запис відео MediaRecorder не підтримується у цьому браузері — скористайтесь режимом GIF.'
    );
  }

  const canvasStream = canvas.captureStream(30);
  const captureTap = includeAudio ? advancedFormantSynth.createCaptureStream() : null;
  const combinedStream = new MediaStream();
  canvasStream.getVideoTracks().forEach((tr) => combinedStream.addTrack(tr));
  if (captureTap) {
    captureTap.stream.getAudioTracks().forEach((tr) => combinedStream.addTrack(tr));
  }

  const chunks: BlobPart[] = [];
  const videoBitsPerSecond =
    dims.width >= 1080 ? 4_800_000 : dims.width >= 720 ? 3_200_000 : 2_200_000;
  const recorder = new MediaRecorder(combinedStream, {
    mimeType: mimeChoice.mimeType,
    videoBitsPerSecond,
  });

  return new Promise<MicroCardExportResult>((resolve, reject) => {
    let rafId = 0;
    let settled = false;
    let lastSpokenKey = '';
    let lastSpokeAtMs = -1000;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      canvasStream.getTracks().forEach((t) => t.stop());
      captureTap?.dispose();
      advancedFormantSynth.stop();
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore stop error
        }
      }
      reject(new DOMException('Експорт скасовано', 'AbortError'));
    };

    if (signal) {
      if (signal.aborted) {
        handleAbort();
        return;
      }
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    recorder.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Не вдалося записати відеоролик. Спробуйте формат GIF.'));
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const blob = new Blob(chunks, { type: mimeChoice.mimeType });
      onProgress?.(100, 'Відео готове до збереження!');
      resolve({
        blob,
        filename: buildFilename(mimeChoice.ext),
        mimeType: mimeChoice.mimeType,
        format: 'video',
        durationMs: totalDurationMs,
        width: dims.width,
        height: dims.height,
      });
    };

    // Draw initial frame before starting recorder
    drawAtMs(0);
    recorder.start(250);
    const startPerf = performance.now();

    const stepFrame = () => {
      if (settled) return;
      const elapsedMs = performance.now() - startPerf;
      const clampedMs = Math.min(totalDurationMs, elapsedMs);
      drawAtMs(clampedMs);

      if (includeAudio && captureTap) {
        const { state: evalState, speaker, slotIndex } = evalSpeechAtMs(clampedMs);
        const charIdx = evalState.visibleBubbleText.length;
        const spokeKey = `${slotIndex ?? 0}:${evalState.activeSegment.index}:${Math.floor(
          charIdx / charStep
        )}`;
        if (
          evalState.isSpeakingCharBoundary &&
          spokeKey !== lastSpokenKey &&
          clampedMs - lastSpokeAtMs >= murmurIntervalMs
        ) {
          lastSpokenKey = spokeKey;
          lastSpokeAtMs = clampedMs;
          const ch = evalState.visibleBubbleText.charAt(charIdx - 1) || 'а';
          advancedFormantSynth.playExportSyllable(ch, speaker, evalState.emote, false);
        }
      }

      onProgress?.(
        Math.min(96, Math.round((clampedMs / totalDurationMs) * 96)),
        includeAudio ? 'Запис відео зі звуком…' : 'Запис відео…'
      );

      if (elapsedMs < totalDurationMs) {
        rafId = requestAnimationFrame(stepFrame);
      } else {
        if (recorder.state === 'recording') {
          recorder.stop();
        }
      }
    };

    rafId = requestAnimationFrame(stepFrame);
  });
}

export function downloadExportedBlob(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MicroComicEmote,
  MicroExportResolutionScale,
  MicroFrame,
  MicroRecordedAction,
} from '../../../core/contracts/microFeed.contract';
import { advancedFormantSynth } from '../../../core/audio/formant-synth';
import { useComfortStore } from '../../../core/state/useComfortStore';
import { useMicroFeedStore } from '../../../core/state/useMicroFeedStore';
import { useSettingsStore } from '../../../core/state/useSettingsStore';
import {
  buildBatchMicroCardTimeline,
  buildMicroCardExportTimeline,
  buildStandaloneTextDialogueFrame,
  clampExportTypingSpeedMs,
  computeExportMurmurCadenceMs,
  ExportAspectRatio,
  MicroExportPresentationMode,
  resolveExportDimensions,
} from '../../../core/export/microCardCanvasRenderer';
import {
  isVideoRecordingSupported,
  MicroCardExportFormat,
  MicroCardExportResult,
} from '../../../core/export/microCardExporter';
import { DEFAULT_CUSTOM_TEXT, ExportScopeMode } from './constants';
import { useExportPreviewCanvas } from './useExportPreviewCanvas';
import { useExportRunner } from './useExportRunner';

interface UseMicroFeedExportParams {
  frame: MicroFrame | null;
  sessionFrames?: MicroFrame[];
  recordedActionsByFrameId?: Record<string, MicroRecordedAction[]>;
  initialScope: ExportScopeMode;
  onClose: () => void;
}

export function useMicroFeedExport({
  frame,
  sessionFrames,
  recordedActionsByFrameId,
  initialScope,
  onClose,
}: UseMicroFeedExportParams) {
  const comfortPresetActive = useComfortStore((s) => s.comfortPresetActive);
  const storeResolutionScale = useMicroFeedStore((s) => s.exportResolutionScale);
  const setStoreResolutionScale = useMicroFeedStore((s) => s.setExportResolutionScale);
  const appTypingSpeedMs = useSettingsStore((s) => s.typingSpeedMs);
  const videoSupported = useMemo(() => isVideoRecordingSupported(), []);

  const batchList = useMemo(() => {
    if (sessionFrames && sessionFrames.length > 0) return sessionFrames;
    return frame ? [frame] : [];
  }, [sessionFrames, frame]);

  const [scopeMode, setScopeMode] = useState<ExportScopeMode>(() => {
    if (initialScope === 'custom_text') return 'custom_text';
    if (initialScope !== 'single' && batchList.length > 1) return initialScope;
    return 'single';
  });
  const [presentationMode, setPresentationMode] = useState<MicroExportPresentationMode>('auto');
  const [exportTypingSpeedMs, setExportTypingSpeedMs] = useState<number>(() =>
    clampExportTypingSpeedMs(appTypingSpeedMs)
  );
  const [format, setFormat] = useState<MicroCardExportFormat>(videoSupported ? 'video' : 'gif');
  const [aspectRatio, setAspectRatio] = useState<ExportAspectRatio>('9:16');
  const [resolutionScale, setResolutionScale] = useState<MicroExportResolutionScale>(
    videoSupported ? storeResolutionScale : 'compact'
  );
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>(() =>
    batchList.map((f) => f.id)
  );
  const [includeRecordedActions, setIncludeRecordedActions] = useState(true);
  const [compressLongPauses, setCompressLongPauses] = useState(true);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [previewPlaying, setPreviewPlaying] = useState(!comfortPresetActive);
  const [isExporting, setIsExporting] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [statusLabel, setStatusLabel] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [results, setResults] = useState<MicroCardExportResult[]>([]);

  const [customTitle, setCustomTitle] = useState('Мій мурмотливий діалог');
  const [customSpeaker, setCustomSpeaker] = useState('Сова Софія');
  const [customAvatar, setCustomAvatar] = useState('🦉');
  const [customEmote, setCustomEmote] = useState<MicroComicEmote>('idea');
  const [customText, setCustomText] = useState(DEFAULT_CUSTOM_TEXT);
  const [splitBySingleLine, setSplitBySingleLine] = useState(false);
  const [savedSlideNotice, setSavedSlideNotice] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const selectedBatchFrames = useMemo(() => {
    if (batchList.length === 0) return [];
    const chosen = batchList.filter((f) => selectedBatchIds.includes(f.id));
    return chosen.length > 0 ? chosen : batchList;
  }, [batchList, selectedBatchIds]);

  const recordedActionsForTarget = useMemo(() => {
    if (!frame || !recordedActionsByFrameId) return [];
    return recordedActionsByFrameId[frame.id] || [];
  }, [frame, recordedActionsByFrameId]);

  const totalRecordedActionsCount = useMemo(() => {
    if (!recordedActionsByFrameId || scopeMode === 'custom_text') return 0;
    if (scopeMode === 'single') return recordedActionsForTarget.length;
    return selectedBatchFrames.reduce(
      (sum, f) => sum + (recordedActionsByFrameId[f.id]?.length || 0),
      0
    );
  }, [scopeMode, recordedActionsByFrameId, recordedActionsForTarget.length, selectedBatchFrames]);

  const standaloneDialogueFrame = useMemo(
    () =>
      buildStandaloneTextDialogueFrame({
        title: customTitle,
        speaker: customSpeaker,
        avatar: customAvatar,
        emote: customEmote,
        text: customText,
        splitBySingleLine,
        typingSpeedMs: exportTypingSpeedMs,
      }),
    [customTitle, customSpeaker, customAvatar, customEmote, customText, splitBySingleLine, exportTypingSpeedMs]
  );

  const effectiveTargetFrame = scopeMode === 'custom_text' ? standaloneDialogueFrame : frame;
  const effectivePresentationMode: MicroExportPresentationMode =
    scopeMode === 'custom_text' ? 'comic_dialogue' : presentationMode;

  const resolvedCardPresentation: 'authentic' | 'comic_dialogue' =
    effectivePresentationMode === 'auto'
      ? effectiveTargetFrame?.comicScene
        ? 'comic_dialogue'
        : 'authentic'
      : effectivePresentationMode;

  const singleTimeline = useMemo(() => {
    if (!effectiveTargetFrame) return null;
    const actions =
      scopeMode === 'custom_text'
        ? undefined
        : includeRecordedActions
        ? recordedActionsForTarget
        : undefined;
    return buildMicroCardExportTimeline(effectiveTargetFrame, actions, {
      compressLongPauses,
      presentationMode: effectivePresentationMode,
      typingSpeedMs: exportTypingSpeedMs,
    });
  }, [
    effectiveTargetFrame,
    scopeMode,
    includeRecordedActions,
    recordedActionsForTarget,
    compressLongPauses,
    effectivePresentationMode,
    exportTypingSpeedMs,
  ]);

  const batchTimeline = useMemo(() => {
    if (selectedBatchFrames.length === 0) return null;
    return buildBatchMicroCardTimeline(
      selectedBatchFrames.map((f) => ({
        frame: f,
        recordedActions: includeRecordedActions ? recordedActionsByFrameId?.[f.id] : undefined,
      })),
      { compressLongPauses, presentationMode, typingSpeedMs: exportTypingSpeedMs }
    );
  }, [
    selectedBatchFrames,
    includeRecordedActions,
    recordedActionsByFrameId,
    compressLongPauses,
    presentationMode,
    exportTypingSpeedMs,
  ]);

  const activeTotalDurationMs =
    scopeMode === 'combined' && batchTimeline
      ? batchTimeline.totalDurationMs
      : singleTimeline?.totalDurationMs ?? 0;

  useEffect(() => {
    setResults([]);
    setErrorMsg(null);
    setProgressPct(0);
    setStatusLabel('');
    setSavedSlideNotice(null);
    setSelectedBatchIds(batchList.map((f) => f.id));
    setResolutionScale(format === 'gif' ? 'compact' : storeResolutionScale);
    setPresentationMode('auto');
    setExportTypingSpeedMs(clampExportTypingSpeedMs(appTypingSpeedMs));
    setScopeMode(
      initialScope === 'custom_text'
        ? 'custom_text'
        : initialScope !== 'single' && batchList.length > 1
        ? initialScope
        : 'single'
    );
    setPreviewPlaying(!comfortPresetActive);
  }, [frame?.id, initialScope, batchList, comfortPresetActive, storeResolutionScale]);

  useExportPreviewCanvas({
    previewCanvasRef,
    abortControllerRef,
    frame,
    initialScope,
    effectiveTargetFrame,
    singleTimeline,
    batchTimeline,
    scopeMode,
    format,
    aspectRatio,
    resolutionScale,
    previewPlaying,
    comfortPresetActive,
    setIsExporting,
  });

  const handleClose = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    advancedFormantSynth.stop();
    setIsExporting(false);
    onClose();
  };

  const handleToggleBatchFrame = (id: string) => {
    setSelectedBatchIds((prev) => {
      const has = prev.includes(id);
      if (has && prev.length <= 1) return prev;
      return has ? prev.filter((item) => item !== id) : [...prev, id];
    });
    setResults([]);
  };

  const { handleStartExport, handleSaveCustomTextAsSlide } = useExportRunner({
    frame,
    effectiveTargetFrame,
    selectedBatchFrames,
    recordedActionsByFrameId,
    recordedActionsForTarget,
    scopeMode,
    format,
    aspectRatio,
    resolutionScale,
    compressLongPauses,
    presentationMode,
    effectivePresentationMode,
    exportTypingSpeedMs,
    includeRecordedActions,
    includeAudio,
    isExporting,
    customTitle,
    customSpeaker,
    customText,
    activeTotalDurationMs,
    setSavedSlideNotice,
    abortControllerRef,
    setIsExporting,
    setErrorMsg,
    setResults,
    setProgressPct,
    setStatusLabel,
  });

  return {
    videoSupported,
    batchList,
    scopeMode,
    setScopeMode,
    presentationMode,
    setPresentationMode,
    exportTypingSpeedMs,
    setExportTypingSpeedMs,
    format,
    setFormat,
    aspectRatio,
    setAspectRatio,
    resolutionScale,
    setResolutionScale,
    setStoreResolutionScale,
    selectedBatchIds,
    setSelectedBatchIds,
    includeRecordedActions,
    setIncludeRecordedActions,
    compressLongPauses,
    setCompressLongPauses,
    includeAudio,
    setIncludeAudio,
    previewPlaying,
    setPreviewPlaying,
    isExporting,
    progressPct,
    statusLabel,
    errorMsg,
    results,
    setResults,
    customTitle,
    setCustomTitle,
    customSpeaker,
    setCustomSpeaker,
    customAvatar,
    setCustomAvatar,
    customEmote,
    setCustomEmote,
    customText,
    setCustomText,
    splitBySingleLine,
    setSplitBySingleLine,
    savedSlideNotice,
    setSavedSlideNotice,
    previewCanvasRef,
    selectedBatchFrames,
    recordedActionsForTarget,
    totalRecordedActionsCount,
    standaloneDialogueFrame,
    effectiveTargetFrame,
    singleTimeline,
    resolvedCardPresentation,
    murmurCadenceMs: computeExportMurmurCadenceMs(exportTypingSpeedMs),
    charsPerSec: Math.round(1000 / clampExportTypingSpeedMs(exportTypingSpeedMs)),
    dims: resolveExportDimensions(aspectRatio, resolutionScale),
    durationSec: Math.round(activeTotalDurationMs / 100) / 10,
    activeSpeakerForTest:
      scopeMode === 'custom_text'
        ? customSpeaker
        : effectiveTargetFrame?.comicScene?.speaker || effectiveTargetFrame?.subjectTitle || '',
    handleClose,
    handleToggleBatchFrame,
    handleSaveCustomTextAsSlide,
    handleStartExport,
  };
}

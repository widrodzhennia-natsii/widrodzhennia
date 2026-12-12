import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Download,
  Film,
  Image as ImageIcon,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import {
  MicroComicEmote,
  MicroExportResolutionScale,
  MicroFrame,
  MicroRecordedAction,
} from '../../core/contracts/microFeed.contract';
import { advancedFormantSynth } from '../../core/audio/formant-synth';
import { useComfortStore } from '../../core/state/useComfortStore';
import { useMicroFeedStore } from '../../core/state/useMicroFeedStore';
import { useSettingsStore } from '../../core/state/useSettingsStore';
import {
  buildBatchMicroCardTimeline,
  buildMicroCardExportTimeline,
  buildStandaloneTextDialogueFrame,
  clampExportTypingSpeedMs,
  computeExportMurmurCadenceMs,
  drawBatchMicroCardSceneFrame,
  drawMicroCardSceneFrame,
  drawMicroCardStaticSnapshot,
  ExportAspectRatio,
  MicroExportPresentationMode,
  resolveActiveCanvasTheme,
  resolveExportDimensions,
} from '../../core/export/microCardCanvasRenderer';
import {
  downloadExportedBlob,
  exportBatchMicroCardsMedia,
  exportMicroCardMedia,
  isVideoRecordingSupported,
  MicroCardExportFormat,
  MicroCardExportResult,
} from '../../core/export/microCardExporter';

export type ExportScopeMode = 'single' | 'combined' | 'separate' | 'custom_text';

interface MicroFeedExportModalProps {
  frame: MicroFrame | null;
  sessionFrames?: MicroFrame[];
  recordedActionsByFrameId?: Record<string, MicroRecordedAction[]>;
  initialScope?: ExportScopeMode;
  onResetRecordedActions?: (frameId: string) => void;
  onClose: () => void;
}

const ASPECT_OPTIONS: Array<{ id: ExportAspectRatio; label: string }> = [
  { id: '9:16', label: '9:16 (Сторіз / Reels)' },
  { id: '1:1', label: '1:1 (Квадрат)' },
  { id: '16:9', label: '16:9 (Широкий)' },
];

const RESOLUTION_OPTIONS: Array<{ id: MicroExportResolutionScale; label: string }> = [
  { id: 'compact', label: 'Компактний (540p)' },
  { id: 'standard', label: 'Збалансований (720p)' },
  { id: 'hd', label: 'Високий (1080p Full HD)' },
];

const SPEED_PRESETS: Array<{ ms: number; label: string }> = [
  { ms: 70, label: 'Повільно (70 мс)' },
  { ms: 50, label: 'Звичайно (50 мс)' },
  { ms: 35, label: 'Швидко (35 мс)' },
  { ms: 25, label: 'Експрес (25 мс)' },
];

const AVATAR_PRESETS = ['🦉', '🤖', '📚', '📐', '🧪', '🧭'];

const EMOTE_OPTIONS: Array<{ id: MicroComicEmote; label: string }> = [
  { id: 'idea', label: '💡 Ідея' },
  { id: 'joy', label: '✨ Радість' },
  { id: 'question', label: '❓ Питання' },
  { id: 'sweat', label: '💧 Зосереджено' },
];

const DEFAULT_CUSTOM_TEXT =
  'Привіт! Це твій власний текстовий діалог для відео.\n\nКожен абзац (через порожній рядок) автоматично стає окремою реплікою з мурмотінням персонажа.';

export const MicroFeedExportModal: React.FC<MicroFeedExportModalProps> = ({
  frame,
  sessionFrames,
  recordedActionsByFrameId,
  initialScope = 'single',
  onResetRecordedActions,
  onClose,
}) => {
  const comfortPresetActive = useComfortStore((s) => s.comfortPresetActive);
  const storeResolutionScale = useMicroFeedStore((s) => s.exportResolutionScale);
  const setStoreResolutionScale = useMicroFeedStore((s) => s.setExportResolutionScale);
  const addCustomSlide = useMicroFeedStore((s) => s.addCustomSlide);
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

  // Standalone text dialogue fields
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
    [
      customTitle,
      customSpeaker,
      customAvatar,
      customEmote,
      customText,
      splitBySingleLine,
      exportTypingSpeedMs,
    ]
  );

  const effectiveTargetFrame =
    scopeMode === 'custom_text' ? standaloneDialogueFrame : frame;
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
      {
        compressLongPauses,
        presentationMode,
        typingSpeedMs: exportTypingSpeedMs,
      }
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

  const murmurCadenceMs = computeExportMurmurCadenceMs(exportTypingSpeedMs);
  const charsPerSec = Math.round(1000 / clampExportTypingSpeedMs(exportTypingSpeedMs));

  // Reset transient state when target frame or scope opens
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

  // Abort ongoing export cleanly on close/unmount
  useEffect(() => {
    if (!frame && initialScope !== 'custom_text' && abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsExporting(false);
    }
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [frame, initialScope]);

  // Live canvas preview loop synced with the exact export renderer
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!effectiveTargetFrame || !singleTimeline || !canvas) return;

    const dims = resolveExportDimensions(aspectRatio, resolutionScale);
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const theme = resolveActiveCanvasTheme();
    const isCombined = scopeMode === 'combined' && batchTimeline && batchTimeline.frameCount > 1;
    const durationMs = isCombined ? batchTimeline.totalDurationMs : singleTimeline.totalDurationMs;

    const drawAt = (tMs: number) => {
      if (isCombined && batchTimeline) {
        drawBatchMicroCardSceneFrame(ctx, batchTimeline, tMs, dims, theme);
      } else {
        drawMicroCardSceneFrame(ctx, singleTimeline, tMs, dims, theme);
      }
    };

    if (format === 'image') {
      drawMicroCardStaticSnapshot(
        ctx,
        singleTimeline,
        dims,
        theme,
        isCombined ? `1/${batchTimeline?.frameCount}` : undefined
      );
      return;
    }

    if (!previewPlaying || comfortPresetActive) {
      drawAt(
        isCombined
          ? Math.min(durationMs * 0.25, 2800)
          : Math.max(0, singleTimeline.outroStartMs - 150)
      );
      return;
    }

    let rafId = 0;
    const startPerf = performance.now();
    const renderLoop = (now: number) => {
      const tMs = (now - startPerf) % Math.max(1, durationMs);
      drawAt(tMs);
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    effectiveTargetFrame,
    singleTimeline,
    batchTimeline,
    scopeMode,
    format,
    aspectRatio,
    resolutionScale,
    previewPlaying,
    comfortPresetActive,
  ]);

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

  const handleSaveCustomTextAsSlide = () => {
    const cleanText = customText.trim();
    if (!cleanText) return;
    const lines = cleanText.split(/\r?\n+/).filter(Boolean);
    addCustomSlide({
      gradeId: frame?.gradeId || 'grade_5',
      gradeLabel: frame?.gradeLabel || '5 клас',
      subjectId: frame?.subjectId || 'custom_dialogue',
      subjectTitle: customSpeaker.trim() || frame?.subjectTitle || 'Мої нотатки',
      chapterTitle: 'Власний текстовий діалог',
      title: customTitle.trim() || 'Мій мурмотливий діалог',
      associativeHook: lines[0] || cleanText,
      explanation: lines.slice(1).join(' ') || cleanText,
      estimatedSec: Math.max(10, Math.round(activeTotalDurationMs / 1000)),
    });
    setSavedSlideNotice('Збережено у «Мої слайди» — тепер доступно в стрічці!');
  };

  const handleStartExport = async () => {
    if (!effectiveTargetFrame || isExporting) return;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsExporting(true);
    setErrorMsg(null);
    setResults([]);
    setProgressPct(2);
    setStatusLabel(
      format === 'image'
        ? 'Готуємо зображення PNG…'
        : format === 'gif'
        ? 'Готуємо кадри GIF…'
        : 'Запускаємо запис відео…'
    );

    try {
      if (
        (scopeMode === 'combined' || scopeMode === 'separate') &&
        selectedBatchFrames.length > 0
      ) {
        const exportedList = await exportBatchMicroCardsMedia({
          items: selectedBatchFrames.map((f) => ({
            frame: f,
            recordedActions: includeRecordedActions ? recordedActionsByFrameId?.[f.id] : undefined,
          })),
          mode: scopeMode === 'combined' ? 'single_combined_video' : 'separate_per_card',
          format,
          aspectRatio,
          resolutionScale,
          compressLongPauses,
          presentationMode,
          typingSpeedMs: exportTypingSpeedMs,
          includeAudio: format === 'video' && includeAudio,
          signal: controller.signal,
          onProgress: (pct, label) => {
            setProgressPct(pct);
            setStatusLabel(label);
          },
        });
        setResults(exportedList);
        exportedList.forEach((item, idx) => {
          window.setTimeout(() => downloadExportedBlob(item.blob, item.filename), idx * 180);
        });
      } else {
        const exported = await exportMicroCardMedia({
          frame: effectiveTargetFrame,
          recordedActions:
            scopeMode === 'single' && includeRecordedActions
              ? recordedActionsForTarget
              : undefined,
          format,
          aspectRatio,
          resolutionScale,
          compressLongPauses,
          presentationMode: effectivePresentationMode,
          typingSpeedMs: exportTypingSpeedMs,
          includeAudio: format === 'video' && includeAudio,
          signal: controller.signal,
          onProgress: (pct, label) => {
            setProgressPct(pct);
            setStatusLabel(label);
          },
        });
        setResults([exported]);
        downloadExportedBlob(exported.blob, exported.filename);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setStatusLabel('Експорт скасовано.');
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Не вдалося експортувати ролик. Спробуйте формат GIF.'
        );
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsExporting(false);
    }
  };

  if (!effectiveTargetFrame || !singleTimeline) return null;

  const dims = resolveExportDimensions(aspectRatio, resolutionScale);
  const durationSec = Math.round(activeTotalDurationMs / 100) / 10;
  const activeSpeakerForTest =
    scopeMode === 'custom_text'
      ? customSpeaker
      : effectiveTargetFrame.comicScene?.speaker || effectiveTargetFrame.subjectTitle;

  return (
    <Modal
      isOpen={Boolean(effectiveTargetFrame)}
      onClose={handleClose}
      title="🖼️ Експорт картки (PNG / Відео / GIF)"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3 text-sm text-[var(--text)] min-w-0 max-w-full">
        {/* Preview Stage */}
        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] p-3 flex flex-col items-center gap-2 min-w-0">
          <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span className="font-bold tabular-nums">
              {dims.width}×{dims.height}
              {format === 'image' ? ' · PNG знімок' : ` · ~${durationSec} с`}
              {scopeMode === 'combined' && selectedBatchFrames.length > 1
                ? ` (${selectedBatchFrames.length} карток)`
                : ''}
            </span>
            {format === 'image' ? (
              <span className="text-[11px] font-bold text-[var(--primary-dark)]">
                ✓ Підсумковий стан картки
              </span>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewPlaying((v) => !v)}
                className="!min-h-[32px] !py-1 !px-2.5 text-xs"
              >
                {previewPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5 mr-1" /> Пауза прев’ю
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 mr-1" /> Відтворити прев’ю
                  </>
                )}
              </Button>
            )}
          </div>

          <div className="w-full flex items-center justify-center overflow-hidden">
            <canvas
              ref={previewCanvasRef}
              aria-label="Попередній перегляд експорту картки"
              className={`rounded-[var(--radius-sm)] border border-[var(--border)] shadow-sm bg-[var(--bg)] object-contain ${
                aspectRatio === '9:16'
                  ? 'max-h-[240px] w-auto aspect-[9/16]'
                  : aspectRatio === '1:1'
                  ? 'max-h-[210px] w-auto aspect-square'
                  : 'w-full max-h-[200px] aspect-video'
              }`}
            />
          </div>
        </div>

        {/* Scope Selector (Always visible: Current card, Batch if >1, Standalone Text Dialogue) */}
        <div className="space-y-1.5 min-w-0">
          <div className="text-xs font-extrabold text-[var(--primary-dark)]">
            Що саме експортувати:
          </div>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {frame && (
              <Button
                type="button"
                variant={scopeMode === 'single' ? 'primary' : 'outline'}
                size="sm"
                disabled={isExporting}
                onClick={() => {
                  setScopeMode('single');
                  setResults([]);
                }}
              >
                Поточна картка
              </Button>
            )}
            {batchList.length > 1 && (
              <>
                <Button
                  type="button"
                  variant={scopeMode === 'combined' ? 'primary' : 'outline'}
                  size="sm"
                  disabled={isExporting}
                  onClick={() => {
                    setScopeMode('combined');
                    setResults([]);
                  }}
                >
                  Уся серія ({selectedBatchFrames.length}){' '}
                  {format === 'image' ? 'одним зображенням' : 'одним відео'}
                </Button>
                <Button
                  type="button"
                  variant={scopeMode === 'separate' ? 'primary' : 'outline'}
                  size="sm"
                  disabled={isExporting}
                  onClick={() => {
                    setScopeMode('separate');
                    setResults([]);
                  }}
                >
                  Окремі файли ({selectedBatchFrames.length})
                </Button>
              </>
            )}
            <Button
              type="button"
              variant={scopeMode === 'custom_text' ? 'primary' : 'outline'}
              size="sm"
              disabled={isExporting}
              onClick={() => {
                setScopeMode('custom_text');
                setResults([]);
              }}
            >
              ✍️ Свій текст (Діалог)
            </Button>
          </div>

          {(scopeMode === 'combined' || scopeMode === 'separate') && batchList.length > 1 && (
            <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] p-2 space-y-1">
              <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
                <span>
                  Картки для серії (обрано {selectedBatchFrames.length} з {batchList.length}):
                </span>
                <button
                  type="button"
                  className="underline text-[var(--accent)]"
                  onClick={() => setSelectedBatchIds(batchList.map((f) => f.id))}
                >
                  Усі
                </button>
              </div>
              <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                {batchList.map((item, idx) => {
                  const checked = selectedBatchIds.includes(item.id);
                  const actCount = recordedActionsByFrameId?.[item.id]?.length || 0;
                  return (
                    <label
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-xs py-0.5 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isExporting}
                          onChange={() => handleToggleBatchFrame(item.id)}
                          className="w-3.5 h-3.5 accent-[var(--accent)] shrink-0"
                        />
                        <span className="truncate font-semibold">
                          {idx + 1}. {item.headline}
                        </span>
                      </span>
                      {actCount > 0 && (
                        <span className="shrink-0 text-[11px] font-bold text-[var(--accent)]">
                          {actCount} дій
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Standalone Text Dialogue Editor */}
        {scopeMode === 'custom_text' && (
          <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] p-2.5 space-y-2">
            <div className="text-xs font-extrabold text-[var(--primary-dark)]">
              Налаштування текстового діалогу:
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-0.5">
                  Заголовок ролика
                </label>
                <input
                  type="text"
                  value={customTitle}
                  disabled={isExporting}
                  onChange={(e) => {
                    setCustomTitle(e.target.value);
                    setSavedSlideNotice(null);
                    setResults([]);
                  }}
                  placeholder="Наприклад: Правило трьох кроків"
                  className="w-full px-2.5 py-1.5 text-xs rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-0.5">
                  Ім’я персонажа
                </label>
                <input
                  type="text"
                  value={customSpeaker}
                  disabled={isExporting}
                  onChange={(e) => {
                    setCustomSpeaker(e.target.value);
                    setResults([]);
                  }}
                  placeholder="Сова Софія"
                  className="w-full px-2.5 py-1.5 text-xs rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[11px] font-bold text-[var(--text-muted)] mr-1">Аватар:</span>
                {AVATAR_PRESETS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    disabled={isExporting}
                    onClick={() => {
                      setCustomAvatar(av);
                      setResults([]);
                    }}
                    className={`w-7 h-7 rounded-[var(--radius-sm)] border text-sm flex items-center justify-center transition-colors ${
                      customAvatar === av
                        ? 'border-[var(--accent)] bg-[var(--hl-bg)]'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                    }`}
                  >
                    {av}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {EMOTE_OPTIONS.map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    disabled={isExporting}
                    onClick={() => {
                      setCustomEmote(em.id);
                      setResults([]);
                    }}
                    className={`px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-bold ${
                      customEmote === em.id
                        ? 'border-[var(--accent)] bg-[var(--hl-bg)] text-[var(--primary-dark)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                    }`}
                  >
                    {em.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--text-muted)] mb-0.5">
                Текст для мурмотливого діалогу ({standaloneDialogueFrame.comicScene?.keyframes.length || 1} реплік):
              </label>
              <textarea
                rows={4}
                value={customText}
                disabled={isExporting}
                onChange={(e) => {
                  setCustomText(e.target.value);
                  setSavedSlideNotice(null);
                  setResults([]);
                }}
                placeholder="Встав свій текст… Порожній рядок розділяє репліки на окремі слайди-бабли."
                className="w-full px-2.5 py-2 text-xs rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={splitBySingleLine}
                  disabled={isExporting}
                  onChange={(e) => {
                    setSplitBySingleLine(e.target.checked);
                    setResults([]);
                  }}
                  className="w-3.5 h-3.5 accent-[var(--accent)]"
                />
                <span>Кожен новий рядок — окрема репліка</span>
              </label>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isExporting || !customText.trim()}
                onClick={handleSaveCustomTextAsSlide}
                className="!min-h-[30px] !py-1 !px-2.5 text-xs"
              >
                <BookmarkPlus className="w-3.5 h-3.5 mr-1" /> Зберегти в «Мої слайди»
              </Button>
            </div>

            {savedSlideNotice && (
              <div className="text-[11px] font-bold text-[var(--ok-border)]">{savedSlideNotice}</div>
            )}
          </div>
        )}

        {/* Optional Presentation Style for Card Exports */}
        {scopeMode !== 'custom_text' && (
          <div className="space-y-1.5 min-w-0">
            <div className="text-xs font-extrabold text-[var(--primary-dark)]">
              Подача картки при експорті:
            </div>
            <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
              <Button
                type="button"
                variant={resolvedCardPresentation === 'authentic' ? 'primary' : 'outline'}
                size="sm"
                disabled={isExporting}
                onClick={() => {
                  setPresentationMode('authentic');
                  setResults([]);
                }}
              >
                📄 Оригінал картки
              </Button>
              <Button
                type="button"
                variant={resolvedCardPresentation === 'comic_dialogue' ? 'primary' : 'outline'}
                size="sm"
                disabled={isExporting}
                onClick={() => {
                  setPresentationMode('comic_dialogue');
                  setResults([]);
                }}
              >
                💬 Мурмотливий діалог
              </Button>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-snug">
              {resolvedCardPresentation === 'comic_dialogue'
                ? 'Персонаж озвучує тезу й висновки поступовим текстом з мурмотінням (зручно для лаконічних слайдів).'
                : 'Картка відтворюється один в один у своєму звичному вигляді (схема, варіанти, кроки дій).'}
            </p>
          </div>
        )}

        {/* Coupled Typing Speed & Murmur Cadence Control (only for animated video / GIF) */}
        {format !== 'image' && (
          <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                Швидкість тексту й мурмотіння (зв’язка):
              </div>
              <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {exportTypingSpeedMs} мс/симв · ~{charsPerSec} симв./с · склад кожні{' '}
                {murmurCadenceMs} мс
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isExporting}
              onClick={() =>
                advancedFormantSynth.playQuietPreviewSequence({
                  cadenceMs: murmurCadenceMs,
                  speakerName: activeSpeakerForTest,
                })
              }
              className="!min-h-[30px] !py-1 !px-2.5 text-xs"
            >
              🔊 Тест темпу
            </Button>
          </div>

          <input
            type="range"
            min={20}
            max={85}
            step={5}
            aria-label="Швидкість показу тексту та мурмотіння"
            value={exportTypingSpeedMs}
            disabled={isExporting}
            onChange={(e) => {
              setExportTypingSpeedMs(clampExportTypingSpeedMs(Number(e.target.value)));
              setResults([]);
            }}
            className="w-full accent-[var(--accent)] cursor-pointer"
          />

          <div className="flex flex-wrap gap-1">
            {SPEED_PRESETS.map((preset) => (
              <Button
                key={preset.ms}
                type="button"
                variant={exportTypingSpeedMs === preset.ms ? 'primary' : 'outline'}
                size="sm"
                disabled={isExporting}
                onClick={() => {
                  setExportTypingSpeedMs(preset.ms);
                  setResults([]);
                }}
                className="!min-h-[28px] !py-0.5 !px-2 text-[11px]"
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </div>
        )}

        {/* Recorded Action Telemetry Replay Toggle + Step List + Pause Compression + Reset */}
        {scopeMode !== 'custom_text' && (
          <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 space-y-1.5">
            {totalRecordedActionsCount > 0 ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeRecordedActions}
                      disabled={isExporting}
                      onChange={(e) => {
                        setIncludeRecordedActions(e.target.checked);
                        setResults([]);
                      }}
                      className="w-4 h-4 accent-[var(--accent)]"
                    />
                    <span className="text-xs font-bold text-[var(--primary-dark)]">
                      🎞️ Відтворити записані кроки дій ({totalRecordedActionsCount})
                    </span>
                  </label>

                  {scopeMode === 'single' &&
                    frame &&
                    onResetRecordedActions &&
                    recordedActionsForTarget.length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isExporting}
                        onClick={() => {
                          onResetRecordedActions(frame.id);
                          setResults([]);
                        }}
                        className="!min-h-[28px] !py-0.5 !px-2 text-xs"
                      >
                        Скинути дії
                      </Button>
                    )}
                </div>

                {includeRecordedActions && (
                  <>
                    {scopeMode === 'single' && recordedActionsForTarget.length > 0 && (
                      <ol className="text-[11px] text-[var(--text)] space-y-0.5 pl-6 max-h-20 overflow-y-auto list-decimal">
                        {recordedActionsForTarget.slice(0, 10).map((act, idx) => (
                          <li key={idx} className="truncate">
                            {act.label}{' '}
                            <span className="text-[var(--text-muted)]">
                              (+{(act.offsetMs / 1000).toFixed(1)} с)
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                    {format !== 'image' && (
                      <label className="flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer pl-6">
                        <input
                          type="checkbox"
                          checked={compressLongPauses}
                          disabled={isExporting}
                          onChange={(e) => {
                            setCompressLongPauses(e.target.checked);
                            setResults([]);
                          }}
                          className="w-3.5 h-3.5 accent-[var(--accent)]"
                        />
                        <span>Автоматично стискати довгі паузи (&gt;2,5 с)</span>
                      </label>
                    )}
                  </>
                )}
              </>
            ) : (
              <div className="text-xs text-[var(--text-muted)] leading-snug">
                <strong className="text-[var(--primary-dark)]">🎞️ Запис дій (0 кроків):</strong>{' '}
                поки що на картці не натиснуто варіант чи нотатку. Якщо у верхній панелі стрічки
                увімкнено «🔴 Запис дій», усі твої вибори на картці збережуться й відобразяться під
                час експорту.
              </div>
            )}
          </div>
        )}

        {/* Aspect Ratio Selector */}
        <div className="space-y-1.5 min-w-0">
          <div className="text-xs font-extrabold text-[var(--primary-dark)]">
            Формат кадру (пропорції):
          </div>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {ASPECT_OPTIONS.map((opt) => (
              <Button
                key={opt.id}
                type="button"
                variant={aspectRatio === opt.id ? 'primary' : 'outline'}
                size="sm"
                disabled={isExporting}
                onClick={() => {
                  setAspectRatio(opt.id);
                  setResults([]);
                }}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Output Resolution Selector */}
        <div className="space-y-1.5 min-w-0">
          <div className="text-xs font-extrabold text-[var(--primary-dark)]">
            Розмір вихідного кадру:
          </div>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            {RESOLUTION_OPTIONS.map((opt) => {
              const previewDims = resolveExportDimensions(aspectRatio, opt.id);
              return (
                <Button
                  key={opt.id}
                  type="button"
                  variant={resolutionScale === opt.id ? 'primary' : 'outline'}
                  size="sm"
                  disabled={isExporting}
                  onClick={() => {
                    setResolutionScale(opt.id);
                    setStoreResolutionScale(opt.id);
                    setResults([]);
                  }}
                >
                  {opt.label} ({previewDims.width}×{previewDims.height})
                </Button>
              );
            })}
          </div>
          {format === 'gif' && resolutionScale === 'hd' && (
            <p className="text-xs text-[var(--accent)] font-semibold">
              Увага: GIF у 1080p займає багато пам’яті — для швидкого результату краще обрати 540p.
            </p>
          )}
        </div>

        {/* Output Format Selector */}
        <div className="space-y-1.5 min-w-0">
          <div className="text-xs font-extrabold text-[var(--primary-dark)]">Тип файлу:</div>
          <div className="flex flex-wrap gap-1.5 min-w-0 max-w-full">
            <Button
              type="button"
              variant={format === 'image' ? 'primary' : 'outline'}
              size="sm"
              disabled={isExporting}
              onClick={() => {
                setFormat('image');
                setResolutionScale(storeResolutionScale);
                setResults([]);
              }}
            >
              <ImageIcon className="w-4 h-4 mr-1" />
              Зображення (PNG)
            </Button>
            <Button
              type="button"
              variant={format === 'video' ? 'primary' : 'outline'}
              size="sm"
              disabled={!videoSupported || isExporting}
              onClick={() => {
                setFormat('video');
                setResolutionScale(storeResolutionScale);
                setResults([]);
              }}
            >
              <Film className="w-4 h-4 mr-1" />
              Відео (WebM/MP4)
            </Button>
            <Button
              type="button"
              variant={format === 'gif' ? 'primary' : 'outline'}
              size="sm"
              disabled={isExporting}
              onClick={() => {
                setFormat('gif');
                if (resolutionScale === 'hd') {
                  setResolutionScale('compact');
                }
                setResults([]);
              }}
            >
              <ImageIcon className="w-4 h-4 mr-1" />
              GIF (без звуку, офлайн)
            </Button>
          </div>
          {!videoSupported && (
            <p className="text-xs text-[var(--text-muted)]">
              Цей браузер не підтримує потоковий відеозапис полотна — доступні миттєве зображення PNG та офлайн-GIF.
            </p>
          )}
        </div>

        {/* Audio Option for Video */}
        {format === 'video' && videoSupported && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2">
            <span className="text-xs font-bold text-[var(--text)]">
              Звукова доріжка мурмотіння персонажа:
            </span>
            <Button
              type="button"
              variant={includeAudio ? 'accent' : 'outline'}
              size="sm"
              disabled={isExporting}
              onClick={() => setIncludeAudio((v) => !v)}
            >
              {includeAudio ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 mr-1" /> Зі звуком
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 mr-1" /> Без звуку
                </>
              )}
            </Button>
          </div>
        )}

        {/* Export Progress Bar */}
        {(isExporting || statusLabel) && (
          <div className="space-y-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] p-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span className="text-[var(--text)]">{statusLabel || 'Готуємо файл…'}</span>
              <span className="tabular-nums text-[var(--accent)]">{progressPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
              <div
                className="h-full bg-[var(--accent)] transition-all duration-150"
                style={{ width: `${Math.max(4, Math.min(100, progressPct))}%` }}
              />
            </div>
          </div>
        )}

        {errorMsg && <div className="status-panel status-panel--warning text-xs">{errorMsg}</div>}

        {results.length > 0 && (
          <div className="status-panel status-panel--success space-y-1.5 text-xs">
            <div className="font-bold">
              Готово ({results.length} {results.length === 1 ? 'файл' : 'файлів'}):
            </div>
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {results.map((item) => (
                <div key={item.filename} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="truncate">
                    {item.filename} ({Math.max(1, Math.round(item.blob.size / 1024))} КБ)
                  </span>
                  <Button
                    type="button"
                    variant="accent"
                    size="sm"
                    onClick={() => downloadExportedBlob(item.blob, item.filename)}
                  >
                    <Download className="w-3.5 h-3.5 mr-1" /> Скачати
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Action Buttons */}
        <div className="pt-2 border-t border-[var(--border)] flex flex-wrap justify-between gap-2 min-w-0 max-w-full">
          <Button type="button" variant="outline" onClick={handleClose}>
            {isExporting ? 'Скасувати' : 'Закрити'}
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={isExporting}
            onClick={() => void handleStartExport()}
          >
            <Download className="w-4 h-4 mr-1" />
            {isExporting
              ? 'Створюємо файл…'
              : format === 'image'
              ? 'Зберегти зображення (PNG)'
              : format === 'gif'
              ? 'Зберегти GIF'
              : 'Записати й зберегти відео'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

import type React from 'react';
import type {
  MicroExportResolutionScale,
  MicroFrame,
  MicroRecordedAction,
} from '../../../core/contracts/microFeed.contract';
import {
  ExportAspectRatio,
  MicroExportPresentationMode,
} from '../../../core/export/microCardCanvasRenderer';
import {
  downloadExportedBlob,
  exportBatchMicroCardsMedia,
  exportMicroCardMedia,
  MicroCardExportFormat,
  MicroCardExportResult,
} from '../../../core/export/microCardExporter';
import { useMicroFeedStore } from '../../../core/state/useMicroFeedStore';
import type { ExportScopeMode } from './constants';

interface UseExportRunnerParams {
  frame: MicroFrame | null;
  effectiveTargetFrame: MicroFrame | null;
  selectedBatchFrames: MicroFrame[];
  recordedActionsByFrameId?: Record<string, MicroRecordedAction[]>;
  recordedActionsForTarget: MicroRecordedAction[];
  scopeMode: ExportScopeMode;
  format: MicroCardExportFormat;
  aspectRatio: ExportAspectRatio;
  resolutionScale: MicroExportResolutionScale;
  compressLongPauses: boolean;
  presentationMode: MicroExportPresentationMode;
  effectivePresentationMode: MicroExportPresentationMode;
  exportTypingSpeedMs: number;
  includeRecordedActions: boolean;
  includeAudio: boolean;
  isExporting: boolean;
  customTitle: string;
  customSpeaker: string;
  customText: string;
  activeTotalDurationMs: number;
  setSavedSlideNotice: (v: string | null) => void;
  abortControllerRef: React.MutableRefObject<AbortController | null>;
  setIsExporting: (v: boolean) => void;
  setErrorMsg: (v: string | null) => void;
  setResults: (v: MicroCardExportResult[]) => void;
  setProgressPct: (v: number) => void;
  setStatusLabel: (v: string) => void;
}

export function useExportRunner(p: UseExportRunnerParams) {
  const addCustomSlide = useMicroFeedStore((s) => s.addCustomSlide);

  const handleSaveCustomTextAsSlide = () => {
    const cleanText = p.customText.trim();
    if (!cleanText) return;
    const lines = cleanText.split(/\r?\n+/).filter(Boolean);
    addCustomSlide({
      gradeId: p.frame?.gradeId || 'grade_5',
      gradeLabel: p.frame?.gradeLabel || '5 клас',
      subjectId: p.frame?.subjectId || 'custom_dialogue',
      subjectTitle: p.customSpeaker.trim() || p.frame?.subjectTitle || 'Мої нотатки',
      chapterTitle: 'Власний текстовий діалог',
      title: p.customTitle.trim() || 'Мій мурмотливий діалог',
      associativeHook: lines[0] || cleanText,
      explanation: lines.slice(1).join(' ') || cleanText,
      estimatedSec: Math.max(10, Math.round(p.activeTotalDurationMs / 1000)),
    });
    p.setSavedSlideNotice('Збережено у «Мої слайди» — тепер доступно в стрічці!');
  };
  const handleStartExport = async () => {
    if (!p.effectiveTargetFrame || p.isExporting) return;
    const controller = new AbortController();
    p.abortControllerRef.current = controller;
    p.setIsExporting(true);
    p.setErrorMsg(null);
    p.setResults([]);
    p.setProgressPct(2);
    p.setStatusLabel(
      p.format === 'image'
        ? 'Готуємо зображення PNG…'
        : p.format === 'gif'
        ? 'Готуємо кадри GIF…'
        : 'Запускаємо запис відео…'
    );

    try {
      if (
        (p.scopeMode === 'combined' || p.scopeMode === 'separate') &&
        p.selectedBatchFrames.length > 0
      ) {
        const exportedList = await exportBatchMicroCardsMedia({
          items: p.selectedBatchFrames.map((f) => ({
            frame: f,
            recordedActions: p.includeRecordedActions
              ? p.recordedActionsByFrameId?.[f.id]
              : undefined,
          })),
          mode: p.scopeMode === 'combined' ? 'single_combined_video' : 'separate_per_card',
          format: p.format,
          aspectRatio: p.aspectRatio,
          resolutionScale: p.resolutionScale,
          compressLongPauses: p.compressLongPauses,
          presentationMode: p.presentationMode,
          typingSpeedMs: p.exportTypingSpeedMs,
          includeAudio: p.format === 'video' && p.includeAudio,
          signal: controller.signal,
          onProgress: (pct, label) => {
            p.setProgressPct(pct);
            p.setStatusLabel(label);
          },
        });
        p.setResults(exportedList);
        exportedList.forEach((item, idx) => {
          window.setTimeout(() => downloadExportedBlob(item.blob, item.filename), idx * 180);
        });
      } else {
        const exported = await exportMicroCardMedia({
          frame: p.effectiveTargetFrame,
          recordedActions:
            p.scopeMode === 'single' && p.includeRecordedActions
              ? p.recordedActionsForTarget
              : undefined,
          format: p.format,
          aspectRatio: p.aspectRatio,
          resolutionScale: p.resolutionScale,
          compressLongPauses: p.compressLongPauses,
          presentationMode: p.effectivePresentationMode,
          typingSpeedMs: p.exportTypingSpeedMs,
          includeAudio: p.format === 'video' && p.includeAudio,
          signal: controller.signal,
          onProgress: (pct, label) => {
            p.setProgressPct(pct);
            p.setStatusLabel(label);
          },
        });
        p.setResults([exported]);
        downloadExportedBlob(exported.blob, exported.filename);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        p.setStatusLabel('Експорт скасовано.');
      } else {
        p.setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Не вдалося експортувати ролик. Спробуйте формат GIF.'
        );
      }
    } finally {
      if (p.abortControllerRef.current === controller) {
        p.abortControllerRef.current = null;
      }
      p.setIsExporting(false);
    }
  };

  return { handleStartExport, handleSaveCustomTextAsSlide };
}

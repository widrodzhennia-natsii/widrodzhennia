import React, { useEffect } from 'react';
import { MicroExportResolutionScale, MicroFrame } from '../../../core/contracts/microFeed.contract';
import {
  drawBatchMicroCardSceneFrame,
  drawMicroCardSceneFrame,
  drawMicroCardStaticSnapshot,
  ExportAspectRatio,
  resolveActiveCanvasTheme,
  resolveExportDimensions,
} from '../../../core/export/microCardCanvasRenderer';
import type { MicroCardExportFormat } from '../../../core/export/microCardExporter';
import type { ExportScopeMode } from './constants';

interface UseExportPreviewCanvasParams {
  previewCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  abortControllerRef: React.MutableRefObject<AbortController | null>;
  frame: MicroFrame | null;
  initialScope: ExportScopeMode;
  effectiveTargetFrame: MicroFrame | null;
  singleTimeline: Parameters<typeof drawMicroCardSceneFrame>[1] | null;
  batchTimeline: Parameters<typeof drawBatchMicroCardSceneFrame>[1] | null;
  scopeMode: ExportScopeMode;
  format: MicroCardExportFormat;
  aspectRatio: ExportAspectRatio;
  resolutionScale: MicroExportResolutionScale;
  previewPlaying: boolean;
  comfortPresetActive: boolean;
  setIsExporting: (v: boolean) => void;
}

export function useExportPreviewCanvas({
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
}: UseExportPreviewCanvasParams) {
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
  }, [frame, initialScope, abortControllerRef, setIsExporting]);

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
      if (isCombined && batchTimeline) drawBatchMicroCardSceneFrame(ctx, batchTimeline, tMs, dims, theme);
      else drawMicroCardSceneFrame(ctx, singleTimeline, tMs, dims, theme);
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
      drawAt((now - startPerf) % Math.max(1, durationMs));
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    previewCanvasRef,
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
}

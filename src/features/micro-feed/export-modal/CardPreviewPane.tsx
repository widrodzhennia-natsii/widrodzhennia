import React from 'react';
import { Pause, Play } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import type { ExportAspectRatio } from '../../../core/export/microCardCanvasRenderer';
import type { MicroCardExportFormat } from '../../../core/export/microCardExporter';
import type { ExportScopeMode } from './constants';

interface CardPreviewPaneProps {
  previewCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  dims: { width: number; height: number };
  format: MicroCardExportFormat;
  durationSec: number;
  scopeMode: ExportScopeMode;
  selectedBatchCount: number;
  aspectRatio: ExportAspectRatio;
  previewPlaying: boolean;
  onTogglePreview: () => void;
}

export const CardPreviewPane: React.FC<CardPreviewPaneProps> = ({
  previewCanvasRef,
  dims,
  format,
  durationSec,
  scopeMode,
  selectedBatchCount,
  aspectRatio,
  previewPlaying,
  onTogglePreview,
}) => (
  <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] p-3 flex flex-col items-center gap-2 min-w-0">
    <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
      <span className="font-bold tabular-nums">
        {dims.width}×{dims.height}
        {format === 'image' ? ' · PNG знімок' : ` · ~${durationSec} с`}
        {scopeMode === 'combined' && selectedBatchCount > 1 ? ` (${selectedBatchCount} карток)` : ''}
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
          onClick={onTogglePreview}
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
);

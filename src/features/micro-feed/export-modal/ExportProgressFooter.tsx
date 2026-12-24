import React from 'react';
import { Download } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import {
  downloadExportedBlob,
  MicroCardExportFormat,
  MicroCardExportResult,
} from '../../../core/export/microCardExporter';

interface ExportProgressFooterProps {
  isExporting: boolean;
  statusLabel: string;
  progressPct: number;
  errorMsg: string | null;
  results: MicroCardExportResult[];
  format: MicroCardExportFormat;
  onClose: () => void;
  onStartExport: () => void;
}

export const ExportProgressFooter: React.FC<ExportProgressFooterProps> = ({
  isExporting,
  statusLabel,
  progressPct,
  errorMsg,
  results,
  format,
  onClose,
  onStartExport,
}) => (
  <>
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

    <div className="pt-2 border-t border-[var(--border)] flex flex-wrap justify-between gap-2 min-w-0 max-w-full">
      <Button type="button" variant="outline" onClick={onClose}>
        {isExporting ? 'Скасувати' : 'Закрити'}
      </Button>
      <Button type="button" variant="primary" disabled={isExporting} onClick={onStartExport}>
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
  </>
);

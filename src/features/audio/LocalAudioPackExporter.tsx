import React, { useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { AUDIOBOOK_CATALOG } from '../audiobook/audiobookCatalog';
import { useAudiobookStore } from '../audiobook/useAudiobookStore';
import { formatBytesCompact } from '../../services/storageQuotaService';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';

export interface PortableAudioPackTrack {
  trackId: string;
  title: string;
  mimeType: string;
  sizeBytes: number;
  base64Data: string;
}

export interface PortableAudioPackManifest {
  format: 'nush-audio-pack/v1';
  createdAt: string;
  packName: string;
  tracks: PortableAudioPackTrack[];
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Не вдалося прочитати аудіофайл'));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'audio/ogg' });
}

export const LocalAudioPackExporter: React.FC = () => {
  const { cachedTracks, getCachedTrackBlob, attachUserAudioFile } = useAudiobookStore();
  const { notify } = useFeedbackStore();

  const [packName, setPackName] = useState('Мій аудіопак для класу');
  const [stagedFiles, setStagedFiles] = useState<Record<string, File>>({});
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const importPackInputRef = useRef<HTMLInputElement | null>(null);

  const handleStageFile = (trackId: string, file: File | undefined) => {
    if (!file) return;
    setStagedFiles((prev) => ({ ...prev, [trackId]: file }));
  };

  const stagedEntries = AUDIOBOOK_CATALOG.map((work) => {
    const staged = stagedFiles[work.id];
    const cached = cachedTracks[work.id];
    return {
      work,
      staged,
      cached,
      readySize: staged?.size ?? cached?.sizeBytes ?? 0,
      sourceKind: staged ? 'Новий файл' : cached ? 'Із кешу браузера' : null,
    };
  });

  const readyCount = stagedEntries.filter((e) => e.sourceKind !== null).length;
  const totalPackBytes = stagedEntries.reduce((acc, e) => acc + e.readySize, 0);

  const handleExportPack = async () => {
    if (readyCount === 0 || isExporting) return;
    setIsExporting(true);
    try {
      const tracks: PortableAudioPackTrack[] = [];
      for (const entry of stagedEntries) {
        let blob: Blob | null = entry.staged || null;
        let mimeType = entry.staged?.type || entry.cached?.mimeType || 'audio/ogg';
        if (!blob && entry.cached) {
          blob = await getCachedTrackBlob(entry.work.id);
        }
        if (!blob) continue;

        const base64Data = await blobToBase64(blob);
        tracks.push({
          trackId: entry.work.id,
          title: entry.work.title,
          mimeType,
          sizeBytes: blob.size,
          base64Data,
        });
      }

      if (tracks.length === 0) {
        notify('Додайте хоча б один файл або завантажте доріжку в кеш перед експортом.', 'warning');
        return;
      }

      const manifest: PortableAudioPackManifest = {
        format: 'nush-audio-pack/v1',
        createdAt: new Date().toISOString(),
        packName: packName.trim() || 'Аудіо-картридж',
        tracks,
      };

      const jsonBlob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
      const url = URL.createObjectURL(jsonBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nush-audio-pack-${new Date().toISOString().slice(0, 10)}.nush-audio.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      notify(
        `📦 Аудіо-картридж експортовано (${tracks.length} доріжок, ${formatBytesCompact(jsonBlob.size)}).`,
        'success'
      );
    } catch {
      notify('Не вдалося сформувати переносний аудіо-картридж.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportPack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<PortableAudioPackManifest>;
      if (parsed.format !== 'nush-audio-pack/v1' || !Array.isArray(parsed.tracks)) {
        notify('Невідомий формат файлу. Оберіть архів .nush-audio.json.', 'error');
        return;
      }

      let restored = 0;
      for (const tr of parsed.tracks) {
        if (!tr?.trackId || !tr?.base64Data) continue;
        const blob = base64ToBlob(tr.base64Data, tr.mimeType || 'audio/ogg');
        const restoredFile = new File([blob], `${tr.trackId}.ogg`, {
          type: tr.mimeType || 'audio/ogg',
        });
        await attachUserAudioFile(tr.trackId, tr.title || tr.trackId, restoredFile);
        restored++;
      }

      notify(`📥 Імпортовано доріжок у офлайн-кеш: ${restored}.`, 'success');
    } catch {
      notify('Не вдалося розпакувати аудіо-картридж.', 'error');
    } finally {
      setIsImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2.5 text-xs min-w-0 max-w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
        <div className="space-y-0.5 min-w-0">
          <div className="font-extrabold text-[var(--primary-dark)]">
            📦 Локальний аудіо-картридж (для вчителя та батьків)
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Зберіть власні MP3/OGG/Opus записи в один переносний офлайн-файл <code>.nush-audio.json</code> або розпакуйте готовий пакет на пристрої учня.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <input
            ref={importPackInputRef}
            type="file"
            accept=".json,.nush-audio.json,application/json"
            onChange={handleImportPack}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isImporting}
            onClick={() => importPackInputRef.current?.click()}
          >
            {isImporting ? 'Розпакування…' : '📥 Імпорт .nush-audio.json'}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={readyCount === 0 || isExporting}
            onClick={handleExportPack}
          >
            {isExporting
              ? 'Пакування…'
              : `📤 Експорт (${readyCount} · ${formatBytesCompact(totalPackBytes)})`}
          </Button>
        </div>
      </div>

      <label className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
        <span>Назва пакета:</span>
        <input
          type="text"
          value={packName}
          onChange={(e) => setPackName(e.target.value)}
          className="input-field py-1 text-xs flex-1 min-w-[180px]"
          placeholder="Наприклад: Читанка 5 клас — диктанти"
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {stagedEntries.map(({ work, staged, cached, readySize, sourceKind }) => (
          <div
            key={work.id}
            className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex items-center justify-between gap-2 min-w-0"
          >
            <div className="min-w-0 flex-1">
              <div className="font-bold truncate text-[11px]">{work.title}</div>
              <div className="text-[10px] text-[var(--text-muted)] tabular-nums truncate">
                {sourceKind
                  ? `${sourceKind} · ${formatBytesCompact(readySize)}`
                  : 'Не додано (можна прикріпити файл)'}
              </div>
            </div>
            <label className="px-2 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] text-[10px] font-bold cursor-pointer shrink-0">
              {staged || cached ? 'Замінити' : '+ Файл'}
              <input
                type="file"
                accept=".opus,.ogg,.mp3,.m4a,.wav,audio/*"
                className="hidden"
                onChange={(e) => handleStageFile(work.id, e.target.files?.[0])}
              />
            </label>
          </div>
        ))}
      </div>
    </div>
  );
};

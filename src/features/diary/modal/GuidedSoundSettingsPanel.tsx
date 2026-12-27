import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import {
  clearCustomAlertAudio,
  DEFAULT_BREAK_END_PHRASE,
  GuidedSoundMode,
  hasCustomAlertAudio,
  playGuidedAlert,
  saveCustomAlertAudio,
} from '../guidedScheduleAudio';
import type { GuidedHudPosition, GuidedSessionOptions } from '../useGuidedScheduleStore';

interface GuidedSoundSettingsPanelProps {
  options: GuidedSessionOptions;
  onUpdate: (patch: Partial<GuidedSessionOptions>) => void;
  notify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const GuidedSoundSettingsPanel: React.FC<GuidedSoundSettingsPanelProps> = ({
  options,
  onUpdate,
  notify,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [storedAudioName, setStoredAudioName] = useState<string | null>(
    options.customSoundFileName || null
  );
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void hasCustomAlertAudio().then((name) => {
      if (!cancelled) setStoredAudioName(name);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const soundMode: GuidedSoundMode = options.soundMode || 'synth';
  const volume = options.soundVolume ?? 0.7;
  const breakEndPhrase = options.breakEndPhrase ?? DEFAULT_BREAK_END_PHRASE;

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    try {
      const saved = await saveCustomAlertAudio(file);
      setStoredAudioName(saved.fileName);
      onUpdate({ customSoundFileName: saved.fileName, soundMode: 'custom' });
      notify(`Звук «${saved.fileName}» збережено локально.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не вдалося зберегти аудіофайл.';
      setUploadError(msg);
    }
  };

  const handleRemoveAudio = async () => {
    await clearCustomAlertAudio();
    setStoredAudioName(null);
    onUpdate({
      customSoundFileName: undefined,
      soundMode: soundMode === 'custom' ? 'synth' : soundMode,
    });
    notify('Власний аудіосигнал видалено.', 'info');
  };

  const handleTestSound = () => {
    void playGuidedAlert('break_end', {
      mode: soundMode,
      volume,
      breakEndPhrase,
    });
  };

  return (
    <details className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[11px]">
      <summary className="px-2.5 py-1.5 font-extrabold text-[var(--primary-dark)] cursor-pointer select-none">
        🔔 Звукові оповіщення, перерви та вигляд таймера
      </summary>
      <div className="px-2.5 pb-2.5 pt-1.5 space-y-2.5 border-t border-[var(--border)]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="font-bold text-[var(--text-muted)] block">Звуковий сигнал:</span>
            <select
              value={soundMode}
              onChange={(e) => onUpdate({ soundMode: e.target.value as GuidedSoundMode })}
              className="input-field py-1 px-1.5 text-[11px] w-full"
              aria-label="Режим звукових оповіщень"
            >
              <option value="synth">🎵 Синтезована мелодія</option>
              <option value="voice">🗣️ Голосовий заклик (синтез мови)</option>
              <option value="combo">🎵 + 🗣️ Мелодія та фраза</option>
              <option value="custom">📂 Власний файл зі сховища</option>
              <option value="silent">🔇 Без звуку</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-bold text-[var(--text-muted)] block">
              Гучність: {Math.round(volume * 100)}%
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => onUpdate({ soundVolume: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
              aria-label="Гучність оповіщень"
            />
          </label>
        </div>

        {(soundMode === 'voice' || soundMode === 'combo') && (
          <label className="space-y-1 block">
            <span className="font-bold text-[var(--text-muted)] block">
              Фраза на завершення перерви:
            </span>
            <input
              type="text"
              value={breakEndPhrase}
              onChange={(e) => onUpdate({ breakEndPhrase: e.target.value })}
              placeholder={DEFAULT_BREAK_END_PHRASE}
              className="input-field py-1 px-2 text-[11px] w-full"
              maxLength={120}
            />
          </label>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
            onChange={handleUploadAudio}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            📂 Обрати свій звук (до 4 МБ)
          </Button>
          {storedAudioName && (
            <>
              <span className="text-[11px] font-semibold text-[var(--text)] break-all">
                {storedAudioName}
              </span>
              <button
                type="button"
                onClick={handleRemoveAudio}
                className="text-[11px] font-bold text-[var(--err-text)] underline cursor-pointer"
              >
                Видалити
              </button>
            </>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={soundMode === 'silent'}
            onClick={handleTestSound}
          >
            🔊 Перевірити
          </Button>
        </div>

        {uploadError && (
          <div className="text-[11px] font-bold text-[var(--err-text)]">{uploadError}</div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-[var(--border)]">
          <label className="flex items-center gap-1.5 font-bold text-[var(--text)] cursor-pointer">
            <input
              type="checkbox"
              checked={options.fullBreakTimer !== false}
              onChange={(e) => onUpdate({ fullBreakTimer: e.target.checked })}
              className="w-3.5 h-3.5 accent-[var(--accent)]"
            />
            <span>Повний таймер перерви (у хвилинах)</span>
          </label>

          <label className="flex items-center gap-1.5 font-bold text-[var(--text)] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(options.skipLastBreak)}
              onChange={(e) => onUpdate({ skipLastBreak: e.target.checked })}
              className="w-3.5 h-3.5 accent-[var(--accent)]"
            />
            <span>Без перерви після останнього уроку</span>
          </label>

          <label className="flex items-center gap-1.5 font-bold text-[var(--text)] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(options.hudCollapsed)}
              onChange={(e) => onUpdate({ hudCollapsed: e.target.checked })}
              className="w-3.5 h-3.5 accent-[var(--accent)]"
            />
            <span>Згортати таймер у компактний чип</span>
          </label>

          <label className="flex items-center gap-1.5 font-bold text-[var(--text)]">
            <span className="shrink-0 text-[var(--text-muted)]">Позиція:</span>
            <select
              value={options.hudPosition || 'bottom'}
              onChange={(e) =>
                onUpdate({ hudPosition: e.target.value as GuidedHudPosition })
              }
              className="input-field py-0.5 px-1.5 text-[11px] flex-1"
            >
              <option value="bottom">Знизу праворуч</option>
              <option value="top">Згори праворуч</option>
            </select>
          </label>
        </div>
      </div>
    </details>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../ui/Button';
import { JournalEntry } from '../../core/contracts/profile.contract';
import { useFeedbackStore } from '../../core/state/useFeedbackStore';
import {
  BackupManifest,
  exportFullBackupArchive,
  inspectBackupArchive,
  restoreFullBackupArchive,
} from '../../services/fullBackupService';
import {
  clearCachedMediaAssetsOnly,
  formatBytesCompact,
  getStorageQuotaSnapshot,
  requestPersistentStorage,
  StorageQuotaSnapshot,
} from '../../services/storageQuotaService';
import { LearningRhythmCompass } from '../../features/analytics/LearningRhythmCompass';

interface ProfileBackupAndDataTabProps {
  journal: JournalEntry[];
}

export const ProfileBackupAndDataTab: React.FC<ProfileBackupAndDataTabProps> = ({ journal }) => {
  const { notify } = useFeedbackStore();
  const [backupPassword, setBackupPassword] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [restoreMode, setRestoreMode] = useState<'merge' | 'overwrite'>('merge');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [inspectedManifest, setInspectedManifest] = useState<BackupManifest | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [quota, setQuota] = useState<StorageQuotaSnapshot | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshQuota = () => {
    getStorageQuotaSnapshot()
      .then((snap) => setQuota(snap))
      .catch(() => {});
  };

  useEffect(() => {
    refreshQuota();
  }, []);

  const handleExportEduBackup = async () => {
    setIsBusy(true);
    try {
      const { blob, filename, manifest } = await exportFullBackupArchive(backupPassword);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      notify(
        manifest.encrypted
          ? '🔐 Зашифрований архів .edu-backup збережено на пристрій.'
          : '📦 Повну резервну копію .edu-backup збережено на пристрій.',
        'success'
      );
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Не вдалося сформувати резервну копію.', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await inspectBackupArchive(file);
      setPendingFile(file);
      setInspectedManifest(res.manifest);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Файл не відповідає формату .edu-backup.', 'error');
      setPendingFile(null);
      setInspectedManifest(null);
    } finally {
      e.target.value = '';
    }
  };

  const handleRestoreConfirmed = async () => {
    if (!pendingFile) return;
    setIsBusy(true);
    try {
      const restored = await restoreFullBackupArchive(pendingFile, {
        mode: restoreMode,
        password: restorePassword,
      });
      notify(
        `✅ Дані «${restored.stats.studentName}» відновлено! Перезавантаження інтерфейсу...`,
        'success'
      );
      setPendingFile(null);
      setInspectedManifest(null);
      setRestorePassword('');
      window.setTimeout(() => window.location.reload(), 700);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Помилка відновлення бекапу.', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRequestPersist = async () => {
    const ok = await requestPersistentStorage();
    refreshQuota();
    notify(
      ok
        ? '🛡️ Браузер закріпив постійне локальне сховище для ваших уроків.'
        : 'ℹ️ Браузер керує квотою автоматично (спробуйте додати сайт як PWA).',
      ok ? 'success' : 'info'
    );
  };

  const handleClearMediaCache = async () => {
    const cleared = await clearCachedMediaAssetsOnly();
    refreshQuota();
    notify(`🧹 Очищено кешованих медіа-файлів: ${cleared}. Прогрес збережено.`, 'info');
  };

  return (
    <div className="space-y-4">
      {/* 1. Unified Encrypted Backup */}
      <section className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2.5 text-xs">
        <div className="font-extrabold text-[var(--primary-dark)]">
          🔐 Єдина офлайн-копія (.edu-backup) для перенесення між пристроями
        </div>
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
          Зберігає профіль, рахунки, налаштування комфорту, FSRS-картки, глосарій, PBL-проєкти та кастомні курси в один архів.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="password"
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={backupPassword}
            onChange={(e) => setBackupPassword(e.target.value)}
            placeholder="Пароль шифрування AES-GCM (необов’язково)"
            className="input-field py-1.5 text-xs flex-1 min-w-[200px]"
          />
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isBusy}
            onClick={handleExportEduBackup}
          >
            📦 Зберегти .edu-backup
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".edu-backup,.zip"
            onChange={handleSelectBackupFile}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={() => fileInputRef.current?.click()}
          >
            📥 Відкрити .edu-backup
          </Button>
        </div>

        {inspectedManifest && pendingFile && (
          <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--hl-bg)] border border-[var(--hl-border)] space-y-2">
            <div className="font-extrabold text-[var(--hl-text)]">
              Попередній перегляд архіву: {inspectedManifest.stats.studentName} (v{inspectedManifest.appVersion})
            </div>
            <div className="text-[11px] text-[var(--text)] tabular-nums">
              Створено: {new Date(inspectedManifest.createdAt).toLocaleString('uk-UA')} · Тем: {inspectedManifest.stats.questsCount} · FSRS: {inspectedManifest.stats.srsCardsCount} · Проєктів PBL: {inspectedManifest.stats.pblProjectsCount} · Курсів: {inspectedManifest.stats.campaignsCount}
              {typeof inspectedManifest.stats.studentNotesCount === 'number'
                ? ` · Нотаток: ${inspectedManifest.stats.studentNotesCount}`
                : ''}
              {typeof inspectedManifest.stats.diaryEntriesCount === 'number'
                ? ` · Записів щоденника: ${inspectedManifest.stats.diaryEntriesCount}`
                : ''}
            </div>

            {inspectedManifest.encrypted && (
              <input
                type="password"
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={restorePassword}
                onChange={(e) => setRestorePassword(e.target.value)}
                placeholder="Введіть пароль для розшифрування..."
                className="input-field py-1.5 text-xs w-full"
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer">
                <input
                  type="radio"
                  name="backupRestoreMode"
                  checked={restoreMode === 'merge'}
                  onChange={() => setRestoreMode('merge')}
                />
                <span>Об’єднати зі свіжими</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer">
                <input
                  type="radio"
                  name="backupRestoreMode"
                  checked={restoreMode === 'overwrite'}
                  onChange={() => setRestoreMode('overwrite')}
                />
                <span>Повна заміна</span>
              </label>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isBusy}
                onClick={handleRestoreConfirmed}
              >
                ✅ Відновити дані
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setPendingFile(null);
                  setInspectedManifest(null);
                }}
              >
                Скасувати
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* 2. Storage Quota Monitor */}
      {quota && (
        <section className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold text-[var(--primary-dark)]">
              💽 Локальне сховище браузера (Storage Quota)
            </span>
            <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
              {quota.isPersisted ? '🛡️ Захищене (Persistent)' : 'Звичайне'}
            </span>
          </div>
          {quota.supported ? (
            <div className="space-y-1">
              <div className="text-[11px] text-[var(--text)] tabular-nums">
                Використано: <strong>{formatBytesCompact(quota.usageBytes)}</strong> із{' '}
                <strong>{formatBytesCompact(quota.quotaBytes)}</strong> ({quota.percentUsed}%) · Кешованих медіа: {quota.assetsCount} ({formatBytesCompact(quota.assetsBytes)})
              </div>
              {quota.percentUsed >= 80 && (
                <div className="status-panel status-panel--warning text-[11px]">
                  Сховище майже заповнене! Рекомендуємо зберегти <code>.edu-backup</code> або очистити медіа-кеш.
                </div>
              )}
            </div>
          ) : (
            <div className="text-[11px] text-[var(--text-muted)]">
              Оцінка квоти обмежена в цьому браузері. Медіа-асетів у IndexedDB: {quota.assetsCount}.
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {!quota.isPersisted && (
              <Button type="button" variant="outline" size="sm" onClick={handleRequestPersist}>
                🛡️ Захистити дані від автоочищення
              </Button>
            )}
            {quota.assetsCount > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={handleClearMediaCache}>
                🧹 Очистити лише медіа-кеш
              </Button>
            )}
          </div>
        </section>
      )}

      {/* 3. Private Learning Rhythm Compass */}
      <LearningRhythmCompass journal={journal} />
    </div>
  );
};

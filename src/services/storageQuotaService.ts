import { db } from '../core/storage/db';

export interface StorageQuotaSnapshot {
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
  percentUsed: number;
  isPersisted: boolean;
  assetsCount: number;
  assetsBytes: number;
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Б';
  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val < 10 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
}

export async function getStorageQuotaSnapshot(): Promise<StorageQuotaSnapshot> {
  let usageBytes = 0;
  let quotaBytes = 0;
  let supported = false;
  let isPersisted = false;

  if (typeof navigator !== 'undefined' && navigator.storage) {
    if (typeof navigator.storage.estimate === 'function') {
      try {
        const est = await navigator.storage.estimate();
        usageBytes = est.usage ?? 0;
        quotaBytes = est.quota ?? 0;
        supported = true;
      } catch {
        // Ignore browser restriction
      }
    }
    if (typeof navigator.storage.persisted === 'function') {
      try {
        isPersisted = await navigator.storage.persisted();
      } catch {
        // Ignore
      }
    }
  }

  let assetsCount = 0;
  let assetsBytes = 0;
  try {
    const [assets, audiobooks] = await Promise.all([
      db.assets.toArray(),
      db.audiobookCache.toArray(),
    ]);
    assetsCount = assets.length + audiobooks.length;
    assetsBytes =
      assets.reduce((sum, a) => sum + (a.blob?.size || 0), 0) +
      audiobooks.reduce((sum, a) => sum + (a.sizeBytes || a.blob?.size || 0), 0);
  } catch {
    // Ignore Dexie read failure
  }

  const percentUsed =
    quotaBytes > 0 ? Math.min(100, Math.round((usageBytes / quotaBytes) * 1000) / 10) : 0;

  return {
    supported,
    usageBytes,
    quotaBytes,
    percentUsed,
    isPersisted,
    assetsCount,
    assetsBytes,
  };
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }
  return false;
}

export async function clearCachedMediaAssetsOnly(): Promise<number> {
  const [assetsCount, audioCount] = await Promise.all([
    db.assets.count(),
    db.audiobookCache.count(),
  ]);
  await Promise.all([db.assets.clear(), db.audiobookCache.clear()]);
  return assetsCount + audioCount;
}

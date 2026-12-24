import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { db } from '../core/storage/db';
import {
  listStorageKeys,
  readRaw,
  removeStorageKey,
  writeRaw,
} from '../core/storage/safeLocalStorage';
import {
  STORAGE_KEYS,
  isBackupEligibleKey,
} from '../core/storage/storageRegistry';
import { CURRENT_APP_VERSION } from '../resources/versionInfo';

export interface BackupManifest {
  format: 'edu-backup-v1';
  appVersion: string;
  createdAt: string;
  encrypted: boolean;
  stats: {
    studentName: string;
    questsCount: number;
    srsCardsCount: number;
    glossaryTermsCount: number;
    pblProjectsCount: number;
    campaignsCount: number;
    studentNotesCount?: number;
    diaryEntriesCount?: number;
    conceptMasteryCount?: number;
    misconceptionLogsCount?: number;
    microFeedProgressCount?: number;
    localStorageKeysCount: number;
  };
}

export interface BackupInspectResult {
  manifest: BackupManifest;
  rawFiles: Record<string, Uint8Array>;
}

const PBKDF2_ITERATIONS = 100_000;

function collectLocalStorageSnapshot(): Record<string, string> {
  const result: Record<string, string> = {};
  for (const key of listStorageKeys()) {
    if (!isBackupEligibleKey(key)) continue;
    const val = readRaw(key);
    if (val !== null) {
      result[key] = val;
    }
  }
  return result;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptPayload(plainBytes: Uint8Array, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    plainBytes as unknown as BufferSource
  );
  return JSON.stringify({
    alg: 'AES-GCM-256-PBKDF2',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  });
}

async function decryptPayload(encJsonStr: string, password: string): Promise<Uint8Array> {
  const parsed = JSON.parse(encJsonStr);
  if (!parsed?.salt || !parsed?.iv || !parsed?.ciphertext) {
    throw new Error('Пошкоджений зашифрований файл.');
  }
  const salt = base64ToBytes(parsed.salt);
  const iv = base64ToBytes(parsed.iv);
  const ciphertext = base64ToBytes(parsed.ciphertext);
  const key = await deriveAesKey(password, salt);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    ciphertext as unknown as BufferSource
  );
  return new Uint8Array(plainBuffer);
}

export async function exportFullBackupArchive(password?: string): Promise<{
  blob: Blob;
  filename: string;
  manifest: BackupManifest;
}> {
  const lsSnapshot = collectLocalStorageSnapshot();
  const [
    campaigns,
    lessons,
    glossaryTerms,
    srsCards,
    studentNotes,
    bookReaderMarks,
    diaryEntries,
    studyScheduleBlocks,
    conceptMastery,
    misconceptionLogs,
    microFeedProgress,
  ] = await Promise.all([
    db.campaigns.toArray(),
    db.lessons.toArray(),
    db.glossaryTerms.toArray(),
    db.srsCards.toArray(),
    db.studentNotes.toArray(),
    db.bookReaderMarks.toArray(),
    db.diaryEntries.toArray(),
    db.studyScheduleBlocks.toArray(),
    db.conceptMastery.toArray(),
    db.misconceptionLogs.toArray(),
    db.getAllMicroFeedProgress(),
  ]);

  let studentName = 'Учень';
  let questsCount = 0;
  try {
    const rawProfile =
      lsSnapshot[STORAGE_KEYS.PROFILE] ||
      lsSnapshot['nush_profile_storage_v1'] ||
      lsSnapshot['nush_profile_v1'];
    if (rawProfile) {
      const parsedProf = JSON.parse(rawProfile);
      const prof = parsedProf?.state?.profile || parsedProf?.profile || parsedProf;
      if (prof?.studentName) studentName = String(prof.studentName);
      if (Array.isArray(prof?.completedQuestIds)) questsCount = prof.completedQuestIds.length;
    }
  } catch {
    // Ignore parse failure
  }

  let pblProjectsCount = 0;
  try {
    const rawPbl = lsSnapshot[STORAGE_KEYS.PBL_PROJECTS];
    if (rawPbl) {
      const parsedPbl = JSON.parse(rawPbl);
      const arr = parsedPbl?.state?.projects || parsedPbl?.projects;
      if (Array.isArray(arr)) pblProjectsCount = arr.length;
    }
  } catch {
    // Ignore
  }

  const trimmedPass = password?.trim() || '';
  const encrypted = trimmedPass.length > 0;

  const manifest: BackupManifest = {
    format: 'edu-backup-v1',
    appVersion: CURRENT_APP_VERSION,
    createdAt: new Date().toISOString(),
    encrypted,
    stats: {
      studentName,
      questsCount,
      srsCardsCount: srsCards.length,
      glossaryTermsCount: glossaryTerms.length,
      pblProjectsCount,
      campaignsCount: campaigns.length,
      studentNotesCount: studentNotes.length,
      diaryEntriesCount: diaryEntries.length,
      conceptMasteryCount: conceptMastery.length,
      misconceptionLogsCount: misconceptionLogs.length,
      microFeedProgressCount: microFeedProgress.length,
      localStorageKeysCount: Object.keys(lsSnapshot).length,
    },
  };

  const payloadObj = {
    localStorage: lsSnapshot,
    dexie: {
      campaigns,
      lessons,
      glossaryTerms,
      srsCards,
      studentNotes,
      bookReaderMarks,
      diaryEntries,
      studyScheduleBlocks,
      conceptMastery,
      misconceptionLogs,
      microFeedProgress,
    },
  };
  const payloadBytes = strToU8(JSON.stringify(payloadObj));

  const zipFiles: Record<string, Uint8Array> = {
    'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
  };

  if (encrypted) {
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      throw new Error('Шифрування Web Crypto API недоступне у цьому контексті.');
    }
    const encStr = await encryptPayload(payloadBytes, trimmedPass);
    zipFiles['payload.enc'] = strToU8(encStr);
  } else {
    zipFiles['payload.json'] = payloadBytes;
  }

  const zipped = zipSync(zipFiles, { level: 6 });
  const blob = new Blob([zipped as unknown as BlobPart], { type: 'application/octet-stream' });
  const safeName = studentName.replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'learner';
  const dateStamp = new Date().toISOString().slice(0, 10);

  return {
    blob,
    filename: `nush_${safeName}_${dateStamp}.edu-backup`,
    manifest,
  };
}

export async function inspectBackupArchive(file: File): Promise<BackupInspectResult> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const rawFiles = unzipSync(buf);
  const manifestBytes = rawFiles['manifest.json'];
  if (!manifestBytes) {
    throw new Error('Архів не містить manifest.json (неправильний формат .edu-backup).');
  }
  const manifest = JSON.parse(strFromU8(manifestBytes)) as BackupManifest;
  if (manifest.format !== 'edu-backup-v1') {
    throw new Error('Непідтримувана версія резервної копії.');
  }
  return { manifest, rawFiles };
}

export async function restoreFullBackupArchive(
  file: File,
  options: { mode: 'merge' | 'overwrite'; password?: string }
): Promise<BackupManifest> {
  const { manifest, rawFiles } = await inspectBackupArchive(file);
  let payloadBytes: Uint8Array;

  if (manifest.encrypted) {
    const encBytes = rawFiles['payload.enc'];
    if (!encBytes) {
      throw new Error('У зашифрованому архіві відсутній payload.enc.');
    }
    const pwd = options.password?.trim() || '';
    if (!pwd) {
      throw new Error('Для розшифрування цієї резервної копії потрібен пароль.');
    }
    try {
      payloadBytes = await decryptPayload(strFromU8(encBytes), pwd);
    } catch {
      throw new Error('Невірний пароль або пошкоджений шифр резервної копії.');
    }
  } else {
    const plain = rawFiles['payload.json'];
    if (!plain) {
      throw new Error('В архіві відсутній payload.json.');
    }
    payloadBytes = plain;
  }

  let parsedPayload: unknown;
  try {
    parsedPayload = JSON.parse(strFromU8(payloadBytes));
  } catch {
    throw new Error('Пошкоджений payload.json у резервній копії.');
  }
  if (!parsedPayload || typeof parsedPayload !== 'object' || Array.isArray(parsedPayload)) {
    throw new Error('Некоректна структура даних у резервній копії.');
  }
  const payload = parsedPayload as Record<string, unknown>;
  const lsData =
    payload.localStorage && typeof payload.localStorage === 'object' && !Array.isArray(payload.localStorage)
      ? (payload.localStorage as Record<string, unknown>)
      : {};
  const dexieData =
    payload.dexie && typeof payload.dexie === 'object' && !Array.isArray(payload.dexie)
      ? (payload.dexie as Record<string, unknown>)
      : {};

  // Snapshot current eligible localStorage entries so any write failure rolls back cleanly
  const rollbackSnapshot = new Map<string, string>();
  const existingEligibleKeys = listStorageKeys().filter((k) => isBackupEligibleKey(k));
  for (const k of existingEligibleKeys) {
    const prevVal = readRaw(k);
    if (prevVal !== null) {
      rollbackSnapshot.set(k, prevVal);
    }
  }

  const restoreLocalStorageRollback = () => {
    const afterKeys = listStorageKeys().filter((k) => isBackupEligibleKey(k));
    for (const k of afterKeys) {
      if (!rollbackSnapshot.has(k)) {
        removeStorageKey(k);
      }
    }
    rollbackSnapshot.forEach((prevVal, k) => {
      writeRaw(k, prevVal);
    });
  };

  try {
    if (options.mode === 'overwrite') {
      for (const k of existingEligibleKeys) {
        const res = removeStorageKey(k);
        if (!res.ok) {
          throw new Error('Не вдалося очистити сховище перед відновленням.');
        }
      }
    }

    for (const [k, v] of Object.entries(lsData)) {
      if (!isBackupEligibleKey(k) || typeof v !== 'string') continue;

      let valueToWrite = v;
      if (options.mode === 'merge') {
        const currentRaw = readRaw(k);
        if (currentRaw !== null && k === STORAGE_KEYS.PBL_PROJECTS) {
          try {
            const cur = JSON.parse(currentRaw || '{}');
            const inc = JSON.parse(v);
            const curArr = Array.isArray(cur?.state?.projects)
              ? (cur.state.projects as Array<{ id?: unknown }>)
              : [];
            const incArr = Array.isArray(inc?.state?.projects)
              ? (inc.state.projects as Array<{ id?: unknown }>)
              : [];
            const seen = new Set(curArr.map((p) => p.id));
            const merged = [...curArr, ...incArr.filter((p) => !seen.has(p.id))];
            valueToWrite = JSON.stringify({
              ...cur,
              state: { ...(cur.state || {}), projects: merged },
            });
          } catch {
            // Fallback to incoming value
          }
        }
      }

      const writeRes = writeRaw(k, valueToWrite);
      if (!writeRes.ok) {
        throw new Error(
          writeRes.reason === 'quota'
            ? 'Недостатньо місця у браузері для відновлення резервної копії. Попередні дані збережено.'
            : 'Сховище браузера недоступне. Попередні дані збережено.'
        );
      }
    }
  } catch (err) {
    restoreLocalStorageRollback();
    throw err;
  }

  await db.transaction(
    'rw',
    [
      db.campaigns,
      db.lessons,
      db.glossaryTerms,
      db.srsCards,
      db.studentNotes,
      db.bookReaderMarks,
      db.diaryEntries,
      db.studyScheduleBlocks,
      db.conceptMastery,
      db.misconceptionLogs,
      db.microFeedProgress,
    ],
    async () => {
      if (options.mode === 'overwrite') {
        await Promise.all([
          db.campaigns.clear(),
          db.lessons.clear(),
          db.glossaryTerms.clear(),
          db.srsCards.clear(),
          db.studentNotes.clear(),
          db.bookReaderMarks.clear(),
          db.diaryEntries.clear(),
          db.studyScheduleBlocks.clear(),
          db.conceptMastery.clear(),
          db.misconceptionLogs.clear(),
          db.microFeedProgress.clear(),
        ]);
      }
      if (Array.isArray(dexieData.campaigns) && dexieData.campaigns.length > 0) {
        await db.campaigns.bulkPut(dexieData.campaigns);
      }
      if (Array.isArray(dexieData.lessons) && dexieData.lessons.length > 0) {
        await db.lessons.bulkPut(dexieData.lessons);
      }
      if (Array.isArray(dexieData.glossaryTerms) && dexieData.glossaryTerms.length > 0) {
        await db.glossaryTerms.bulkPut(dexieData.glossaryTerms);
      }
      if (Array.isArray(dexieData.srsCards) && dexieData.srsCards.length > 0) {
        await db.srsCards.bulkPut(dexieData.srsCards);
      }
      if (Array.isArray(dexieData.studentNotes) && dexieData.studentNotes.length > 0) {
        await db.studentNotes.bulkPut(dexieData.studentNotes);
      }
      if (Array.isArray(dexieData.bookReaderMarks) && dexieData.bookReaderMarks.length > 0) {
        await db.bookReaderMarks.bulkPut(dexieData.bookReaderMarks);
      }
      if (Array.isArray(dexieData.diaryEntries) && dexieData.diaryEntries.length > 0) {
        await db.diaryEntries.bulkPut(dexieData.diaryEntries);
      }
      if (Array.isArray(dexieData.studyScheduleBlocks) && dexieData.studyScheduleBlocks.length > 0) {
        await db.studyScheduleBlocks.bulkPut(dexieData.studyScheduleBlocks);
      }
      if (Array.isArray(dexieData.conceptMastery) && dexieData.conceptMastery.length > 0) {
        await db.conceptMastery.bulkPut(dexieData.conceptMastery);
      }
      if (Array.isArray(dexieData.misconceptionLogs) && dexieData.misconceptionLogs.length > 0) {
        await db.misconceptionLogs.bulkPut(dexieData.misconceptionLogs);
      }
      if (Array.isArray(dexieData.microFeedProgress) && dexieData.microFeedProgress.length > 0) {
        await db.microFeedProgress.bulkPut(dexieData.microFeedProgress);
      }
    }
  );

  return manifest;
}

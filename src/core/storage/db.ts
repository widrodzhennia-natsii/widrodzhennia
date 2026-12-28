import Dexie, { type Table } from 'dexie';
import type {
  MicroCardPack,
  MicroDictionaryKind,
  MicroFeedCategoryId,
  StoredDictionaryEntry,
  StoredMicroFeedProgress,
} from '../contracts/microFeed.contract';
import { canonicalizeSubjectRef } from '../pedagogy/subjectIdentity';
import type { StoredCanvasGame } from '../contracts/canvasGame.contract';
import {
  registerImportedCanvasGame,
  unregisterImportedCanvasGames,
} from '../ingestion/canvasGameAvailabilityStore';
export type { MicroCardPack, StoredCanvasGame, StoredDictionaryEntry, StoredMicroFeedProgress };

export interface StoredCampaign {
  id: string;
  title: string;
  grade: string | number;
  subject: string;
  description: string;
  version: string;
  author: string;
  createdAt: number;
}

export interface StoredLesson {
  id: string;
  campaignId: string;
  title: string;
  description: string;
  islandStageName: string;
  pipeline: any[];
  order: number;
}

export interface StoredAsset {
  path: string;
  campaignId?: string;
  mimeType: string;
  blob: Blob;
  createdAt: number;
}

export interface StoredGlossaryTerm {
  id: string;
  term: string;
  subjectId: string;
  category: 'formula' | 'orthogram' | 'term' | 'rule';
  summary: string;
  example?: string;
  feynmanPrompt?: string;
  keywords?: string;
  updatedAt: number;
}

export type FsrsRating = 1 | 2 | 3 | 4; // 1: Знову, 2: Важко, 3: Добре, 4: Легко
export type FsrsCardState = 'new' | 'learning' | 'review' | 'relearning';

export interface StoredSrsCard {
  id: string;
  termId: string;
  termTitle: string;
  subjectId: string;
  gradeId?: string;
  intervalDays: number;
  repetitions: number;
  feynmanNote: string;
  checklistDoneCount: number;
  lastReviewedAt: number;
  nextReviewAt: number;
  stability?: number;
  difficulty?: number;
  lapses?: number;
  state?: FsrsCardState;
  lastRating?: FsrsRating;
}

export interface StoredConceptMastery {
  conceptId: string;
  conceptLabel: string;
  subjectId: string;
  gradeId?: string;
  masteryScore: number; // 0..1
  attemptsCount: number;
  firstTrySuccessCount: number;
  hintsUsedCount: number;
  avgResponseMs: number;
  lastPracticedAt: number;
}

export interface StoredMisconceptionRecord {
  id: string;
  misconceptionTag: string;
  title: string;
  explanation: string;
  subjectId: string;
  gradeId?: string;
  conceptId?: string;
  occurrences: number;
  resolved: boolean;
  lastSeenAt: number;
  sampleWrongAnswer?: string;
}

export type StudentNoteType = 'thought' | 'rule' | 'question' | 'conclusion' | 'oral';

export interface StudentNoteContextRef {
  gradeId?: string;
  subjectId?: string;
  subjectTitle?: string;
  chapterId?: string;
  lessonId?: string;
  lessonTitle?: string;
  stepIndex?: number;
}

export interface StoredStudentNote {
  id: string;
  text: string;
  noteType: StudentNoteType;
  oralPracticeDone?: boolean;
  contextRef: StudentNoteContextRef;
  createdAt: number;
  updatedAt: number;
}

export interface StoredBookReaderMark {
  id: string;
  lessonId: string;
  stepId: string;
  stepIndex: number;
  kind: 'bookmark' | 'highlight' | 'margin_note';
  highlightText?: string;
  noteText?: string;
  createdAt: number;
  updatedAt: number;
}

export type DiaryMood = 'calm' | 'curious' | 'tired' | 'proud';

export interface StoredDiaryEntry {
  id: string;
  dateKey: string;
  kind: 'auto_lesson' | 'auto_task' | 'manual_note';
  gradeId?: string;
  subjectId?: string;
  subjectTitle?: string;
  lessonId?: string;
  lessonTitle?: string;
  chapterIndex?: number;
  durationMin?: number;
  hintsUsed?: number;
  summaryText: string;
  mood?: DiaryMood;
  reflectionText?: string;
  parentNote?: string;
  linkedNoteIds?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface StoredStudyScheduleBlock {
  id: string;
  dayOfWeek: number; // 1 (Пн) .. 7 (Нд)
  dateKey?: string;
  gradeId: string;
  subjectId: string;
  subjectTitle: string;
  lessonId?: string;
  lessonTitle?: string;
  chapterIndex?: number;
  durationMin: number;
  breakAfterMin: number;
  blockKind?: 'lesson' | 'fsrs_review';
  somaticActivity?: 'eye_eight' | 'double_sigh' | 'muscle_squeeze' | 'vocal_humming' | 'vowel_sound_flow';
  somaticScenarioId?: string;
  somaticLabel?: string;
  reviewHint?: string;
  status: 'planned' | 'completed' | 'moved';
  order: number;
  createdAt: number;
}

export interface StoredAudiobookCache {
  id: string;
  trackId: string;
  title: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  isUserFile: boolean;
  updatedAt: number;
}

export class EduCombineDatabase extends Dexie {
  campaigns!: Table<StoredCampaign, string>;
  lessons!: Table<StoredLesson, string>;
  assets!: Table<StoredAsset, string>;
  glossaryTerms!: Table<StoredGlossaryTerm, string>;
  srsCards!: Table<StoredSrsCard, string>;
  studentNotes!: Table<StoredStudentNote, string>;
  bookReaderMarks!: Table<StoredBookReaderMark, string>;
  diaryEntries!: Table<StoredDiaryEntry, string>;
  studyScheduleBlocks!: Table<StoredStudyScheduleBlock, string>;
  audiobookCache!: Table<StoredAudiobookCache, string>;
  conceptMastery!: Table<StoredConceptMastery, string>;
  misconceptionLogs!: Table<StoredMisconceptionRecord, string>;
  microFeedProgress!: Table<StoredMicroFeedProgress, string>;
  microCardPacks!: Table<MicroCardPack, string>;
  dictionaryEntries!: Table<StoredDictionaryEntry, string>;
  canvasGames!: Table<StoredCanvasGame, string>;

  constructor() {
    super('EduCombineDatabase');
    this.version(1).stores({
      campaigns: 'id, title, grade, subject, version',
      lessons: 'id, campaignId, title, order',
      assets: 'path, campaignId, mimeType, createdAt',
    });
    this.version(2).stores({
      campaigns: 'id, title, grade, subject, version',
      lessons: 'id, campaignId, title, order',
      assets: 'path, campaignId, mimeType, createdAt',
      glossaryTerms: 'id, term, subjectId, category, updatedAt',
      srsCards: 'id, termId, subjectId, intervalDays, nextReviewAt',
    });
    this.version(3).stores({
      campaigns: 'id, title, grade, subject, version',
      lessons: 'id, campaignId, title, order',
      assets: 'path, campaignId, mimeType, createdAt',
      glossaryTerms: 'id, term, subjectId, category, updatedAt',
      srsCards: 'id, termId, subjectId, intervalDays, nextReviewAt',
      studentNotes: 'id, noteType, updatedAt, createdAt',
      bookReaderMarks: 'id, lessonId, stepIndex, kind, updatedAt',
      diaryEntries: 'id, dateKey, kind, subjectId, lessonId, createdAt',
      studyScheduleBlocks: 'id, dayOfWeek, status, order, createdAt',
      audiobookCache: 'id, trackId, updatedAt',
    });
    this.version(4).stores({
      campaigns: 'id, title, grade, subject, version',
      lessons: 'id, campaignId, title, order',
      assets: 'path, campaignId, mimeType, createdAt',
      glossaryTerms: 'id, term, subjectId, category, updatedAt',
      srsCards: 'id, termId, subjectId, intervalDays, nextReviewAt',
      studentNotes: 'id, noteType, updatedAt, createdAt',
      bookReaderMarks: 'id, lessonId, stepIndex, kind, updatedAt',
      diaryEntries: 'id, dateKey, kind, subjectId, lessonId, createdAt',
      studyScheduleBlocks: 'id, dayOfWeek, status, order, createdAt',
      audiobookCache: 'id, trackId, updatedAt',
      conceptMastery: 'conceptId, subjectId, masteryScore, lastPracticedAt',
      misconceptionLogs: 'id, misconceptionTag, subjectId, resolved, occurrences, lastSeenAt',
    });
    this.version(5).stores({
      campaigns: 'id, title, grade, subject, version',
      lessons: 'id, campaignId, title, order',
      assets: 'path, campaignId, mimeType, createdAt',
      glossaryTerms: 'id, term, subjectId, category, updatedAt',
      srsCards: 'id, termId, subjectId, intervalDays, nextReviewAt',
      studentNotes: 'id, noteType, updatedAt, createdAt',
      bookReaderMarks: 'id, lessonId, stepIndex, kind, updatedAt',
      diaryEntries: 'id, dateKey, kind, subjectId, lessonId, createdAt',
      studyScheduleBlocks: 'id, dayOfWeek, status, order, createdAt',
      audiobookCache: 'id, trackId, updatedAt',
      conceptMastery: 'conceptId, subjectId, masteryScore, lastPracticedAt',
      misconceptionLogs: 'id, misconceptionTag, subjectId, resolved, occurrences, lastSeenAt',
      microFeedProgress: 'frameId, gradeId, subjectId, chapterId, conceptId, chainId, lastSeenAt, cooldownUntil',
    });
    this.version(6).stores({
      campaigns: 'id, title, grade, subject, version',
      lessons: 'id, campaignId, title, order',
      assets: 'path, campaignId, mimeType, createdAt',
      glossaryTerms: 'id, term, subjectId, category, updatedAt',
      srsCards: 'id, termId, subjectId, intervalDays, nextReviewAt',
      studentNotes: 'id, noteType, updatedAt, createdAt',
      bookReaderMarks: 'id, lessonId, stepIndex, kind, updatedAt',
      diaryEntries: 'id, dateKey, kind, subjectId, lessonId, createdAt',
      studyScheduleBlocks: 'id, dayOfWeek, status, order, createdAt',
      audiobookCache: 'id, trackId, updatedAt',
      conceptMastery: 'conceptId, subjectId, masteryScore, lastPracticedAt',
      misconceptionLogs: 'id, misconceptionTag, subjectId, resolved, occurrences, lastSeenAt',
      microFeedProgress: 'frameId, gradeId, subjectId, chapterId, conceptId, chainId, lastSeenAt, cooldownUntil',
      microCardPacks: 'id, category, scope, langCode, gradeId, subjectId, isEnabled, updatedAt',
      dictionaryEntries: 'id, packId, kind, langCode, category, normalizedWord, [kind+normalizedWord], updatedAt',
    });
    this.version(7).stores({
      campaigns: 'id, title, grade, subject, version',
      lessons: 'id, campaignId, title, order',
      assets: 'path, campaignId, mimeType, createdAt',
      glossaryTerms: 'id, term, subjectId, category, updatedAt',
      srsCards: 'id, termId, subjectId, intervalDays, nextReviewAt',
      studentNotes: 'id, noteType, updatedAt, createdAt',
      bookReaderMarks: 'id, lessonId, stepIndex, kind, updatedAt',
      diaryEntries: 'id, dateKey, kind, subjectId, lessonId, createdAt',
      studyScheduleBlocks: 'id, dayOfWeek, status, order, createdAt',
      audiobookCache: 'id, trackId, updatedAt',
      conceptMastery: 'conceptId, subjectId, masteryScore, lastPracticedAt',
      misconceptionLogs: 'id, misconceptionTag, subjectId, resolved, occurrences, lastSeenAt',
      microFeedProgress: 'frameId, gradeId, subjectId, chapterId, conceptId, chainId, lastSeenAt, cooldownUntil',
      microCardPacks: 'id, category, scope, langCode, gradeId, subjectId, isEnabled, updatedAt',
      dictionaryEntries: 'id, packId, kind, langCode, category, normalizedWord, [kind+normalizedWord], updatedAt',
      canvasGames: 'engineId, subjectId, campaignId, sourceKind, updatedAt',
    });
  }

  public async saveCanvasGame(game: StoredCanvasGame): Promise<void> {
    const cleanId = String(game.engineId || '').trim().toLowerCase();
    await this.canvasGames.put({ ...game, engineId: cleanId, updatedAt: Date.now() });
    registerImportedCanvasGame({
      engineId: cleanId,
      title: game.title,
      subjectId: game.subjectId,
    });
  }

  public async getCanvasGame(engineId: string): Promise<StoredCanvasGame | null> {
    const cleanId = String(engineId || '').trim().toLowerCase();
    if (!cleanId) return null;
    return (await this.canvasGames.get(cleanId)) || null;
  }

  public async listCanvasGames(subjectId?: string): Promise<StoredCanvasGame[]> {
    if (!subjectId) return this.canvasGames.toArray();
    return this.canvasGames.where('subjectId').equals(subjectId).toArray();
  }

  public async deleteCanvasGamesByCampaign(campaignId: string): Promise<void> {
    const existing = await this.canvasGames.where('campaignId').equals(campaignId).toArray();
    await this.canvasGames.where('campaignId').equals(campaignId).delete();
    if (existing.length > 0) {
      unregisterImportedCanvasGames(existing.map((g) => g.engineId));
    }
  }

  public async saveAssetBlob(path: string, blob: Blob, mimeType: string, campaignId?: string): Promise<string> {
    const cleanPath = path.replace(/^\.\//, '');
    await this.assets.put({
      path: cleanPath,
      campaignId,
      mimeType,
      blob,
      createdAt: Date.now(),
    });
    return cleanPath;
  }

  public async getAssetBlob(path: string): Promise<Blob | null> {
    const cleanPath = path.replace(/^\.\//, '');
    const record = await this.assets.get(cleanPath);
    return record ? record.blob : null;
  }

  public async saveCampaignData(campaign: StoredCampaign, lessons: StoredLesson[]): Promise<void> {
    await this.transaction('rw', this.campaigns, this.lessons, async () => {
      await this.campaigns.put(campaign);
      for (const lesson of lessons) {
        await this.lessons.put(lesson);
      }
    });
  }

  public async upsertGlossaryTerms(terms: StoredGlossaryTerm[]): Promise<void> {
    if (!terms.length) return;
    await this.glossaryTerms.bulkPut(terms);
  }

  public async getAllGlossaryTerms(): Promise<StoredGlossaryTerm[]> {
    return this.glossaryTerms.toArray();
  }

  public async getAllSrsCards(): Promise<StoredSrsCard[]> {
    const rows = await this.srsCards.orderBy('nextReviewAt').toArray();
    return rows.map((row) => {
      const ref = canonicalizeSubjectRef(row.subjectId, row.gradeId);
      return {
        ...row,
        subjectId: ref.subjectKey,
        gradeId: ref.gradeId ?? row.gradeId,
      };
    });
  }

  public async upsertSrsCard(card: StoredSrsCard): Promise<void> {
    const ref = canonicalizeSubjectRef(card.subjectId, card.gradeId);
    await this.srsCards.put({
      ...card,
      subjectId: ref.subjectKey,
      gradeId: ref.gradeId ?? card.gradeId,
    });
  }

  public async getAllConceptMastery(): Promise<StoredConceptMastery[]> {
    const rows = await this.conceptMastery.toArray();
    return rows.map((row) => {
      const ref = canonicalizeSubjectRef(row.subjectId, row.gradeId);
      return {
        ...row,
        subjectId: ref.subjectKey,
        gradeId: ref.gradeId ?? row.gradeId,
      };
    });
  }

  public async upsertConceptMastery(record: StoredConceptMastery): Promise<void> {
    const ref = canonicalizeSubjectRef(record.subjectId, record.gradeId);
    await this.conceptMastery.put({
      ...record,
      subjectId: ref.subjectKey,
      gradeId: ref.gradeId ?? record.gradeId,
    });
  }

  public async getAllMisconceptionLogs(): Promise<StoredMisconceptionRecord[]> {
    const rows = await this.misconceptionLogs.orderBy('lastSeenAt').reverse().toArray();
    return rows.map((row) => {
      const ref = canonicalizeSubjectRef(row.subjectId, row.gradeId);
      return {
        ...row,
        subjectId: ref.subjectKey,
        gradeId: ref.gradeId ?? row.gradeId,
      };
    });
  }

  public async upsertMisconceptionLog(record: StoredMisconceptionRecord): Promise<void> {
    const ref = canonicalizeSubjectRef(record.subjectId, record.gradeId);
    await this.misconceptionLogs.put({
      ...record,
      subjectId: ref.subjectKey,
      gradeId: ref.gradeId ?? record.gradeId,
    });
  }

  public async getAllMicroFeedProgress(): Promise<StoredMicroFeedProgress[]> {
    try {
      const rows = await this.microFeedProgress.toArray();
      return rows.map((row) => {
        const ref = canonicalizeSubjectRef(row.subjectId, row.gradeId);
        return {
          ...row,
          subjectId: ref.subjectKey,
          gradeId: ref.gradeId || row.gradeId,
        };
      });
    } catch {
      return [];
    }
  }

  public async upsertMicroFeedProgress(record: StoredMicroFeedProgress): Promise<void> {
    try {
      const ref = canonicalizeSubjectRef(record.subjectId, record.gradeId);
      await this.microFeedProgress.put({
        ...record,
        subjectId: ref.subjectKey,
        gradeId: ref.gradeId || record.gradeId,
      });
    } catch {
      // Non-blocking IndexedDB fallback
    }
  }

  public async getAllMicroCardPacks(): Promise<MicroCardPack[]> {
    try {
      return await this.microCardPacks.orderBy('updatedAt').reverse().toArray();
    } catch {
      return [];
    }
  }

  public async upsertMicroCardPack(pack: MicroCardPack): Promise<void> {
    await this.microCardPacks.put(pack);
  }

  public async deleteMicroCardPack(packId: string): Promise<void> {
    await this.transaction('rw', this.microCardPacks, this.dictionaryEntries, async () => {
      await this.microCardPacks.delete(packId);
      await this.dictionaryEntries.where('packId').equals(packId).delete();
    });
  }

  public async importDictionaryEntriesChunked(
    entries: StoredDictionaryEntry[],
    chunkSize: number = 250
  ): Promise<number> {
    if (!entries.length) return 0;
    const safeChunk = Math.max(25, Math.min(1000, chunkSize));
    for (let i = 0; i < entries.length; i += safeChunk) {
      const slice = entries.slice(i, i + safeChunk);
      await this.dictionaryEntries.bulkPut(slice);
    }
    return entries.length;
  }

  public async queryDictionaryEntries(params: {
    kind?: MicroDictionaryKind;
    langCode?: string;
    category?: MicroFeedCategoryId;
    prefix?: string;
    limit?: number;
    offset?: number;
  }): Promise<StoredDictionaryEntry[]> {
    try {
      const prefix = (params.prefix || '').trim().toLowerCase();
      const limit = Math.max(1, Math.min(200, params.limit ?? 40));
      const offset = Math.max(0, params.offset ?? 0);

      let collection = params.kind
        ? prefix
          ? this.dictionaryEntries
              .where('[kind+normalizedWord]')
              .between([params.kind, prefix], [params.kind, `${prefix}\uffff`])
          : this.dictionaryEntries.where('kind').equals(params.kind)
        : prefix
        ? this.dictionaryEntries.where('normalizedWord').startsWith(prefix)
        : this.dictionaryEntries.toCollection();

      if (params.langCode || params.category) {
        collection = collection.filter((row) => {
          if (params.langCode && row.langCode !== params.langCode) return false;
          if (params.category && row.category !== params.category) return false;
          return true;
        });
      }

      return await collection.offset(offset).limit(limit).toArray();
    } catch {
      return [];
    }
  }

  public async deleteDictionaryByKind(kind: MicroDictionaryKind): Promise<number> {
    try {
      return await this.dictionaryEntries.where('kind').equals(kind).delete();
    } catch {
      return 0;
    }
  }

  public async getDictionaryStats(): Promise<{
    total: number;
    estimatedBytes: number;
    byKind: Record<MicroDictionaryKind, number>;
  }> {
    const kinds: MicroDictionaryKind[] = ['orthographic', 'explanatory', 'phraseology', 'foreign'];
    const byKind: Record<MicroDictionaryKind, number> = {
      orthographic: 0,
      explanatory: 0,
      phraseology: 0,
      foreign: 0,
    };
    try {
      const counts = await Promise.all(
        kinds.map((k) => this.dictionaryEntries.where('kind').equals(k).count())
      );
      let total = 0;
      kinds.forEach((k, idx) => {
        byKind[k] = counts[idx] || 0;
        total += byKind[k];
      });
      // ~340 bytes average per entry including indexes
      const estimatedBytes = total * 340;
      return { total, estimatedBytes, byKind };
    } catch {
      return { total: 0, estimatedBytes: 0, byKind };
    }
  }
}

export const db = new EduCombineDatabase();

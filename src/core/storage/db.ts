import Dexie, { type Table } from 'dexie';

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
    return this.srsCards.orderBy('nextReviewAt').toArray();
  }

  public async upsertSrsCard(card: StoredSrsCard): Promise<void> {
    await this.srsCards.put(card);
  }

  public async getAllConceptMastery(): Promise<StoredConceptMastery[]> {
    return this.conceptMastery.toArray();
  }

  public async upsertConceptMastery(record: StoredConceptMastery): Promise<void> {
    await this.conceptMastery.put(record);
  }

  public async getAllMisconceptionLogs(): Promise<StoredMisconceptionRecord[]> {
    return this.misconceptionLogs.orderBy('lastSeenAt').reverse().toArray();
  }

  public async upsertMisconceptionLog(record: StoredMisconceptionRecord): Promise<void> {
    await this.misconceptionLogs.put(record);
  }
}

export const db = new EduCombineDatabase();

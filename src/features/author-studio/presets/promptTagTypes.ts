import {
  EDUCATION_SUBJECT_CATALOG,
  PromptTagBucketId,
  findEducationSubject,
} from '../../../core/curriculum/educationSubjectCatalog';

export type GradeBandId = '1-4' | '5-6' | '7-9' | '10-12';

export type PromptSubjectId =
  | PromptTagBucketId
  | 'algebra'
  | 'geometry'
  | 'logic'
  | 'world_literature'
  | 'foreign_other'
  | 'chemistry'
  | 'geography'
  | 'astronomy'
  | 'ecology'
  | 'world_history'
  | 'civic'
  | 'ethics'
  | 'law'
  | 'economics'
  | 'health'
  | 'custom';

export const ALIAS_PROMPT_ENGINE_IDS = new Set(['measurement-scales', 'khortytsia-cannon']);

export const GRADE_BAND_OPTIONS: Array<{
  id: GradeBandId;
  label: string;
  title: string;
  defaultGradeId: string;
  pedagogicalNotes: string;
}> = [
  {
    id: '1-4',
    label: '1–4 класи',
    title: 'Початкова школа (1–4 класи)',
    defaultGradeId: 'grade-02',
    pedagogicalNotes:
      'Короткі речення (1–2 на блок), наочні схеми без формул зі змінними, соматична пауза кожні 4–5 кроків, без bias_detector.',
  },
  {
    id: '5-6',
    label: '5–6 класи',
    title: 'Адаптаційний цикл (5–6 класи)',
    defaultGradeId: 'grade-05',
    pedagogicalNotes:
      'Повна базова палітра: прості vars-формули, синтаксичний і морфемний розбір, хронологія, фінансова/медійна безпека, прості симулятори.',
  },
  {
    id: '7-9',
    label: '7–9 класи',
    title: 'Базова середня школа (7–9 класи)',
    defaultGradeId: 'grade-08',
    pedagogicalNotes:
      'Усі 15 блоків, графіки функцій, теорема Піфагора, оптика, електрокола, детектор маніпуляцій, розгалужені дилеми з метриками.',
  },
  {
    id: '10-12',
    label: '10–12 класи',
    title: 'Профільна школа (10–12 класи)',
    defaultGradeId: 'grade-10',
    pedagogicalNotes:
      'Мінімум декоративних діалогів, акцент на дослідницькі симуляції (матриці, генетика, аудит даних), багатокрокові розрахунки та логічний рев’ю.',
  },
];

export const PROMPT_SUBJECT_OPTIONS: Array<{ id: PromptSubjectId; label: string }> = [
  { id: 'all', label: 'Усі предмети' },
  ...EDUCATION_SUBJECT_CATALOG.map((subj) => ({
    id: subj.id as PromptSubjectId,
    label: `${subj.icon} ${subj.label}`,
  })),
  { id: 'custom', label: '✨ Власний / інтегрований предмет' },
];

export function gradeIdToBand(gradeId?: string): GradeBandId {
  const num = Number(String(gradeId || '').replace(/[^0-9]/g, ''));
  if (num >= 1 && num <= 4) return '1-4';
  if (num >= 7 && num <= 9) return '7-9';
  if (num >= 10) return '10-12';
  return '5-6';
}

export function normalizePromptSubject(subjectId?: string): PromptSubjectId {
  const raw = String(subjectId || '')
    .replace(/^grade[_-]?\d+[_-]/i, '')
    .trim()
    .toLowerCase();
  if (!raw || raw === 'all' || raw === 'усі') return 'all';
  if (raw === 'custom') return 'custom';
  const found = findEducationSubject(raw);
  return found ? (found.id as PromptSubjectId) : 'all';
}

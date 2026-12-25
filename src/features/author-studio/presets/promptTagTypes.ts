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
    title: '5–6 класи (базовий цикл)',
    defaultGradeId: 'grade-05',
    pedagogicalNotes:
      'Повна базова палітра: прості vars-формули, синтаксичний і морфемний розбір, хронологія, фінансова/медійна безпека, прості симулятори.',
  },
  {
    id: '7-9',
    label: '7–9 класи',
    title: '7–9 класи (середня школа)',
    defaultGradeId: 'grade-08',
    pedagogicalNotes:
      'Усі 15 блоків, графіки функцій, теорема Піфагора, оптика, електрокола, детектор маніпуляцій, розгалужені дилеми з метриками.',
  },
  {
    id: '10-12',
    label: '10–12 класи',
    title: '10–12 класи (профільна школа)',
    defaultGradeId: 'grade-10',
    pedagogicalNotes:
      'Мінімум декоративних діалогів, акцент на дослідницькі симуляції (матриці, генетика, аудит даних), багатокрокові розрахунки та логічний рев’ю.',
  },
];

export type CurriculumProfileId =
  | 'standard'
  | 'advanced'
  | 'stem'
  | 'humanities'
  | 'arts'
  | 'applied';

export const CURRICULUM_PROFILE_OPTIONS: Array<{
  id: CurriculumProfileId;
  label: string;
  promptHint: string;
}> = [
  {
    id: 'standard',
    label: 'Базовий профіль',
    promptHint: 'Збалансована шкільна програма без перевантаження термінами.',
  },
  {
    id: 'advanced',
    label: 'Поглиблений / олімпіадний',
    promptHint: 'Додавай багатокрокові задачі на міркування, контрприклади та докази.',
  },
  {
    id: 'stem',
    label: 'Природничо-математичний (STEM)',
    promptHint: 'Акцент на моделі, обчислення, графіки, досліди та перевірку одиниць вимірювання.',
  },
  {
    id: 'humanities',
    label: 'Гуманітарний / мовний',
    promptHint: 'Акцент на роботу з текстом, аргументацію, порівняння джерел та усне мовлення.',
  },
  {
    id: 'arts',
    label: 'Мистецький / творчий',
    promptHint: 'Акцент на візуальні схеми, композицію, приклади творів, спостереження й творчі міні-завдання.',
  },
  {
    id: 'applied',
    label: 'Практико-життєвий (PISA+)',
    promptHint: 'Прикладні побутові, фінансові та міжпредметні ситуації замість абстрактних вправ.',
  },
];

export const GRADE_NUMBER_OPTIONS: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function extractGradeNum(gradeId?: string): number | undefined {
  const match = String(gradeId || '').match(/(\d{1,2})/);
  if (!match) return undefined;
  const num = Number(match[1]);
  return num >= 1 && num <= 12 ? num : undefined;
}

export function gradeNumberToBand(num: number): GradeBandId {
  if (num <= 4) return '1-4';
  if (num <= 6) return '5-6';
  if (num <= 9) return '7-9';
  return '10-12';
}

export function gradeNumberToId(num: number): string {
  const clamped = Math.min(12, Math.max(1, Math.round(num)));
  return `grade-${String(clamped).padStart(2, '0')}`;
}

export const PROMPT_SUBJECT_OPTIONS: Array<{ id: PromptSubjectId; label: string }> = [
  { id: 'all', label: 'Усі предмети' },
  ...EDUCATION_SUBJECT_CATALOG.map((subj) => ({
    id: subj.id as PromptSubjectId,
    label: `${subj.icon} ${subj.label}`,
  })),
  { id: 'custom', label: '✨ Власний / інтегрований предмет' },
];

export function gradeIdToBand(gradeId?: string): GradeBandId {
  const num = extractGradeNum(gradeId);
  if (num !== undefined) return gradeNumberToBand(num);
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

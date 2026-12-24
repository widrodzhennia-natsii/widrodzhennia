/**
 * Contract specification for Course & Chapter Attribution, Provenance (AI/Human/Third-party),
 * Granular Human Involvement Roles, AI vs Human Share, Per-Modality Breakdown (text, minigames, media),
 * Verification / Endorsement Statuses, Co-authorship across chapters, and Open / Custom Licensing.
 */

export type LicensePresetId =
  | 'cc0'
  | 'cc_by'
  | 'cc_by_sa'
  | 'cc_by_nc'
  | 'cc_by_nc_sa'
  | 'cc_by_nd'
  | 'educational_free'
  | 'all_rights_reserved'
  | 'custom';

export type AiInvolvementKind =
  | 'human_authored'
  | 'ai_assisted'
  | 'ai_generated_reviewed'
  | 'ai_generated'
  | 'third_party';

export type HumanInvolvementRole =
  | 'authoring'
  | 'editing'
  | 'review'
  | 'mentoring'
  | 'normalization';

export type VerificationStatusId =
  | 'unverified'
  | 'testing'
  | 'error_checked'
  | 'expert_approved'
  | 'institution_endorsed';

export type ContentModalityKey = 'text' | 'minigames' | 'tasks' | 'media' | 'audio';

export interface ModalityAttributionItem {
  modality: ContentModalityKey;
  originKind?: AiInvolvementKind;
  aiModel?: string;
  aiSharePercent?: number;
  humanSharePercent?: number;
  note?: string;
}

export interface ContributorEntry {
  name: string;
  role?: string;
  kind?: 'human' | 'ai' | 'organization' | 'hybrid';
  aiModel?: string;
  note?: string;
}

export interface LicensePermissions {
  canCopy?: boolean;
  canModify?: boolean;
  canCommercialUse?: boolean;
  requiresAttribution?: boolean;
  shareAlike?: boolean;
}

export interface ContentAttribution {
  authorLabel?: string;
  creators?: ContributorEntry[];
  originKind?: AiInvolvementKind;
  aiModel?: string;
  humanRoles?: HumanInvolvementRole[];
  aiSharePercent?: number;
  humanSharePercent?: number;
  modalityBreakdown?: ModalityAttributionItem[];
  reviewStatus?: VerificationStatusId;
  reviewedBy?: string;
  endorsedBy?: string;
  reviewNote?: string;
  provenanceNote?: string;
  licenseId?: LicensePresetId | string;
  licenseName?: string;
  licenseUrl?: string;
  licenseSummary?: string;
  permissions?: LicensePermissions;
  sourceTitle?: string;
  sourceUrl?: string;
  version?: string;
  updatedYear?: string;
}

export interface LicensePresetMeta {
  id: LicensePresetId;
  shortCode: string;
  title: string;
  summary: string;
  defaultUrl?: string;
  permissions: Required<LicensePermissions>;
}

export const LICENSE_PRESETS_CATALOG: Record<LicensePresetId, LicensePresetMeta> = {
  cc0: {
    id: 'cc0',
    shortCode: 'CC0 1.0',
    title: 'CC0 1.0 · Суспільне надбання',
    summary:
      'Найширші права: сценарій можна вільно копіювати, змінювати, адаптувати й поширювати навіть у комерційних проєктах і без обов’язкового зазначення автора.',
    defaultUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.uk',
    permissions: {
      canCopy: true,
      canModify: true,
      canCommercialUse: true,
      requiresAttribution: false,
      shareAlike: false,
    },
  },
  cc_by: {
    id: 'cc_by',
    shortCode: 'CC BY 4.0',
    title: 'CC BY 4.0 · Із зазначенням авторства',
    summary:
      'Дозволено копіювати, переробляти й поширювати (зокрема комерційно), якщо вказано автора, посилання на ліцензію та позначено внесені зміни.',
    defaultUrl: 'https://creativecommons.org/licenses/by/4.0/deed.uk',
    permissions: {
      canCopy: true,
      canModify: true,
      canCommercialUse: true,
      requiresAttribution: true,
      shareAlike: false,
    },
  },
  cc_by_sa: {
    id: 'cc_by_sa',
    shortCode: 'CC BY-SA 4.0',
    title: 'CC BY-SA 4.0 · Поширення на тих самих умовах',
    summary:
      'Дозволено копіювати й адаптувати із зазначенням авторства, але похідні версії повинні поширюватися під такою самою ліцензією.',
    defaultUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.uk',
    permissions: {
      canCopy: true,
      canModify: true,
      canCommercialUse: true,
      requiresAttribution: true,
      shareAlike: true,
    },
  },
  cc_by_nc: {
    id: 'cc_by_nc',
    shortCode: 'CC BY-NC 4.0',
    title: 'CC BY-NC 4.0 · Лише некомерційне використання',
    summary:
      'Дозволено копіювати, змінювати й ділитися для навчання чи волонтерських цілей із зазначенням авторства, але без комерційного використання.',
    defaultUrl: 'https://creativecommons.org/licenses/by-nc/4.0/deed.uk',
    permissions: {
      canCopy: true,
      canModify: true,
      canCommercialUse: false,
      requiresAttribution: true,
      shareAlike: false,
    },
  },
  cc_by_nc_sa: {
    id: 'cc_by_nc_sa',
    shortCode: 'CC BY-NC-SA 4.0',
    title: 'CC BY-NC-SA 4.0 · Некомерційна на тих самих умовах',
    summary:
      'Некомерційне копіювання й адаптація із зазначенням автора та збереженням тієї самої ліцензії для похідних робіт.',
    defaultUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.uk',
    permissions: {
      canCopy: true,
      canModify: true,
      canCommercialUse: false,
      requiresAttribution: true,
      shareAlike: true,
    },
  },
  cc_by_nd: {
    id: 'cc_by_nd',
    shortCode: 'CC BY-ND 4.0',
    title: 'CC BY-ND 4.0 · Без створення похідних творів',
    summary:
      'Матеріал можна поширювати в оригінальному незмінному вигляді із зазначенням авторства, але без редагування чи переробки.',
    defaultUrl: 'https://creativecommons.org/licenses/by-nd/4.0/deed.uk',
    permissions: {
      canCopy: true,
      canModify: false,
      canCommercialUse: true,
      requiresAttribution: true,
      shareAlike: false,
    },
  },
  educational_free: {
    id: 'educational_free',
    shortCode: 'Освітній доступ',
    title: 'Вільне освітнє використання',
    summary:
      'Призначено для вільного навчання вдома, у школах та гуртках. Умови публікації або зміни сценарію зазначені автором окремо.',
    permissions: {
      canCopy: true,
      canModify: false,
      canCommercialUse: false,
      requiresAttribution: true,
      shareAlike: false,
    },
  },
  all_rights_reserved: {
    id: 'all_rights_reserved',
    shortCode: 'Авторські права',
    title: 'Усі права захищено',
    summary:
      'Матеріал надано для перегляду й проходження в межах цього застосунку. Поширення, копіювання чи зміна без дозволу правовласника обмежені.',
    permissions: {
      canCopy: false,
      canModify: false,
      canCommercialUse: false,
      requiresAttribution: true,
      shareAlike: false,
    },
  },
  custom: {
    id: 'custom',
    shortCode: 'Особлива ліцензія',
    title: 'Індивідуальна або стороння ліцензія',
    summary:
      'Права, обмеження та умови використання визначені автором або правовласником у примітці до ліцензії.',
    permissions: {
      canCopy: false,
      canModify: false,
      canCommercialUse: false,
      requiresAttribution: true,
      shareAlike: false,
    },
  },
};

export const LICENSE_PRESET_ORDER: readonly LicensePresetId[] = [
  'cc0',
  'cc_by',
  'cc_by_sa',
  'cc_by_nc',
  'cc_by_nc_sa',
  'cc_by_nd',
  'educational_free',
  'all_rights_reserved',
  'custom',
] as const;

export const AI_INVOLVEMENT_LABELS: Record<
  AiInvolvementKind,
  { label: string; shortLabel: string; description: string }
> = {
  human_authored: {
    label: 'Створено людиною',
    shortLabel: 'Людина',
    description: 'Сценарій і завдання підготовлено автором або авторським колективом вручну.',
  },
  ai_assisted: {
    label: 'Авторський сценарій за участі ШІ',
    shortLabel: 'Людина + ШІ',
    description: 'Людина-автор розробила логіку курсу та використала ШІ як допоміжний інструмент.',
  },
  ai_generated_reviewed: {
    label: 'Згенеровано ШІ за участі й редактури людини',
    shortLabel: 'ШІ + редактура',
    description: 'Матеріал згенеровано за допомогою ШІ з подальшим редагуванням, переглядом чи нормуванням людиною.',
  },
  ai_generated: {
    label: 'Згенеровано ШІ (без ручної перевірки)',
    shortLabel: 'ШІ',
    description: 'Сценарій створено моделлю ШІ; можливі помилки й неточності, потребує перевірки фахівцем або педагогом.',
  },
  third_party: {
    label: 'Сторонній / відкритий сценарій',
    shortLabel: 'Сторонній',
    description: 'Курс або розділ адаптовано із зовнішнього відкритого чи авторського джерела.',
  },
};

export const AI_INVOLVEMENT_ORDER: readonly AiInvolvementKind[] = [
  'human_authored',
  'ai_assisted',
  'ai_generated_reviewed',
  'ai_generated',
  'third_party',
] as const;

export const HUMAN_INVOLVEMENT_ROLES_META: Record<
  HumanInvolvementRole,
  { label: string; shortLabel: string }
> = {
  authoring: { label: 'Складання та авторство сценарію', shortLabel: 'Складання' },
  editing: { label: 'Редагування й стилістична правка', shortLabel: 'Редагування' },
  review: { label: 'Перегляд і перевірка фактів', shortLabel: 'Перегляд' },
  mentoring: { label: 'Педагогічний супровід і методика', shortLabel: 'Супровід' },
  normalization: { label: 'Нормування та відповідність програмі', shortLabel: 'Нормування' },
};

export const HUMAN_INVOLVEMENT_ROLE_ORDER: readonly HumanInvolvementRole[] = [
  'authoring',
  'editing',
  'review',
  'mentoring',
  'normalization',
] as const;

export interface VerificationStatusMeta {
  id: VerificationStatusId;
  icon: string;
  shortLabel: string;
  title: string;
  summary: string;
  isWarning: boolean;
}

export const VERIFICATION_STATUS_CATALOG: Record<
  VerificationStatusId,
  VerificationStatusMeta
> = {
  unverified: {
    id: 'unverified',
    icon: '⚠️',
    shortLabel: 'Не перевірено',
    title: 'Матеріал не перевірено — можливі помилки та неточності',
    summary:
      'Сценарій, задачі або мініігри ще не пройшли повної перевірки (особливо на етапі тестування чи ШІ-генерації). Можливі фактичні, обчислювальні чи методичні неточності.',
    isWarning: true,
  },
  testing: {
    id: 'testing',
    icon: '🧪',
    shortLabel: 'Тестується',
    title: 'Етап тестування та пілотної перевірки',
    summary:
      'Матеріал перебуває в процесі тестування та зворотного зв’язку — можливі окремі помилки або уточнення формулювань.',
    isWarning: true,
  },
  error_checked: {
    id: 'error_checked',
    icon: '🔍',
    shortLabel: 'Перевірено',
    title: 'Перевірено на помилки та неточності',
    summary:
      'Тексти, умови задач, відповіді та інтерактивні елементи перевірено на типові помилки й неточності.',
    isWarning: false,
  },
  expert_approved: {
    id: 'expert_approved',
    icon: '✅',
    shortLabel: 'Затверджено фахівцями',
    title: 'Перевірено та затверджено фахівцями / педагогами',
    summary:
      'Матеріал пройшов фаховий перегляд, редагування, методичний супровід і нормування профільними спеціалістами.',
    isWarning: false,
  },
  institution_endorsed: {
    id: 'institution_endorsed',
    icon: '🏅',
    shortLabel: 'Рекомендовано',
    title: 'Рекомендовано інституцією або педагогічною радою',
    summary:
      'Курс або тему офіційно затверджено й рекомендовано для навчання відповідною інституцією, школою або педагогічною спільнотою.',
    isWarning: false,
  },
};

export const VERIFICATION_STATUS_ORDER: readonly VerificationStatusId[] = [
  'unverified',
  'testing',
  'error_checked',
  'expert_approved',
  'institution_endorsed',
] as const;

export const CONTENT_MODALITY_LABELS: Record<
  ContentModalityKey,
  { label: string; shortLabel: string; icon: string }
> = {
  text: { label: 'Тексти, теорія та діалоги', shortLabel: 'Тексти', icon: '📝' },
  minigames: { label: 'Мініігри та симулятори', shortLabel: 'Мініігри', icon: '🎮' },
  tasks: { label: 'Задачі й перевірка знань', shortLabel: 'Задачі', icon: '🎯' },
  media: { label: 'Ілюстрації, схеми та графіка', shortLabel: 'Медіа/схеми', icon: '🖼️' },
  audio: { label: 'Озвучення та аудіо', shortLabel: 'Аудіо', icon: '🔊' },
};

export const CONTENT_MODALITY_ORDER: readonly ContentModalityKey[] = [
  'text',
  'minigames',
  'tasks',
  'media',
  'audio',
] as const;

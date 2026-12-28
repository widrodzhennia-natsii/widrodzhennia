/**
 * Єдиний реєстр ключів `localStorage` (0 перейменувань — 100% зворотна сумісність).
 * Чітко розділяє довготривалі дані користувача, налаштування, чернетки вікон та тимчасові кеші.
 */

export type StorageKeyCategory =
  | 'user-data'
  | 'preferences'
  | 'window-draft'
  | 'ephemeral-cache';

export interface StorageKeyMeta {
  category: StorageKeyCategory;
  includeInBackup: boolean;
  schemaVersion: number;
  description: string;
}

export const STORAGE_KEYS = {
  // User data (durable progress & authored content)
  PROFILE: 'edu_student_profile_v1',
  LEGACY_PROGRESS: 'edu_game_progress_v1',
  SOLUTION_LOG: 'edu_solution_log_v1',
  SOLUTION_LOG_CREDITED: 'edu_solution_log_credited_v1',
  ECONOMY_ACCOUNTS: 'edu_economy_accounts_v1',
  KEEPSAKES: 'nush_keepsakes_v1',
  CUSTOM_BOOKS: 'nush_custom_books_v1',
  SUBJECT_OVERLAYS: 'nush_subject_overlays_v1',
  DEVELOPMENTAL_PACKS: 'nush_developmental_packs_v1',
  MUSIC_COMPOSITIONS: 'nush_music_studio_compositions_v1',
  PBL_PROJECTS: 'nush_pbl_projects_v1',
  LEARNING_RHYTHM: 'nush_learning_rhythm_v1',
  UNLOCKED_LAB_PRESETS: 'nush_unlocked_lab_presets_v1',
  GUIDED_SCHEDULE_SESSION: 'nush_guided_schedule_session_v1',
  CARE_RHYTHM_STATE: 'nush_care_rhythm_state_v1',
  EXTERNAL_GAME_DISCOVERY: 'nush_external_game_discovery_v1',

  // Preferences (durable settings)
  THEME: 'nush_theme_v1',
  COMFORT: 'nush_comfort_v1',
  UI_SETTINGS: 'nush_ui_settings_v1',
  LAYOUT_PREFS: 'nush_layout_prefs_v1',
  CONTEXT_EXPANDED: 'nush_context_expanded_v1',
  DELETE_MODE: 'nush_delete_mode_enabled',
  MICRO_FEED_PREFS: 'nush_micro_feed_prefs_v1',
  AUDIOBOOK_PREFS: 'nush_audiobook_prefs_v1',
  AUTHOR_GATE_CONFIG: 'nush_author_gate_cfg_v1',
  GUIDED_SCHEDULE_OPTIONS: 'nush_guided_schedule_options_v1',
  CARE_RHYTHM_PREFS: 'nush_care_rhythm_prefs_v1',
  ARENA_COLOR_SCHEME: 'nush_resilience_arena_palette_v1',
  ARENA_PRACTICE_LOG: 'nush_resilience_arena_log_v1',

  // Window drafts (active UI state preserved across reloads)
  AUTHOR_LESSON_DRAFT: 'nush_author_lesson_draft_v1',
  IMPORTER_DRAFT: 'nush_importer_draft_v1',
  PROMPT_BUILDER_DRAFT: 'nush_prompt_builder_draft_v1',

  // Ephemeral caches & session locks (never exported into backups)
  FLASH_BUFFER: 'edu_combine_flash_buffer_v1',
  AUTHOR_SESSION: 'nush_author_session_v1',
  RECENT_DEV_SCENARIOS: 'nush_recent_dev_scenarios_v1',
} as const;

export type StorageKeyValue = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

export const STORAGE_REGISTRY: Record<StorageKeyValue, StorageKeyMeta> = {
  [STORAGE_KEYS.PROFILE]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Профіль учня, пройдені уроки, ресурси та риси.',
  },
  [STORAGE_KEYS.LEGACY_PROGRESS]: {
    category: 'ephemeral-cache',
    includeInBackup: false,
    schemaVersion: 1,
    description: 'Застарілий ключ прогресу (тільки для одноразової міграції).',
  },
  [STORAGE_KEYS.SOLUTION_LOG]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Журнал розв’язань задач і кроків.',
  },
  [STORAGE_KEYS.SOLUTION_LOG_CREDITED]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Список зарахованих варіантів задач проти повторного нарахування.',
  },
  [STORAGE_KEYS.ECONOMY_ACCOUNTS]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Рахунки економічної грамотності та транзакції.',
  },
  [STORAGE_KEYS.KEEPSAKES]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Отримані пам’ятки для полиці предмета й Зали пам’яток.',
  },
  [STORAGE_KEYS.CUSTOM_BOOKS]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Власні імпортовані книги й уроки (YAML у системі).',
  },
  [STORAGE_KEYS.SUBJECT_OVERLAYS]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Доповнені розділи та налаштування вбудованих предметів.',
  },
  [STORAGE_KEYS.DEVELOPMENTAL_PACKS]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Імпортовані позапрограмні та життєві пакети.',
  },
  [STORAGE_KEYS.MUSIC_COMPOSITIONS]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Збережені мелодії вільної музичної майстерні.',
  },
  [STORAGE_KEYS.PBL_PROJECTS]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Проєкти PBL та портфоліо учня.',
  },
  [STORAGE_KEYS.LEARNING_RHYTHM]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Індикатори навчального ритму та серій.',
  },
  [STORAGE_KEYS.UNLOCKED_LAB_PRESETS]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Розблоковані пресети лабораторії симуляторів.',
  },
  [STORAGE_KEYS.GUIDED_SCHEDULE_SESSION]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Активний маршрут навчання за розкладом.',
  },
  [STORAGE_KEYS.CARE_RHYTHM_STATE]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Поточний індекс та останній канал циклічної черги турботи.',
  },
  [STORAGE_KEYS.EXTERNAL_GAME_DISCOVERY]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Заплановані й нововиявлені міні-ігри для вже пройдених уроків.',
  },

  [STORAGE_KEYS.THEME]: {
    category: 'preferences',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Активна тема оформлення.',
  },
  [STORAGE_KEYS.COMFORT]: {
    category: 'preferences',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Налаштування комфорту читання, контрасту й лінійки.',
  },
  [STORAGE_KEYS.UI_SETTINGS]: {
    category: 'preferences',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Гучність, швидкість друку та параметри підказок.',
  },
  [STORAGE_KEYS.LAYOUT_PREFS]: {
    category: 'preferences',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Режим відображення уроків і анімацій.',
  },
  [STORAGE_KEYS.CONTEXT_EXPANDED]: {
    category: 'preferences',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Показ лівої контекстної панелі уроку.',
  },
  [STORAGE_KEYS.DELETE_MODE]: {
    category: 'preferences',
    includeInBackup: false,
    schemaVersion: 1,
    description: 'Тимчасовий перемикач режиму видалення (безпечніше не бекапити).',
  },
  [STORAGE_KEYS.MICRO_FEED_PREFS]: {
    category: 'preferences',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Налаштування й аналітика мікрострічки.',
  },
  [STORAGE_KEYS.AUDIOBOOK_PREFS]: {
    category: 'preferences',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Налаштування аудіохрестоматії.',
  },
  [STORAGE_KEYS.AUTHOR_GATE_CONFIG]: {
    category: 'preferences',
    includeInBackup: false,
    schemaVersion: 1,
    description: 'Локальний спосіб перевірки доступу дорослого (PIN не включається в експорт).',
  },
  [STORAGE_KEYS.GUIDED_SCHEDULE_OPTIONS]: {
    category: 'preferences',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Налаштування звукових оповіщень, перерв і вигляду таймера розкладу.',
  },
  [STORAGE_KEYS.CARE_RHYTHM_PREFS]: {
    category: 'preferences',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Налаштування режиму, інтервалу та каналів ритму турботи.',
  },
  [STORAGE_KEYS.ARENA_COLOR_SCHEME]: {
    category: 'preferences',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Режим колірної палітри та чергування карток у Арені стресостійкості.',
  },
  [STORAGE_KEYS.ARENA_PRACTICE_LOG]: {
    category: 'user-data',
    includeInBackup: true,
    schemaVersion: 1,
    description: 'Локальна статистика пройдених кейсів Арени за режимами кольору.',
  },

  [STORAGE_KEYS.AUTHOR_LESSON_DRAFT]: {
    category: 'window-draft',
    includeInBackup: false,
    schemaVersion: 1,
    description: 'Чернетка активного уроку в Майстерні.',
  },
  [STORAGE_KEYS.IMPORTER_DRAFT]: {
    category: 'window-draft',
    includeInBackup: false,
    schemaVersion: 1,
    description: 'Чернетка вікна імпорту JSON → YAML.',
  },
  [STORAGE_KEYS.PROMPT_BUILDER_DRAFT]: {
    category: 'window-draft',
    includeInBackup: false,
    schemaVersion: 1,
    description: 'Чернетка конструктора промтів.',
  },

  [STORAGE_KEYS.FLASH_BUFFER]: {
    category: 'ephemeral-cache',
    includeInBackup: false,
    schemaVersion: 1,
    description: 'Аварійний флеш-буфер поточного кроку.',
  },
  [STORAGE_KEYS.AUTHOR_SESSION]: {
    category: 'ephemeral-cache',
    includeInBackup: false,
    schemaVersion: 1,
    description: 'Тимчасова сесія розблокування Майстерні.',
  },
  [STORAGE_KEYS.RECENT_DEV_SCENARIOS]: {
    category: 'ephemeral-cache',
    includeInBackup: false,
    schemaVersion: 1,
    description: 'Кеш останніх показаних пауз для уникнення повторів.',
  },
};

export function getBackupStorageKeys(): StorageKeyValue[] {
  return (Object.entries(STORAGE_REGISTRY) as Array<[StorageKeyValue, StorageKeyMeta]>)
    .filter(([, meta]) => meta.includeInBackup)
    .map(([key]) => key);
}

export function isBackupEligibleKey(key: string): boolean {
  const meta = (STORAGE_REGISTRY as Record<string, StorageKeyMeta | undefined>)[key];
  return Boolean(meta?.includeInBackup);
}

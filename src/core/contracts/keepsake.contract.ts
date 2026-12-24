/**
 * Contract specification for Stage 9: Keepsakes Hall, Subject Curiosity Shelf,
 * Procedural + Author SVG Artifacts, and Gender-Neutral Stamps.
 */

export type KeepsakeVisualPreset =
  | 'tablet'
  | 'scroll'
  | 'poetry_sheet'
  | 'medallion'
  | 'compass'
  | 'lens'
  | 'leaf'
  | 'blueprint'
  | 'seal_stamp'
  | 'archive_card'
  | 'key_token'
  | 'certificate';

export const KEEPSAKE_VISUAL_PRESETS: readonly KeepsakeVisualPreset[] = [
  'tablet',
  'scroll',
  'poetry_sheet',
  'medallion',
  'compass',
  'lens',
  'leaf',
  'blueprint',
  'seal_stamp',
  'archive_card',
  'key_token',
  'certificate',
] as const;

export const KEEPSAKE_VISUAL_PRESET_LABELS: Record<KeepsakeVisualPreset, string> = {
  tablet: 'Кам’яна дощечка',
  scroll: 'Літописний сувій',
  poetry_sheet: 'Поетичний аркуш',
  medallion: 'Пам’ятний медальйон',
  compass: 'Компас маршруту',
  lens: 'Оптична лінза',
  leaf: 'Ботанічний гербарій',
  blueprint: 'Інженерне креслення',
  seal_stamp: 'Сургучна печатка',
  archive_card: 'Архівна картка',
  key_token: 'Жетон-ключ',
  certificate: 'Свідоцтво-згадка',
};

export type KeepsakeOrigin = 'story' | 'system';

export type KeepsakeStampKind =
  | 'first_try'
  | 'effort_step_by_step'
  | 'after_pause'
  | 'exploration'
  | 'own_thought'
  | 'revisited';

export const KEEPSAKE_STAMP_LABELS: Record<KeepsakeStampKind, string> = {
  first_try: 'Точність · із першої спроби',
  effort_step_by_step: 'Прагнення · крок за кроком',
  after_pause: 'Витримка · після паузи',
  exploration: 'Дослідження',
  own_thought: 'Власна думка',
  revisited: 'Повторення',
};

export type KeepsakeSystemTrigger =
  | 'perseverance_after_errors'
  | 'resume_after_pause'
  | 'extra_explorations'
  | 'own_reflection_streak'
  | 'first_try_accuracy';

export interface KeepsakeStampRecord {
  kind: KeepsakeStampKind;
  label: string;
  earnedAt: number;
  angleDeg: number;
}

export interface KeepsakeDefinition {
  id: string;
  title: string;
  origin: KeepsakeOrigin;
  subjectId?: string;
  chapterId?: string;
  isKeyHallRelic: boolean;
  visualPreset: KeepsakeVisualPreset;
  storyCaption: string;
  memoryRuleLine: string;
  excerptText?: string;
  iconEmoji?: string;
  svgAsset?: string;
  systemTrigger?: KeepsakeSystemTrigger;
}

export interface KeepsakeProfileTraitMarks {
  accuracyPct?: number;
  attemptsCount?: number;
  deferredResolvedCount?: number;
  extraVariantsCount?: number;
  notesCount?: number;
  streakCount?: number;
}

export interface EarnedKeepsakeRecord {
  relicId: string;
  title: string;
  origin: KeepsakeOrigin;
  subjectId?: string;
  subjectTitle?: string;
  chapterId?: string;
  chapterTitle?: string;
  isKeyHallRelic: boolean;
  earnedAt: number;
  updatedAt?: number;
  visualSeed: string;
  visualPreset: KeepsakeVisualPreset;
  storyCaption: string;
  memoryRuleLine: string;
  excerptText?: string;
  iconEmoji?: string;
  svgAsset?: string;
  profileTraitMarks?: KeepsakeProfileTraitMarks;
  stamps: KeepsakeStampRecord[];
  personalFact?: string;
  highlightedExcerpt?: string;
  userNote?: string;
  sourceQuestId?: string;
  sourceLocation?: string;
}

export const KEEPSAKE_AUTO_NOTES: readonly string[] = [
  'Було непросто, але вдалося!',
  'Цікава знахідка з маршруту!',
  'Варто ще раз повернутися сюди',
  'Допомогло спокійне повторення',
] as const;

export const SYSTEM_KEEPSAKE_CATALOG: Record<KeepsakeSystemTrigger, KeepsakeDefinition> = {
  perseverance_after_errors: {
    id: 'sys_effort_step_by_step',
    title: 'Прагнення · крок за кроком',
    origin: 'system',
    isKeyHallRelic: false,
    visualPreset: 'medallion',
    storyCaption: 'Кілька складних спроб не зупинили рух уперед — задачу доведено до розв’язку.',
    memoryRuleLine: 'Помилка в чернетці — це лише підказка, куди подивитися уважніше.',
    iconEmoji: '🪙',
    systemTrigger: 'perseverance_after_errors',
  },
  resume_after_pause: {
    id: 'sys_after_pause',
    title: 'Витримка · після паузи',
    origin: 'system',
    isKeyHallRelic: false,
    visualPreset: 'compass',
    storyCaption: 'Повернення до відкладеного завдання після перерви допомогло побачити рішення ясно.',
    memoryRuleLine: 'Спокійна пауза часто відкриває те, що не помічалося в поспіху.',
    iconEmoji: '🧭',
    systemTrigger: 'resume_after_pause',
  },
  extra_explorations: {
    id: 'sys_exploration',
    title: 'Дослідження маршруту',
    origin: 'system',
    isKeyHallRelic: false,
    visualPreset: 'lens',
    storyCaption: 'Опрацьовано додаткові генеративні варіанти задач поза основним мінімумом.',
    memoryRuleLine: 'Нові числа в тій самій моделі перевіряють справжнє розуміння.',
    iconEmoji: '🔎',
    systemTrigger: 'extra_explorations',
  },
  own_reflection_streak: {
    id: 'sys_own_thought',
    title: 'Власна думка у записничку',
    origin: 'system',
    isKeyHallRelic: false,
    visualPreset: 'archive_card',
    storyCaption: 'Зафіксовано власні нотатки та висновки своїми словами без оцінювання.',
    memoryRuleLine: 'Правило, переказане власними словами, тримається в пам’яті найдовше.',
    iconEmoji: '🪶',
    systemTrigger: 'own_reflection_streak',
  },
  first_try_accuracy: {
    id: 'sys_first_try_accuracy',
    title: 'Точність · уважний хід',
    origin: 'system',
    isKeyHallRelic: false,
    visualPreset: 'seal_stamp',
    storyCaption: 'Серія уважних розв’язань із першої спроби без поспіху та вгадувань.',
    memoryRuleLine: 'Перевірка умови й одиниць перед відповіддю дає точність із першого разу.',
    iconEmoji: '🔖',
    systemTrigger: 'first_try_accuracy',
  },
};

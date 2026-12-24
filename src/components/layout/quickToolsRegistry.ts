export type QuickToolId =
  | 'simulator_lab'
  | 'diary'
  | 'audiobook'
  | 'coop'
  | 'life_skills'
  | 'keepsakes'
  | 'music_studio'
  | 'author_studio';

export type QuickToolSurface = 'doors' | 'bookshelf' | 'settings';

export type LifeSkillsDefaultTab = 'law' | 'valeology' | 'ecology' | 'diction' | 'resilience';

/**
 * Єдина стартова вкладка «Життєвих навичок» для всіх точок входу.
 */
export const DEFAULT_LIFE_SKILLS_TAB: LifeSkillsDefaultTab = 'resilience';

export interface QuickToolDescriptor {
  id: QuickToolId;
  icon: string;
  label: string;
  shortLabel: string;
  description: string;
  requiresAuthorGate?: boolean;
  defaultCartridgeTab?: LifeSkillsDefaultTab;
  defaultDiaryTab?: 'schedule' | 'diary';
  surfaces: readonly QuickToolSurface[];
}

export const QUICK_TOOLS_REGISTRY: readonly QuickToolDescriptor[] = [
  {
    id: 'simulator_lab',
    icon: '🧪',
    label: 'Лабораторія симуляторів',
    shortLabel: 'Лабораторія',
    description: 'Вільний доступ до інтерактивних моделей і тренажерів.',
    surfaces: ['doors', 'bookshelf', 'settings'],
  },
  {
    id: 'diary',
    icon: '📅',
    label: 'Розклад і щоденник',
    shortLabel: 'Щоденник',
    description: 'Тижневий розклад занять і щоденник спостережень.',
    defaultDiaryTab: 'schedule',
    surfaces: ['doors', 'bookshelf', 'settings'],
  },
  {
    id: 'audiobook',
    icon: '🎧',
    label: 'Офлайн-аудіохрестоматія',
    shortLabel: 'Аудіохрестоматія',
    description: 'Тексти для прослуховування повністю без інтернету.',
    surfaces: ['doors', 'bookshelf', 'settings'],
  },
  {
    id: 'coop',
    icon: '🤝',
    label: 'Сімейний Co-op',
    shortLabel: 'Co-op',
    description: 'Спільні спокійні завдання для учня та дорослого поруч.',
    surfaces: ['doors', 'bookshelf', 'settings'],
  },
  {
    id: 'life_skills',
    icon: '🛡️',
    label: 'Життєві навички',
    shortLabel: 'Життєві навички',
    description: 'Право, здоров’я, екологія, дикція та стійкість.',
    defaultCartridgeTab: DEFAULT_LIFE_SKILLS_TAB,
    surfaces: ['doors', 'bookshelf', 'settings'],
  },
  {
    id: 'keepsakes',
    icon: '🏛️',
    label: 'Зала пам’яток',
    shortLabel: 'Зала пам’яток',
    description: 'Колекція відкритих пам’яток та артефактів із тем.',
    surfaces: ['doors', 'bookshelf', 'settings'],
  },
  {
    id: 'music_studio',
    icon: '🎼',
    label: 'Музична майстерня',
    shortLabel: 'Музика',
    description: 'Вільна творчість зі звуками, ритмом і нотами.',
    surfaces: ['doors', 'bookshelf', 'settings'],
  },
  {
    id: 'author_studio',
    icon: '🔐',
    label: 'Майстерня уроків (для вчителів)',
    shortLabel: 'Майстерня уроків',
    description: 'Захищене створення та імпорт курсів і уроків.',
    requiresAuthorGate: true,
    surfaces: ['doors', 'bookshelf', 'settings'],
  },
] as const;

export function getQuickToolsForSurface(surface: QuickToolSurface): QuickToolDescriptor[] {
  return QUICK_TOOLS_REGISTRY.filter((tool) => tool.surfaces.includes(surface));
}

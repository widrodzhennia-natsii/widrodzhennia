export const DURATION_OPTIONS = [15, 20, 25, 30, 45];
export const BREAK_OPTIONS = [5, 10, 15];

export const WEEK_RANGE_PRESETS: Array<{ id: 'mon_fri' | 'mon_sat' | 'all'; label: string; days: number[] }> = [
  { id: 'mon_fri', label: 'Пн–Пт (5 дн.)', days: [1, 2, 3, 4, 5] },
  { id: 'mon_sat', label: 'Пн–Сб (6 дн.)', days: [1, 2, 3, 4, 5, 6] },
  { id: 'all', label: 'Усі 7 днів', days: [1, 2, 3, 4, 5, 6, 7] },
];

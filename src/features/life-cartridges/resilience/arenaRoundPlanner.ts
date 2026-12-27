import type { ArenaChallengeKind, LifeCaseItem } from '../../../core/contracts/developmental.schema';
import type { ArenaSeriesFormat, ArenaSeriesFormatOption } from './resilienceArena.types';

export const ARENA_SERIES_FORMATS: ArenaSeriesFormatOption[] = [
  {
    id: 'mix_4',
    label: 'Мікс 4 раундів',
    shortLabel: 'Мікс',
    description: 'Точні числа, багатокрокова задача, інтерактивний тренажер і логіка.',
  },
  {
    id: 'numeric_focus',
    label: 'Точні числа',
    shortLabel: 'Числа',
    description: 'Задачі без варіантів A/B/C: спокійний розрахунок та перевірка пасток.',
  },
  {
    id: 'high_focus',
    label: 'Високий фокус',
    shortLabel: 'Виклик',
    description: 'Найскладніші задачі рівня Арени: багатокрокові розбори та рушії.',
  },
];

export function resolveArenaItemKind(item: LifeCaseItem): ArenaChallengeKind {
  if (item.kind) return item.kind;
  if (item.engineId) return 'engine_drill';
  if (Array.isArray(item.steps) && item.steps.length > 0) return 'multi_step';
  if (typeof item.expectedNumber === 'number') return 'numeric_input';
  return 'choice';
}

export function getArenaKindLabel(kind: ArenaChallengeKind): string {
  switch (kind) {
    case 'numeric_input':
      return 'Точне число';
    case 'multi_step':
      return 'Багатокрокова';
    case 'engine_drill':
      return 'Інтерактивний тренажер';
    case 'choice':
    default:
      return 'Аналіз умови';
  }
}

export function parseArenaNumericInput(raw: string): number | null {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(',', '.');
  if (!cleaned) return null;
  const match = cleaned.match(/^[+-]?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
}

export function evaluateArenaNumericAnswer(params: {
  value: number;
  expected: number;
  tolerance?: number;
  trapValues?: number[];
}): 'correct' | 'trap' | 'incorrect' {
  const tol = Math.max(0, params.tolerance ?? 0);
  if (Math.abs(params.value - params.expected) <= tol + 1e-9) {
    return 'correct';
  }
  if (Array.isArray(params.trapValues)) {
    const hitTrap = params.trapValues.some((tv) => Math.abs(params.value - tv) <= 1e-9);
    if (hitTrap) return 'trap';
  }
  return 'incorrect';
}

function rotateSlice<T>(items: T[], offset: number): T[] {
  if (items.length <= 1) return [...items];
  const k = ((Math.trunc(offset) % items.length) + items.length) % items.length;
  return [...items.slice(k), ...items.slice(0, k)];
}

export function buildArenaSeries(
  cases: LifeCaseItem[],
  format: ArenaSeriesFormat,
  seriesSeed = 0
): LifeCaseItem[] {
  const targetSize = Math.min(4, cases.length);
  if (targetSize === 0) return [];

  const rotated = rotateSlice(cases, seriesSeed);
  const picked: LifeCaseItem[] = [];
  const usedIds = new Set<string>();

  const pushFirst = (predicate: (c: LifeCaseItem) => boolean) => {
    const found = rotated.find((c) => !usedIds.has(c.id) && predicate(c));
    if (found) {
      picked.push(found);
      usedIds.add(found.id);
    }
  };

  if (format === 'numeric_focus') {
    for (let i = 0; i < targetSize; i += 1) {
      pushFirst((c) => {
        const k = resolveArenaItemKind(c);
        return k === 'numeric_input' || k === 'multi_step';
      });
    }
  } else if (format === 'high_focus') {
    for (let i = 0; i < targetSize; i += 1) {
      pushFirst((c) => c.difficultyTier === 'resilience_arena');
    }
    while (picked.length < targetSize) {
      const before = picked.length;
      pushFirst((c) => {
        const k = resolveArenaItemKind(c);
        return k === 'multi_step' || k === 'engine_drill';
      });
      if (picked.length === before) break;
    }
  } else {
    // mix_4: try to include all core task modalities in every 4-round session
    pushFirst((c) => resolveArenaItemKind(c) === 'numeric_input');
    pushFirst((c) => resolveArenaItemKind(c) === 'multi_step');
    pushFirst((c) => resolveArenaItemKind(c) === 'engine_drill');
    pushFirst(
      (c) =>
        c.difficultyTier === 'resilience_arena' ||
        resolveArenaItemKind(c) === 'numeric_input' ||
        resolveArenaItemKind(c) === 'choice'
    );
  }

  for (const item of rotated) {
    if (picked.length >= targetSize) break;
    if (!usedIds.has(item.id)) {
      picked.push(item);
      usedIds.add(item.id);
    }
  }

  return picked;
}

export function shouldTriggerArenaCarePause(params: {
  completedRoundsSincePause: number;
  consecutiveTrapHits: number;
  careIsDue: boolean;
  hasMoreRounds: boolean;
}): { trigger: boolean; reason: 'rounds' | 'traps' | 'timer' | null } {
  if (!params.hasMoreRounds) {
    return { trigger: false, reason: null };
  }
  if (params.consecutiveTrapHits >= 2) {
    return { trigger: true, reason: 'traps' };
  }
  if (params.careIsDue) {
    return { trigger: true, reason: 'timer' };
  }
  if (params.completedRoundsSincePause >= 2) {
    return { trigger: true, reason: 'rounds' };
  }
  return { trigger: false, reason: null };
}

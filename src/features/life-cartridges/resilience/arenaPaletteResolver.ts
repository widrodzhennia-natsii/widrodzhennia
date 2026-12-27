import { readJson, readRaw, writeJson, writeRaw } from '../../../core/storage/safeLocalStorage';
import { STORAGE_KEYS } from '../../../core/storage/storageRegistry';
import type {
  ArenaBorderPattern,
  ArenaColorSchemeMode,
  ArenaColorSchemeOption,
  ArenaDifficultyTier,
  ArenaPracticeLog,
  ArenaResolvedCardPalette,
  ArenaThemeContext,
  ArenaToneId,
} from './resilienceArena.types';

export const ARENA_COLOR_SCHEME_OPTIONS: ArenaColorSchemeOption[] = [
  {
    mode: 'system_neutral',
    label: 'Системна нейтральна',
    shortTag: 'Стандарт',
    description: 'Стандартні кольори активної теми без додаткового кодування.',
  },
  {
    mode: 'series_uniform',
    label: 'Серія в одному кольорі',
    shortTag: 'Серійний колір',
    description: 'Єдина спокійна палітра для легких і складних задач, щоб колір не підказував рівень.',
  },
  {
    mode: 'difficulty_coded',
    label: 'За складністю',
    shortTag: 'Кодування рівня',
    description: 'Окремий м’який тон для адаптивних задач і окремий акцентний тон для рівня Арени.',
  },
  {
    mode: 'difficulty_swapped',
    label: 'Інверсія кольорів',
    shortTag: 'Інверсія: навпаки',
    description: 'Легкі задачі в палітрі складних, а складні — у палітрі легких, щоб тренувати холодний аналіз умови.',
  },
  {
    mode: 'round_alternation',
    label: 'Чергування по раундах',
    shortTag: 'Цикл 1–4',
    description: 'Послідовна зміна м’яких акцентів між 1, 2, 3 та 4 картками за фіксованим циклом.',
  },
];

const VALID_ARENA_MODES = new Set<ArenaColorSchemeMode>(
  ARENA_COLOR_SCHEME_OPTIONS.map((opt) => opt.mode)
);

const CYCLE_TONES: ArenaToneId[] = ['cycle_1', 'cycle_2', 'cycle_3', 'cycle_4'];
const CYCLE_BORDERS: ArenaBorderPattern[] = ['solid', 'dashed', 'dotted', 'double'];
const CYCLE_SHAPES = ['○', '◇', '□', '△'];

export function isValidArenaColorSchemeMode(value: unknown): value is ArenaColorSchemeMode {
  return typeof value === 'string' && VALID_ARENA_MODES.has(value as ArenaColorSchemeMode);
}

export function loadArenaColorSchemeMode(
  fallback: ArenaColorSchemeMode = 'difficulty_coded'
): ArenaColorSchemeMode {
  const raw = readRaw(STORAGE_KEYS.ARENA_COLOR_SCHEME);
  if (isValidArenaColorSchemeMode(raw)) {
    return raw;
  }
  return fallback;
}

export function saveArenaColorSchemeMode(mode: ArenaColorSchemeMode): ArenaColorSchemeMode {
  const safeMode = isValidArenaColorSchemeMode(mode) ? mode : 'difficulty_coded';
  writeRaw(STORAGE_KEYS.ARENA_COLOR_SCHEME, safeMode);
  return safeMode;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

const BONUS_ELIGIBLE_MODES = new Set<ArenaColorSchemeMode>([
  'difficulty_swapped',
  'series_uniform',
  'round_alternation',
]);

export interface ArenaRewardEvaluation {
  allowed: boolean;
  points: number;
  reason: 'first_solve' | 'new_mode_daily' | 'already_rewarded';
}

export function evaluateArenaRewardEligibility(params: {
  log: ArenaPracticeLog;
  caseId: string;
  mode: ArenaColorSchemeMode;
  solvedCleanly?: boolean;
  dateKey?: string;
}): ArenaRewardEvaluation {
  const { log, caseId, mode, solvedCleanly = true, dateKey = getTodayKey() } = params;
  const rewardedCaseIds = new Set(log.rewardedCaseIds ?? []);
  const allPreviouslySolvedIds = new Set<string>();
  for (const opt of ARENA_COLOR_SCHEME_OPTIONS) {
    for (const id of log.solvedByMode[opt.mode] ?? []) {
      allPreviouslySolvedIds.add(id);
    }
  }

  // First-ever solve of this caseId grants full reward
  if (!rewardedCaseIds.has(caseId) && !allPreviouslySolvedIds.has(caseId)) {
    return {
      allowed: true,
      points: solvedCleanly ? 8 : 6,
      reason: 'first_solve',
    };
  }

  // Limited bonus for replaying in a novel challenge visual mode, max once per day per mode
  const dailyBonusKey = `${dateKey}::${mode}`;
  const bonusKeys = new Set(log.dailyModeBonusKeys ?? []);
  const alreadySolvedInThisMode = (log.solvedByMode[mode] ?? []).includes(caseId);
  if (
    BONUS_ELIGIBLE_MODES.has(mode) &&
    !alreadySolvedInThisMode &&
    !bonusKeys.has(dailyBonusKey)
  ) {
    return {
      allowed: true,
      points: 3,
      reason: 'new_mode_daily',
    };
  }

  return {
    allowed: false,
    points: 0,
    reason: 'already_rewarded',
  };
}

function createEmptyPracticeLog(): ArenaPracticeLog {
  return {
    version: 1,
    lastMode: 'difficulty_coded',
    solvedByMode: {
      system_neutral: [],
      series_uniform: [],
      difficulty_coded: [],
      difficulty_swapped: [],
      round_alternation: [],
    },
    history: [],
    rewardedCaseIds: [],
    dailyModeBonusKeys: [],
    trapsAvoidedCount: 0,
    trapsHitCount: 0,
    seriesCompletedCount: 0,
  };
}

export function loadArenaPracticeLog(): ArenaPracticeLog {
  const base = createEmptyPracticeLog();
  const parsed = readJson<Partial<ArenaPracticeLog> | null>(STORAGE_KEYS.ARENA_PRACTICE_LOG, null);
  if (!parsed || typeof parsed !== 'object') return base;

  const solvedByMode = { ...base.solvedByMode };
  const inferredSolvedIds = new Set<string>();
  if (parsed.solvedByMode && typeof parsed.solvedByMode === 'object') {
    for (const opt of ARENA_COLOR_SCHEME_OPTIONS) {
      const list = parsed.solvedByMode[opt.mode];
      if (Array.isArray(list)) {
        const clean = Array.from(
          new Set(list.filter((id): id is string => typeof id === 'string' && id.length > 0))
        );
        solvedByMode[opt.mode] = clean;
        clean.forEach((id) => inferredSolvedIds.add(id));
      }
    }
  }

  const rewardedCaseIds = Array.isArray(parsed.rewardedCaseIds)
    ? Array.from(
        new Set(
          parsed.rewardedCaseIds.filter(
            (id): id is string => typeof id === 'string' && id.length > 0
          )
        )
      )
    : Array.from(inferredSolvedIds);

  const dailyModeBonusKeys = Array.isArray(parsed.dailyModeBonusKeys)
    ? Array.from(
        new Set(
          parsed.dailyModeBonusKeys.filter(
            (k): k is string => typeof k === 'string' && k.length > 0
          )
        )
      ).slice(-60)
    : [];

  return {
    version: 1,
    lastMode: isValidArenaColorSchemeMode(parsed.lastMode) ? parsed.lastMode : base.lastMode,
    solvedByMode,
    history: Array.isArray(parsed.history) ? parsed.history.slice(-80) : [],
    rewardedCaseIds,
    dailyModeBonusKeys,
    trapsAvoidedCount:
      typeof parsed.trapsAvoidedCount === 'number' && Number.isFinite(parsed.trapsAvoidedCount)
        ? Math.max(0, Math.floor(parsed.trapsAvoidedCount))
        : 0,
    trapsHitCount:
      typeof parsed.trapsHitCount === 'number' && Number.isFinite(parsed.trapsHitCount)
        ? Math.max(0, Math.floor(parsed.trapsHitCount))
        : 0,
    seriesCompletedCount:
      typeof parsed.seriesCompletedCount === 'number' &&
      Number.isFinite(parsed.seriesCompletedCount)
        ? Math.max(0, Math.floor(parsed.seriesCompletedCount))
        : 0,
  };
}

export function recordArenaCaseSolvedWithReward(
  mode: ArenaColorSchemeMode,
  caseId: string,
  difficultyTier: ArenaDifficultyTier,
  meta?: {
    hitTrap?: boolean;
    solvedCleanly?: boolean;
    dateKey?: string;
  }
): { log: ArenaPracticeLog; reward: ArenaRewardEvaluation } {
  const log = loadArenaPracticeLog();
  const safeMode = isValidArenaColorSchemeMode(mode) ? mode : 'difficulty_coded';
  const dateKey = meta?.dateKey ?? getTodayKey();
  const solvedCleanly = meta?.solvedCleanly ?? true;
  const hitTrap = Boolean(meta?.hitTrap);

  const reward = evaluateArenaRewardEligibility({
    log,
    caseId,
    mode: safeMode,
    solvedCleanly,
    dateKey,
  });

  const existing = new Set(log.solvedByMode[safeMode]);
  existing.add(caseId);

  const rewardedIds = new Set(log.rewardedCaseIds ?? []);
  if (reward.reason === 'first_solve') {
    rewardedIds.add(caseId);
  }

  const dailyBonusKeys = new Set(log.dailyModeBonusKeys ?? []);
  if (reward.reason === 'new_mode_daily') {
    dailyBonusKeys.add(`${dateKey}::${safeMode}`);
  }

  const nextLog: ArenaPracticeLog = {
    version: 1,
    lastMode: safeMode,
    solvedByMode: {
      ...log.solvedByMode,
      [safeMode]: Array.from(existing),
    },
    history: [
      ...log.history.slice(-79),
      {
        caseId,
        mode: safeMode,
        difficultyTier,
        solvedAtIso: new Date().toISOString(),
        hitTrap,
        solvedCleanly,
        rewardedPoints: reward.points,
      },
    ],
    rewardedCaseIds: Array.from(rewardedIds),
    dailyModeBonusKeys: Array.from(dailyBonusKeys).slice(-60),
    trapsAvoidedCount: (log.trapsAvoidedCount ?? 0) + (hitTrap ? 0 : 1),
    trapsHitCount: (log.trapsHitCount ?? 0) + (hitTrap ? 1 : 0),
    seriesCompletedCount: log.seriesCompletedCount ?? 0,
  };

  writeJson(STORAGE_KEYS.ARENA_PRACTICE_LOG, nextLog);
  return { log: nextLog, reward };
}

export function recordArenaCaseSolved(
  mode: ArenaColorSchemeMode,
  caseId: string,
  difficultyTier: ArenaDifficultyTier,
  meta?: {
    hitTrap?: boolean;
    solvedCleanly?: boolean;
    dateKey?: string;
  }
): ArenaPracticeLog {
  return recordArenaCaseSolvedWithReward(mode, caseId, difficultyTier, meta).log;
}

export function recordArenaSeriesCompleted(): ArenaPracticeLog {
  const log = loadArenaPracticeLog();
  const nextLog: ArenaPracticeLog = {
    ...log,
    seriesCompletedCount: (log.seriesCompletedCount ?? 0) + 1,
  };
  writeJson(STORAGE_KEYS.ARENA_PRACTICE_LOG, nextLog);
  return nextLog;
}

export function resolveArenaCardPalette(
  mode: ArenaColorSchemeMode,
  difficultyTier: ArenaDifficultyTier = 'adaptive',
  roundIndex = 0,
  themeContext?: ArenaThemeContext
): ArenaResolvedCardPalette {
  const safeMode: ArenaColorSchemeMode = isValidArenaColorSchemeMode(mode)
    ? mode
    : 'system_neutral';
  const safeTier: ArenaDifficultyTier =
    difficultyTier === 'resilience_arena' ? 'resilience_arena' : 'adaptive';
  const isMono = Boolean(
    themeContext?.isMono ||
      themeContext?.themeMode === 'mono-light' ||
      themeContext?.themeMode === 'mono-dark'
  );
  const hasCvdOrHighContrast = Boolean(
    (themeContext?.cvdMode && themeContext.cvdMode !== 'none') || themeContext?.highContrast
  );
  const deemphasisToDualCoding = isMono || hasCvdOrHighContrast;

  let tone: ArenaToneId = 'neutral';
  let visualTierSource: ArenaResolvedCardPalette['visualTierSource'] = 'neutral';
  let cycleIndex: number | null = null;
  let borderPattern: ArenaBorderPattern = 'solid';
  let shapeMarker = '●';
  let badgeText = 'Стандарт';
  let isSwappedVisual = false;
  let isSeriesUniform = false;

  switch (safeMode) {
    case 'system_neutral': {
      tone = 'neutral';
      visualTierSource = 'neutral';
      borderPattern = 'solid';
      shapeMarker = safeTier === 'resilience_arena' ? '◆' : '◇';
      badgeText = 'Системна тема';
      break;
    }
    case 'series_uniform': {
      tone = 'series';
      visualTierSource = 'series';
      borderPattern = 'solid';
      shapeMarker = '▣';
      badgeText = 'Серійний колір (рівні візуально однакові)';
      isSeriesUniform = true;
      break;
    }
    case 'difficulty_coded': {
      const isArena = safeTier === 'resilience_arena';
      tone = isArena ? 'challenge_arena' : 'calm_adaptive';
      visualTierSource = safeTier;
      borderPattern = isArena ? 'double' : 'solid';
      shapeMarker = isArena ? '◆' : '◇';
      badgeText = isArena ? 'Палітра: Арена' : 'Палітра: Адаптивна';
      break;
    }
    case 'difficulty_swapped': {
      // Легкі в палітрі складних, складні — у палітрі легких
      const renderAsArenaPalette = safeTier === 'adaptive';
      tone = renderAsArenaPalette ? 'challenge_arena' : 'calm_adaptive';
      visualTierSource = renderAsArenaPalette ? 'resilience_arena' : 'adaptive';
      borderPattern = renderAsArenaPalette ? 'double' : 'solid';
      shapeMarker = '⇄';
      badgeText = renderAsArenaPalette
        ? 'Інверсія (легка в тоні Арени)'
        : 'Інверсія (складна у спокійному тоні)';
      isSwappedVisual = true;
      break;
    }
    case 'round_alternation': {
      const normalizedIdx = ((Math.trunc(roundIndex) % 4) + 4) % 4;
      cycleIndex = normalizedIdx;
      tone = CYCLE_TONES[normalizedIdx];
      visualTierSource = 'cycle';
      borderPattern = CYCLE_BORDERS[normalizedIdx];
      shapeMarker = CYCLE_SHAPES[normalizedIdx];
      badgeText = `Раунд ${normalizedIdx + 1} з 4`;
      break;
    }
  }

  return {
    tone,
    mode: safeMode,
    visualTierSource,
    cycleIndex,
    borderPattern,
    shapeMarker,
    badgeText,
    isSwappedVisual,
    isSeriesUniform,
    deemphasisToDualCoding,
    dataAttributes: {
      'data-arena-tone': tone,
      'data-arena-mode': safeMode,
      'data-arena-border': borderPattern,
      'data-arena-monochrome': isMono ? 'true' : 'false',
    },
  };
}

import { FsrsCardState, FsrsRating, StoredSrsCard } from '../storage/db';

const DECAY = -0.5;
const FACTOR = 19 / 81; // R(S, S) = 0.90
const REQUEST_RETENTION = 0.9;
const DAY_MS = 24 * 60 * 60 * 1000;

const INITIAL_STABILITY: Record<FsrsRating, number> = {
  1: 0.4, // ~10 hours (relearn same day)
  2: 1.2, // ~1.2 days
  3: 3.0, // 3 days
  4: 7.0, // 7 days
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function computeRetrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  const t = Math.max(0, elapsedDays);
  return clamp(Math.pow(1 + FACTOR * (t / stability), DECAY), 0, 1);
}

export function normalizeLegacySrsCard(
  card?: Partial<StoredSrsCard> | null
): {
  stability: number;
  difficulty: number;
  lapses: number;
  state: FsrsCardState;
  repetitions: number;
  lastReviewedAt: number;
} {
  if (!card || (card.repetitions || 0) === 0) {
    return {
      stability: card?.stability ?? 1,
      difficulty: card?.difficulty ?? 5.3,
      lapses: card?.lapses ?? 0,
      state: card?.state ?? 'new',
      repetitions: card?.repetitions ?? 0,
      lastReviewedAt: card?.lastReviewedAt ?? Date.now(),
    };
  }

  const legacyInterval = Math.max(0.4, Number(card.intervalDays) || 1);
  const inferredDifficulty =
    card.difficulty ?? (legacyInterval <= 1 ? 6.2 : legacyInterval <= 3 ? 5.0 : 3.9);

  return {
    stability: card.stability ?? legacyInterval,
    difficulty: clamp(inferredDifficulty, 1, 10),
    lapses: card.lapses ?? 0,
    state: card.state ?? 'review',
    repetitions: card.repetitions ?? 1,
    lastReviewedAt: card.lastReviewedAt ?? Date.now(),
  };
}

export interface FsrsScheduleOutcome {
  intervalDays: number;
  stability: number;
  difficulty: number;
  lapses: number;
  state: FsrsCardState;
  lastRating: FsrsRating;
  retrievability: number;
  nextReviewAt: number;
}

export function scheduleFsrsReview(
  prevCard: Partial<StoredSrsCard> | null | undefined,
  rating: FsrsRating,
  nowMs: number = Date.now()
): FsrsScheduleOutcome {
  const norm = normalizeLegacySrsCard(prevCard);
  const isNew = norm.state === 'new' || norm.repetitions === 0;
  const elapsedDays = Math.max(0, (nowMs - norm.lastReviewedAt) / DAY_MS);
  const retrievability = isNew ? 1 : computeRetrievability(elapsedDays, norm.stability);

  let nextStability: number;
  let nextDifficulty: number;
  let nextLapses = norm.lapses;
  let nextState: FsrsCardState;

  if (isNew) {
    nextStability = INITIAL_STABILITY[rating];
    nextDifficulty = clamp(7.0 - 0.85 * (rating - 1), 1, 10);
    nextState = rating === 1 ? 'learning' : rating >= 3 ? 'review' : 'learning';
    if (rating === 1) nextLapses += 1;
  } else {
    // Mean-reversion difficulty update toward D0(3) = 5.3
    const rawDiff = norm.difficulty - 0.65 * (rating - 3);
    nextDifficulty = clamp(0.85 * rawDiff + 0.15 * 5.3, 1, 10);

    if (rating === 1) {
      nextLapses += 1;
      nextState = 'relearning';
      nextStability = clamp(
        0.35 * Math.pow(nextDifficulty, -0.3) * Math.pow(Math.max(0.5, norm.stability), 0.35),
        0.25,
        Math.max(0.5, Math.min(norm.stability, 3))
      );
    } else {
      nextState = 'review';
      const hardPenalty = rating === 2 ? 0.65 : 1.0;
      const easyBonus = rating === 4 ? 1.35 : 1.0;
      const effectiveElapsedGain = Math.exp((1 - retrievability) * 1.35) - 1;
      const sameDayGain = elapsedDays < 0.5 ? 0.28 : 0;
      const sInc =
        Math.exp(0.75) *
        (11 - nextDifficulty) *
        Math.pow(Math.max(0.25, norm.stability), -0.22) *
        Math.max(0.15, effectiveElapsedGain + sameDayGain) *
        hardPenalty *
        easyBonus;
      nextStability = clamp(norm.stability * (1 + sInc), 0.5, 3650);
    }
  }

  const rawInterval =
    (nextStability / FACTOR) * (Math.pow(REQUEST_RETENTION, 1 / DECAY) - 1);
  const roundedInterval =
    rating === 1
      ? Math.max(0.25, Math.min(0.5, Math.round(rawInterval * 4) / 4))
      : rawInterval < 1
      ? Math.max(0.5, Math.round(rawInterval * 2) / 2)
      : Math.max(1, Math.round(rawInterval));

  return {
    intervalDays: roundedInterval,
    stability: Math.round(nextStability * 100) / 100,
    difficulty: Math.round(nextDifficulty * 100) / 100,
    lapses: nextLapses,
    state: nextState,
    lastRating: rating,
    retrievability: Math.round(retrievability * 100) / 100,
    nextReviewAt: nowMs + Math.round(roundedInterval * DAY_MS),
  };
}

export function previewFsrsIntervals(
  prevCard: Partial<StoredSrsCard> | null | undefined,
  nowMs: number = Date.now()
): Record<FsrsRating, number> {
  return {
    1: scheduleFsrsReview(prevCard, 1, nowMs).intervalDays,
    2: scheduleFsrsReview(prevCard, 2, nowMs).intervalDays,
    3: scheduleFsrsReview(prevCard, 3, nowMs).intervalDays,
    4: scheduleFsrsReview(prevCard, 4, nowMs).intervalDays,
  };
}

export function formatFsrsIntervalUk(days: number): string {
  if (days < 1) {
    const hours = Math.max(1, Math.round(days * 24));
    return `${hours} год`;
  }
  if (days < 30) {
    return `${Math.round(days)} дн.`;
  }
  if (days < 365) {
    const months = Math.round((days / 30) * 10) / 10;
    return `${months} міс.`;
  }
  const years = Math.round((days / 365) * 10) / 10;
  return `${years} р.`;
}

export function getCardRetrievabilityPct(card: StoredSrsCard, nowMs: number = Date.now()): number {
  const norm = normalizeLegacySrsCard(card);
  if (norm.state === 'new') return 100;
  const elapsedDays = Math.max(0, (nowMs - norm.lastReviewedAt) / DAY_MS);
  return Math.round(computeRetrievability(elapsedDays, norm.stability) * 100);
}

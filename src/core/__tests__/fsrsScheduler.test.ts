import { describe, expect, it } from 'vitest';
import {
  computeRetrievability,
  formatFsrsIntervalUk,
  getCardRetrievabilityPct,
  normalizeLegacySrsCard,
  previewFsrsIntervals,
  scheduleFsrsReview,
} from '../pedagogy/fsrsScheduler';

const NOW = 1_700_000_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;

describe('fsrsScheduler: FSRS spaced repetition memory model', () => {
  it('assigns monotonic initial intervals across all 4 ratings (Again < Hard < Good < Easy)', () => {
    const preview = previewFsrsIntervals(null, NOW);
    expect(preview[1]).toBeLessThan(preview[2]);
    expect(preview[2]).toBeLessThan(preview[3]);
    expect(preview[3]).toBeLessThan(preview[4]);
    expect(preview[1]).toBeLessThanOrEqual(0.5);
    expect(preview[3]).toBeGreaterThanOrEqual(3);
    expect(preview[4]).toBeGreaterThanOrEqual(7);
  });

  it('increments lapses and enters relearning state on rating 1 (Again)', () => {
    const matureCard = {
      stability: 12,
      difficulty: 4.5,
      lapses: 0,
      state: 'review' as const,
      repetitions: 3,
      lastReviewedAt: NOW - 10 * DAY_MS,
    };
    const outcome = scheduleFsrsReview(matureCard, 1, NOW);
    expect(outcome.lapses).toBe(1);
    expect(outcome.state).toBe('relearning');
    expect(outcome.intervalDays).toBeLessThanOrEqual(0.5);
    expect(outcome.stability).toBeLessThan(matureCard.stability);
  });

  it('grows stability & interval on successful recall (Good / Easy) vs Hard', () => {
    const reviewCard = {
      stability: 5,
      difficulty: 5.0,
      lapses: 0,
      state: 'review' as const,
      repetitions: 2,
      lastReviewedAt: NOW - 5 * DAY_MS,
    };
    const hardRes = scheduleFsrsReview(reviewCard, 2, NOW);
    const goodRes = scheduleFsrsReview(reviewCard, 3, NOW);
    const easyRes = scheduleFsrsReview(reviewCard, 4, NOW);

    expect(goodRes.state).toBe('review');
    expect(goodRes.stability).toBeGreaterThan(reviewCard.stability);
    expect(hardRes.intervalDays).toBeLessThanOrEqual(goodRes.intervalDays);
    expect(goodRes.intervalDays).toBeLessThanOrEqual(easyRes.intervalDays);
  });

  it('computes decaying retrievability anchored at ~0.9 when elapsedDays === stability', () => {
    expect(computeRetrievability(0, 10)).toBe(1);
    expect(computeRetrievability(10, 10)).toBeCloseTo(0.9, 2);
    expect(computeRetrievability(30, 10)).toBeLessThan(computeRetrievability(10, 10));
    expect(computeRetrievability(5, 0)).toBe(0);
  });

  it('migrates legacy 1|3|7 cards via normalizeLegacySrsCard & computes retrievability pct', () => {
    const norm = normalizeLegacySrsCard({
      intervalDays: 7,
      repetitions: 3,
      lastReviewedAt: NOW - 7 * DAY_MS,
    });
    expect(norm.stability).toBe(7);
    expect(norm.difficulty).toBeLessThan(4.5);

    const pct = getCardRetrievabilityPct(
      {
        id: 'c1',
        termId: 't_fraction',
        termTitle: 'Дріб',
        subjectId: 'math',
        feynmanNote: 'Частина цілого',
        checklistDoneCount: 2,
        intervalDays: 7,
        repetitions: 3,
        nextReviewAt: NOW,
        lastReviewedAt: NOW - 7 * DAY_MS,
      },
      NOW
    );
    expect(pct).toBe(90);
  });

  it('formats intervals cleanly in Ukrainian', () => {
    expect(formatFsrsIntervalUk(0.25)).toBe('6 год');
    expect(formatFsrsIntervalUk(3)).toBe('3 дн.');
    expect(formatFsrsIntervalUk(45)).toBe('1.5 міс.');
    expect(formatFsrsIntervalUk(730)).toBe('2 р.');
  });
});

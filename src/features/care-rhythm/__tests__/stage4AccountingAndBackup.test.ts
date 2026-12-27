import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  evaluateArenaRewardEligibility,
  loadArenaPracticeLog,
  recordArenaCaseSolvedWithReward,
  recordArenaSeriesCompleted,
} from '../../life-cartridges/resilience/arenaPaletteResolver';
import {
  MAX_REWARDED_CARE_PAUSES_PER_DAY,
  shouldRewardCarePause,
  summarizeCareStats,
  useCareRhythmStore,
} from '../../../core/state/useCareRhythmStore';
import { calculateMultidimGrowth } from '../../../core/pedagogy/multidimGrowthCalculator';
import { SolutionLogEntryCard } from '../../notebook/SolutionLogEntryCard';
import { buildSolutionNotebookExportHtml } from '../../export/solutionNotebookExporter';
import { ProfileBackupAndDataTab } from '../../../components/profile/ProfileBackupAndDataTab';
import { DiaryEntriesTab } from '../../diary/modal/DiaryEntriesTab';
import { STORAGE_KEYS } from '../../../core/storage/storageRegistry';
import type { SolutionLogEntry } from '../../../core/contracts/solutionLog.contract';

function createMockStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
}

describe('Stage 4: unified care ledger, anti-farming, Diary, Growth Map, Journal, and Backup', () => {
  beforeEach(() => {
    const mockStorage = createMockStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      configurable: true,
    });
    useCareRhythmStore.setState({
      queueIndex: 0,
      lastSlotKind: null,
      history: [],
      dailyStats: {},
      activeFocusSeconds: 0,
      isDue: false,
      activeCareScenario: null,
      activeCareSlotKind: null,
      recentOutcomes: [],
    });
  });

  it('prevents infinite Arena XP farming and grants only a daily limited bonus on novel visual mode', () => {
    const dateKey = '2026-12-27';

    // 1. First-ever clean solve grants full 8 points
    const first = recordArenaCaseSolvedWithReward('difficulty_coded', 'res_1', 'resilience_arena', {
      solvedCleanly: true,
      hitTrap: false,
      dateKey,
    });
    expect(first.reward).toEqual({ allowed: true, points: 8, reason: 'first_solve' });
    expect(first.log.trapsAvoidedCount).toBe(1);
    expect(first.log.trapsHitCount).toBe(0);

    // 2. Reopening/replaying same case in same mode grants 0 points
    const repeatSame = recordArenaCaseSolvedWithReward('difficulty_coded', 'res_1', 'resilience_arena', {
      solvedCleanly: true,
      hitTrap: true,
      dateKey,
    });
    expect(repeatSame.reward).toEqual({ allowed: false, points: 0, reason: 'already_rewarded' });
    expect(repeatSame.log.trapsHitCount).toBe(1);

    // 3. Replaying in a novel challenge mode grants 3 bonus points once per day per mode
    const newMode = recordArenaCaseSolvedWithReward('difficulty_swapped', 'res_1', 'resilience_arena', {
      solvedCleanly: true,
      hitTrap: false,
      dateKey,
    });
    expect(newMode.reward).toEqual({ allowed: true, points: 3, reason: 'new_mode_daily' });

    // 4. Another case replayed in the SAME novel mode on the same day does NOT grant another bonus
    const evalSecondInSwapped = evaluateArenaRewardEligibility({
      log: newMode.log,
      caseId: 'res_1',
      mode: 'difficulty_swapped',
      dateKey,
    });
    expect(evalSecondInSwapped.allowed).toBe(false);

    recordArenaSeriesCompleted();
    const persisted = loadArenaPracticeLog();
    expect(persisted.seriesCompletedCount).toBe(1);
    expect(persisted.rewardedCaseIds).toContain('res_1');
  });

  it('rejects early care pause closes and enforces the daily cap of 8 rewarded pauses', () => {
    expect(
      shouldRewardCarePause({
        dailyRewardedCount: 0,
        elapsedSec: 3,
        scenarioDurationSec: 20,
      })
    ).toEqual({ rewarded: false, reason: 'too_early' });

    expect(
      shouldRewardCarePause({
        dailyRewardedCount: 0,
        elapsedSec: 12,
        scenarioDurationSec: 20,
        isEarlyClose: true,
      })
    ).toEqual({ rewarded: false, reason: 'too_early' });

    expect(
      shouldRewardCarePause({
        dailyRewardedCount: MAX_REWARDED_CARE_PAUSES_PER_DAY - 1,
        elapsedSec: 12,
        scenarioDurationSec: 20,
      })
    ).toEqual({ rewarded: true, reason: 'ok' });

    expect(
      shouldRewardCarePause({
        dailyRewardedCount: MAX_REWARDED_CARE_PAUSES_PER_DAY,
        elapsedSec: 20,
        scenarioDurationSec: 20,
      })
    ).toEqual({ rewarded: false, reason: 'daily_cap' });

    const store = useCareRhythmStore.getState();
    let rewardedCount = 0;
    for (let i = 0; i < 10; i++) {
      const res = store.markExternalCareCompleted({
        scenarioId: `sc_${i}`,
        slotKind: i % 2 === 0 ? 'eye_rest' : 'somatic_body',
        source: 'manual_banner',
        elapsedSec: 15,
        scenarioDurationSec: 20,
        advanceQueue: true,
      });
      if (res.rewarded) rewardedCount += 1;
    }
    expect(rewardedCount).toBe(MAX_REWARDED_CARE_PAUSES_PER_DAY);

    const summary = useCareRhythmStore.getState().getCareStatsSummary(7);
    expect(summary.completedCount).toBe(10);
    expect(summary.rewardedPauses).toBe(MAX_REWARDED_CARE_PAUSES_PER_DAY);
    expect(summary.bySlot.eye_rest).toBe(5);
    expect(summary.bySlot.somatic_body).toBe(5);

    const rawStored = JSON.parse(localStorage.getItem(STORAGE_KEYS.CARE_RHYTHM_STATE) || '{}');
    expect(Array.isArray(rawStored.history)).toBe(true);
    expect(rawStored.history.length).toBe(10);
  });

  it('aggregates summarizeCareStats over a 7-day window and skips older records', () => {
    const nowMs = Date.parse('2026-12-27T12:00:00Z');
    const summary = summarizeCareStats(
      {
        '2026-12-27': {
          focusSeconds: 600,
          completedBySlot: { eye_rest: 1, somatic_body: 1, voice_speech: 1, breath_or_brain: 0 },
          rewardedPauses: 3,
          skippedCount: 1,
          snoozedCount: 2,
          earlyClosedCount: 0,
          arenaSeriesCompleted: 1,
        },
        '2026-11-01': {
          focusSeconds: 9999,
          completedBySlot: { eye_rest: 9, somatic_body: 9, voice_speech: 9, breath_or_brain: 9 },
          rewardedPauses: 8,
          skippedCount: 5,
          snoozedCount: 5,
          earlyClosedCount: 5,
          arenaSeriesCompleted: 5,
        },
      },
      7,
      nowMs
    );

    expect(summary.completedCount).toBe(3);
    expect(summary.totalFocusSeconds).toBe(600);
    expect(summary.skippedCount).toBe(1);
    expect(summary.snoozedCount).toBe(2);
    expect(summary.arenaSeriesCompleted).toBe(1);
    expect(summary.averageIntervalMinutes).toBe(3);
  });

  it('renders arena_round entries in SolutionLogEntryCard, exporter HTML, and Growth Map', () => {
    const arenaEntry: SolutionLogEntry = {
      id: 'slog_arena_1',
      timestamp: Date.parse('2026-12-27T10:00:00Z'),
      gradeId: 'grade_5',
      subjectId: 'life_resilience_arena',
      questId: 'resilience_arena',
      questTitle: 'Арена Стресостійкості',
      stepId: 'res_2',
      variantKey: 'arena::difficulty_swapped::res_2::s0',
      sourceKind: 'arena_round',
      promptText: 'Скільки коштуватиме набір після знижки 20%?',
      userAnswer: 'Розв’язано чисто',
      wrongAttempts: [],
      expectedAnswer: '160',
      attempts: 1,
      firstTry: true,
      practicalOutcome: 'Режим: Інверсія: навпаки',
    };

    const cardHtml = renderToStaticMarkup(
      React.createElement(SolutionLogEntryCard, { entry: arenaEntry, mode: 'business' })
    );
    expect(cardHtml).toContain('Раунд Арени');

    const notebookHtml = buildSolutionNotebookExportHtml(
      {
        style: 'classic',
        entries: [arenaEntry],
      },
      {
        includeStudentNotes: false,
        includeAnswerKeys: true,
      }
    );
    expect(notebookHtml).toContain('Раунд Арени');

    const growth = calculateMultidimGrowth({
      solutionEntries: [arenaEntry],
      gradeId: 'grade_5',
      careSummary: {
        completedPausesCount: 4,
        arenaSeriesCompleted: 2,
      },
    });
    const resDim = growth.byGrade.dimensions.find((d) => d.id === 'resilience_strategy');
    const lifeDim = growth.byGrade.dimensions.find((d) => d.id === 'life_literacy');
    expect(resDim?.scorePct).toBeGreaterThan(0);
    expect(resDim?.countLabel).toContain('Арени');
    expect(resDim?.countLabel).toContain('пауз');
    expect(lifeDim?.scorePct).toBeGreaterThan(0);
  });

  it('renders 7-day care balance in ProfileBackupAndDataTab and DiaryEntriesTab', () => {
    const today = '2026-12-27';
    useCareRhythmStore.setState({
      dailyStats: {
        [today]: {
          focusSeconds: 900,
          completedBySlot: { eye_rest: 2, somatic_body: 1, voice_speech: 1, breath_or_brain: 1 },
          rewardedPauses: 5,
          skippedCount: 1,
          snoozedCount: 0,
          earlyClosedCount: 0,
          arenaSeriesCompleted: 2,
        },
      },
    });
    recordArenaCaseSolvedWithReward('difficulty_coded', 'res_1', 'resilience_arena', {
      hitTrap: false,
      solvedCleanly: true,
      dateKey: today,
    });

    const profileHtml = renderToStaticMarkup(
      React.createElement(ProfileBackupAndDataTab, { journal: [] })
    );
    expect(profileHtml).toContain('Ритм турботи й Арени (7 днів)');
    expect(profileHtml).toContain('Пасток обійдено');

    const mockDiaryState = {
      entries: [
        {
          id: 'd_1',
          dateKey: today,
          kind: 'auto_task' as const,
          subjectTitle: 'Арена Стресостійкості',
          summaryText: 'Пройдено серію Арени: 4 раунди.',
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      notes: [],
      totalDiaryStudyMin: 15,
      groupedDiaryByDate: [
        [
          today,
          [
            {
              id: 'd_1',
              dateKey: today,
              kind: 'auto_task' as const,
              subjectTitle: 'Арена Стресостійкості',
              summaryText: 'Пройдено серію Арени: 4 раунди.',
              createdAt: 1,
              updatedAt: 1,
            },
          ],
        ],
      ],
      diaryDate: today,
      diaryMood: 'calm' as const,
      diaryReflection: '',
      diaryParentNote: '',
      setDiaryDate: () => {},
      setDiaryMood: () => {},
      setDiaryReflection: () => {},
      setDiaryParentNote: () => {},
      handleSaveManualDiary: () => {},
      handleExportDiaryJson: () => {},
      deleteDiaryEntry: () => {},
    } as unknown as Parameters<typeof DiaryEntriesTab>[0]['state'];

    const dailyStatsFixture = {
      [today]: {
        focusSeconds: 900,
        completedBySlot: { eye_rest: 2, somatic_body: 1, voice_speech: 1, breath_or_brain: 1 },
        rewardedPauses: 5,
        skippedCount: 1,
        snoozedCount: 0,
        earlyClosedCount: 0,
        arenaSeriesCompleted: 2,
      },
    };
    const diaryHtml = renderToStaticMarkup(
      React.createElement(DiaryEntriesTab, {
        state: mockDiaryState,
        dailyCareStatsOverride: dailyStatsFixture,
      })
    );
    expect(diaryHtml).toContain('Баланс фокусу й турботи:');
    expect(diaryHtml).toContain('Очі: 2');
    expect(diaryHtml).toContain('Серій Арени: 2');
    expect(diaryHtml).toContain('Підсумок тренування');
  });
});

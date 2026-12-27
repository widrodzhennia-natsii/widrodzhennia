import React, { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../../components/ui/Button';
import type { DevelopmentalScenario, LifeCaseItem } from '../../../core/contracts/developmental.schema';
import { useComfortStore } from '../../../core/state/useComfortStore';
import { useThemeStore } from '../../../core/state/useThemeStore';
import { useCareRhythmStore } from '../../../core/state/useCareRhythmStore';
import { useProfileStore } from '../../../core/state/useProfileStore';
import { extractGradeNumber } from '../../../services/content/contentPathRouter';
import { CARE_SLOT_META } from '../../care-rhythm/careRhythm.types';
import { inferSlotKindFromScenario } from '../../care-rhythm/careQueueResolver';
import { SomaticPauseModal } from '../../story-player/SomaticPauseModal';
import { useSolutionLogStore } from '../../../core/state/useSolutionLogStore';
import { useDiaryStore } from '../../diary/useDiaryStore';
import {
  ARENA_COLOR_SCHEME_OPTIONS,
  ArenaRewardEvaluation,
  loadArenaColorSchemeMode,
  loadArenaPracticeLog,
  recordArenaCaseSolvedWithReward,
  recordArenaSeriesCompleted,
  resolveArenaCardPalette,
  saveArenaColorSchemeMode,
} from './arenaPaletteResolver';
import {
  ARENA_SERIES_FORMATS,
  buildArenaSeries,
  shouldTriggerArenaCarePause,
} from './arenaRoundPlanner';
import { ArenaChallengeCard } from './ArenaChallengeCard';
import { ArenaSessionSummary } from './ArenaSessionSummary';
import type {
  ArenaColorSchemeMode,
  ArenaDifficultyTier,
  ArenaRoundCareSummary,
  ArenaRoundOutcome,
  ArenaSeriesFormat,
  ArenaViewMode,
} from './resilienceArena.types';

export interface ResilienceArenaTabProps {
  resilienceCases: LifeCaseItem[];
  answers: Record<string, number>;
  onSelectAnswer: (caseItem: LifeCaseItem, optionIndex: number, mode: ArenaColorSchemeMode) => void;
  onRoundSolved?: (
    caseItem: LifeCaseItem,
    outcome: ArenaRoundOutcome,
    mode: ArenaColorSchemeMode,
    reward?: ArenaRewardEvaluation
  ) => void;
  onOpenDiary?: () => void;
  resilienceBreathScenario: DevelopmentalScenario | null;
  resilienceBreathPhases: Array<{ label: string; durationMs: number }>;
  isBreathingActive: boolean;
  breathStepIdx: number;
  breathCompletedCount: number;
  onToggleBreathing: () => void;
  initialArenaMode?: ArenaColorSchemeMode;
  initialViewMode?: ArenaViewMode;
  initialSeriesFormat?: ArenaSeriesFormat;
}

export const ResilienceArenaTab: React.FC<ResilienceArenaTabProps> = ({
  resilienceCases,
  answers,
  onSelectAnswer,
  onRoundSolved,
  onOpenDiary,
  initialArenaMode,
  initialViewMode = 'series',
  initialSeriesFormat = 'mix_4',
}) => {
  const themeMode = useThemeStore((s) => s.themeMode);
  const cvdMode = useComfortStore((s) => s.cvdMode);
  const highContrast = useComfortStore((s) => s.highContrast);
  const currentGrade = useProfileStore((s) => s.profile.currentGrade);
  const gradeNum = extractGradeNumber(String(currentGrade || 'grade_5'));

  const {
    queueIndex,
    enabledSlots,
    lastSlotKind,
    careIsDue,
    markExternalCareCompleted,
    peekNextCareExercise,
    recordArenaSeriesCompletedInCare,
  } = useCareRhythmStore(
    useShallow((s) => ({
      queueIndex: s.queueIndex,
      enabledSlots: s.enabledSlots,
      lastSlotKind: s.lastSlotKind,
      careIsDue: s.isDue,
      markExternalCareCompleted: s.markExternalCareCompleted,
      peekNextCareExercise: s.peekNextCareExercise,
      recordArenaSeriesCompletedInCare: s.recordArenaSeriesCompletedInCare,
    }))
  );

  const [arenaMode, setArenaMode] = useState<ArenaColorSchemeMode>(
    () => initialArenaMode || loadArenaColorSchemeMode('difficulty_coded')
  );
  const [viewMode, setViewMode] = useState<ArenaViewMode>(initialViewMode);
  const [seriesFormat, setSeriesFormat] = useState<ArenaSeriesFormat>(initialSeriesFormat);
  const [seriesSeed, setSeriesSeed] = useState(0);
  const [roundIdx, setRoundIdx] = useState(0);
  const [completedRoundsSincePause, setCompletedRoundsSincePause] = useState(0);
  const [consecutiveTrapHits, setConsecutiveTrapHits] = useState(0);
  const [sessionOutcomes, setSessionOutcomes] = useState<ArenaRoundOutcome[]>([]);
  const [sessionCarePauses, setSessionCarePauses] = useState<ArenaRoundCareSummary[]>([]);
  const [isSeriesComplete, setIsSeriesComplete] = useState(false);
  const [pendingCareReason, setPendingCareReason] = useState<'rounds' | 'traps' | 'timer' | null>(null);
  const [activePauseScenario, setActivePauseScenario] = useState<DevelopmentalScenario | null>(null);
  const [practiceLog, setPracticeLog] = useState(() => loadArenaPracticeLog());

  const activeModeMeta = useMemo(
    () =>
      ARENA_COLOR_SCHEME_OPTIONS.find((opt) => opt.mode === arenaMode) ||
      ARENA_COLOR_SCHEME_OPTIONS[0],
    [arenaMode]
  );

  const themeContext = useMemo(
    () => ({
      themeMode,
      cvdMode,
      highContrast,
      isMono: themeMode === 'mono-light' || themeMode === 'mono-dark',
    }),
    [themeMode, cvdMode, highContrast]
  );

  const seriesCases = useMemo(
    () => buildArenaSeries(resilienceCases, seriesFormat, seriesSeed),
    [resilienceCases, seriesFormat, seriesSeed]
  );

  const nextQueuedCare = useMemo(() => {
    void queueIndex;
    void enabledSlots;
    void lastSlotKind;
    return peekNextCareExercise(gradeNum);
  }, [gradeNum, queueIndex, enabledSlots, lastSlotKind, peekNextCareExercise]);

  const nextSlotMeta = CARE_SLOT_META[nextQueuedCare.slotKind];
  const roundsUntilPause = Math.max(0, 2 - completedRoundsSincePause);
  const solvedInActiveMode = practiceLog.solvedByMode[arenaMode]?.length ?? 0;

  const resetSeriesState = (nextSeed = seriesSeed) => {
    setSeriesSeed(nextSeed);
    setRoundIdx(0);
    setCompletedRoundsSincePause(0);
    setConsecutiveTrapHits(0);
    setSessionOutcomes([]);
    setSessionCarePauses([]);
    setIsSeriesComplete(false);
    setPendingCareReason(null);
  };

  const handleSelectMode = (nextMode: ArenaColorSchemeMode) => {
    setArenaMode(nextMode);
    saveArenaColorSchemeMode(nextMode);
  };

  const handleFormatChange = (nextFormat: ArenaSeriesFormat) => {
    setSeriesFormat(nextFormat);
    resetSeriesState(seriesSeed);
  };

  const handleRecordSolved = (ch: LifeCaseItem, outcome: ArenaRoundOutcome) => {
    const tier: ArenaDifficultyTier =
      ch.difficultyTier === 'resilience_arena' ? 'resilience_arena' : 'adaptive';
    const { log: nextLog, reward } = recordArenaCaseSolvedWithReward(arenaMode, ch.id, tier, {
      hitTrap: outcome.hitTrap,
      solvedCleanly: outcome.solvedCleanly,
    });
    setPracticeLog(nextLog);
    setSessionOutcomes((prev) =>
      prev.some((o) => o.caseId === ch.id) ? prev : [...prev, outcome]
    );
    if (outcome.hitTrap) {
      setConsecutiveTrapHits((n) => n + 1);
    } else {
      setConsecutiveTrapHits(0);
    }

    const modeMeta =
      ARENA_COLOR_SCHEME_OPTIONS.find((opt) => opt.mode === arenaMode) ||
      ARENA_COLOR_SCHEME_OPTIONS[0];
    const outcomeNoteParts = [`Режим: ${modeMeta.shortTag}`];
    if (outcome.hitTrap) outcomeNoteParts.push('помічено пастку');
    if (sessionCarePauses.length > 0) {
      outcomeNoteParts.push(`пауз турботи в серії: ${sessionCarePauses.length}`);
    }

    useSolutionLogStore.getState().appendEntries([
      {
        gradeId: String(currentGrade || 'grade_5'),
        subjectId: 'life_resilience_arena',
        questId: 'resilience_arena',
        questTitle: 'Арена Стресостійкості',
        stepId: ch.id,
        stepIndex: roundIdx,
        variantKey: `arena::${arenaMode}::${ch.id}::s${seriesSeed}`,
        sourceKind: 'arena_round',
        promptText: ch.prompt,
        userAnswer: outcome.solvedCleanly ? 'Розв’язано чисто' : 'Розв’язано після уточнення',
        wrongAttempts: outcome.hitTrap ? ['Зафіксовано пастку'] : [],
        expectedAnswer:
          ch.expectedNumber !== undefined
            ? String(ch.expectedNumber)
            : ch.options[ch.correctIdx] || 'Виконано',
        attempts: Math.max(1, outcome.attempts),
        firstTry: outcome.solvedCleanly,
        practicalOutcome: outcomeNoteParts.join(' · '),
      },
    ]);

    onRoundSolved?.(ch, outcome, arenaMode, reward);
  };

  const handleTrapDetected = () => {
    setConsecutiveTrapHits((prev) => {
      const next = prev + 1;
      if (next >= 2 && viewMode === 'series' && !isSeriesComplete) {
        setPendingCareReason('traps');
      }
      return next;
    });
  };

  const handleAdvanceRound = () => {
    const nextIdx = roundIdx + 1;
    const hasMore = nextIdx < seriesCases.length;
    if (!hasMore) {
      const cleanCount = sessionOutcomes.filter((o) => o.solvedCleanly).length;
      const trapsHit = sessionOutcomes.filter((o) => o.hitTrap).length;
      setPracticeLog(recordArenaSeriesCompleted());
      recordArenaSeriesCompletedInCare();
      void useDiaryStore.getState().recordAutoTaskCompletion({
        gradeId: String(currentGrade || 'grade_5'),
        subjectId: 'life_resilience_arena',
        subjectTitle: 'Арена Стресостійкості',
        lessonId: 'resilience_arena',
        lessonTitle: `Серія (${activeModeMeta.shortTag})`,
        summaryText: `Пройдено серію Арени: ${sessionOutcomes.length} раундів (чисто: ${cleanCount}, пасток: ${trapsHit}, пауз турботи: ${sessionCarePauses.length}).`,
      });
      setIsSeriesComplete(true);
      setPendingCareReason(null);
      return;
    }

    const nextRoundsSincePause = completedRoundsSincePause + 1;
    const pauseCheck = shouldTriggerArenaCarePause({
      completedRoundsSincePause: nextRoundsSincePause,
      consecutiveTrapHits,
      careIsDue,
      hasMoreRounds: hasMore,
    });

    setCompletedRoundsSincePause(nextRoundsSincePause);
    setRoundIdx(nextIdx);
    if (pauseCheck.trigger && pauseCheck.reason) {
      setPendingCareReason(pauseCheck.reason);
    }
  };

  const handleLaunchCarePause = (scenarioOverride?: DevelopmentalScenario) => {
    const target = scenarioOverride || nextQueuedCare.scenario;
    setActivePauseScenario(target);
  };

  const handleFinishCarePause = (meta?: { elapsedSec: number; isEarlyClose: boolean }) => {
    const target = activePauseScenario;
    setActivePauseScenario(null);
    if (!target) return;

    const isEarlyClose = Boolean(meta?.isEarlyClose);
    const slotKind = inferSlotKindFromScenario(target);
    markExternalCareCompleted({
      scenarioId: target.id,
      slotKind,
      source: 'arena_round',
      elapsedSec: meta?.elapsedSec ?? 0,
      scenarioDurationSec: target.durationSec ?? 20,
      isEarlyClose,
      advanceQueue: !isEarlyClose,
      resetFocusTimer: !isEarlyClose,
    });
    if (!isEarlyClose) {
      setSessionCarePauses((prev) => [
        ...prev,
        {
          scenarioId: target.id,
          slotKind,
          title: target.title,
          isEarlyClose: false,
        },
      ]);
      setCompletedRoundsSincePause(0);
      setConsecutiveTrapHits(0);
      setPendingCareReason(null);
    }
  };

  const activeCase = seriesCases[roundIdx];
  const activeTier: ArenaDifficultyTier =
    activeCase?.difficultyTier === 'resilience_arena' ? 'resilience_arena' : 'adaptive';
  const activePalette = resolveArenaCardPalette(arenaMode, activeTier, roundIdx, themeContext);

  return (
    <div className="resilience-arena-scope space-y-4" data-arena-active-mode={arenaMode}>
      {/* Active care queue bar */}
      <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 flex-prose-safe">
          <div className="text-xs font-extrabold uppercase">
            {nextSlotMeta.icon} Черга відновлення Арени: {nextQueuedCare.scenario.title}
          </div>
          <p className="text-xs font-medium leading-snug">
            {nextSlotMeta.shortLabel} ·{' '}
            {roundsUntilPause === 0 || careIsDue
              ? 'рекомендовано перед наступним раундом'
              : `наступне перемикання через ${roundsUntilPause} ${roundsUntilPause === 1 ? 'раунд' : 'раунди'}`}
            .
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="primary"
          onClick={() => handleLaunchCarePause()}
        >
          ▶ Виконати зараз ({nextQueuedCare.scenario.durationSec ?? 20} с)
        </Button>
      </div>

      {/* Mode & Series Controls */}
      <section
        aria-label="Формат тренування Арени"
        className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Режим відображення Арени">
            <Button
              type="button"
              size="sm"
              variant={viewMode === 'series' ? 'primary' : 'outline'}
              aria-pressed={viewMode === 'series'}
              onClick={() => setViewMode('series')}
            >
              🎯 Тренувальна серія
            </Button>
            <Button
              type="button"
              size="sm"
              variant={viewMode === 'overview' ? 'primary' : 'outline'}
              aria-pressed={viewMode === 'overview'}
              onClick={() => setViewMode('overview')}
            >
              📋 Огляд усіх задач ({resilienceCases.length})
            </Button>
          </div>

          {viewMode === 'series' && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Формат серії раундів">
              {ARENA_SERIES_FORMATS.map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => handleFormatChange(fmt.id)}
                  aria-pressed={seriesFormat === fmt.id}
                  className={`density-seg-btn ${seriesFormat === fmt.id ? 'density-seg-btn--active' : ''}`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Palette selector from Stage 6 preserved verbatim */}
        <div className="pt-2 border-t border-[var(--border)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5 flex-prose-safe">
              <div className="text-xs font-extrabold text-[var(--primary-dark)]">
                🎨 Палітра Арени тренувань (автономно від уроків)
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                {activeModeMeta.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                data-testid="arena-mode-status-badge"
                className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[11px] font-extrabold text-[var(--text)]"
              >
                Режим: {activeModeMeta.shortTag}
              </span>
              <span className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[11px] font-mono font-bold text-[var(--text-muted)]">
                Пройдено: {solvedInActiveMode}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Режим кольорів Арени">
            {ARENA_COLOR_SCHEME_OPTIONS.map((opt) => {
              const isSelected = arenaMode === opt.mode;
              return (
                <Button
                  key={opt.mode}
                  type="button"
                  size="sm"
                  variant={isSelected ? 'accent' : 'outline'}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectMode(opt.mode)}
                  className="text-xs font-bold"
                >
                  {opt.label}
                </Button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Series View (default: 1 round at a time) */}
      {viewMode === 'series' && (
        <div className="space-y-3">
          {isSeriesComplete ? (
            <ArenaSessionSummary
              outcomes={sessionOutcomes}
              carePauses={sessionCarePauses}
              paletteModeLabel={activeModeMeta.label}
              onStartNextSeries={() => resetSeriesState(seriesSeed + 1)}
              onSwitchToOverview={() => setViewMode('overview')}
              onOpenDiary={onOpenDiary}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--text-muted)]">
                <span>
                  Раунд {seriesCases.length > 0 ? roundIdx + 1 : 0}/{seriesCases.length}
                </span>
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {seriesCases.map((sc, idx) => {
                    const done = sessionOutcomes.some((o) => o.caseId === sc.id);
                    const current = idx === roundIdx;
                    return (
                      <span
                        key={sc.id}
                        className="h-1.5 w-8 rounded-full transition-colors"
                        style={{
                          backgroundColor: done
                            ? 'var(--ok-border)'
                            : current
                            ? 'var(--accent)'
                            : 'var(--border)',
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {pendingCareReason && (
                <div
                  role="region"
                  aria-label="Пауза відновлення фокусу"
                  className="p-3.5 rounded-[var(--radius-md)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] space-y-2.5"
                >
                  <div className="text-xs font-extrabold">
                    {nextSlotMeta.icon} Пауза відновлення фокусу перед наступним раундом
                  </div>
                  <p className="text-xs leading-relaxed">
                    {pendingCareReason === 'traps'
                      ? 'Помічаю кілька потраплянь у пастки поспіль — коротке перемикання поверне свіжість уваги.'
                      : 'Після кількох інтенсивних раундів варто дати короткий відпочинок перед продовженням.'}{' '}
                    Вправа: <strong>«{nextQueuedCare.scenario.title}»</strong>.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => handleLaunchCarePause()}
                    >
                      ▶ Виконати ({nextQueuedCare.scenario.durationSec ?? 20} с)
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setPendingCareReason(null);
                        setCompletedRoundsSincePause(0);
                        setConsecutiveTrapHits(0);
                      }}
                    >
                      Пропустити й перейти до раунду
                    </Button>
                  </div>
                </div>
              )}

              {activeCase && !pendingCareReason && (
                <ArenaChallengeCard
                  key={`${activeCase.id}_${seriesSeed}`}
                  caseItem={activeCase}
                  palette={activePalette}
                  roundLabel={`Раунд ${roundIdx + 1}/${seriesCases.length}`}
                  chosenChoiceIdx={answers[activeCase.id]}
                  onChoiceAnswer={(optIdx) => onSelectAnswer(activeCase, optIdx, arenaMode)}
                  onTrapDetected={handleTrapDetected}
                  onRoundResolved={(outcome) => handleRecordSolved(activeCase, outcome)}
                  onAdvanceRound={handleAdvanceRound}
                  nextRoundLabel={
                    roundIdx + 1 < seriesCases.length ? 'Наступний раунд →' : '✓ Підсумок серії'
                  }
                />
              )}
            </>
          )}
        </div>
      )}

      {/* Overview Mode (browse all challenges & verify all palette tones side-by-side) */}
      {viewMode === 'overview' && (
        <div className="space-y-3">
          {resilienceCases.map((ch, idx) => {
            const tier: ArenaDifficultyTier =
              ch.difficultyTier === 'resilience_arena' ? 'resilience_arena' : 'adaptive';
            const palette = resolveArenaCardPalette(arenaMode, tier, idx, themeContext);
            return (
              <ArenaChallengeCard
                key={ch.id}
                caseItem={ch}
                palette={palette}
                chosenChoiceIdx={answers[ch.id]}
                onChoiceAnswer={(optIdx) => onSelectAnswer(ch, optIdx, arenaMode)}
                onRoundResolved={(outcome) => handleRecordSolved(ch, outcome)}
              />
            );
          })}
        </div>
      )}

      {activePauseScenario && (
        <SomaticPauseModal
          isOpen={true}
          scenario={activePauseScenario}
          onComplete={handleFinishCarePause}
          onClose={() => setActivePauseScenario(null)}
        />
      )}
    </div>
  );
};

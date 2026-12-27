import React, { useEffect, useMemo, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { speechAudio } from '../../core/audio/formant-synth';
import type {
  DevelopmentalBreathPhase,
  DevelopmentalScenario,
  DevelopmentalVisualMode,
} from '../../core/contracts/developmental.schema';
import { DevelopmentalContentService } from '../../services/developmentalContentService';
import { useCareRhythmStore } from '../../core/state/useCareRhythmStore';
import { useComfortStore } from '../../core/state/useComfortStore';
import { soundEngine } from '../../services/soundEngineService';
import { inferSlotKindFromScenario } from '../care-rhythm/careQueueResolver';
import { MIN_CARE_COMPLETION_SECONDS } from '../care-rhythm/careRhythm.types';

export function computeCalmAmplitude(
  rawValue: number,
  neutralValue: number,
  calmMode: boolean,
  factor = 0.35
): number {
  if (!calmMode) return rawValue;
  return neutralValue + (rawValue - neutralValue) * factor;
}

export type SomaticActivityId =
  | 'vocal_humming'
  | 'double_sigh'
  | 'muscle_squeeze'
  | 'eye_eight'
  | 'vowel_sound_flow';

export interface SomaticPauseCompletionMeta {
  elapsedSec: number;
  isEarlyClose: boolean;
}

interface SomaticPauseModalProps {
  isOpen: boolean;
  activityId?: SomaticActivityId;
  durationSec?: number;
  scenario?: DevelopmentalScenario;
  guideVoiceText?: string;
  inhaleSec?: number;
  holdSec?: number;
  exhaleSec?: number;
  restSec?: number;
  cues?: string[];
  onComplete: (meta?: SomaticPauseCompletionMeta) => void;
  onClose?: () => void;
  inlinePreview?: boolean;
}

interface BreathPhase {
  kind: 'inhale' | 'topup' | 'hold' | 'exhale' | 'rest';
  label: string;
  hint: string;
  durationSec: number;
  fromScale: number;
  toScale: number;
}

const EMERGENCY_PHASES: BreathPhase[] = [
  { kind: 'inhale', label: 'Спокійний вдих', hint: 'Вдихайте плавно носом', durationSec: 3.5, fromScale: 0.74, toScale: 1.32 },
  { kind: 'exhale', label: 'Довгий видих', hint: 'Повільний рівний видих', durationSec: 5.5, fromScale: 1.32, toScale: 0.74 },
  { kind: 'rest', label: 'Пауза', hint: 'Розслабте плечі', durationSec: 1.5, fromScale: 0.74, toScale: 0.74 },
];

const easeInOutSine = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)));

function scaleRangeForKind(kind: DevelopmentalBreathPhase['kind']): { fromScale: number; toScale: number } {
  switch (kind) {
    case 'inhale':
      return { fromScale: 0.74, toScale: 1.24 };
    case 'topup':
      return { fromScale: 1.18, toScale: 1.34 };
    case 'hold':
      return { fromScale: 1.28, toScale: 1.28 };
    case 'exhale':
      return { fromScale: 1.3, toScale: 0.74 };
    case 'rest':
    default:
      return { fromScale: 0.74, toScale: 0.74 };
  }
}

function normalizePhasesToCycleDuration(rawPhases: BreathPhase[], targetCycleDurationSec: number): BreathPhase[] {
  const rawSum = rawPhases.reduce((s, p) => s + p.durationSec, 0) || 1;
  const k = targetCycleDurationSec / rawSum;
  return rawPhases.map((p) => ({
    ...p,
    durationSec: p.durationSec * k,
  }));
}

function extractMaterialCues(
  activityId: SomaticActivityId,
  guideVoiceText?: string,
  explicitCues?: string[]
): { soundSequence: string[]; singleSound?: string } {
  if (explicitCues && explicitCues.length > 0) {
    return {
      soundSequence: explicitCues,
      singleSound: explicitCues[0],
    };
  }

  const text = String(guideVoiceText || '').trim();
  if (text) {
    const dashChainMatch = text.match(
      /([А-ЯІЇЄҐA-Zа-яіїєґa-z]{1,4}(?:\s*[—–-]\s*[А-ЯІЇЄҐA-Zа-яіїєґa-z]{1,4}){1,7})/
    );
    if (dashChainMatch) {
      const rawTokens = dashChainMatch[1]
        .split(/\s*[—–-]\s*/)
        .map((t) => t.trim())
        .filter(Boolean);
      const uniqueLower = new Set(rawTokens.map((t) => t.toLowerCase()));
      if (rawTokens.length >= 2 && uniqueLower.size > 1) {
        return { soundSequence: rawTokens.map((t) => `${t}…`) };
      }
      if (rawTokens.length >= 2 && uniqueLower.size === 1) {
        return { soundSequence: [], singleSound: rawTokens.join('-').toLowerCase() };
      }
    }
  }

  if (activityId === 'vowel_sound_flow') {
    return { soundSequence: ['А-а-а…', 'О-о-о…', 'У-у-у…', 'І-і-і…'] };
  }
  return { soundSequence: [] };
}

function buildPlan(params: {
  activityId: SomaticActivityId;
  totalDurationSec: number;
  guideVoiceText?: string;
  yamlPhases?: DevelopmentalBreathPhase[];
  overrides: {
    inhaleSec?: number;
    holdSec?: number;
    exhaleSec?: number;
    restSec?: number;
    cues?: string[];
  };
}): {
  phases: BreathPhase[];
  cycleCount: number;
  cycleDurationSec: number;
  soundSequence: string[];
} {
  const safeTotal = Math.max(6, params.totalDurationSec);
  const { soundSequence, singleSound } = extractMaterialCues(
    params.activityId,
    params.guideVoiceText,
    params.overrides.cues
  );
  const hasExplicitTimings = Boolean(params.overrides.inhaleSec || params.overrides.exhaleSec);

  if (!hasExplicitTimings && params.yamlPhases && params.yamlPhases.length > 0) {
    const rawSum = params.yamlPhases.reduce((s, p) => s + p.durationSec, 0) || 10;
    const cycleCount = safeTotal <= 15 ? 1 : Math.max(1, Math.round(safeTotal / Math.max(5, rawSum)));
    const cycleDurationSec = safeTotal / cycleCount;
    const mapped: BreathPhase[] = params.yamlPhases.map((p) => {
      const defaults = scaleRangeForKind(p.kind);
      return {
        kind: p.kind,
        label: p.label,
        hint: p.hint,
        durationSec: p.durationSec,
        fromScale: p.fromScale ?? defaults.fromScale,
        toScale: p.toScale ?? defaults.toScale,
      };
    });
    return {
      phases: normalizePhasesToCycleDuration(mapped, cycleDurationSec),
      cycleCount,
      cycleDurationSec,
      soundSequence,
    };
  }

  if (hasExplicitTimings) {
    const inVal = params.overrides.inhaleSec ?? 4;
    const holdVal = params.overrides.holdSec ?? 1;
    const exVal = params.overrides.exhaleSec ?? 6;
    const restVal = params.overrides.restSec ?? 1;
    const approxSum = inVal + holdVal + exVal + restVal;
    const cycleCount = Math.max(1, Math.round(safeTotal / Math.max(5, approxSum)));
    const cycleDurationSec = safeTotal / cycleCount;
    const raw: BreathPhase[] = [
      { kind: 'inhale', label: 'Глибокий вдих', hint: 'Повільне наповнення грудей і живота', durationSec: inVal, fromScale: 0.74, toScale: 1.32 },
      ...(holdVal > 0
        ? [{ kind: 'hold' as const, label: 'Затримка', hint: 'Спокійна пауза на вдиху', durationSec: holdVal, fromScale: 1.32, toScale: 1.32 }]
        : []),
      {
        kind: 'exhale',
        label: singleSound ? `Видих: ${singleSound}` : 'Глибокий видих',
        hint: 'Рівний довгий видих до кінця',
        durationSec: exVal,
        fromScale: 1.32,
        toScale: 0.74,
      },
      ...(restVal > 0
        ? [{ kind: 'rest' as const, label: 'Пауза', hint: 'Природне розслаблення', durationSec: restVal, fromScale: 0.74, toScale: 0.74 }]
        : []),
    ];
    return {
      phases: normalizePhasesToCycleDuration(raw, cycleDurationSec),
      cycleCount,
      cycleDurationSec,
      soundSequence,
    };
  }

  const cycleCount = safeTotal <= 15 ? 1 : Math.max(1, Math.round(safeTotal / 10.5));
  const cycleDurationSec = safeTotal / cycleCount;
  return {
    phases: normalizePhasesToCycleDuration(EMERGENCY_PHASES, cycleDurationSec),
    cycleCount,
    cycleDurationSec,
    soundSequence,
  };
}

export const SomaticPauseModal: React.FC<SomaticPauseModalProps> = ({
  isOpen,
  activityId = 'double_sigh',
  durationSec,
  scenario,
  guideVoiceText,
  inhaleSec,
  holdSec,
  exhaleSec,
  restSec,
  cues,
  onComplete,
  onClose,
  inlinePreview = false,
}) => {
  const calmMode = useComfortStore((s) => s.calmMode);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [paceMultiplier, setPaceMultiplier] = useState<0.75 | 1>(1);
  const [manualCueIdx, setManualCueIdx] = useState<number | null>(null);
  const [selfCheckAnswer, setSelfCheckAnswer] = useState<'better' | 'more' | null>(null);

  const resolvedScenario = useMemo(() => {
    if (scenario) return scenario;
    return DevelopmentalContentService.resolveForBlock({ activityId });
  }, [scenario, activityId]);

  const effectiveActivityId: SomaticActivityId =
    (resolvedScenario?.activityId as SomaticActivityId) || activityId;
  const effectiveDurationSec = durationSec ?? resolvedScenario?.durationSec ?? 25;
  const effectiveGuideText = guideVoiceText ?? resolvedScenario?.guideVoiceText;
  const effectiveCues = cues && cues.length > 0 ? cues : resolvedScenario?.speechPlay?.cues;
  const effectiveVisualMode: DevelopmentalVisualMode =
    resolvedScenario?.visualMode || (effectiveActivityId === 'eye_eight' ? 'eye_eight' : 'breathing_circle');
  const effectiveBpm = resolvedScenario?.speechPlay?.bpm ?? 72;
  const adjustedBpm = Math.max(36, Math.round(effectiveBpm * paceMultiplier));
  const isVoiceExercise =
    effectiveVisualMode === 'metronome_beats' ||
    (resolvedScenario ? inferSlotKindFromScenario(resolvedScenario) === 'voice_speech' : false);

  useEffect(() => {
    if (!isOpen || inlinePreview) return;
    const prevFocused =
      typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const care = useCareRhythmStore.getState();
    care.pushSomaticModalActive();
    return () => {
      care.popSomaticModalActive();
      if (prevFocused && typeof prevFocused.focus === 'function' && prevFocused.isConnected) {
        try {
          prevFocused.focus({ preventScroll: true });
        } catch {
          // ignore focus restoration failures
        }
      }
    };
  }, [isOpen, inlinePreview]);

  useEffect(() => {
    if (!isOpen) return;
    setElapsedMs(0);
    setManualCueIdx(null);
    setSelfCheckAnswer(null);

    if (effectiveGuideText && !inlinePreview && !calmMode && !soundEngine.getIsMuted()) {
      speechAudio.playSpeechBuffer(effectiveGuideText, 'Наставник').catch(() => {});
    }

    const startTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      setElapsedMs(now - startTs);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      speechAudio.stop();
    };
  }, [effectiveDurationSec, isOpen, effectiveGuideText, inlinePreview, calmMode]);

  const plan = useMemo(
    () =>
      buildPlan({
        activityId: effectiveActivityId,
        totalDurationSec: effectiveDurationSec,
        guideVoiceText: effectiveGuideText,
        yamlPhases: resolvedScenario?.breathPhases,
        overrides: {
          inhaleSec,
          holdSec,
          exhaleSec,
          restSec,
          cues: effectiveCues,
        },
      }),
    [
      effectiveActivityId,
      effectiveDurationSec,
      effectiveGuideText,
      resolvedScenario?.breathPhases,
      inhaleSec,
      holdSec,
      exhaleSec,
      restSec,
      effectiveCues,
    ]
  );

  if (!isOpen) return null;

  const { phases, cycleCount, cycleDurationSec, soundSequence } = plan;
  const totalDurationMs = Math.max(1, effectiveDurationSec) * 1000;
  const clampedElapsedMs = Math.min(elapsedMs, totalDurationMs);
  const timeLeft = Math.max(0, Math.ceil((totalDurationMs - elapsedMs) / 1000));

  const elapsedSec = clampedElapsedMs / 1000;
  const currentCycleIndex = Math.min(cycleCount - 1, Math.floor(elapsedSec / cycleDurationSec));
  const cycleTimeSec =
    elapsedSec >= effectiveDurationSec ? cycleDurationSec - 0.001 : elapsedSec % cycleDurationSec;

  let accSec = 0;
  let activePhase = phases[0];
  let phaseProgress = 0;
  let phaseRemainingSec = phases[0].durationSec;

  for (const ph of phases) {
    if (cycleTimeSec <= accSec + ph.durationSec + 0.0001) {
      activePhase = ph;
      const localSec = Math.max(0, cycleTimeSec - accSec);
      phaseProgress = Math.min(1, localSec / Math.max(0.01, ph.durationSec));
      phaseRemainingSec = Math.max(1, Math.ceil(ph.durationSec - localSec));
      break;
    }
    accSec += ph.durationSec;
  }

  const eased = easeInOutSine(phaseProgress);
  const rawCircleScale = activePhase.fromScale + (activePhase.toScale - activePhase.fromScale) * eased;
  const circleScale = computeCalmAmplitude(rawCircleScale, 1, calmMode, 0.35);

  const activeCueIdx =
    soundSequence.length === 0
      ? -1
      : manualCueIdx !== null
      ? manualCueIdx % soundSequence.length
      : soundSequence.length <= cycleCount
      ? currentCycleIndex % soundSequence.length
      : Math.min(
          soundSequence.length - 1,
          Math.floor((elapsedSec / Math.max(1, effectiveDurationSec)) * soundSequence.length)
        );

  const eightAngle = (cycleTimeSec / Math.max(1, cycleDurationSec)) * Math.PI * 2;
  const eyeAmplitudeX = computeCalmAmplitude(62, 0, calmMode, 0.65);
  const eyeAmplitudeY = computeCalmAmplitude(22, 0, calmMode, 0.65);
  const eyeX = 110 + eyeAmplitudeX * Math.sin(eightAngle);
  const eyeY = 44 + eyeAmplitudeY * Math.sin(eightAngle * 2);

  const beatMs = (60 / adjustedBpm) * 1000;
  const activeBeat = Math.floor(clampedElapsedMs / beatMs) % 4;
  const wavePhase = (clampedElapsedMs / 1000) * (calmMode ? 1.5 : 2.6);
  const waveAmp = computeCalmAmplitude(22, 0, calmMode, 0.38);
  const waveDotAmp = computeCalmAmplitude(14, 0, calmMode, 0.38);
  const beatScaleActive = calmMode ? 1.08 : 1.28;

  const rawElapsedSec = Math.floor(elapsedMs / 1000);
  const isEarlyClose = !inlinePreview && rawElapsedSec < MIN_CARE_COMPLETION_SECONDS;

  const phaseIconForKind = (kind: BreathPhase['kind']): string => {
    if (kind === 'inhale') return '🙆';
    if (kind === 'topup') return '🌬️';
    if (kind === 'hold') return '✋';
    if (kind === 'exhale') return '🌊';
    return '✨';
  };

  const handleCloseOrSkip = () => {
    speechAudio.stop();
    if (onClose) {
      onClose();
    } else {
      onComplete({ elapsedSec: rawElapsedSec, isEarlyClose });
    }
  };

  const handleAdvanceCue = () => {
    if (soundSequence.length <= 1) return;
    setManualCueIdx((prev) => ((prev ?? Math.max(0, activeCueIdx)) + 1) % soundSequence.length);
  };

  const titleText =
    resolvedScenario?.title ||
    (effectiveActivityId === 'eye_eight'
      ? '👀 Вправа для очей «Вісімка»'
      : '🧘 Соматична пауза та відновлення');
  const instructionText =
    resolvedScenario?.instruction ||
    resolvedScenario?.subtitle ||
    'Виконайте вправу у спокійному ритмі без напруги.';

  const content = (
    <div className="space-y-4 text-center">
      <div className="status-panel status-panel--success space-y-1.5">
        <h3 className="text-base font-extrabold">{titleText}</h3>
        <p className="text-xs font-medium leading-relaxed">{instructionText}</p>
        {effectiveGuideText && (
          <div className="pt-2 mt-2 border-t border-[var(--ok-border)] text-xs font-bold">
            🎙️ Супровід: «{effectiveGuideText}»
          </div>
        )}
      </div>

      <div className="surface-subtle rounded-[var(--radius-md)] p-4 border border-[var(--border)] flex flex-col items-center gap-2.5">
        {effectiveVisualMode === 'eye_eight' ? (
          <div className="h-32 w-full flex flex-col items-center justify-center">
            <svg viewBox="0 0 220 88" className="w-full max-w-[240px] h-auto" aria-label="Траєкторія вісімки для очей">
              <path
                d="M 110 44 C 145 14, 178 14, 178 44 C 178 74, 145 74, 110 44 C 75 14, 42 14, 42 44 C 42 74, 75 74, 110 44 Z"
                fill="none"
                stroke="var(--border-hover)"
                strokeWidth="2.5"
                strokeDasharray="5 4"
              />
              <circle cx={eyeX} cy={eyeY} r="9" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2.5" />
            </svg>
          </div>
        ) : effectiveVisualMode === 'metronome_beats' ? (
          <div className="w-full space-y-3 py-2">
            <div className="text-[11px] font-mono font-bold text-[var(--text-muted)]">
              Темп метронома: {adjustedBpm} уд/хв · {activePhase.label} ({phaseRemainingSec} с)
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Темп вправи">
              <button
                type="button"
                className={`density-seg-btn ${paceMultiplier === 0.75 ? 'density-seg-btn--active' : ''}`}
                onClick={() => setPaceMultiplier(0.75)}
              >
                Повільно
              </button>
              <button
                type="button"
                className={`density-seg-btn ${paceMultiplier === 1 ? 'density-seg-btn--active' : ''}`}
                onClick={() => setPaceMultiplier(1)}
              >
                Середньо
              </button>
            </div>
            <div className="flex items-center justify-center gap-3" aria-label="Візуальний ритм метронома">
              {[0, 1, 2, 3].map((dot) => {
                const active = activeBeat === dot;
                return (
                  <span
                    key={dot}
                    className="w-5 h-5 rounded-full border-2 transition-transform"
                    style={{
                      borderColor: active ? 'var(--primary-dark)' : 'var(--border)',
                      backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                      transform: active ? `scale(${beatScaleActive})` : 'scale(1)',
                    }}
                  />
                );
              })}
            </div>
            {soundSequence.length > 0 && activeCueIdx >= 0 && (
              <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] text-base font-black">
                {soundSequence[activeCueIdx]}
              </div>
            )}
            {soundSequence.length > 1 && (
              <Button type="button" variant="outline" size="sm" onClick={handleAdvanceCue}>
                Наступний крок →
              </Button>
            )}
          </div>
        ) : effectiveVisualMode === 'rhythm_wave' ? (
          <div className="w-full space-y-2 py-2">
            <svg viewBox="0 0 260 68" className="w-full max-w-[280px] h-auto mx-auto" aria-label="Хвиля голосу">
              <path
                d={`M 10 34 Q 45 ${34 - waveAmp * Math.sin(wavePhase)}, 80 34 T 150 34 T 220 34 T 250 34`}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <circle
                cx={130}
                cy={34 + waveDotAmp * Math.sin(wavePhase + 1)}
                r="6"
                fill="var(--primary-dark)"
              />
            </svg>
            <div className="text-xs font-extrabold text-[var(--primary-dark)]">
              {activePhase.label} · {phaseRemainingSec} с
            </div>
          </div>
        ) : effectiveVisualMode === 'step_cards' ? (
          <div className="w-full grid grid-cols-1 gap-2 py-1">
            {phases.map((ph, idx) => {
              const isCurrentPhase = ph.label === activePhase.label && ph.kind === activePhase.kind;
              const progressPct = isCurrentPhase ? Math.round(phaseProgress * 100) : 0;
              return (
                <div
                  key={`${ph.kind}_${idx}`}
                  className="p-2.5 rounded-[var(--radius-sm)] border text-left transition-colors space-y-1.5"
                  style={{
                    borderColor: isCurrentPhase ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: isCurrentPhase ? 'var(--hl-bg)' : 'var(--surface)',
                    color: isCurrentPhase ? 'var(--hl-text)' : 'var(--text-muted)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                    <span>
                      {phaseIconForKind(ph.kind)} {ph.label}
                    </span>
                    {isCurrentPhase && <span className="font-mono">{phaseRemainingSec} с</span>}
                  </div>
                  {ph.hint && <div className="text-[11px]">{ph.hint}</div>}
                  {isCurrentPhase && (
                    <div
                      className="w-full h-1.5 rounded-full bg-[var(--border)] overflow-hidden"
                      aria-label="Прогрес поточного кроку"
                    >
                      <div
                        className="h-full bg-[var(--accent)] rounded-full transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="h-36 w-full flex items-center justify-center">
            <div
              className="w-24 h-24 rounded-full border-2 border-[var(--accent)] bg-[var(--hl-bg)] text-[var(--hl-text)] flex flex-col items-center justify-center px-2 leading-tight shadow-sm will-change-transform"
              style={{
                transform: `scale(${circleScale.toFixed(3)})`,
              }}
            >
              <span className="text-[11px] font-extrabold">{activePhase.label}</span>
              <span className="text-[11px] font-mono font-bold tabular-nums opacity-85 mt-0.5">
                {phaseRemainingSec} с
              </span>
            </div>
          </div>
        )}

        <p className="text-xs font-bold text-[var(--text-muted)] min-h-[1.25rem]">{activePhase.hint}</p>

        <div className="w-full max-w-xs space-y-1.5 pt-1">
          {effectiveVisualMode !== 'eye_eight' && effectiveVisualMode !== 'step_cards' && (
            <div className="w-full flex gap-1" aria-hidden="true">
              {phases.map((ph, idx) => {
                const isActive = ph.label === activePhase.label && ph.kind === activePhase.kind;
                return (
                  <div
                    key={`${ph.kind}_${idx}`}
                    className={`h-1.5 rounded-full transition-colors ${
                      isActive ? 'bg-[var(--accent)]' : 'bg-[var(--border)]'
                    }`}
                    style={{ flexGrow: ph.durationSec }}
                    title={`${ph.label}: ${ph.durationSec.toFixed(1)} с`}
                  />
                );
              })}
            </div>
          )}
          <div className="text-[10px] font-mono font-bold text-[var(--text-muted)] tabular-nums">
            Цикл {currentCycleIndex + 1}/{cycleCount} · ~{cycleDurationSec.toFixed(1)} с (разом {effectiveDurationSec} с)
          </div>
        </div>

        {soundSequence.length > 0 && effectiveVisualMode !== 'metronome_beats' && (
          <div className="w-full space-y-2 pt-1">
            <span className="block text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Звуковий та мовленнєвий трек
            </span>
            {isVoiceExercise && (
              <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Темп вправи">
                <button
                  type="button"
                  className={`density-seg-btn ${paceMultiplier === 0.75 ? 'density-seg-btn--active' : ''}`}
                  onClick={() => setPaceMultiplier(0.75)}
                >
                  Повільно
                </button>
                <button
                  type="button"
                  className={`density-seg-btn ${paceMultiplier === 1 ? 'density-seg-btn--active' : ''}`}
                  onClick={() => setPaceMultiplier(1)}
                >
                  Середньо
                </button>
              </div>
            )}
            <div className="flex flex-wrap justify-center items-center gap-2">
              {soundSequence.map((v, i) => (
                <span
                  key={`${v}_${i}`}
                  className={`px-3 py-1 rounded-[var(--radius-sm)] font-extrabold text-sm border transition-colors ${
                    i === activeCueIdx
                      ? 'bg-[var(--hl-bg)] border-[var(--hl-border)] text-[var(--hl-text)]'
                      : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
                  }`}
                >
                  {v}
                </span>
              ))}
            </div>
            {soundSequence.length > 1 && isVoiceExercise && (
              <Button type="button" variant="outline" size="sm" onClick={handleAdvanceCue}>
                Наступний крок →
              </Button>
            )}
          </div>
        )}

        {resolvedScenario?.speechPlay?.playPrompt && (
          <p className="text-[11px] font-semibold text-[var(--text)] pt-1 max-w-md">
            🎭 {resolvedScenario.speechPlay.playPrompt}
          </p>
        )}
        {resolvedScenario?.speechPlay?.selfCheckPrompt && (
          <div className="w-full max-w-md space-y-2 pt-1">
            <p className="text-[11px] font-bold text-[var(--primary-dark)]">
              ✓ Самоперевірка: {resolvedScenario.speechPlay.selfCheckPrompt}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                className={`density-seg-btn ${selfCheckAnswer === 'better' ? 'density-seg-btn--active' : ''}`}
                onClick={() => setSelfCheckAnswer('better')}
              >
                Так, стало легше
              </button>
              <button
                type="button"
                className={`density-seg-btn ${selfCheckAnswer === 'more' ? 'density-seg-btn--active' : ''}`}
                onClick={() => setSelfCheckAnswer('more')}
              >
                Ще трохи потрібно
              </button>
            </div>
            {selfCheckAnswer && (
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                {selfCheckAnswer === 'better'
                  ? 'Чудово — повертаймося до уроку у спокійному ритмі.'
                  : 'Не поспішайте: можна зробити ще один спокійний видих або повернутися пізніше.'}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="text-3xl font-black font-mono tabular-nums text-[var(--primary-dark)]">
        {timeLeft > 0 ? `${timeLeft}с` : '✨ Готово!'}
      </div>

      <div className="space-y-2 pt-1">
        <Button
          type="button"
          variant="primary"
          onClick={() => {
            speechAudio.stop();
            onComplete({ elapsedSec: rawElapsedSec, isEarlyClose });
          }}
          className="w-full"
        >
          {timeLeft > 0 ? '👍 Завершити розминку зараз' : '👍 Чудово! Продовжити урок'}
        </Button>

        {timeLeft > 0 && isEarlyClose && (
          <p className="text-[11px] font-medium text-[var(--text-muted)]">
            Для зарахування побудьте у вправі хоча б {MIN_CARE_COMPLETION_SECONDS} секунд
          </p>
        )}

        {timeLeft > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={handleCloseOrSkip}>
            ⏩ Пропустити розминку
          </Button>
        )}
      </div>
    </div>
  );

  if (inlinePreview) {
    return <div className="card space-y-3">{content}</div>;
  }

  return (
    <Modal isOpen={isOpen} onClose={handleCloseOrSkip} title="🧘 Соматична пауза та мовленнєва розминка">
      {content}
    </Modal>
  );
};

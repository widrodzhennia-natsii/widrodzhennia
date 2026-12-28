import React, { useEffect, useMemo, useRef, useState } from 'react';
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

export const SOMATIC_PREP_SECONDS = 4;
export const MIN_EYE_EIGHT_CYCLE_SEC = 14;
export const MIN_SOMATIC_DURATION_SEC = 12;

export interface FigureEightPoint {
  x: number;
  y: number;
}

export interface FigureEightCurve {
  pathD: string;
  totalLength: number;
  points: FigureEightPoint[];
  lengths: number[];
  sampleAtProgress: (progress: number) => FigureEightPoint;
}

/**
 * Generates an SVG figure-8 path and arc-length lookup table from the exact same
 * parametric curve (`x = cx + rx*sin(t)`, `y = cy - ry*sin(2t)`), ensuring the
 * moving dot stays mathematically locked onto the contour at constant linear speed.
 */
export function buildFigureEightCurve(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  samples = 240
): FigureEightCurve {
  const safeSamples = Math.max(24, Math.floor(samples));
  const points: FigureEightPoint[] = [];
  const lengths: number[] = [0];
  let totalLength = 0;

  for (let i = 0; i <= safeSamples; i += 1) {
    const t = (i / safeSamples) * Math.PI * 2;
    const x = cx + rx * Math.sin(t);
    const y = cy - ry * Math.sin(2 * t);
    points.push({ x, y });
    if (i > 0) {
      const prev = points[i - 1];
      totalLength += Math.hypot(x - prev.x, y - prev.y);
      lengths.push(totalLength);
    }
  }

  const pathCommands = points
    .slice(0, safeSamples)
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
    .join(' ');
  const pathD = `${pathCommands} Z`;

  const sampleAtProgress = (progress: number): FigureEightPoint => {
    if (totalLength <= 0 || points.length === 0) return { x: cx, y: cy };
    const wrapped = ((progress % 1) + 1) % 1;
    const targetLen = wrapped * totalLength;

    let lo = 0;
    let hi = lengths.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid] <= targetLen) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    const segStart = lengths[lo];
    const segEnd = lengths[hi];
    const segLen = segEnd - segStart;
    const alpha = segLen > 1e-6 ? (targetLen - segStart) / segLen : 0;
    const p0 = points[lo];
    const p1 = points[hi];
    return {
      x: p0.x + (p1.x - p0.x) * alpha,
      y: p0.y + (p1.y - p0.y) * alpha,
    };
  };

  return {
    pathD,
    totalLength,
    points,
    lengths,
    sampleAtProgress,
  };
}

/**
 * Generates a smooth sine-wave SVG path and computes the tracking dot's exact Y
 * on that same curve at `dotX`.
 */
export function buildWaveCurve(params: {
  width: number;
  cy: number;
  marginX: number;
  amp: number;
  phaseRad: number;
  dotX: number;
  periods?: number;
  samples?: number;
}): { pathD: string; dotY: number } {
  const { width, cy, marginX, amp, phaseRad, dotX, periods = 2, samples = 96 } = params;
  const spanX = Math.max(1, width - marginX * 2);
  const evalY = (x: number): number => {
    const u = (x - marginX) / spanX;
    return cy - amp * Math.sin(u * Math.PI * 2 * periods - phaseRad);
  };

  const parts: string[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const x = marginX + (i / samples) * spanX;
    const y = evalY(x);
    parts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }

  return {
    pathD: parts.join(' '),
    dotY: evalY(dotX),
  };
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

export interface BreathPhase {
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

export function buildSomaticPlan(params: {
  activityId: SomaticActivityId;
  visualMode: DevelopmentalVisualMode;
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
  const safeTotal = Math.max(MIN_SOMATIC_DURATION_SEC, params.totalDurationSec);
  const { soundSequence, singleSound } = extractMaterialCues(
    params.activityId,
    params.guideVoiceText,
    params.overrides.cues
  );
  const hasExplicitTimings = Boolean(params.overrides.inhaleSec || params.overrides.exhaleSec);

  const computeCycleCount = (rawCycleSec: number): number => {
    if (params.visualMode === 'eye_eight') {
      const targetCycle = Math.max(MIN_EYE_EIGHT_CYCLE_SEC, rawCycleSec);
      return Math.max(1, Math.floor(safeTotal / targetCycle));
    }
    if (params.visualMode === 'step_cards') {
      // Never squeeze step cards faster than their designed step durations
      const minCycleForSteps = Math.max(10, rawCycleSec);
      return safeTotal < minCycleForSteps * 1.85
        ? 1
        : Math.max(1, Math.floor(safeTotal / minCycleForSteps));
    }
    return safeTotal < Math.max(14, rawCycleSec * 1.55)
      ? 1
      : Math.max(1, Math.round(safeTotal / Math.max(9.5, rawCycleSec)));
  };

  if (!hasExplicitTimings && params.yamlPhases && params.yamlPhases.length > 0) {
    const rawSum = params.yamlPhases.reduce((s, p) => s + p.durationSec, 0) || 10;
    const cycleCount = computeCycleCount(rawSum);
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
    const restVal = params.overrides.restSec ?? 1.5;
    const approxSum = inVal + holdVal + exVal + restVal;
    const cycleCount = computeCycleCount(approxSum);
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

  const cycleCount = computeCycleCount(10.5);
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
  const [prepElapsedMs, setPrepElapsedMs] = useState(() => (inlinePreview ? SOMATIC_PREP_SECONDS * 1000 : 0));
  const [activeElapsedMs, setActiveElapsedMs] = useState(0);
  const [modalElapsedMs, setModalElapsedMs] = useState(0);
  const [paceMultiplier, setPaceMultiplier] = useState<0.7 | 1>(1);
  const [isPaused, setIsPaused] = useState(false);
  const [isExpandedStage, setIsExpandedStage] = useState(false);
  const [manualCueIdx, setManualCueIdx] = useState<number | null>(null);
  const [selfCheckAnswer, setSelfCheckAnswer] = useState<'better' | 'more' | null>(null);

  const paceRef = useRef(paceMultiplier);
  paceRef.current = paceMultiplier;
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;
  const prepDoneRef = useRef(inlinePreview);

  const resolvedScenario = useMemo(() => {
    if (scenario) return scenario;
    return DevelopmentalContentService.resolveForBlock({ activityId });
  }, [scenario, activityId]);

  const effectiveActivityId: SomaticActivityId =
    (resolvedScenario?.activityId as SomaticActivityId) || activityId;
  const effectiveDurationSec = Math.max(
    MIN_SOMATIC_DURATION_SEC,
    durationSec ?? resolvedScenario?.durationSec ?? 28
  );
  const effectiveGuideText = guideVoiceText ?? resolvedScenario?.guideVoiceText;
  const effectiveCues = cues && cues.length > 0 ? cues : resolvedScenario?.speechPlay?.cues;
  const effectiveVisualMode: DevelopmentalVisualMode =
    resolvedScenario?.visualMode || (effectiveActivityId === 'eye_eight' ? 'eye_eight' : 'breathing_circle');
  const effectiveBpm = resolvedScenario?.speechPlay?.bpm ?? 66;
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
    if (effectiveGuideText && !inlinePreview && !calmMode && !soundEngine.getIsMuted()) {
      speechAudio.playSpeechBuffer(effectiveGuideText, 'Наставник').catch(() => {});
    }
    return () => {
      speechAudio.stop();
    };
  }, [isOpen, effectiveGuideText, inlinePreview, calmMode]);

  useEffect(() => {
    if (!isOpen) return;
    const initialPrepMs = inlinePreview ? SOMATIC_PREP_SECONDS * 1000 : 0;
    prepDoneRef.current = inlinePreview;
    setPrepElapsedMs(initialPrepMs);
    setActiveElapsedMs(0);
    setModalElapsedMs(0);
    setIsPaused(false);
    setManualCueIdx(null);
    setSelfCheckAnswer(null);

    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(100, Math.max(0, now - lastTs));
      lastTs = now;

      setModalElapsedMs((prev) => prev + dt);

      if (!pausedRef.current && dt > 0) {
        if (!prepDoneRef.current) {
          setPrepElapsedMs((prev) => {
            const next = prev + dt;
            if (next >= SOMATIC_PREP_SECONDS * 1000) {
              prepDoneRef.current = true;
            }
            return next;
          });
        } else {
          setActiveElapsedMs((prev) => prev + dt * paceRef.current);
        }
      }

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [effectiveDurationSec, isOpen, inlinePreview, resolvedScenario?.id]);

  const plan = useMemo(
    () =>
      buildSomaticPlan({
        activityId: effectiveActivityId,
        visualMode: effectiveVisualMode,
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
      effectiveVisualMode,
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

  const eyeViewWidth = 640;
  const eyeViewHeight = 260;
  const eyeCenterX = eyeViewWidth / 2;
  const eyeCenterY = eyeViewHeight / 2;
  const eyeRx = computeCalmAmplitude(265, 0, calmMode, 0.65);
  const eyeRy = computeCalmAmplitude(92, 0, calmMode, 0.65);

  const figureEightCurve = useMemo(
    () => buildFigureEightCurve(eyeCenterX, eyeCenterY, eyeRx, eyeRy, 240),
    [eyeCenterX, eyeCenterY, eyeRx, eyeRy]
  );

  if (!isOpen) return null;

  const { phases, cycleCount, cycleDurationSec, soundSequence } = plan;
  const prepDurationMs = SOMATIC_PREP_SECONDS * 1000;
  const isPreparing = !inlinePreview && prepElapsedMs < prepDurationMs;
  const prepRemainingSec = Math.max(0, Math.ceil((prepDurationMs - prepElapsedMs) / 1000));

  const totalDurationMs = Math.max(1, effectiveDurationSec) * 1000;
  const clampedActiveMs = Math.min(activeElapsedMs, totalDurationMs);
  const remainingScaledMs = Math.max(0, totalDurationMs - activeElapsedMs);
  const timeLeft = Math.max(0, Math.ceil(remainingScaledMs / (1000 * paceMultiplier)));

  const elapsedSec = clampedActiveMs / 1000;
  const currentCycleIndex = Math.min(cycleCount - 1, Math.floor(elapsedSec / cycleDurationSec));
  const cycleTimeSec =
    elapsedSec >= effectiveDurationSec ? cycleDurationSec - 0.001 : elapsedSec % cycleDurationSec;

  let accSec = 0;
  let activePhaseIdx = 0;
  let activePhase = phases[0];
  let phaseProgress = 0;
  let phaseRemainingSec = Math.max(1, Math.ceil(phases[0].durationSec / paceMultiplier));

  for (let i = 0; i < phases.length; i += 1) {
    const ph = phases[i];
    if (cycleTimeSec <= accSec + ph.durationSec + 0.0001) {
      activePhaseIdx = i;
      activePhase = ph;
      const localSec = Math.max(0, cycleTimeSec - accSec);
      phaseProgress = isPreparing ? 0 : Math.min(1, localSec / Math.max(0.01, ph.durationSec));
      phaseRemainingSec = Math.max(
        1,
        Math.ceil((ph.durationSec - (isPreparing ? 0 : localSec)) / paceMultiplier)
      );
      break;
    }
    accSec += ph.durationSec;
  }

  const eased = easeInOutSine(phaseProgress);
  const rawCircleScale = isPreparing
    ? phases[0].fromScale
    : activePhase.fromScale + (activePhase.toScale - activePhase.fromScale) * eased;
  const circleScale = computeCalmAmplitude(rawCircleScale, 1, calmMode, 0.35);

  const activeCueIdx =
    soundSequence.length === 0
      ? -1
      : manualCueIdx !== null
      ? manualCueIdx % soundSequence.length
      : effectiveVisualMode === 'step_cards' && soundSequence.length === phases.length
      ? activePhaseIdx
      : soundSequence.length <= cycleCount
      ? currentCycleIndex % soundSequence.length
      : Math.min(
          soundSequence.length - 1,
          Math.floor((elapsedSec / Math.max(1, effectiveDurationSec)) * soundSequence.length)
        );

  const eightProgress = isPreparing ? 0 : cycleTimeSec / Math.max(1, cycleDurationSec);
  const eyePos = figureEightCurve.sampleAtProgress(eightProgress);

  const beatMs = (60 / adjustedBpm) * 1000;
  const activeBeat = isPreparing ? 0 : Math.floor(clampedActiveMs / beatMs) % 4;

  const wavePhase = (clampedActiveMs / 1000) * (calmMode ? 0.85 : 1.25);
  const waveAmp = computeCalmAmplitude(34, 0, calmMode, 0.45);
  const waveDotX = 240;
  const waveCurve = buildWaveCurve({
    width: 480,
    cy: 60,
    marginX: 20,
    amp: waveAmp,
    phaseRad: wavePhase,
    dotX: waveDotX,
    periods: 2,
    samples: 96,
  });
  const beatScaleActive = calmMode ? 1.08 : 1.24;

  const rawElapsedSec = Math.floor(modalElapsedMs / 1000);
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

  const handleSkipPrep = () => {
    prepDoneRef.current = true;
    setPrepElapsedMs(prepDurationMs);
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
    <div className={`space-y-4 text-center ${isExpandedStage ? 'flex flex-col h-full justify-between' : ''}`}>
      <div className="status-panel status-panel--success space-y-1.5">
        <h3 className="text-base font-extrabold">{titleText}</h3>
        <p className="text-xs font-medium leading-relaxed">{instructionText}</p>
        {effectiveGuideText && (
          <div className="pt-2 mt-2 border-t border-[var(--ok-border)] text-xs font-bold">
            🎙️ Супровід: «{effectiveGuideText}»
          </div>
        )}
      </div>

      <div
        className={`surface-subtle rounded-[var(--radius-md)] p-3 sm:p-4 border border-[var(--border)] flex flex-col items-center gap-3 ${
          isExpandedStage ? 'flex-1 justify-center' : ''
        }`}
      >
        <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[var(--border)]">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Темп вправи">
            <button
              type="button"
              className={`density-seg-btn ${paceMultiplier === 0.7 ? 'density-seg-btn--active' : ''}`}
              onClick={() => setPaceMultiplier(0.7)}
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

          <div className="flex flex-wrap items-center gap-1.5">
            {!inlinePreview && (
              <button
                type="button"
                className={`density-seg-btn ${isPaused ? 'density-seg-btn--active' : ''}`}
                onClick={() => setIsPaused((p) => !p)}
              >
                {isPaused ? '▶ Продовжити' : '⏸ Пауза'}
              </button>
            )}
            {!inlinePreview && (
              <button
                type="button"
                className={`density-seg-btn ${isExpandedStage ? 'density-seg-btn--active' : ''}`}
                onClick={() => setIsExpandedStage((v) => !v)}
              >
                {isExpandedStage ? '↙ Згорнути' : '⛶ На весь екран'}
              </button>
            )}
          </div>
        </div>

        {isPreparing && (
          <div className="w-full rounded-[var(--radius-sm)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span>⏳ Підготовка ({prepRemainingSec} с): прочитайте завдання й влаштуйтеся зручно</span>
            <button
              type="button"
              className="density-seg-btn density-seg-btn--active"
              onClick={handleSkipPrep}
            >
              Почати зараз →
            </button>
          </div>
        )}

        {effectiveVisualMode === 'eye_eight' ? (
          <div className="w-full flex flex-col items-center justify-center gap-3">
            <div
              className={`w-full flex items-center justify-center ${
                isExpandedStage ? 'min-h-[260px] sm:min-h-[340px]' : 'min-h-[180px] sm:min-h-[220px]'
              }`}
            >
              <svg
                viewBox={`0 0 ${eyeViewWidth} ${eyeViewHeight}`}
                className={`w-full h-auto ${
                  isExpandedStage ? 'max-w-[min(92vw,1060px)] max-h-[52dvh]' : 'max-w-[580px]'
                }`}
                aria-label="Траєкторія вісімки для очей"
              >
                <path
                  d={figureEightCurve.pathD}
                  fill="none"
                  stroke="var(--border-hover)"
                  strokeWidth="3.5"
                  strokeDasharray="10 7"
                  strokeLinecap="round"
                />
                <circle
                  cx={eyeCenterX}
                  cy={eyeCenterY}
                  r="5"
                  fill="var(--border-hover)"
                  opacity="0.55"
                />
                {isPreparing && (
                  <circle
                    cx={eyePos.x}
                    cy={eyePos.y}
                    r="22"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2.5"
                    strokeDasharray="5 4"
                    opacity="0.7"
                  />
                )}
                <circle
                  cx={eyePos.x}
                  cy={eyePos.y}
                  r="14"
                  fill="var(--accent)"
                  stroke="var(--surface)"
                  strokeWidth="3.5"
                />
              </svg>
            </div>
            <div className="w-full max-w-xl rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[11px] font-medium text-[var(--text-muted)] text-left leading-relaxed">
              🪟 <strong className="text-[var(--text)]">Порада для очей:</strong> ця вісімка — приклад спокійного ритму.
              Після 1–2 кіл найкорисніше <strong className="text-[var(--text)]">перевести погляд у далечінь</strong> (у вікно
              або на дальню стіну) та плавно окреслювати очима велику вісімку ∞ там. На великому моніторі можна
              також натиснути «⛶ На весь екран».
            </div>
          </div>
        ) : effectiveVisualMode === 'metronome_beats' ? (
          <div className="w-full space-y-3 py-2">
            <div className="text-[11px] font-mono font-bold text-[var(--text-muted)]">
              Темп метронома: {adjustedBpm} уд/хв · {activePhase.label} ({phaseRemainingSec} с)
            </div>
            <div className="flex items-center justify-center gap-3.5 py-2" aria-label="Візуальний ритм метронома">
              {[0, 1, 2, 3].map((dot) => {
                const active = activeBeat === dot;
                return (
                  <span
                    key={dot}
                    className="w-6 h-6 rounded-full border-2 transition-transform"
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
          <div className="w-full space-y-2 py-2 flex flex-col items-center">
            <svg
              viewBox="0 0 480 120"
              className={`w-full h-auto mx-auto ${
                isExpandedStage ? 'max-w-[min(92vw,960px)]' : 'max-w-[480px]'
              }`}
              aria-label="Хвиля голосу"
            >
              <path
                d={waveCurve.pathD}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle
                cx={waveDotX}
                cy={waveCurve.dotY}
                r="9"
                fill="var(--primary-dark)"
                stroke="var(--surface)"
                strokeWidth="2.5"
              />
            </svg>
            <div className="text-xs font-extrabold text-[var(--primary-dark)]">
              {activePhase.label} · {phaseRemainingSec} с
            </div>
          </div>
        ) : effectiveVisualMode === 'step_cards' ? (
          <div className="w-full grid grid-cols-1 gap-2 py-1">
            {phases.map((ph, idx) => {
              const isCurrentPhase = !isPreparing && idx === activePhaseIdx;
              const isUpcomingFirst = isPreparing && idx === 0;
              const progressPct = isCurrentPhase ? Math.round(phaseProgress * 100) : 0;
              return (
                <div
                  key={`${ph.kind}_${idx}`}
                  className="p-2.5 rounded-[var(--radius-sm)] border text-left transition-colors space-y-1.5"
                  style={{
                    borderColor: isCurrentPhase || isUpcomingFirst ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: isCurrentPhase || isUpcomingFirst ? 'var(--hl-bg)' : 'var(--surface)',
                    color: isCurrentPhase || isUpcomingFirst ? 'var(--hl-text)' : 'var(--text-muted)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                    <span>
                      {phaseIconForKind(ph.kind)} Крок {idx + 1}: {ph.label}
                    </span>
                    <span className="font-mono">
                      {isCurrentPhase
                        ? `${phaseRemainingSec} с`
                        : isUpcomingFirst
                        ? 'Далі'
                        : `~${Math.round(ph.durationSec / paceMultiplier)} с`}
                    </span>
                  </div>
                  {ph.hint && <div className="text-[11px]">{ph.hint}</div>}
                  <div
                    className="w-full h-1.5 rounded-full bg-[var(--border)] overflow-hidden"
                    aria-label="Прогрес поточного кроку"
                  >
                    <div
                      className="h-full bg-[var(--accent)] rounded-full transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className={`${isExpandedStage ? 'h-64 sm:h-72' : 'h-44 sm:h-52'} w-full flex items-center justify-center`}>
            <div
              className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 border-[var(--accent)] bg-[var(--hl-bg)] text-[var(--hl-text)] flex flex-col items-center justify-center px-2 leading-tight shadow-sm will-change-transform"
              style={{
                transform: `scale(${circleScale.toFixed(3)})`,
              }}
            >
              <span className="text-xs font-extrabold">
                {isPreparing ? 'Готуємось…' : activePhase.label}
              </span>
              <span className="text-xs font-mono font-bold tabular-nums opacity-85 mt-0.5">
                {isPreparing ? `${prepRemainingSec} с` : `${phaseRemainingSec} с`}
              </span>
            </div>
          </div>
        )}

        <p className="text-xs font-bold text-[var(--text-muted)] min-h-[1.25rem]">
          {isPaused ? 'Вправу поставлено на паузу — продовжуйте, коли будете готові' : activePhase.hint}
        </p>

        <div className="w-full max-w-sm space-y-1.5 pt-1">
          {effectiveVisualMode !== 'eye_eight' && effectiveVisualMode !== 'step_cards' && (
            <div className="w-full flex gap-1" aria-hidden="true">
              {phases.map((ph, idx) => {
                const isActive = !isPreparing && idx === activePhaseIdx;
                return (
                  <div
                    key={`${ph.kind}_${idx}`}
                    className={`h-1.5 rounded-full transition-colors ${
                      isActive ? 'bg-[var(--accent)]' : 'bg-[var(--border)]'
                    }`}
                    style={{ flexGrow: ph.durationSec }}
                    title={`${ph.label}: ${(ph.durationSec / paceMultiplier).toFixed(1)} с`}
                  />
                );
              })}
            </div>
          )}
          <div className="text-[10px] font-mono font-bold text-[var(--text-muted)] tabular-nums">
            Цикл {currentCycleIndex + 1}/{cycleCount} · ~{(cycleDurationSec / paceMultiplier).toFixed(1)} с (разом{' '}
            {Math.round(effectiveDurationSec / paceMultiplier)} с)
          </div>
        </div>

        {soundSequence.length > 0 && effectiveVisualMode !== 'metronome_beats' && (
          <div className="w-full space-y-2 pt-1">
            <span className="block text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Звуковий та мовленнєвий трек
            </span>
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
    <Modal
      isOpen={isOpen}
      onClose={handleCloseOrSkip}
      title="🧘 Соматична пауза та мовленнєва розминка"
      maxWidthClass={isExpandedStage ? 'max-w-full' : 'max-w-2xl'}
      fullScreen={isExpandedStage}
    >
      {content}
    </Modal>
  );
};

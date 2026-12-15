import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { EngineProps } from '../adapter';
import { soundEngine } from '../../services/soundEngineService';
import { musicalSynth } from '../../core/audio/musical-synth';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { useLayoutPrefsStore } from '../../core/state/useLayoutPrefsStore';
import { ReactionZone } from '../../core/contracts/campaign.contract';
import { ReactionBubble, evaluateReactionZones } from '../../components/widgets/ReactionBubble';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';
import { PrecisionRangeControl } from '../../components/ui/PrecisionRangeControl';
import {
  BALLISTIC_BOUNDS,
  BallisticPhysicsConfig,
  BallisticStageModal,
  BallisticTarget,
  computePxPerMeter,
  getBallisticVerticalMetrics,
  getMuzzleCanvasPos,
  isWaterBallisticPreset,
  metersToCanvasX,
  metersToCanvasY,
  stepBallisticSubsteps,
} from './ballisticSimulation';
import { drawBallisticScene } from './ballisticCanvasRenderer';
import { BallisticStageModalOverlay } from './BallisticStageModalOverlay';

export type { BallisticTarget, BallisticStageModal, BallisticPhysicsConfig };

export const BallisticPhysicsEngine: React.FC<EngineProps<BallisticPhysicsConfig>> = ({
  config,
  onSubmitAnswer,
  onWrongAttempt,
  isReadOnly = false,
}) => {
  const visualThemeKey = useVisualThemeKey();
  const prolongedAnimations = useLayoutPrefsStore((s) => s.prolongedAnimations);
  const isStageVisibleRef = useRef<boolean>(true);
  const gravity = Number(config.gravity) > 0 ? Number(config.gravity) : 9.81;
  const windSpeedMs = !isNaN(Number(config.windSpeedMs)) ? Number(config.windSpeedMs) : 0;
  const airDragCoeff = Number(config.airDragCoeff) >= 0 ? Number(config.airDragCoeff) : 0;
  const baseDistanceMeters = Number(config.targetDistanceMeters ?? config.targetDistance ?? 480);
  const toleranceMeters = Number(config.toleranceMeters ?? 35);

  const [angle, setAngle] = useState<number>(Number(config.initialAngle ?? config.correctAngle ?? 42));
  const [power, setPower] = useState<number>(Number(config.initialPower ?? config.correctPower ?? 72));
  const [isFlying, setIsFlying] = useState<boolean>(false);
  const [attemptsUsed, setAttemptsUsed] = useState<number>(0);
  const [hitTargetIds, setHitTargetIds] = useState<Array<string | number>>([]);
  const [extraTargets, setExtraTargets] = useState<BallisticTarget[]>([]);
  const [activeStage, setActiveStage] = useState<BallisticStageModal | null>(null);
  const [triggeredStageIds, setTriggeredStageIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string>(
    config.instruction || `Налаштуйте кут підйому та початкову швидкість для ураження цілі на відстані ${baseDistanceMeters} м.`
  );
  const [feedbackType, setFeedbackType] = useState<'neutral' | 'success' | 'error'>('neutral');
  const [activeReaction, setActiveReaction] = useState<ReactionZone | null>(null);
  const [lastImpactMeters, setLastImpactMeters] = useState<{ x: number; y: number } | null>(null);
  const [lastTrailMeters, setLastTrailMeters] = useState<Array<{ x: number; y: number }>>([]);
  const [isPortraitStage, setIsPortraitStage] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 520 : false
  );
  const canvasHeight = isPortraitStage ? 480 : BALLISTIC_BOUNDS.CANVAS_HEIGHT;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const configSignature = useMemo(() => JSON.stringify(config ?? {}), [config]);

  useEffect(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    setAngle(Number(config.initialAngle ?? config.correctAngle ?? 42));
    setPower(Number(config.initialPower ?? config.correctPower ?? 72));
    setIsFlying(false);
    setAttemptsUsed(0);
    setHitTargetIds([]);
    setExtraTargets([]);
    setActiveStage(null);
    setTriggeredStageIds([]);
    setLastImpactMeters(null);
    setLastTrailMeters([]);
    setFeedback(
      config.instruction || `Налаштуйте кут підйому та початкову швидкість для ураження цілі на відстані ${baseDistanceMeters} м.`
    );
    setFeedbackType('neutral');
    setActiveReaction(null);
  }, [configSignature, baseDistanceMeters, config.correctAngle, config.correctPower, config.initialAngle, config.initialPower, config.instruction]);

  const baseTargets: BallisticTarget[] = useMemo(
    () =>
      Array.isArray(config.targets) && config.targets.length > 0
        ? config.targets.map((t) => ({ ...t, distanceMeters: Number(t.distanceMeters || 400) }))
        : [{ id: 'primary-target', distanceMeters: baseDistanceMeters, label: config.targetLabel || `Ціль (${baseDistanceMeters} м)` }],
    [config.targets, config.targetLabel, baseDistanceMeters]
  );

  const allTargets = useMemo(() => [...baseTargets, ...extraTargets], [baseTargets, extraTargets]);
  const maxTargetDist = useMemo(() => Math.max(800, ...allTargets.map((t) => t.distanceMeters + 120)), [allTargets]);
  const pxPerMeter = computePxPerMeter(maxTargetDist);

  const playCue = (cue: 'launch' | 'impact') => {
    musicalSynth.setVolume(soundEngine.getVolume());
    musicalSynth.setMuted(soundEngine.getIsMuted());
    musicalSynth.playExerciseCue(cue);
  };

  const drawScene = useCallback(
    (ballPos?: { x: number; y: number }, trail: Array<{ x: number; y: number }> = []) => {
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) return;
      drawBallisticScene({
        ctx,
        config,
        angle,
        allTargets,
        hitTargetIds,
        maxTargetDist,
        pxPerMeter,
        lastTrailMeters,
        lastImpactMeters,
        ballPos,
        trail,
        canvasHeight,
      });
    },
    [angle, allTargets, config, hitTargetIds, maxTargetDist, pxPerMeter, lastTrailMeters, lastImpactMeters, visualThemeKey, canvasHeight]
  );

  useLayoutEffect(() => {
    if (!isFlying) drawScene();
  }, [isFlying, drawScene]);

  useEffect(() => () => { if (animationRef.current) cancelAnimationFrame(animationRef.current); }, []);

  const launchProjectile = () => {
    if (isFlying || isReadOnly) return;
    setIsFlying(true);
    setAttemptsUsed((prev) => prev + 1);
    setActiveReaction(null);
    playCue('launch');
    setFeedback('Політ снаряда по балістичній траєкторії...');
    setFeedbackType('neutral');

    const isWater = isWaterBallisticPreset(config.themePreset || 'river');
    const angleRad = (angle * Math.PI) / 180;
    const muzzle = getMuzzleCanvasPos(angle, canvasHeight);
    const { groundY } = getBallisticVerticalMetrics(canvasHeight);
    const simState = {
      xMeters: (muzzle.x - BALLISTIC_BOUNDS.CANNON_X) / pxPerMeter,
      yMeters: (groundY - muzzle.y) / pxPerMeter,
      vx: Math.cos(angleRad) * power,
      vy: Math.sin(angleRad) * power,
    };
    const trailMeters: Array<{ x: number; y: number }> = [{ x: simState.xMeters, y: simState.yMeters }];
    let lastTime = performance.now();
    let frameCount = 0;

    const activePool = allTargets.filter((t) => !hitTargetIds.includes(t.id));
    const searchTargets = activePool.length > 0 ? activePool : allTargets;

    const handleTargetHit = (matchedTarget: BallisticTarget, hitX: number, hitY: number) => {
      setIsFlying(false);
      playCue('impact');
      setLastImpactMeters({ x: hitX, y: Math.max(0, hitY) });
      setLastTrailMeters([...trailMeters]);
      const updatedHits = hitTargetIds.includes(matchedTarget.id) ? hitTargetIds : [...hitTargetIds, matchedTarget.id];
      setHitTargetIds(updatedHits);
      const remaining = Math.max(0, allTargets.length - updatedHits.length);
      setFeedback(
        config.successMessage || config.customSuccessText || (remaining > 0
          ? `Пряме влучання! Ціль (${matchedTarget.label || `${matchedTarget.distanceMeters} м`}) уражено. Залишилось цілей: ${remaining}.`
          : `Пряме влучання! Ціль (${matchedTarget.label || `${matchedTarget.distanceMeters} м`}) уражено на дальності ${Math.round(hitX)} м.`)
      );
      setFeedbackType('success');
      setActiveReaction(evaluateReactionZones(config.reactionZones, {
        outcome: 'hit', value: Math.round(hitX), target: matchedTarget.distanceMeters, diff: Math.round(Math.abs(hitX - matchedTarget.distanceMeters)), angle, power, attemptsUsed: attemptsUsed + 1,
      }));
      if (Array.isArray(config.stages) && config.stages.length > 0) {
        const nextStage = config.stages.find((st) => st.triggerOnHitCount === updatedHits.length && !triggeredStageIds.includes(st.id));
        if (nextStage) {
          setTriggeredStageIds((prev) => [...prev, nextStage.id]);
          setActiveStage(nextStage);
        }
      }
    };

    const finalizeMiss = (outcome: 'undershoot' | 'overshoot') => {
      setIsFlying(false);
      setLastImpactMeters({ x: simState.xMeters, y: Math.max(0, simState.yMeters) });
      setLastTrailMeters([...trailMeters]);
      const nearest = searchTargets[0]?.distanceMeters ?? baseDistanceMeters;
      const diff = Math.abs(simState.xMeters - nearest);
      const isNearMiss = (outcome === 'undershoot' || simState.yMeters <= 0) && diff <= toleranceMeters * 2.5;
      const msg = outcome === 'undershoot'
        ? config.customUndershootText || config.failureMessage || `Недоліт (${Math.round(simState.xMeters)} м із потрібних ${nearest} м). Збільште початкову швидкість або скоригуйте кут.`
        : config.customOvershootText || config.failureMessage || `Переліт (${Math.round(simState.xMeters)} м замість ${nearest} м). Зменште початкову швидкість або змініть кут.`;
      setFeedback(msg);
      setFeedbackType('error');
      onWrongAttempt?.({
        signature: `ballistic_${outcome}`,
        expected: nearest,
        actual: Math.round(simState.xMeters),
        misconceptionHint: msg,
      });
      setActiveReaction(evaluateReactionZones(config.reactionZones, {
        outcome: isNearMiss ? 'near_miss' : outcome, value: Math.round(simState.xMeters), target: nearest, diff: Math.round(diff), angle, power, attemptsUsed: attemptsUsed + 1,
      }));
    };

    const stepPhysics = (now: number) => {
      try {
        if (!isStageVisibleRef.current) { animationRef.current = null; setIsFlying(false); return; }
        frameCount++;
        const realDt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        const totalSimDt = realDt * (prolongedAnimations ? 2.8 : 4.5);
        const subSteps = Math.max(1, Math.ceil(totalSimDt / 0.015));
        const { touchedTarget, groundReached } = stepBallisticSubsteps({
          state: simState, dt: totalSimDt / subSteps, subSteps, gravity, windSpeedMs, airDragCoeff, pxPerMeter, toleranceMeters, isWater, targetSymbol: config.targetSymbol, searchTargets, trailMeters, canvasHeight,
        });
        if (!touchedTarget && !groundReached) trailMeters.push({ x: simState.xMeters, y: Math.max(0, simState.yMeters) });
        if (trailMeters.length > 75) trailMeters.shift();
        if (touchedTarget) return handleTargetHit(touchedTarget, simState.xMeters, simState.yMeters);
        if (groundReached) {
          const splashHit = searchTargets.find((t) => Math.abs(simState.xMeters - t.distanceMeters) <= Math.min(toleranceMeters, isWater ? 24 : 16));
          if (splashHit) return handleTargetHit(splashHit, simState.xMeters, 0);
          playCue('impact');
          return finalizeMiss(simState.xMeters < (searchTargets[0]?.distanceMeters ?? baseDistanceMeters) ? 'undershoot' : 'overshoot');
        }
        if (simState.xMeters > maxTargetDist + 120 || frameCount > 450) return finalizeMiss('overshoot');
        drawScene(
          { x: metersToCanvasX(simState.xMeters, pxPerMeter), y: metersToCanvasY(Math.max(0, simState.yMeters), pxPerMeter, canvasHeight) },
          trailMeters.map((pt) => ({ x: metersToCanvasX(pt.x, pxPerMeter), y: metersToCanvasY(Math.max(0, pt.y), pxPerMeter, canvasHeight) }))
        );
        animationRef.current = requestAnimationFrame(stepPhysics);
      } catch (err) {
        console.error('Ballistic simulation crash prevented:', err);
        setIsFlying(false);
        setFeedback('Помилка симуляції траєкторії. Спробуйте змінити параметри.');
        setFeedbackType('error');
      }
    };

    animationRef.current = requestAnimationFrame((now) => { lastTime = now; stepPhysics(now); });
  };

  const handleCloseStage = () => {
    if (activeStage?.reinforceTargets?.length) {
      const existingIds = new Set(allTargets.map((t) => t.id));
      const additions = activeStage.reinforceTargets.filter((t) => !existingIds.has(t.id));
      if (additions.length > 0) {
        setExtraTargets((prev) => [...prev, ...additions]);
        setFeedbackType('neutral');
        setFeedback(`З’явилися нові цілі (+${additions.length})! Налаштуйте кут і швидкість для наступного пострілу.`);
      }
    }
    setActiveStage(null);
  };

  return (
    <div className="p-2.5 sm:p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-2.5 sm:space-y-3 text-[var(--text)] relative">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-[var(--primary-dark)] uppercase tracking-wide flex items-center gap-1.5">
          <span>🎯</span> <span>{config?.title || 'Універсальний балістичний рушій'}</span>
        </h3>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text)] font-mono font-bold">
          <span className="surface-subtle px-2.5 py-1 rounded-[var(--radius-sm)]">g = {gravity} м/с²</span>
          {windSpeedMs !== 0 && <span className="surface-subtle px-2.5 py-1 rounded-[var(--radius-sm)]">Вітер: {windSpeedMs > 0 ? `+${windSpeedMs}` : windSpeedMs} м/с</span>}
          <span className="surface-subtle px-2.5 py-1 rounded-[var(--radius-sm)]">Уражено: {hitTargetIds.length}/{allTargets.length}</span>
          {attemptsUsed > 0 && (
            <button type="button" onClick={() => { setAttemptsUsed(0); setLastImpactMeters(null); setLastTrailMeters([]); setActiveReaction(null); setFeedback('Спроби скинуто. Налаштуйте параметри для нового пострілу.'); setFeedbackType('neutral'); }} className="text-[10px] text-[var(--primary-dark)] underline hover:text-[var(--accent)] cursor-pointer">
              🔄 Скинути
            </button>
          )}
        </div>
      </div>

      <SafeCanvasStage
        isIdleSleeping={!isFlying}
        onNarrowChange={setIsPortraitStage}
        onVisibilityChange={(visible) => {
          isStageVisibleRef.current = visible;
          if (!visible && animationRef.current) { cancelAnimationFrame(animationRef.current); animationRef.current = null; setIsFlying(false); }
        }}
        mobileHint={`Кут ${angle}° · Швидкість ${power} м/с · Цілі: ${hitTargetIds.length}/${allTargets.length}`}
        liveDescription={`Балістична сцена: кут запуску ${angle} градусів, швидкість ${power} метрів за секунду, прискорення g=${gravity} м/с², вітер ${windSpeedMs} м/с. Уражено цілей: ${hitTargetIds.length} з ${allTargets.length}.${lastImpactMeters !== null ? ` Останній постріл приземлився на ${Math.round(lastImpactMeters.x)} м.` : ''}`}
        mobileFullHelp={config.instruction || `Налаштуйте кут підйому (5°–85°) та початкову швидкість (30–120 м/с), щоб уразити всі цілі (g = ${gravity} м/с²${windSpeedMs !== 0 ? `, вітер ${windSpeedMs} м/с` : ''}).`}
        reserveOverlaySpace={Boolean(config.reactionZones && config.reactionZones.length > 0)}
        overlaySlot={activeReaction ? <ReactionBubble reaction={activeReaction} /> : null}
      >
        <div className="relative">
          <canvas
            ref={canvasRef}
            width={BALLISTIC_BOUNDS.CANVAS_WIDTH}
            height={canvasHeight}
            style={{ aspectRatio: `${BALLISTIC_BOUNDS.CANVAS_WIDTH} / ${canvasHeight}` }}
            className="w-full h-auto block"
          />
          {activeStage && <BallisticStageModalOverlay stage={activeStage} onClose={handleCloseStage} />}
        </div>
      </SafeCanvasStage>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3 pt-1 items-end">
        <PrecisionRangeControl
          label="Кут запуску"
          value={angle}
          min={5}
          max={85}
          step={1}
          fineStep={0.5}
          allowDecimals
          unit="°"
          disabled={isFlying || isReadOnly}
          onChange={setAngle}
        />
        <PrecisionRangeControl
          label="Початкова швидкість"
          value={power}
          min={30}
          max={120}
          step={1}
          fineStep={0.5}
          allowDecimals
          unit="м/с"
          disabled={isFlying || isReadOnly}
          onChange={setPower}
        />
        <button type="button" disabled={isFlying || isReadOnly} onClick={launchProjectile} className="btn btn-accent text-xs py-3 px-6">
          {isFlying ? '⏳ Політ снаряда...' : '🚀 Запустити траєкторію'}
        </button>
      </div>

      <div className="min-h-12 flex items-center justify-center flex-col gap-2">
        <div className={`w-full status-panel text-center transition-all ${feedbackType === 'success' ? 'status-panel--success' : feedbackType === 'error' ? 'status-panel--warning' : 'status-panel--neutral'}`}>
          {feedback}
        </div>
        <div className="min-h-[42px] flex items-center justify-center w-full">
          {feedbackType === 'success' && !activeStage && allTargets.length > 0 && hitTargetIds.length >= allTargets.length && onSubmitAnswer && (
            <button type="button" onClick={() => onSubmitAnswer({ angle, power, targetId: hitTargetIds[hitTargetIds.length - 1], hitTargetIds })} className="btn btn-primary text-xs py-2 px-5 cursor-pointer">
              🎯 Продовжити навчальний матеріал ➔
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

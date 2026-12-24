import { useEffect, useMemo, useRef, useState } from 'react';
import { EngineWrongAttemptDetails } from '../../core/contracts/engine.contract';
import { useVisualThemeKey } from '../../hooks/useVisualThemeKey';
import { readThemeColors } from '../../utils/themeColors';
import { drawCuttingLayoutCanvas } from './cuttingCanvasRenderer';
import {
  clamp,
  computeCuttingLayout,
  verifyBlueprintCuttingLayout,
  verifyBlueprintProjections,
} from './cuttingLayoutLogic';
import { drawOrthographicProjectionsCanvas } from './projectionsCanvasRenderer';
import type {
  BlueprintMode,
  BlueprintProjectionConfig,
  CuttingOrientation,
  PartProfile,
} from './types';

interface UseBlueprintProjectionStateParams {
  config: BlueprintProjectionConfig;
  onStateChange?: (state: unknown) => void;
  onSubmitAnswer?: (answer: unknown) => void;
  onWrongAttempt?: (attempt: EngineWrongAttemptDetails) => void;
}

export function useBlueprintProjectionState({
  config,
  onStateChange,
  onSubmitAnswer,
  onWrongAttempt,
}: UseBlueprintProjectionStateParams) {
  const visualThemeKey = useVisualThemeKey();
  const lockedMode = config.mode && config.mode !== 'all' ? config.mode : null;
  const [activeMode, setActiveMode] = useState<BlueprintMode>(lockedMode || 'projections');

  const [profile, setProfile] = useState<PartProfile>(config.initialProfile || 'step_right');
  const [lengthMm, setLengthMm] = useState<number>(() => clamp(config.initialL ?? 80, 30, 120));
  const [depthMm, setDepthMm] = useState<number>(() => clamp(config.initialW ?? 50, 20, 80));
  const [heightMm, setHeightMm] = useState<number>(() => clamp(config.initialH ?? 60, 20, 90));
  const [stepWMm, setStepWMm] = useState<number>(() => clamp(config.initialStepW ?? 30, 10, 60));
  const [stepHMm, setStepHMm] = useState<number>(() => clamp(config.initialStepH ?? 25, 10, 50));
  const [showDimensions, setShowDimensions] = useState(true);
  const [showIsometric, setShowIsometric] = useState(true);

  const sheetW = clamp(config.sheetW ?? 240, 80, 400);
  const sheetH = clamp(config.sheetH ?? 160, 60, 300);
  const partW = clamp(config.partW ?? 55, 15, 150);
  const partH = clamp(config.partH ?? 35, 15, 150);
  const [allowanceMm, setAllowanceMm] = useState<number>(() =>
    clamp(config.initialAllowanceMm ?? 3, 0, 10)
  );
  const [orientation, setOrientation] = useState<CuttingOrientation>(
    config.initialOrientation || '0_deg'
  );

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPortraitStage, setIsPortraitStage] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const nextLocked = config.mode && config.mode !== 'all' ? config.mode : null;
    if (nextLocked) setActiveMode(nextLocked);
    setProfile(config.initialProfile || 'step_right');
    setLengthMm(clamp(config.initialL ?? 80, 30, 120));
    setDepthMm(clamp(config.initialW ?? 50, 20, 80));
    setHeightMm(clamp(config.initialH ?? 60, 20, 90));
    setStepWMm(clamp(config.initialStepW ?? 30, 10, 60));
    setStepHMm(clamp(config.initialStepH ?? 25, 10, 50));
    setAllowanceMm(clamp(config.initialAllowanceMm ?? 3, 0, 10));
    setOrientation(config.initialOrientation || '0_deg');
    setFeedback(null);
    setIsSuccess(false);
  }, [config]);

  const effectiveStepW = Math.min(stepWMm, Math.max(10, lengthMm - 20));
  const effectiveStepH = Math.min(stepHMm, Math.max(10, heightMm - 15));

  const frontAreaMm2 = useMemo(() => {
    const full = lengthMm * heightMm;
    if (profile === 'block') return full;
    return full - effectiveStepW * effectiveStepH;
  }, [lengthMm, heightMm, profile, effectiveStepW, effectiveStepH]);

  const blankW = partW + 2 * allowanceMm;
  const blankH = partH + 2 * allowanceMm;

  const cuttingResult = useMemo(() => {
    const layout = computeCuttingLayout(sheetW, sheetH, blankW, blankH, orientation);
    const sheetArea = sheetW * sheetH;
    const netPartsArea = layout.rects.length * partW * partH;
    const blanksArea = layout.rects.length * blankW * blankH;
    const netEfficiencyPct = sheetArea > 0 ? Math.round((netPartsArea / sheetArea) * 100) : 0;
    const blankUsagePct = sheetArea > 0 ? Math.round((blanksArea / sheetArea) * 100) : 0;
    const wastePct = Math.max(0, 100 - netEfficiencyPct);
    return {
      ...layout,
      count: layout.rects.length,
      netEfficiencyPct,
      blankUsagePct,
      wastePct,
    };
  }, [sheetW, sheetH, blankW, blankH, partW, partH, orientation]);

  useEffect(() => {
    onStateChange?.({
      activeMode,
      profile,
      lengthMm,
      depthMm,
      heightMm,
      stepWMm: effectiveStepW,
      stepHMm: effectiveStepH,
      frontAreaMm2,
      allowanceMm,
      orientation,
      cuttingCount: cuttingResult.count,
      wastePct: cuttingResult.wastePct,
      netEfficiencyPct: cuttingResult.netEfficiencyPct,
    });
  }, [
    activeMode,
    profile,
    lengthMm,
    depthMm,
    heightMm,
    effectiveStepW,
    effectiveStepH,
    frontAreaMm2,
    allowanceMm,
    orientation,
    cuttingResult.count,
    cuttingResult.wastePct,
    cuttingResult.netEfficiencyPct,
    onStateChange,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = readThemeColors();
    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, 0, cw, ch);

    if (activeMode === 'cutting_layout') {
      drawCuttingLayoutCanvas({
        ctx,
        cw,
        ch,
        sheetW,
        sheetH,
        blankW,
        blankH,
        allowanceMm,
        rects: cuttingResult.rects,
        count: cuttingResult.count,
        netEfficiencyPct: cuttingResult.netEfficiencyPct,
        wastePct: cuttingResult.wastePct,
      });
      return;
    }

    drawOrthographicProjectionsCanvas({
      ctx,
      cw,
      ch,
      profile,
      lengthMm,
      depthMm,
      heightMm,
      effectiveStepW,
      effectiveStepH,
      showDimensions,
      showIsometric,
    });
  }, [
    activeMode,
    profile,
    lengthMm,
    depthMm,
    heightMm,
    effectiveStepW,
    effectiveStepH,
    showDimensions,
    showIsometric,
    sheetW,
    sheetH,
    blankW,
    blankH,
    allowanceMm,
    cuttingResult,
    visualThemeKey,
    isPortraitStage,
  ]);

  const evaluateVerify = () => {
    const outcome =
      activeMode === 'cutting_layout'
        ? verifyBlueprintCuttingLayout({
            config,
            count: cuttingResult.count,
            allowanceMm,
            blankW,
            blankH,
            orientation,
            netEfficiencyPct: cuttingResult.netEfficiencyPct,
            wastePct: cuttingResult.wastePct,
          })
        : verifyBlueprintProjections({
            config,
            profile,
            lengthMm,
            depthMm,
            heightMm,
            frontAreaMm2,
          });
    setIsSuccess(outcome.ok);
    setFeedback(outcome.feedback);
    if (outcome.ok && outcome.submitPayload) {
      onSubmitAnswer?.(outcome.submitPayload);
    } else if (!outcome.ok && outcome.wrongAttempt) {
      onWrongAttempt?.(outcome.wrongAttempt);
    }
  };

  return {
    lockedMode,
    activeMode,
    setActiveMode,
    profile,
    setProfile,
    lengthMm,
    setLengthMm,
    depthMm,
    setDepthMm,
    heightMm,
    setHeightMm,
    effectiveStepW,
    setStepWMm,
    effectiveStepH,
    setStepHMm,
    showDimensions,
    setShowDimensions,
    showIsometric,
    setShowIsometric,
    frontAreaMm2,
    blankW,
    blankH,
    allowanceMm,
    setAllowanceMm,
    orientation,
    setOrientation,
    cuttingResult,
    feedback,
    setFeedback,
    isSuccess,
    setIsSuccess,
    isPortraitStage,
    setIsPortraitStage,
    canvasRef,
    evaluateVerify,
  };
}

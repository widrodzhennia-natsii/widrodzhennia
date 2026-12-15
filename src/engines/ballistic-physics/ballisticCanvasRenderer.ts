import {
  createCanvasHatchPattern,
  drawDualCodedMarker,
  readThemeColors,
} from '../../utils/themeColors';
import {
  BALLISTIC_BOUNDS,
  BallisticPhysicsConfig,
  BallisticTarget,
  getBallisticVerticalMetrics,
  isSpaceBallisticPreset,
  isWaterBallisticPreset,
  metersToCanvasX,
  metersToCanvasY,
} from './ballisticSimulation';

export interface DrawBallisticSceneParams {
  ctx: CanvasRenderingContext2D;
  config: BallisticPhysicsConfig;
  angle: number;
  allTargets: BallisticTarget[];
  hitTargetIds: Array<string | number>;
  maxTargetDist: number;
  pxPerMeter: number;
  lastTrailMeters: Array<{ x: number; y: number }>;
  lastImpactMeters: { x: number; y: number } | null;
  ballPos?: { x: number; y: number };
  trail?: Array<{ x: number; y: number }>;
  canvasHeight?: number;
}

export function drawBallisticScene({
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
  trail = [],
  canvasHeight = BALLISTIC_BOUNDS.CANVAS_HEIGHT,
}: DrawBallisticSceneParams): void {
  const { CANVAS_WIDTH, BARREL_PIVOT_X, BARREL_LENGTH } = BALLISTIC_BOUNDS;
  const {
    canvasHeight: CANVAS_HEIGHT,
    groundY: GROUND_Y,
    cannonY: CANNON_Y,
    barrelPivotY: BARREL_PIVOT_Y,
  } = getBallisticVerticalMetrics(canvasHeight);

  const theme = readThemeColors();
  const preset = config.themePreset || 'river';
  const isWater = isWaterBallisticPreset(preset);
  const isSpace = isSpaceBallisticPreset(preset);

  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // 1. Sky / Background driven 100% by CSS Variables
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  skyGrad.addColorStop(0, isSpace ? theme.surfaceAlt : theme.bg);
  skyGrad.addColorStop(1, theme.surface);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, GROUND_Y);

  if (isSpace) {
    ctx.fillStyle = theme.textMuted;
    [
      [120, 42],
      [240, 28],
      [380, 65],
      [510, 35],
      [660, 55],
      [730, 24],
    ].forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (preset !== 'lab') {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = theme.surfaceAlt;
    ctx.beginPath();
    ctx.arc(170, 44, 16, 0, Math.PI * 2);
    ctx.arc(190, 38, 20, 0, Math.PI * 2);
    ctx.arc(212, 44, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Ground / Water surface (hatched pattern for monochrome & textured clarity)
  ctx.fillStyle = isWater
    ? createCanvasHatchPattern(ctx, theme.borderHover, theme.surfaceAlt, 10, 1.5)
    : theme.surfaceAlt;
  ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);

  ctx.strokeStyle = theme.borderHover;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(CANVAS_WIDTH, GROUND_Y);
  ctx.stroke();

  // Distance scale ticks
  ctx.fillStyle = theme.text;
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  for (let m = 100; m < maxTargetDist; m += 100) {
    const tx = metersToCanvasX(m, pxPerMeter);
    if (tx < CANVAS_WIDTH - 20) {
      ctx.fillRect(tx, GROUND_Y - 3, 1, 6);
      ctx.fillText(`${m}м`, tx, GROUND_Y + 13);
    }
  }

  // 3. Launch Platform
  ctx.fillStyle = theme.border;
  ctx.strokeStyle = theme.text;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, CANVAS_HEIGHT);
  ctx.lineTo(0, CANNON_Y - 36);
  ctx.lineTo(88, CANNON_Y);
  ctx.lineTo(118, GROUND_Y + 8);
  ctx.lineTo(126, CANVAS_HEIGHT);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.moveTo(0, CANNON_Y - 36);
  ctx.lineTo(88, CANNON_Y);
  ctx.lineTo(94, CANNON_Y + 5);
  ctx.lineTo(0, CANNON_Y - 22);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = theme.primaryDark;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(config.launcherLabel || 'Балістична позиція', 10, CANNON_Y - 46);

  // 4. Targets
  allTargets.forEach((target) => {
    const isHit = hitTargetIds.includes(target.id);
    const targetX = metersToCanvasX(target.distanceMeters, pxPerMeter);
    const targetY = isHit ? GROUND_Y + 5 : GROUND_Y - 6;

    ctx.save();
    if (isHit) {
      ctx.translate(targetX, targetY);
      ctx.rotate(0.2);
      ctx.translate(-targetX, -targetY);
    }

    if (config.targetSymbol) {
      ctx.font = '26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isHit ? '💥' : config.targetSymbol, targetX, targetY - 8);
    } else if (isWater) {
      ctx.fillStyle = isHit ? theme.textMuted : theme.accent;
      ctx.strokeStyle = theme.text;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(targetX - 22, targetY);
      ctx.lineTo(targetX + 28, targetY);
      ctx.lineTo(targetX + 20, targetY + 14);
      ctx.lineTo(targetX - 15, targetY + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isHit) {
        ctx.fillStyle = theme.text;
        ctx.fillRect(targetX - 4, targetY - 38, 3, 38);
        ctx.fillStyle = theme.surface;
        ctx.strokeStyle = theme.borderHover;
        ctx.beginPath();
        ctx.moveTo(targetX - 2, targetY - 36);
        ctx.quadraticCurveTo(targetX + 14, targetY - 22, targetX - 2, targetY - 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = theme.errBg;
        ctx.strokeStyle = theme.errBorder;
        ctx.beginPath();
        ctx.arc(targetX, targetY - 8, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = theme.errText;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💥', targetX, targetY - 4);
      }
    } else if (theme.useDualCoding) {
      drawDualCodedMarker(
        ctx,
        isHit ? 'diamond' : 'target',
        targetX,
        GROUND_Y - 15,
        14,
        isHit ? theme.okBorder : theme.errBorder,
        theme.surface,
        2
      );
      if (isHit) {
        ctx.fillStyle = theme.okText;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✓', targetX, GROUND_Y - 11);
      }
    } else {
      ctx.fillStyle = isHit ? theme.okBorder : theme.errBorder;
      ctx.beginPath();
      ctx.arc(targetX, GROUND_Y - 15, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.surface;
      ctx.beginPath();
      ctx.arc(targetX, GROUND_Y - 15, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isHit ? theme.okBorder : theme.accent;
      ctx.beginPath();
      ctx.arc(targetX, GROUND_Y - 15, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  });

  // 4.5 Anti-overlap target labels
  const labelEntries = allTargets
    .map((target) => {
      const isHit = hitTargetIds.includes(target.id);
      return {
        id: target.id,
        x: metersToCanvasX(target.distanceMeters, pxPerMeter),
        baseY: (isHit ? GROUND_Y + 5 : GROUND_Y - 6) - 46,
        text: target.label || `${config.targetLabel || 'Ціль'} (${target.distanceMeters}м)`,
      };
    })
    .sort((a, b) => a.x - b.x);

  const prevTierEndX = [-Infinity, -Infinity, -Infinity];
  labelEntries.forEach((entry) => {
    const halfW = Math.max(36, Math.min(72, entry.text.length * 3.1));
    let chosenTier = 0;
    for (let t = 0; t < 3; t++) {
      if (entry.x - halfW > prevTierEndX[t] + 6) {
        chosenTier = t;
        break;
      }
      chosenTier = (t + 1) % 3;
    }
    prevTierEndX[chosenTier] = entry.x + halfW;

    const labelY = Math.max(18, entry.baseY - chosenTier * 15);
    ctx.save();
    if (chosenTier > 0) {
      ctx.strokeStyle = theme.borderHover;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(entry.x, entry.baseY + 4);
      ctx.lineTo(entry.x, labelY + 3);
      ctx.stroke();
    }
    ctx.fillStyle = theme.text;
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(entry.text, entry.x, labelY);
    ctx.restore();
  });

  // 5. Launcher barrel & carriage
  const angleRad = (angle * Math.PI) / 180;
  ctx.save();
  ctx.translate(BARREL_PIVOT_X, BARREL_PIVOT_Y);
  ctx.rotate(-angleRad);
  ctx.fillStyle = theme.text;
  ctx.fillRect(-8, -6, BARREL_LENGTH + 8, 12);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(BARREL_LENGTH - 4, -7.5, 4, 15);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(BARREL_PIVOT_X, CANNON_Y - 4, 10, 0, Math.PI * 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  ctx.strokeStyle = theme.text;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(BARREL_PIVOT_X, BARREL_PIVOT_Y, 3, 0, Math.PI * 2);
  ctx.fillStyle = theme.surface;
  ctx.fill();

  // 6. Active or Saved Trail
  const activeTrail = ballPos
    ? trail
    : lastTrailMeters.map((pt) => ({
        x: metersToCanvasX(pt.x, pxPerMeter),
        y: metersToCanvasY(Math.max(0, pt.y), pxPerMeter, CANVAS_HEIGHT),
      }));
  for (let i = 0; i < activeTrail.length; i++) {
    const pt = activeTrail[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, i / Math.max(1, activeTrail.length)) * 0.7;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (i / Math.max(1, activeTrail.length)) * 4 + 1, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.restore();
  }

  // 7. Active or Saved Projectile / Impact marker
  const activeBall =
    ballPos ||
    (lastImpactMeters
      ? {
          x: metersToCanvasX(lastImpactMeters.x, pxPerMeter),
          y: metersToCanvasY(Math.max(0, lastImpactMeters.y), pxPerMeter, CANVAS_HEIGHT),
        }
      : null);
  if (activeBall) {
    if (config.projectileSymbol && ballPos) {
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(config.projectileSymbol, activeBall.x, activeBall.y + 6);
    } else if (!ballPos && theme.useDualCoding) {
      drawDualCodedMarker(
        ctx,
        'diamond',
        activeBall.x,
        activeBall.y,
        6.5,
        theme.errText,
        theme.surface,
        1.5
      );
    } else {
      ctx.beginPath();
      ctx.arc(activeBall.x, activeBall.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = ballPos ? theme.text : theme.errText;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(activeBall.x - 3, activeBall.y + 2, 3, 0, Math.PI * 2);
      ctx.fillStyle = theme.hlBorder;
      ctx.fill();
    }
  }
}

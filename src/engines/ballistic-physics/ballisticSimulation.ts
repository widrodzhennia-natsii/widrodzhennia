import { ReactionZone } from '../../core/contracts/campaign.contract';

export interface BallisticTarget {
  id: string | number;
  distanceMeters: number;
  label?: string;
}

export interface BallisticStageModal {
  id: string;
  triggerOnHitCount: number;
  icon?: string;
  title: string;
  subtitle?: string;
  body: string;
  callout?: string;
  buttonLabel?: string;
  reinforceTargets?: BallisticTarget[];
}

export interface BallisticPhysicsConfig {
  title?: string;
  instruction?: string;
  themePreset?:
    | 'river'
    | 'fortress'
    | 'field'
    | 'space'
    | 'lab'
    | 'day_river'
    | 'night_sky'
    | 'sunset_steppe'
    | 'cozy_parchment';
  launcherLabel?: string;
  targetLabel?: string;
  projectileSymbol?: string;
  targetSymbol?: string;
  gravity?: number;
  windSpeedMs?: number;
  airDragCoeff?: number;
  targetDistanceMeters?: number;
  targetDistance?: number;
  toleranceMeters?: number;
  maxAttempts?: number;
  initialAngle?: number;
  initialPower?: number;
  correctAngle?: number;
  correctPower?: number;
  targets?: BallisticTarget[];
  stages?: BallisticStageModal[];
  reactionZones?: ReactionZone[];
  successMessage?: string;
  customSuccessText?: string;
  failureMessage?: string;
  customUndershootText?: string;
  customOvershootText?: string;
}

export const BALLISTIC_BOUNDS = {
  CANVAS_WIDTH: 800,
  CANVAS_HEIGHT: 280,
  CANNON_X: 72,
  CANNON_Y: 216,
  BARREL_PIVOT_X: 72,
  BARREL_PIVOT_Y: 206,
  BARREL_LENGTH: 40,
  GROUND_Y: 264,
} as const;

export const isWaterBallisticPreset = (preset?: string): boolean =>
  preset === 'river' || preset === 'fortress' || preset === 'day_river';

export const isSpaceBallisticPreset = (preset?: string): boolean =>
  preset === 'space' || preset === 'night_sky';

export function getBallisticVerticalMetrics(canvasHeight: number = BALLISTIC_BOUNDS.CANVAS_HEIGHT) {
  const groundY = Math.max(160, canvasHeight - 16);
  const cannonY = groundY - 48;
  const barrelPivotY = groundY - 58;
  return { canvasHeight, groundY, cannonY, barrelPivotY };
}

export const computePxPerMeter = (maxTargetDist: number): number =>
  (BALLISTIC_BOUNDS.CANVAS_WIDTH - BALLISTIC_BOUNDS.CANNON_X - 55) / maxTargetDist;

export const metersToCanvasX = (meters: number, pxPerMeter: number): number =>
  BALLISTIC_BOUNDS.CANNON_X + meters * pxPerMeter;

export const metersToCanvasY = (
  meters: number,
  pxPerMeter: number,
  canvasHeight: number = BALLISTIC_BOUNDS.CANVAS_HEIGHT
): number => getBallisticVerticalMetrics(canvasHeight).groundY - meters * pxPerMeter;

export const getMuzzleCanvasPos = (
  deg: number,
  canvasHeight: number = BALLISTIC_BOUNDS.CANVAS_HEIGHT
) => {
  const rad = (deg * Math.PI) / 180;
  const { barrelPivotY } = getBallisticVerticalMetrics(canvasHeight);
  return {
    x: BALLISTIC_BOUNDS.BARREL_PIVOT_X + Math.cos(rad) * BALLISTIC_BOUNDS.BARREL_LENGTH,
    y: barrelPivotY - Math.sin(rad) * BALLISTIC_BOUNDS.BARREL_LENGTH,
  };
};

export interface KinematicsState {
  xMeters: number;
  yMeters: number;
  vx: number;
  vy: number;
}

export interface KinematicsStepParams {
  state: KinematicsState;
  dt: number;
  subSteps: number;
  gravity: number;
  windSpeedMs: number;
  airDragCoeff: number;
  pxPerMeter: number;
  toleranceMeters: number;
  isWater: boolean;
  targetSymbol?: string;
  searchTargets: BallisticTarget[];
  trailMeters: Array<{ x: number; y: number }>;
  canvasHeight?: number;
}

export function checkDirectTargetTouch(
  curX: number,
  curY: number,
  pxPerMeter: number,
  toleranceMeters: number,
  isWater: boolean,
  targetSymbol: string | undefined,
  searchTargets: BallisticTarget[],
  canvasHeight: number = BALLISTIC_BOUNDS.CANVAS_HEIGHT
): BallisticTarget | undefined {
  const { groundY } = getBallisticVerticalMetrics(canvasHeight);
  const px = metersToCanvasX(curX, pxPerMeter);
  const py = metersToCanvasY(Math.max(0, curY), pxPerMeter, canvasHeight);
  return searchTargets.find((t) => {
    if (toleranceMeters <= 12 && Math.abs(curX - t.distanceMeters) > toleranceMeters) {
      return false;
    }
    const tX = metersToCanvasX(t.distanceMeters, pxPerMeter);
    if (targetSymbol) {
      return Math.hypot(px - tX, py - (groundY - 20)) <= 16;
    }
    if (isWater) {
      const hitsHull =
        px >= tX - 22 &&
        px <= tX + 28 &&
        py >= groundY - 9 &&
        py <= groundY + 6;
      const hitsSail =
        px >= tX - 6 &&
        px <= tX + 14 &&
        py >= groundY - 42 &&
        py <= groundY - 8;
      return hitsHull || hitsSail;
    }
    return Math.hypot(px - tX, py - (groundY - 15)) <= 16;
  });
}

export function stepBallisticSubsteps({
  state,
  dt,
  subSteps,
  gravity,
  windSpeedMs,
  airDragCoeff,
  pxPerMeter,
  toleranceMeters,
  isWater,
  targetSymbol,
  searchTargets,
  trailMeters,
  canvasHeight = BALLISTIC_BOUNDS.CANVAS_HEIGHT,
}: KinematicsStepParams): {
  touchedTarget?: BallisticTarget;
  groundReached: boolean;
} {
  let touchedTarget: BallisticTarget | undefined;
  let groundReached = false;

  for (let s = 0; s < subSteps; s++) {
    const prevX = state.xMeters;
    const prevY = state.yMeters;

    const relVx = state.vx - windSpeedMs;
    const speed = Math.hypot(relVx, state.vy);
    const dragAx = -airDragCoeff * speed * relVx;
    const dragAy = -airDragCoeff * speed * state.vy;

    state.vx += dragAx * dt;
    state.vy += (-gravity + dragAy) * dt;

    state.xMeters += state.vx * dt;
    state.yMeters += state.vy * dt;

    if (state.xMeters > 45) {
      touchedTarget = checkDirectTargetTouch(
        state.xMeters,
        state.yMeters,
        pxPerMeter,
        toleranceMeters,
        isWater,
        targetSymbol,
        searchTargets,
        canvasHeight
      );
      if (touchedTarget) {
        trailMeters.push({ x: state.xMeters, y: Math.max(0, state.yMeters) });
        break;
      }
    }

    if (state.yMeters <= 0) {
      const frac = prevY > 0 ? prevY / (prevY - state.yMeters) : 1;
      state.xMeters = prevX + (state.xMeters - prevX) * frac;
      state.yMeters = 0;
      groundReached = true;
      trailMeters.push({ x: state.xMeters, y: 0 });
      break;
    }
  }

  return { touchedTarget, groundReached };
}

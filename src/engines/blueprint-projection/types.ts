export type BlueprintMode = 'projections' | 'cutting_layout';
export type PartProfile = 'block' | 'step_right' | 'step_left' | 'u_slot';
export type CuttingOrientation = '0_deg' | '90_deg' | 'mixed';

export interface BlueprintProjectionConfig {
  mode?: BlueprintMode | 'all';
  // Projections defaults & targets
  initialProfile?: PartProfile;
  initialL?: number;
  initialW?: number;
  initialH?: number;
  initialStepW?: number;
  initialStepH?: number;
  targetProfile?: PartProfile;
  targetL?: number;
  targetW?: number;
  targetH?: number;
  targetFrontArea?: number;
  // Cutting layout defaults & targets
  sheetW?: number;
  sheetH?: number;
  partW?: number;
  partH?: number;
  initialAllowanceMm?: number;
  initialOrientation?: CuttingOrientation;
  targetAllowanceMm?: number;
  minCount?: number;
  targetCount?: number;
  maxWastePct?: number;
  instruction?: string;
}

export interface PlacedRect {
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
}

export interface CoordinateBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function computeCoordinateBounds(
  target: { x: number; y: number },
  obstacles: Array<{ x: number; y: number }>,
  allowNegative?: boolean
): CoordinateBounds {
  const allPoints = [target, ...obstacles];
  const needsNegX = Boolean(allowNegative || allPoints.some((p) => p.x < 0));
  const needsNegY = Boolean(allowNegative || allPoints.some((p) => p.y < 0));

  const minPointX = Math.min(0, ...allPoints.map((p) => p.x));
  const maxPointX = Math.max(0, ...allPoints.map((p) => p.x));
  const minPointY = Math.min(0, ...allPoints.map((p) => p.y));
  const maxPointY = Math.max(0, ...allPoints.map((p) => p.y));

  if (needsNegX || needsNegY) {
    return {
      minX: needsNegX ? Math.min(-6, Math.floor(minPointX) - 1) : 0,
      maxX: Math.max(6, Math.ceil(maxPointX) + 1),
      minY: needsNegY ? Math.min(-6, Math.floor(minPointY) - 1) : 0,
      maxY: Math.max(6, Math.ceil(maxPointY) + 1),
    };
  }

  return {
    minX: 0,
    maxX: Math.max(10, Math.ceil(maxPointX) + 1),
    minY: 0,
    maxY: Math.max(10, Math.ceil(maxPointY) + 1),
  };
}

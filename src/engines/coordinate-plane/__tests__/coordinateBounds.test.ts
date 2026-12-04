import { describe, expect, it } from 'vitest';
import { computeCoordinateBounds } from '../coordinateBounds';

describe('computeCoordinateBounds', () => {
  it('keeps standard 0..10 quadrant bounds when all coordinates are non-negative', () => {
    expect(computeCoordinateBounds({ x: 6, y: 4 }, [{ x: 2, y: 3 }])).toEqual({
      minX: 0,
      maxX: 10,
      minY: 0,
      maxY: 10,
    });
  });

  it('expands automatically into negative quadrants when targetPoint has negative coordinates', () => {
    const bounds = computeCoordinateBounds({ x: -3, y: 4 }, []);
    expect(bounds.minX).toBeLessThanOrEqual(-3);
    expect(bounds.maxX).toBeGreaterThanOrEqual(6);
    expect(bounds.minY).toBe(0);
    expect(bounds.maxY).toBeGreaterThanOrEqual(6);
  });

  it('supports explicit allowNegative flag and far positive targets', () => {
    const negBoth = computeCoordinateBounds({ x: 2, y: 3 }, [], true);
    expect(negBoth.minX).toBeLessThanOrEqual(-6);
    expect(negBoth.minY).toBeLessThanOrEqual(-6);

    const farTarget = computeCoordinateBounds({ x: 14, y: 12 }, []);
    expect(farTarget.maxX).toBeGreaterThanOrEqual(15);
    expect(farTarget.maxY).toBeGreaterThanOrEqual(13);
  });
});

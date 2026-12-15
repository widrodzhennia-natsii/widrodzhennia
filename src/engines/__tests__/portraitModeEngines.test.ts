import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  BALLISTIC_BOUNDS,
  computePxPerMeter,
  getBallisticVerticalMetrics,
  getMuzzleCanvasPos,
  metersToCanvasY,
} from '../ballistic-physics/ballisticSimulation';
import { BallisticPhysicsEngine } from '../ballistic-physics/BallisticPhysicsEngine';
import { GeometryCannonEngine } from '../geometry-cannon/GeometryCannonEngine';
import { FractionSlicerEngine } from '../fraction-slicer/FractionSlicerEngine';
import { CoordinatePlaneEngine } from '../coordinate-plane/CoordinatePlaneEngine';
import { ProtractorAngleEngine } from '../protractor-angle/ProtractorAngleEngine';
import { ColorPerspectiveStudioEngine } from '../color-perspective-studio/ColorPerspectiveStudioEngine';
import { CircuitFlashlightEngine } from '../circuit-flashlight/CircuitFlashlightEngine';
import { OpticsLensLabEngine } from '../curriculum-1-12/OpticsLensLabEngine';
import { HistoricalAtlasBcAdEngine } from '../historical-atlas/HistoricalAtlasBcAdEngine';
import { NumberLineScalesEngine } from '../number-line-scales/NumberLineScalesEngine';
import { SimpleMachinesLabEngine } from '../simple-machines/SimpleMachinesLabEngine';
import { DataManipulatorXrayEngine } from '../critical-literacy/DataManipulatorXrayEngine';
import {
  DensityMassLabEngine,
  EcoBalanceSimEngine,
  ThesisOutlineBuilderEngine,
} from '../base-extension/BaseExtensionEngines';
import { PolyhedronNet3DEngine } from '../curriculum-1-12/PolyhedronNet3DEngine';
import { TimelineCompassMapEngine } from '../timeline-compass-map/TimelineCompassMapEngine';
import { CanvasStageShell } from '../../components/canvas/CanvasStageShell';
import { SafeCanvasStage } from '../../components/canvas/SafeCanvasStage';

describe('Portrait Mode Engines & Safe Stage Contracts', () => {
  it('computes isotropic vertical ballistic metrics across desktop (280px) and portrait (480px) canvas heights', () => {
    const desktop = getBallisticVerticalMetrics(BALLISTIC_BOUNDS.CANVAS_HEIGHT);
    const portrait = getBallisticVerticalMetrics(480);

    expect(desktop.groundY).toBe(BALLISTIC_BOUNDS.GROUND_Y);
    expect(portrait.canvasHeight).toBe(480);
    expect(portrait.groundY).toBe(464);
    expect(portrait.cannonY).toBe(portrait.groundY - 48);
    expect(portrait.barrelPivotY).toBe(portrait.groundY - 58);

    const pxPerMeter = computePxPerMeter(120);
    const yDesktop0 = metersToCanvasY(0, pxPerMeter, 280);
    const yDesktop20 = metersToCanvasY(20, pxPerMeter, 280);
    const yPortrait0 = metersToCanvasY(0, pxPerMeter, 480);
    const yPortrait20 = metersToCanvasY(20, pxPerMeter, 480);

    // 1:1 isotropic vertical pixel delta must stay identical regardless of canvasHeight
    expect(yDesktop0 - yDesktop20).toBeCloseTo(yPortrait0 - yPortrait20, 6);

    const muzzleDesktop = getMuzzleCanvasPos(45, 280);
    const muzzlePortrait = getMuzzleCanvasPos(45, 480);
    expect(muzzlePortrait.x).toBeCloseTo(muzzleDesktop.x, 6);
    expect(muzzlePortrait.y - muzzleDesktop.y).toBeCloseTo(480 - 280, 6);
  });

  it('renders SafeCanvasStage and CanvasStageShell with portrait-safe controls and aspect containment', () => {
    const htmlSafe = renderToStaticMarkup(
      React.createElement(SafeCanvasStage, {
        mobileHint: 'Підказка',
        liveDescription: 'Опис сцени',
        expandTitle: 'Тестова сцена',
        children: React.createElement('svg', { viewBox: '0 0 360 230' }),
      })
    );
    expect(htmlSafe).toContain('safe-canvas-stage');
    expect(htmlSafe).toContain('⛶ Розгорнути');
    expect(htmlSafe).toContain('🔤 Текст');

    const htmlShell = renderToStaticMarkup(
      React.createElement(CanvasStageShell, {
        logicalWidth: 560,
        logicalHeight: 210,
        portraitLogicalHeight: 280,
        onDraw: () => {},
        mobileHint: 'Кінематика',
      })
    );
    expect(htmlShell).toContain('safe-canvas-stage');
    expect(htmlShell).toContain('touch-none');
  });

  it('renders all P0 <canvas> engines wrapped in SafeCanvasStage without unprefixed panoramic aspects', () => {
    const noop = () => {};
    const p0Htmls = [
      renderToStaticMarkup(
        React.createElement(BallisticPhysicsEngine, {
          config: { targetDistanceMeters: 80 },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(GeometryCannonEngine, {
          config: { correctAngle: 45 },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(FractionSlicerEngine, {
          config: { targetDenominator: 4, targetNumerator: 3 },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(CoordinatePlaneEngine, {
          config: { targetPoint: { x: 2, y: 3 } },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(ProtractorAngleEngine, {
          config: { targetAngle: 60 },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
    ];

    for (const html of p0Htmls) {
      expect(html).toContain('safe-canvas-stage');
      expect(html).toContain('⛶ Розгорнути');
      expect(html).not.toMatch(/aspect-\[(?:20\/7|26\/9|3\/1|23\/13)\]/);
      expect(html).not.toMatch(/min-w-\[200px\]/);
    }
  });

  it('renders all P1 <svg> engines wrapped in SafeCanvasStage cleanly in SSR', () => {
    const noop = () => {};
    const p1Htmls = [
      renderToStaticMarkup(
        React.createElement(ColorPerspectiveStudioEngine, {
          config: { mode: 'perspective' },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(CircuitFlashlightEngine, {
          config: { sourceVoltage: 4.5 },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(OpticsLensLabEngine, {
          config: { focalLengthCm: 10 },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(HistoricalAtlasBcAdEngine, {
          config: { mode: 'atlas' },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(NumberLineScalesEngine, {
          config: { scaleType: 'ruler', targetValue: 5 },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(SimpleMachinesLabEngine, {
          config: { mode: 'lever' },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(DataManipulatorXrayEngine, {
          config: {},
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(DensityMassLabEngine, {
          config: {},
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(PolyhedronNet3DEngine, {
          config: { shape: 'cube', mode: 'all' },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(TimelineCompassMapEngine, {
          config: { mode: 'compass' },
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
    ];

    for (const html of p1Htmls) {
      expect(html).toContain('safe-canvas-stage');
      expect(html).toContain('<svg');
      expect(html).toContain('⛶ Розгорнути');
      expect(html).not.toMatch(/min-w-\[(?:200|220)px\]/);
    }

    const domBaseHtmls = [
      renderToStaticMarkup(
        React.createElement(ThesisOutlineBuilderEngine, {
          config: {},
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
      renderToStaticMarkup(
        React.createElement(EcoBalanceSimEngine, {
          config: {},
          onStateChange: noop,
          onWrongAttempt: noop,
        })
      ),
    ];
    for (const html of domBaseHtmls) {
      expect(html).not.toContain('shrink-0');
      expect(html).not.toMatch(/\bgrid-cols-3\b(?!.*sm:)/);
    }
  });

  it('enforces SafeCanvasStage / CanvasStageShell wrapping across every <canvas> and <svg> engine module', () => {
    const enginesDir = path.resolve(import.meta.dirname, '..');
    const allowlist = new Set(['number-line-scales/ScaleInstrumentSvg.tsx']);

    const collectTsx = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === '__tests__') continue;
          out.push(...collectTsx(full));
        } else if (entry.name.endsWith('.tsx') && !entry.name.endsWith('.test.tsx')) {
          out.push(full);
        }
      }
      return out;
    };

    for (const file of collectTsx(enginesDir)) {
      const rel = path.relative(enginesDir, file).replace(/\\/g, '/');
      if (allowlist.has(rel)) continue;
      const src = fs.readFileSync(file, 'utf8');
      if (/<canvas\b|<svg\b/.test(src)) {
        expect(
          /\b(SafeCanvasStage|CanvasStageShell)\b/.test(src),
          `${rel} renders <canvas>/<svg> without SafeCanvasStage or CanvasStageShell`
        ).toBe(true);
      }
      expect(src).not.toMatch(/(?<![a-z]:)aspect-\[(?:20\/7|26\/9|3\/1|23\/13)\]/);
    }
  });
});

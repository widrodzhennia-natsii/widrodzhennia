import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { DevelopmentalScenario } from '../../../core/contracts/developmental.schema';
import {
  buildFigureEightCurve,
  buildSomaticPlan,
  buildWaveCurve,
  computeCalmAmplitude,
  MIN_EYE_EIGHT_CYCLE_SEC,
  SomaticPauseModal,
} from '../../story-player/SomaticPauseModal';

vi.mock('../../../components/ui/Modal', () => ({
  Modal: ({
    isOpen,
    title,
    children,
  }: {
    isOpen: boolean;
    title: string;
    children: React.ReactNode;
  }) =>
    isOpen
      ? React.createElement('div', { 'data-testid': 'mock-modal', 'data-title': title }, children)
      : null,
}));

describe('Somatic Pause Mechanics: contour alignment, pacing, and child-friendly UX', () => {
  it('places every sampled figure-8 dot strictly onto the SVG curve at uniform arc-length speed', () => {
    const cx = 320;
    const cy = 130;
    const rx = computeCalmAmplitude(265, 0, false, 0.65);
    const ry = computeCalmAmplitude(92, 0, false, 0.65);
    const curve = buildFigureEightCurve(cx, cy, rx, ry, 240);

    // Every sampled progress u in [0, 1) must match the curve's own vertex/segment geometry within < 0.15px
    const stepDistances: number[] = [];
    let prev = curve.sampleAtProgress(0);
    for (let k = 1; k <= 40; k += 1) {
      const u = (k / 40) % 1;
      const pt = curve.sampleAtProgress(u);
      stepDistances.push(Math.hypot(pt.x - prev.x, pt.y - prev.y));
      prev = pt;

      // Nearest distance to polyline points of the SVG path itself
      let minDist = Infinity;
      for (let i = 0; i < curve.points.length - 1; i += 1) {
        const a = curve.points[i];
        const b = curve.points[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len2 = dx * dx + dy * dy;
        const t = len2 > 0 ? Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / len2)) : 0;
        const projX = a.x + t * dx;
        const projY = a.y + t * dy;
        const dist = Math.hypot(pt.x - projX, pt.y - projY);
        if (dist < minDist) minDist = dist;
      }
      expect(minDist).toBeLessThan(0.05);
    }

    // Arc-length parameterization keeps step lengths uniform around the curve
    const minStep = Math.min(...stepDistances);
    const maxStep = Math.max(...stepDistances);
    expect(maxStep / Math.max(0.001, minStep)).toBeLessThan(1.08);
  });

  it('scales figure-8 contour and dot together in calmMode so the dot still sits on the contour', () => {
    const cx = 320;
    const cy = 130;
    const calmRx = computeCalmAmplitude(265, 0, true, 0.65);
    const calmRy = computeCalmAmplitude(92, 0, true, 0.65);
    const curve = buildFigureEightCurve(cx, cy, calmRx, calmRy, 240);

    const quarterPt = curve.sampleAtProgress(0.25);
    expect(quarterPt.x).toBeGreaterThan(cx);
    expect(Math.abs(quarterPt.x - cx)).toBeLessThanOrEqual(calmRx + 0.01);
    expect(Math.abs(quarterPt.y - cy)).toBeLessThanOrEqual(calmRy + 0.01);
    expect(curve.pathD).toContain('M 320.00 130.00');
  });

  it('aligns the rhythm_wave dot strictly onto the sine-wave path at dotX', () => {
    const wave = buildWaveCurve({
      width: 480,
      cy: 60,
      marginX: 20,
      amp: 34,
      phaseRad: 1.1,
      dotX: 240,
      periods: 2,
      samples: 96,
    });
    // At x = 240 (exact midpoint of [20, 460], sample 48/96), pathD contains `240.00 <dotY>`
    expect(wave.pathD).toContain(`240.00 ${wave.dotY.toFixed(2)}`);
  });

  it('never compresses eye_eight cycles below 14s and never squeezes step_cards below YAML step durations', () => {
    const eyePlanShort = buildSomaticPlan({
      activityId: 'eye_eight',
      visualMode: 'eye_eight',
      totalDurationSec: 20,
      yamlPhases: [{ kind: 'inhale', label: 'Плавний рух очей', hint: '', durationSec: 10 }],
      overrides: {},
    });
    expect(eyePlanShort.cycleCount).toBe(1);
    expect(eyePlanShort.cycleDurationSec).toBeGreaterThanOrEqual(MIN_EYE_EIGHT_CYCLE_SEC);

    const eyePlan32 = buildSomaticPlan({
      activityId: 'eye_eight',
      visualMode: 'eye_eight',
      totalDurationSec: 32,
      yamlPhases: [{ kind: 'inhale', label: 'Плавний рух очей', hint: '', durationSec: 16 }],
      overrides: {},
    });
    expect(eyePlan32.cycleCount).toBe(2);
    expect(eyePlan32.cycleDurationSec).toBe(16);

    const stepPlan = buildSomaticPlan({
      activityId: 'muscle_squeeze',
      visualMode: 'step_cards',
      totalDurationSec: 24,
      yamlPhases: [
        { kind: 'inhale', label: 'Крок 1', hint: '', durationSec: 8 },
        { kind: 'exhale', label: 'Крок 2', hint: '', durationSec: 8 },
        { kind: 'rest', label: 'Крок 3', hint: '', durationSec: 8 },
      ],
      overrides: {},
    });
    expect(stepPlan.cycleCount).toBe(1);
    expect(stepPlan.phases[0].durationSec).toBe(8);
  });

  it('renders preparation banner, global pace & pause/fullscreen controls, and distant-gaze eye advice', () => {
    const eyeScenario: DevelopmentalScenario = {
      id: 'test-eye-eight',
      category: 'eye_rest',
      subkind: 'eye_focus',
      activityId: 'eye_eight',
      title: '👀 Вправа для очей «Вісімка»',
      subtitle: 'Розвантаження зору',
      instruction: 'Стежте очима за точкою або поглядом у далечінь.',
      durationSec: 32,
      gradeRange: [1, 12],
      tags: ['очі'],
      visualMode: 'eye_eight',
      breathPhases: [{ kind: 'inhale', label: 'Плавний рух', hint: 'Плавно', durationSec: 16 }],
      reward: { resilienceXp: 12, trait: 'selfRegulation', traitPoints: 12 },
    };

    const html = renderToStaticMarkup(
      React.createElement(SomaticPauseModal, {
        isOpen: true,
        scenario: eyeScenario,
        onComplete: () => undefined,
      })
    );

    expect(html).toContain('Підготовка');
    expect(html).toContain('Почати зараз →');
    expect(html).toContain('Повільно');
    expect(html).toContain('Середньо');
    expect(html).toContain('⏸ Пауза');
    expect(html).toContain('⛶ На весь екран');
    expect(html).toContain('перевести погляд у далечінь');
    expect(html).toContain('viewBox="0 0 640 260"');
  });
});

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TaskIllustrationSchema } from '../../../core/contracts/blocks.schema';
import {
  buildTaskIllustrationExportHtml,
  buildTaskIllustrationSvgString,
  resolveIllustrationParams,
} from '../diagrams/taskIllustrationSvg';
import { TaskIllustrationCard } from '../components/TaskIllustrationCard';

describe('TaskIllustration SVG presets, security, collapsible mode, and export', () => {
  it('validates all supported illustration fields with Zod', () => {
    const parsed = TaskIllustrationSchema.safeParse({
      kind: 'svg_preset',
      preset: 'fraction_circle',
      params: { num: '{{current}}', den: '{{den}}' },
      alt: 'Фрукт, поділений на 8 рівних частин',
      caption: 'Зафарбовано частину',
      placement: 'above_input',
      ambientEffect: 'pulse_highlight',
      collapsible: true,
    });
    expect(parsed.success).toBe(true);
  });

  it('interpolates vars and renders all 4 SVG presets cleanly', () => {
    const resolved = resolveIllustrationParams(
      { num: '{{current}}', den: '{{den}}' },
      { current: 3, den: 8 }
    );
    expect(resolved).toEqual({ num: '3', den: '8' });

    expect(buildTaskIllustrationSvgString('fraction_circle', resolved)).toContain('3 / 8');
    expect(buildTaskIllustrationSvgString('fraction_bar', resolved)).toContain('3 / 8');
    expect(
      buildTaskIllustrationSvgString('balance_scale', { left: '5', right: '3' })
    ).toContain('Ліва чаша важча');
    expect(
      buildTaskIllustrationSvgString('number_jump', { start: '4', jump: '3' })
    ).toContain('+3');
  });

  it('rejects unsafe external URLs for image kind in both component and export', () => {
    const unsafeSpec = {
      kind: 'image' as const,
      src: 'https://example.com/tracker.png',
      alt: 'Unsafe',
    };
    expect(buildTaskIllustrationExportHtml(unsafeSpec)).toBe('');
    expect(
      renderToStaticMarkup(React.createElement(TaskIllustrationCard, { illustration: unsafeSpec }))
    ).toBe('');
  });

  it('renders collapsible toggle button without exposing SVG initially', () => {
    const html = renderToStaticMarkup(
      React.createElement(TaskIllustrationCard, {
        illustration: {
          kind: 'svg_preset',
          preset: 'fraction_bar',
          params: { num: 2, den: 5 },
          collapsible: true,
        },
      })
    );
    expect(html).toContain('Показати схему');
    expect(html).not.toContain('<svg');
  });

  it('exports inline SVG with theme colors for standalone HTML/EPUB/PDF export', () => {
    const exportHtml = buildTaskIllustrationExportHtml(
      {
        kind: 'svg_preset',
        preset: 'fraction_circle',
        params: { num: 5, den: 8 },
        caption: 'Частка цілого',
      },
      { primary: '#111111', accent: '#333333', surface: '#ffffff', border: '#999999', text: '#000000' }
    );
    expect(exportHtml).toContain('<svg');
    expect(exportHtml).toContain('5 / 8');
    expect(exportHtml).toContain('Частка цілого');
    expect(exportHtml).toContain('#333333');
  });
});

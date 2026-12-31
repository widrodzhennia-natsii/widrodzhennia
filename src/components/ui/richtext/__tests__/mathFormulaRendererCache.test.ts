import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  getCachedKatex,
  isKatexReady,
  MathFormulaRenderer,
  preloadKatex,
  renderLatexSync,
} from '../MathFormulaRenderer';

describe('MathFormulaRenderer synchronous KaTeX cache and preload', () => {
  it('starts cold, deduplicates concurrent preloadKatex calls, and renders synchronously once cached', async () => {
    expect(getCachedKatex()).toBeNull();
    expect(isKatexReady()).toBe(false);
    expect(renderLatexSync('\\frac{1}{3}')).toBeNull();

    const p1 = preloadKatex();
    const p2 = preloadKatex();
    expect(p1).toBe(p2);

    const mod = await p1;
    expect(getCachedKatex()).toBe(mod);
    expect(isKatexReady()).toBe(true);

    const html = renderLatexSync('\\frac{1}{3}', false);
    expect(html).not.toBeNull();
    expect(html).toContain('class="katex"');
    expect(html).toContain('<math');

    const blockHtml = renderLatexSync('\\rho = \\frac{m}{V}\\nm = \\rho \\cdot V', true);
    expect(blockHtml).not.toBeNull();
    expect(blockHtml).toContain('katex-display');

    // Enforces trust: false so dangerous \href links are never rendered as anchors
    const untrustedHtml = renderLatexSync('\\href{javascript:alert(1)}{click}', false);
    expect(untrustedHtml).not.toBeNull();
    expect(untrustedHtml).not.toContain('<a ');
    expect(untrustedHtml).not.toMatch(/\bhref\s*=/i);
  });

  it('uses direct DOM rendering without dangerouslySetInnerHTML and stays SSR-safe', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ui/richtext/MathFormulaRenderer.tsx'),
      'utf8'
    );
    const codeWithoutComments = src
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    expect(codeWithoutComments).not.toContain('dangerouslySetInnerHTML');
    expect(codeWithoutComments).toContain('useLayoutEffect');
    expect(codeWithoutComments).toContain('trust: false');

    const ssrHtml = renderToStaticMarkup(
      React.createElement(MathFormulaRenderer, { latex: '\\frac{1}{3}' })
    );
    expect(ssrHtml).toContain('role="math"');
    expect(ssrHtml).toContain('1/3');
    expect(ssrHtml).not.toContain('\\frac');
  });
});

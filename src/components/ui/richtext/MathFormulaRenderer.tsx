import React, { useEffect, useRef } from 'react';
import { latexToReadableUk } from '../../../core/audio/speechTextBuilder';

let katexLoaderPromise: Promise<typeof import('katex')> | null = null;
function loadKatex() {
  if (!katexLoaderPromise) {
    katexLoaderPromise = Promise.all([
      import('katex'),
      import('katex/dist/katex.min.css'),
    ]).then(([katexMod]) => katexMod);
  }
  return katexLoaderPromise;
}

interface MathFormulaRendererProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

/**
 * Offline KaTeX + MathML renderer.
 * Uses DOM ref rendering (`katex.render`) with `trust: false` and `currentColor` inheritance
 * so every fraction, integral, root, and chemical equation adapts cleanly across all 12 WCAG themes.
 * Exposes natural Ukrainian spoken description on `role="math"` so screen readers never read raw `\frac` syntax.
 */
export const MathFormulaRenderer: React.FC<MathFormulaRendererProps> = ({
  latex,
  displayMode = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const cleanLatex = latex.trim();
  const spokenLabel = latexToReadableUk(cleanLatex) || cleanLatex;

  useEffect(() => {
    let cancelled = false;
    const el = containerRef.current;
    if (!el || !cleanLatex) return;

    loadKatex()
      .then((mod) => {
        if (cancelled || !containerRef.current) return;
        try {
          mod.default.render(cleanLatex, containerRef.current, {
            displayMode,
            output: 'htmlAndMathml',
            throwOnError: false,
            strict: false,
            trust: false,
          });
        } catch {
          containerRef.current.textContent = cleanLatex;
        }
      })
      .catch(() => {
        if (!cancelled && containerRef.current) {
          containerRef.current.textContent = cleanLatex;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cleanLatex, displayMode]);

  if (!cleanLatex) return null;

  return (
    <span
      role="math"
      aria-label={spokenLabel}
      className={`${
        displayMode
          ? 'katex-block-wrap text-center'
          : 'katex-inline-wrap inline-block align-middle mx-0.5'
      } ${className}`}
    >
      <span ref={containerRef} aria-hidden="true">
        {cleanLatex}
      </span>
    </span>
  );
};

export function looksLikeLatexFormula(text?: string): boolean {
  if (!text) return false;
  const t = text.trim();
  if (!t) return false;
  return (
    t.includes('$') ||
    /\\(?:frac|sqrt|sum|int|lim|prod|cdot|times|div|pm|leq|geq|neq|approx|alpha|beta|gamma|pi|theta|Delta|vec|overline|underline|text|mathrm|left|right)/.test(
      t
    ) ||
    /[A-Za-z0-9)\]]\s*[\^_]\s*(?:\{[^}]+\}|[A-Za-z0-9]+)/.test(t)
  );
}

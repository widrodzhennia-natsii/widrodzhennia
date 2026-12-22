import React, { useEffect, useRef } from 'react';
import { latexToReadableUk } from '../../../core/audio/speechTextBuilder';
import {
  formatLatexToPlainText,
  prepareLatexForKatex,
} from '../../../core/utils/formatMathAndNewlines';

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
 * Shows clean Unicode math fallback before KaTeX finishes loading (or on error) so raw `\frac` never flashes.
 * Exposes natural Ukrainian spoken description on `role="math"` so screen readers never read raw `\frac` syntax.
 */
export const MathFormulaRenderer: React.FC<MathFormulaRendererProps> = ({
  latex,
  displayMode = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const cleanLatex = prepareLatexForKatex(latex);
  const plainFallback = formatLatexToPlainText(latex) || cleanLatex;
  const spokenLabel = latexToReadableUk(plainFallback) || plainFallback;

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
          containerRef.current.textContent = plainFallback;
        }
      })
      .catch(() => {
        if (!cancelled && containerRef.current) {
          containerRef.current.textContent = plainFallback;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cleanLatex, displayMode, plainFallback]);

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
      <span ref={containerRef} aria-hidden="true" className="whitespace-pre-line">
        {plainFallback}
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
    /\\(?:d?frac|tfrac|sqrt|binom|sum|int|lim|prod|cdot|times|div|pm|mp|leq|le|geq|ge|neq|ne|approx|equiv|propto|alpha|beta|gamma|delta|Delta|rho|mu|sigma|omega|Omega|lambda|pi|theta|phi|varphi|varepsilon|eta|tau|infty|to|rightarrow|xrightarrow|xleftarrow|leftarrow|leftrightarrow|Rightarrow|Leftarrow|Leftrightarrow|rightleftharpoons|in|notin|subset|subseteq|cup|cap|emptyset|angle|triangle|perp|parallel|degree|circ|vec|overline|underline|text|mathrm|mathbf|left|right|begin|end)\b/.test(
      t
    ) ||
    /[A-Za-z\u0400-\u04FF0-9)\]]\s*[\^_]\s*\{[^}]+\}/.test(t) ||
    /[A-Za-z\u0400-\u04FF0-9)\]]\s*\^\s*[A-Za-z0-9-]+/.test(t) ||
    /(?:^|[\s(=+\-−·×÷/*,;])[A-Za-z\u0400-\u04FF)\]]_\d+(?![A-Za-z\u0400-\u04FF_])/.test(t) ||
    (t.includes('=') && /[A-Za-z\u0400-\u04FF)]_[A-Za-z\u0400-\u04FF]{2,}/.test(t))
  );
}

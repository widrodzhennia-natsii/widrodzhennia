import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { latexToReadableUk } from '../../../core/audio/speechTextBuilder';
import {
  formatLatexToPlainText,
  prepareLatexForKatex,
} from '../../../core/utils/formatMathAndNewlines';

type KatexModule = typeof import('katex');

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' && typeof document !== 'undefined'
    ? useLayoutEffect
    : useEffect;

const KATEX_RENDER_OPTIONS = {
  output: 'htmlAndMathml' as const,
  throwOnError: false,
  strict: false,
  trust: false,
};

let cachedKatexModule: KatexModule | null = null;
let isKatexCssReady = false;
let katexLoaderPromise: Promise<KatexModule> | null = null;

/**
 * Synchronously returns the cached KaTeX module once both JS and CSS are ready.
 */
export function getCachedKatex(): KatexModule | null {
  return isKatexCssReady ? cachedKatexModule : null;
}

/**
 * Returns `true` when both the KaTeX module and its stylesheet are loaded in memory.
 */
export function isKatexReady(): boolean {
  return cachedKatexModule !== null && isKatexCssReady;
}

/**
 * Idempotently preloads KaTeX JS and CSS into the module cache.
 * Deduplicates concurrent calls and allows retrying after a transient failure.
 */
export function preloadKatex(): Promise<KatexModule> {
  if (cachedKatexModule && isKatexCssReady) {
    return Promise.resolve(cachedKatexModule);
  }
  if (!katexLoaderPromise) {
    katexLoaderPromise = Promise.all([
      import('katex'),
      import('katex/dist/katex.min.css'),
    ])
      .then(([katexMod]) => {
        cachedKatexModule = katexMod;
        isKatexCssReady = true;
        return katexMod;
      })
      .catch((err) => {
        katexLoaderPromise = null;
        throw err;
      });
  }
  return katexLoaderPromise;
}

/**
 * Synchronously renders LaTeX to an HTML+MathML string if KaTeX is already cached,
 * or returns `null` when cold.
 */
export function renderLatexSync(latex: string, displayMode = false): string | null {
  const mod = getCachedKatex();
  if (!mod) return null;
  const cleanLatex = prepareLatexForKatex(latex);
  if (!cleanLatex) return null;
  try {
    return mod.default.renderToString(cleanLatex, {
      ...KATEX_RENDER_OPTIONS,
      displayMode,
    });
  } catch {
    return null;
  }
}

function renderIntoElement(
  el: HTMLElement,
  mod: KatexModule,
  cleanLatex: string,
  displayMode: boolean,
  plainFallback: string
): void {
  try {
    mod.default.render(cleanLatex, el, {
      ...KATEX_RENDER_OPTIONS,
      displayMode,
    });
  } catch {
    el.textContent = plainFallback;
  }
}

interface MathFormulaRendererProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

/**
 * Offline KaTeX + MathML renderer.
 * Uses synchronous DOM ref rendering (`katex.render`) inside `useLayoutEffect`
 * once cached so switching slides never flashes raw Unicode fallbacks before paint,
 * while avoiding `dangerouslySetInnerHTML`.
 * Keeps `trust: false` and `currentColor` inheritance across all 12 WCAG themes.
 * Exposes natural Ukrainian spoken description on `role="math"` for screen readers.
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

  useIsomorphicLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || !cleanLatex) return;

    const cached = getCachedKatex();
    if (cached) {
      renderIntoElement(el, cached, cleanLatex, displayMode, plainFallback);
      return;
    }

    let cancelled = false;
    preloadKatex()
      .then((mod) => {
        if (cancelled || !containerRef.current) return;
        renderIntoElement(
          containerRef.current,
          mod,
          cleanLatex,
          displayMode,
          plainFallback
        );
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

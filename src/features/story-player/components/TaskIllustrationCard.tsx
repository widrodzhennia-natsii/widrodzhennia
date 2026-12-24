import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { TaskIllustrationSpec } from '../../../core/contracts/campaign.contract';
import type { VarMap } from '../../../core/vars/var-engine';
import { isSafeOfflineAssetUrl } from '../../../core/ingestion/canvasGameSanitizer';
import { Button } from '../../../components/ui/Button';
import {
  buildTaskIllustrationSvgString,
  resolveIllustrationParams,
} from '../diagrams/taskIllustrationSvg';
import { sanitizeSvgMarkup } from '../../../utils/sanitizeExportHtml';

interface TaskIllustrationCardProps {
  illustration?: TaskIllustrationSpec;
  vars?: VarMap;
  className?: string;
}

function isStrictReadingModeActive(): boolean {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  const theme = root.getAttribute('data-theme') || '';
  const highContrast = root.getAttribute('data-high-contrast') === 'true';
  const hasIrlen = Boolean(root.getAttribute('data-irlen-tint'));
  return (
    highContrast ||
    theme.startsWith('mono-') ||
    theme.startsWith('contrast-') ||
    hasIrlen
  );
}

function drawStaticAtmosphericCanvas(
  canvas: HTMLCanvasElement,
  seedText: string
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const styles = getComputedStyle(document.documentElement);
  const bg = styles.getPropertyValue('--surface-alt').trim() || '#f1f5f9';
  const accent = styles.getPropertyValue('--accent').trim() || '#2563eb';
  const border = styles.getPropertyValue('--border').trim() || '#cbd5e1';

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Soft static wash — painted once, 0% CPU at rest
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, border);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const nextRand = () => {
    hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
    return hash / 4294967296;
  };

  ctx.save();
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = accent;
  for (let i = 0; i < 6; i++) {
    const cx = Math.round(nextRand() * w);
    const cy = Math.round(nextRand() * h);
    const r = Math.round(18 + nextRand() * 38);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export const TaskIllustrationCard: React.FC<TaskIllustrationCardProps> = ({
  illustration,
  vars,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(() => !illustration?.collapsible);
  const [isHighlighted, setIsHighlighted] = useState<boolean>(false);
  const [isVisible, setIsVisible] = useState<boolean>(true);
  const [strictReading, setStrictReading] = useState<boolean>(false);
  const [themeKey, setThemeKey] = useState<string>('');
  const containerRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setIsOpen(!illustration?.collapsible);
  }, [illustration?.collapsible, illustration?.preset, illustration?.src]);

  // Watch theme / high-contrast / Irlen mode mutations once for strict reading & canvas repaint
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => {
      const root = document.documentElement;
      setStrictReading(isStrictReadingModeActive());
      setThemeKey(
        `${root.getAttribute('data-theme') || ''}_${root.getAttribute('data-high-contrast') || ''}`
      );
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-high-contrast', 'data-irlen-tint'],
    });
    return () => obs.disconnect();
  }, []);

  // Pause optional ambient pulse when off-screen or tab hidden
  useEffect(() => {
    if (!illustration || illustration.ambientEffect !== 'pulse_highlight' || !isOpen) {
      setIsHighlighted(false);
      return;
    }
    if (typeof window === 'undefined') return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      setIsHighlighted(false);
      return;
    }

    const node = containerRef.current;
    let observer: IntersectionObserver | null = null;
    if (node && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          setIsVisible(entries.some((e) => e.isIntersecting));
        },
        { threshold: 0.1 }
      );
      observer.observe(node);
    }

    const onVisibility = () => {
      setIsVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [illustration, isOpen]);

  useEffect(() => {
    if (
      !illustration ||
      illustration.ambientEffect !== 'pulse_highlight' ||
      !isOpen ||
      !isVisible ||
      strictReading
    ) {
      setIsHighlighted(false);
      return;
    }
    if (typeof window === 'undefined') return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    const timer = window.setInterval(() => {
      setIsHighlighted((v) => !v);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [illustration, isOpen, isVisible, strictReading]);

  // Paint optional static canvas once on mount or theme change (0% CPU at rest)
  useEffect(() => {
    if (!illustration || illustration.kind !== 'canvas_static' || !isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawStaticAtmosphericCanvas(
      canvas,
      `${illustration.preset || 'backdrop'}_${illustration.caption || ''}_${themeKey}`
    );
  }, [illustration, isOpen, themeKey]);

  const resolvedParams = useMemo(
    () => resolveIllustrationParams(illustration?.params, vars),
    [illustration?.params, vars]
  );

  const svgMarkup = useMemo(() => {
    if (!illustration) return '';
    if (illustration.kind === 'image') return '';
    if (illustration.kind === 'canvas_static' && !illustration.preset) return '';
    const preset = illustration.preset || 'fraction_circle';
    return sanitizeSvgMarkup(
      buildTaskIllustrationSvgString(
        preset,
        resolvedParams,
        illustration.alt || illustration.caption || 'Ілюстрація до завдання',
        undefined,
        isHighlighted
      )
    );
  }, [illustration, resolvedParams, isHighlighted]);

  if (!illustration) return null;

  // Hide decorative subtle_bg automatically under strict accessibility/reading modes
  if (illustration.placement === 'subtle_bg' && strictReading) {
    return null;
  }

  // Validate safe offline URL for image kind
  const safeImageSrc =
    illustration.kind === 'image' && illustration.src && isSafeOfflineAssetUrl(illustration.src)
      ? illustration.src
      : null;

  if (illustration.kind === 'image' && !safeImageSrc) {
    return null;
  }

  if (illustration.collapsible && !isOpen) {
    return (
      <div className={`comfort-no-print ${className}`}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsOpen(true)}
          aria-expanded={false}
        >
          🎨 Показати схему
        </Button>
      </div>
    );
  }

  const isSubtleBg = illustration.placement === 'subtle_bg';

  return (
    <figure
      ref={containerRef}
      aria-label={illustration.alt || illustration.caption || 'Ілюстрація до завдання'}
      className={`relative rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden min-w-0 max-w-full ${
        isSubtleBg ? 'pointer-events-none opacity-25 p-2' : 'p-3 space-y-1.5'
      } ${className}`}
    >
      {illustration.collapsible && !isSubtleBg && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            Сховати схему ▴
          </button>
        </div>
      )}

      {illustration.kind === 'canvas_static' && (
        <canvas
          ref={canvasRef}
          width={320}
          height={160}
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}

      <div className="relative z-[1] flex items-center justify-center">
        {illustration.kind === 'image' && safeImageSrc ? (
          <img
            src={safeImageSrc}
            alt={illustration.alt || illustration.caption || 'Ілюстрація до завдання'}
            loading="lazy"
            className="max-h-52 w-full object-contain rounded-[var(--radius-sm)]"
          />
        ) : svgMarkup ? (
          <div
            className="w-full"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : null}
      </div>

      {illustration.caption && !isSubtleBg && (
        <figcaption className="relative z-[1] text-[11px] font-semibold text-[var(--text-muted)] text-center leading-snug">
          {illustration.caption}
        </figcaption>
      )}
    </figure>
  );
};

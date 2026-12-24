import React, { useEffect, useState } from 'react';

export type CalmLoaderMode = 'inline' | 'card' | 'overlay' | 'page';

export interface CalmLoaderProps {
  /** Візуальний режим: компактний рядок, картка секції, сторінка або оверлей модалки. */
  mode?: CalmLoaderMode;
  /** Простий український підпис стану очікування. */
  label?: string;
  /** Затримка появи (мс), щоб миттєві локальні переходи не блимали. */
  delayMs?: number;
  className?: string;
}

const DEFAULT_DELAY_MS = 160;
const DEFAULT_LABEL = 'Відкриваємо модуль…';

const MODE_LABELS: Record<CalmLoaderMode, string> = {
  inline: 'Підчитуємо…',
  card: 'Відкриваємо блок…',
  page: 'Відкриваємо розділ…',
  overlay: DEFAULT_LABEL,
};

/**
 * Делікатний індикатор очікування для лінивого підвантаження модулів і читань зі сховища.
 * - Не блимає на швидких переходах завдяки затримці `delayMs` (типово 160 мс).
 * - Автоматично вимикає рух у `prefers-reduced-motion: reduce` та `body[data-calm-mode='true']`.
 */
export const CalmLoader: React.FC<CalmLoaderProps> = ({
  mode = 'card',
  label,
  delayMs = DEFAULT_DELAY_MS,
  className = '',
}) => {
  const [visible, setVisible] = useState(delayMs <= 0);

  useEffect(() => {
    if (delayMs <= 0) {
      setVisible(true);
      return;
    }
    const timerId = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(timerId);
  }, [delayMs]);

  if (!visible) return null;

  const text = label || MODE_LABELS[mode];

  const dots = (
    <span className="inline-flex items-center gap-1.5" aria-hidden="true">
      <span className="h-2 w-2 rounded-full bg-[var(--accent)] opacity-80 animate-pulse motion-reduce:animate-none" />
      <span className="h-2 w-2 rounded-full bg-[var(--accent)] opacity-55 animate-pulse motion-reduce:animate-none [animation-delay:160ms]" />
      <span className="h-2 w-2 rounded-full bg-[var(--accent)] opacity-35 animate-pulse motion-reduce:animate-none [animation-delay:320ms]" />
    </span>
  );

  if (mode === 'inline') {
    return (
      <span
        role="status"
        aria-live="polite"
        aria-busy="true"
        data-calm-loader="true"
        data-calm-loader-mode="inline"
        className={`inline-flex flex-wrap items-center gap-2 min-w-0 max-w-full py-1 px-2 text-xs font-semibold text-[var(--text-muted)] ${className}`.trim()}
      >
        {dots}
        <span>{text}</span>
      </span>
    );
  }

  if (mode === 'overlay') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        data-calm-loader="true"
        data-calm-loader-mode="overlay"
        className={`modal-overlay modal-overlay--centered flex items-center justify-center p-4 ${className}`.trim()}
      >
        <div className="w-full max-w-xs min-w-0 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] px-5 py-4 shadow-md flex flex-col items-center gap-3 text-center">
          {dots}
          <span className="text-sm font-bold text-[var(--text-muted)]">{text}</span>
        </div>
      </div>
    );
  }

  if (mode === 'page') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        data-calm-loader="true"
        data-calm-loader-mode="page"
        className={`w-full max-w-xl mx-auto min-w-0 px-4 py-10 ${className}`.trim()}
      >
        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            {dots}
            <span className="text-sm font-bold text-[var(--text-muted)]">{text}</span>
          </div>
          <div className="space-y-2.5" aria-hidden="true">
            <div className="h-3.5 w-2/3 rounded bg-[var(--surface-alt)] animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-full rounded bg-[var(--surface-alt)] animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-5/6 rounded bg-[var(--surface-alt)] animate-pulse motion-reduce:animate-none" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-calm-loader="true"
      data-calm-loader-mode="card"
      className={`w-full min-w-0 max-w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-4 space-y-3 ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
        {dots}
        <span className="text-xs font-bold text-[var(--text-muted)]">{text}</span>
      </div>
      <div className="space-y-2" aria-hidden="true">
        <div className="h-2.5 w-1/2 rounded bg-[var(--surface-alt)] animate-pulse motion-reduce:animate-none" />
        <div className="h-2.5 w-4/5 rounded bg-[var(--surface-alt)] animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  );
};

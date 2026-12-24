import React from 'react';
import { Button } from './Button';

/**
 * Retries a failed dynamic ES module import once after a brief local pause
 * (recovers transparently from chunk updates or transient memory pressure).
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  retryDelayMs = 300
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      try {
        return await importer();
      } catch {
        throw firstErr;
      }
    }
  });
}

export type LazyBoundaryMode = 'inline' | 'modal' | 'page';

interface LazyModalErrorBoundaryProps {
  children: React.ReactNode;
  mode?: LazyBoundaryMode;
  fallbackTitle?: string;
  fallbackDescription?: string;
  resetKey?: string | number;
  onDismiss?: () => void;
  onGoHome?: () => void;
}

interface LazyModalErrorBoundaryState {
  hasError: boolean;
  retryKey: number;
}

const DEFAULT_TITLES: Record<LazyBoundaryMode, string> = {
  inline: 'Не вдалося завантажити блок',
  modal: 'Не вдалося відкрити вікно',
  page: 'Не вдалося відкрити розділ',
};

const DEFAULT_DESCRIPTION =
  'Модуль не вдалося відкрити локально — так буває після оновлення застосунку або коли пристрою тимчасово бракує пам’яті. Усі збережені результати залишаються на місці.';

export class LazyModalErrorBoundary extends React.Component<
  LazyModalErrorBoundaryProps,
  LazyModalErrorBoundaryState
> {
  constructor(props: LazyModalErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, retryKey: 0 };
  }

  static getDerivedStateFromError(): Partial<LazyModalErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: LazyModalErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  private handleRetry = () => {
    this.setState((prev) => ({ hasError: false, retryKey: prev.retryKey + 1 }));
  };

  private handleGoHome = () => {
    this.setState((prev) => ({ hasError: false, retryKey: prev.retryKey + 1 }));
    this.props.onGoHome?.();
  };

  render() {
    if (!this.state.hasError) {
      return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
    }

    const mode: LazyBoundaryMode = this.props.mode || 'modal';
    const title = this.props.fallbackTitle || DEFAULT_TITLES[mode];
    const description = this.props.fallbackDescription || DEFAULT_DESCRIPTION;

    const actions = (
      <div className="flex flex-wrap justify-end gap-2 pt-1 min-w-0 max-w-full">
        {this.props.onDismiss && (
          <Button type="button" variant="outline" size="sm" onClick={this.props.onDismiss}>
            Закрити
          </Button>
        )}
        {this.props.onGoHome && (
          <Button type="button" variant="outline" size="sm" onClick={this.handleGoHome}>
            🏠 На головну
          </Button>
        )}
        <Button type="button" variant="primary" size="sm" onClick={this.handleRetry}>
          🔄 Повторити
        </Button>
      </div>
    );

    if (mode === 'inline') {
      return (
        <div
          className="w-full min-w-0 max-w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-4 space-y-2.5"
          role="alert"
          data-lazy-boundary-mode="inline"
        >
          <h3 className="text-sm font-extrabold text-[var(--primary-dark)]">{title}</h3>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">{description}</p>
          {actions}
        </div>
      );
    }

    if (mode === 'page') {
      return (
        <div
          className="w-full max-w-lg mx-auto my-8 px-4 min-w-0"
          role="alert"
          data-lazy-boundary-mode="page"
        >
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-5 shadow-md space-y-3">
            <h3 className="text-base font-extrabold text-[var(--primary-dark)]">{title}</h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">{description}</p>
            {actions}
          </div>
        </div>
      );
    }

    return (
      <div
        className="modal-overlay modal-overlay--centered flex items-center justify-center p-4"
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        data-lazy-boundary-mode="modal"
      >
        <div className="w-full max-w-md min-w-0 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-5 shadow-lg space-y-3">
          <h3 className="text-base font-extrabold text-[var(--primary-dark)]">{title}</h3>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">{description}</p>
          {actions}
        </div>
      </div>
    );
  }
}


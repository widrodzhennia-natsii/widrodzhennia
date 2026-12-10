import React from 'react';
import { Button } from './Button';

/**
 * Retries a failed dynamic ES module import once after a brief delay
 * (recovers transparently from transient Vite dev reloads or network blips).
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      try {
        return await importer();
      } catch {
        throw firstErr;
      }
    }
  });
}

interface LazyModalErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  onDismiss?: () => void;
}

interface LazyModalErrorBoundaryState {
  hasError: boolean;
  retryKey: number;
}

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

  private handleRetry = () => {
    this.setState((prev) => ({ hasError: false, retryKey: prev.retryKey + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="modal-overlay modal-overlay--centered flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-label={this.props.fallbackTitle || 'Помилка завантаження модуля'}
        >
          <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-5 shadow-lg space-y-3">
            <h3 className="text-base font-extrabold text-[var(--primary-dark)]">
              {this.props.fallbackTitle || 'Не вдалося відкрити вікно'}
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Модуль тимчасово оновлювався або втратив зв’язок із сервером. Натисніть «Повторити»,
              щоб завантажити свіжу версію без перезапуску сторінки.
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-1 min-w-0 max-w-full">
              {this.props.onDismiss && (
                <Button type="button" variant="outline" size="sm" onClick={this.props.onDismiss}>
                  Закрити
                </Button>
              )}
              <Button type="button" variant="primary" size="sm" onClick={this.handleRetry}>
                🔄 Повторити
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
  }
}

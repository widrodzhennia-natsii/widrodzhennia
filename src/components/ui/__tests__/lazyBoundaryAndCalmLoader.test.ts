import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { CalmLoader, type CalmLoaderMode } from '../CalmLoader';
import { LazyModalErrorBoundary, lazyWithRetry } from '../LazyBoundary';
import { RouteFallbackBoundary } from '../RouteFallbackBoundary';

function renderBoundaryFallback(
  props: Omit<React.ComponentProps<typeof LazyModalErrorBoundary>, 'children'>
): string {
  const instance = new LazyModalErrorBoundary({
    ...props,
    children: React.createElement('div', null, 'child'),
  });
  instance.state = { hasError: true, retryKey: 0 };
  return renderToStaticMarkup(instance.render() as React.ReactElement);
}

describe('CalmLoader', () => {
  it('hides itself initially when delayMs > 0 to avoid flicker on fast loads', () => {
    const html = renderToStaticMarkup(
      React.createElement(CalmLoader, { mode: 'page', label: 'Відкриваємо урок…' })
    );
    expect(html).toBe('');
  });

  it.each<CalmLoaderMode>(['inline', 'card', 'overlay', 'page'])(
    'renders accessible markup for mode="%s" when delayMs=0',
    (mode) => {
      const html = renderToStaticMarkup(
        React.createElement(CalmLoader, {
          mode,
          delayMs: 0,
          label: 'Підчитуємо матеріали зі сховища…',
        })
      );

      expect(html).toContain('role="status"');
      expect(html).toContain('aria-live="polite"');
      expect(html).toContain('aria-busy="true"');
      expect(html).toContain(`data-calm-loader-mode="${mode}"`);
      expect(html).toContain('Підчитуємо матеріали зі сховища…');
      expect(html).toContain('motion-reduce:animate-none');
      // Не використовує захардкоджених hex/rgb кольорів
      expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);

      if (mode === 'overlay') {
        expect(html).toContain('modal-overlay');
      } else {
        expect(html).not.toContain('modal-overlay');
      }
    }
  );
});

describe('LazyModalErrorBoundary', () => {
  it('renders children normally when there is no error', () => {
    const html = renderToStaticMarkup(
      React.createElement(LazyModalErrorBoundary, {
        mode: 'inline',
        children: React.createElement('span', null, 'Контент працює'),
      })
    );
    expect(html).toContain('Контент працює');
    expect(html).not.toContain('Повторити');
  });

  it('renders inline mode without modal overlay and with offline-friendly text', () => {
    const html = renderBoundaryFallback({
      mode: 'inline',
      fallbackTitle: 'Не вдалося показати віджет',
    });

    expect(html).toContain('role="alert"');
    expect(html).toContain('data-lazy-boundary-mode="inline"');
    expect(html).not.toContain('modal-overlay');
    expect(html).toContain('Не вдалося показати віджет');
    expect(html).toContain('Повторити');
    expect(html.toLowerCase()).not.toContain('сервер');
  });

  it('renders modal mode with alertdialog, dismiss and retry actions', () => {
    const html = renderBoundaryFallback({
      mode: 'modal',
      fallbackTitle: 'Помилка вікна',
      onDismiss: () => {},
    });

    expect(html).toContain('role="alertdialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('modal-overlay');
    expect(html).toContain('data-lazy-boundary-mode="modal"');
    expect(html).toContain('Закрити');
    expect(html).toContain('Повторити');
    expect(html.toLowerCase()).not.toContain('сервер');
  });

  it('renders page mode without modal overlay and includes home recovery action', () => {
    const html = renderBoundaryFallback({
      mode: 'page',
      fallbackTitle: 'Не вдалося відкрити розділ',
      onGoHome: () => {},
    });

    expect(html).toContain('role="alert"');
    expect(html).toContain('data-lazy-boundary-mode="page"');
    expect(html).not.toContain('modal-overlay');
    expect(html).toContain('На головну');
    expect(html).toContain('Повторити');
    expect(html.toLowerCase()).not.toContain('сервер');
  });

  it('resets error state when resetKey changes', () => {
    const prevProps: React.ComponentProps<typeof LazyModalErrorBoundary> = {
      mode: 'page',
      resetKey: 'bookshelf',
      children: React.createElement('div', null, 'ok'),
    };
    const instance = new LazyModalErrorBoundary({
      ...prevProps,
      resetKey: 'doors',
    });
    instance.state = { hasError: true, retryKey: 0 };
    const setStateSpy = vi.spyOn(instance, 'setState').mockImplementation(() => {});

    instance.componentDidUpdate(prevProps);

    expect(setStateSpy).toHaveBeenCalledWith({ hasError: false });
  });
});

describe('RouteFallbackBoundary & lazyWithRetry', () => {
  it('RouteFallbackBoundary wraps children cleanly when healthy', () => {
    const html = renderToStaticMarkup(
      React.createElement(RouteFallbackBoundary, {
        title: 'Не вдалося відкрити розділ',
        children: React.createElement('div', null, 'Головна'),
      })
    );
    expect(html).toContain('Головна');
  });

  it('lazyWithRetry returns a valid React lazy component', () => {
    const LazyComp = lazyWithRetry(
      async () => ({ default: () => React.createElement('div', null, 'loaded') }),
      10
    );
    expect(LazyComp.$$typeof).toBe(Symbol.for('react.lazy'));
  });

  it('keeps React.lazy centralized inside LazyBoundary.tsx', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const matches: string[] = [];

    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
          const text = fs.readFileSync(full, 'utf8');
          if (/\b(React\.)?lazy\s*\(/.test(text)) {
            matches.push(path.relative(srcDir, full).replace(/\\/g, '/'));
          }
        }
      }
    };

    walk(srcDir);
    expect(matches).toEqual(['components/ui/LazyBoundary.tsx']);
  });
});

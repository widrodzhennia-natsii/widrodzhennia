import {createRoot} from 'react-dom/client';
import '@fontsource/noto-sans/cyrillic-400.css';
import '@fontsource/noto-sans/cyrillic-600.css';
import '@fontsource/noto-sans/cyrillic-700.css';
import '@fontsource/noto-sans/cyrillic-ext-400.css';
import '@fontsource/noto-sans/cyrillic-ext-600.css';
import '@fontsource/noto-sans/cyrillic-ext-700.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-600.css';
import '@fontsource/noto-sans/latin-700.css';
import App from './App.tsx';
import { RouteFallbackBoundary } from './components/ui/RouteFallbackBoundary';
import { useSessionStore } from './core/state/useSessionStore';
import './index.css';

const handleRecoverHome = () => {
  try {
    useSessionStore.getState().setActiveView('doors');
  } catch {
    // Безпечне відновлення без падіння самого fallback-екрана.
  }
};

if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    console.warn('[App] Unhandled promise rejection:', event.reason);
  });
  window.addEventListener('error', (event) => {
    if (event.error) {
      console.warn('[App] Runtime error:', event.error);
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <RouteFallbackBoundary
    title="Не вдалося відобразити застосунок"
    onGoHome={handleRecoverHome}
  >
    <App />
  </RouteFallbackBoundary>
);

if (typeof window !== 'undefined') {
  const warmKatex = () => {
    void import('./components/ui/richtext/MathFormulaRenderer')
      .then((m) => m.preloadKatex())
      .catch(() => {});
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(warmKatex, { timeout: 2000 });
  } else {
    window.setTimeout(warmKatex, 1500);
  }
}

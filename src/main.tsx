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

createRoot(document.getElementById('root')!).render(
  <RouteFallbackBoundary
    title="Не вдалося відобразити застосунок"
    onGoHome={handleRecoverHome}
  >
    <App />
  </RouteFallbackBoundary>
);

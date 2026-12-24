import React from 'react';
import { LazyModalErrorBoundary } from './LazyBoundary';

interface RouteFallbackBoundaryProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  resetKey?: string | number;
  onGoHome?: () => void;
}

/**
 * Коренева або маршрутна обгортка відновлення без втрати збереженого прогресу.
 */
export const RouteFallbackBoundary: React.FC<RouteFallbackBoundaryProps> = ({
  children,
  title = 'Не вдалося відкрити сторінку',
  description = 'Під час відображення виникла несподівана помилка. Ваші збережені результати залишаються на пристрої — спробуйте повторити або повернутися на головний екран.',
  resetKey,
  onGoHome,
}) => (
  <LazyModalErrorBoundary
    mode="page"
    fallbackTitle={title}
    fallbackDescription={description}
    resetKey={resetKey}
    onGoHome={onGoHome}
  >
    {children}
  </LazyModalErrorBoundary>
);

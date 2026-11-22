import React from 'react';
import { createPortal } from 'react-dom';
import { useComfortStore } from '../../core/state/useComfortStore';

/**
 * Неблокуючий фільтр м'якого тонування фону для користувачів зі світлочутливістю (синдром Ірлена).
 * Рендериться через портал без CSS-фільтрів на <html> чи <body>, щоб не порушувати position: fixed модалок.
 */
export const IrlenTintOverlay: React.FC = () => {
  const tintPreset = useComfortStore((s) => s.tintPreset);

  if (tintPreset === 'none' || typeof document === 'undefined') return null;

  return createPortal(
    <div className="irlen-tint-overlay" aria-hidden="true" />,
    document.body
  );
};

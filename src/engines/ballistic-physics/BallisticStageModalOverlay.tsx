import React from 'react';
import { BallisticStageModal } from './ballisticSimulation';

interface BallisticStageModalOverlayProps {
  stage: BallisticStageModal;
  onClose: () => void;
}

export const BallisticStageModalOverlay: React.FC<BallisticStageModalOverlayProps> = ({
  stage,
  onClose,
}) => (
  <div className="absolute inset-0 bg-[var(--modal-scrim)] backdrop-blur-xs flex items-center justify-center p-4 z-30 animate-fadeIn">
    <div className="p-4 sm:p-5 bg-[var(--surface)] border-2 border-[var(--hl-border)] rounded-[var(--radius-lg)] text-[var(--text)] text-center space-y-3 max-w-md shadow-2xl max-h-full overflow-y-auto">
      <div className="text-lg sm:text-xl font-black text-[var(--primary-dark)] flex items-center justify-center gap-2">
        {stage.icon && <span>{stage.icon}</span>}
        <span>{stage.title}</span>
      </div>

      <div className="p-3 bg-[var(--bg)] border border-[var(--border)] rounded-[var(--radius-md)] space-y-2 text-xs text-left">
        {stage.subtitle && (
          <p className="font-extrabold text-[var(--primary-dark)]">{stage.subtitle}</p>
        )}
        <p className="font-medium text-[var(--text)] leading-relaxed">{stage.body}</p>
        {stage.callout && <p className="guidance-box">{stage.callout}</p>}
      </div>

      <button type="button" onClick={onClose} className="btn btn-accent btn-block text-xs">
        {stage.buttonLabel || 'Продовжити'}
      </button>
    </div>
  </div>
);

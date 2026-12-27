import React from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { CARE_SLOT_META, type CareBridgePrompt } from './careRhythm.types';

interface CareRhythmBridgeModalProps {
  prompt: CareBridgePrompt;
  onAccept: () => void;
  onSnooze: () => void;
}

export const CareRhythmBridgeModal: React.FC<CareRhythmBridgeModalProps> = ({
  prompt,
  onAccept,
  onSnooze,
}) => {
  const slotMeta = CARE_SLOT_META[prompt.slotKind];

  return (
    <Modal
      isOpen={true}
      onClose={onSnooze}
      title={prompt.headline}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4 text-xs">
        <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--hl-border)] bg-[var(--hl-bg)] text-[var(--hl-text)] space-y-1.5">
          <div className="font-extrabold">
            {slotMeta.icon} {slotMeta.label}
          </div>
          <p className="leading-relaxed font-medium text-[var(--text)]">
            {prompt.message}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={onSnooze}>
            {prompt.snoozeLabel}
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={onAccept}>
            {prompt.primaryLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

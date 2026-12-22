import React, { useState } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { usePWAInstall } from './usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          void install();
        }}
        title="Встановити платформу як офлайн-застосунок"
        aria-label="Встановити як застосунок"
      >
        <span>📲</span>
        <span className="hidden lg:inline header-secondary-label">Офлайн-додаток</span>
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowIOSGuide(true)}
          title="Встановити на iPhone / iPad"
          aria-label="Встановити на iOS"
        >
          <span>📲</span>
          <span className="hidden lg:inline header-secondary-label">На екран iOS</span>
        </Button>

        <Modal
          isOpen={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Встановлення на iPhone / iPad"
          maxWidthClass="max-w-sm"
        >
          <div className="space-y-3 text-xs leading-relaxed text-[var(--text)]">
            <p>
              Щоб користуватися платформою повністю без інтернету:
            </p>
            <ol className="list-decimal pl-5 space-y-1.5 font-semibold">
              <li>Натисніть кнопку <strong>Поділитися (Share)</strong> на панелі Safari.</li>
              <li>Прокрутіть список і оберіть <strong>На початковий екран (Add to Home Screen)</strong>.</li>
            </ol>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setShowIOSGuide(false)}
              className="w-full"
            >
              Зрозуміло
            </Button>
          </div>
        </Modal>
      </>
    );
  }

  return null;
};

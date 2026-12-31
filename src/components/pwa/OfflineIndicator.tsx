import React, { useEffect, useState } from 'react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(70px+env(safe-area-inset-bottom))] left-2 right-2 sm:right-auto sm:left-4 md:bottom-4 z-30 flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-3 py-1.5 text-xs font-extrabold text-[var(--color-warning-text)] shadow-lg"
    >
      <span className="h-2 w-2 rounded-full bg-[var(--color-warning-text)]" aria-hidden="true" />
      <span>Автономний режим — усі уроки й прогрес працюють офлайн</span>
    </div>
  );
};

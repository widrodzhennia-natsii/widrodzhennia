import React, { Suspense } from 'react';
import { LazyModalErrorBoundary } from '../../components/ui/LazyBoundary';
import { CalmLoader, CalmLoaderMode } from '../../components/ui/CalmLoader';

interface ModalErrorSlotProps {
  title: string;
  loadingLabel?: string;
  loaderMode?: CalmLoaderMode;
  onDismiss?: () => void;
  children: React.ReactNode;
}

/**
 * Ізольований слот модального вікна: збій в одній модалці не зачіпає решту
 * вікон, GuidedScheduleHost чи MicroFeedLaunchGate.
 */
export const ModalErrorSlot: React.FC<ModalErrorSlotProps> = ({
  title,
  loadingLabel = 'Відкриваємо вікно…',
  loaderMode = 'overlay',
  onDismiss,
  children,
}) => (
  <LazyModalErrorBoundary mode="modal" fallbackTitle={title} onDismiss={onDismiss}>
    <Suspense fallback={<CalmLoader mode={loaderMode} label={loadingLabel} />}>
      {children}
    </Suspense>
  </LazyModalErrorBoundary>
);

let modalInertCount = 0;

/**
 * Reference-counted helper to keep `#root` inert and hidden from assistive tech
 * (TalkBack, Android Chrome Read Aloud, keyboard tab) while portal modals are open.
 */
export function acquireRootInert(): () => void {
  if (typeof document === 'undefined') return () => {};
  const rootEl = document.getElementById('root') as (HTMLElement & { inert?: boolean }) | null;
  modalInertCount += 1;
  if (rootEl) {
    rootEl.inert = true;
    rootEl.setAttribute('aria-hidden', 'true');
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    modalInertCount = Math.max(0, modalInertCount - 1);
    if (modalInertCount === 0 && rootEl) {
      rootEl.inert = false;
      rootEl.removeAttribute('aria-hidden');
    }
  };
}

/**
 * Глобальний стек відкритих модальних вікон для коректної обробки `Escape`
 * і `Tab` focus-trap у вкладених діалогах.
 */
const modalStack: string[] = [];

export function registerModal(id: string): void {
  const existingIdx = modalStack.indexOf(id);
  if (existingIdx >= 0) {
    modalStack.splice(existingIdx, 1);
  }
  modalStack.push(id);
}

export function unregisterModal(id: string): void {
  const idx = modalStack.indexOf(id);
  if (idx >= 0) {
    modalStack.splice(idx, 1);
  }
}

export function isTopmostModal(id: string): boolean {
  return modalStack.length > 0 && modalStack[modalStack.length - 1] === id;
}

export function getModalStackDepth(): number {
  return modalStack.length;
}

export function hasActiveModal(): boolean {
  return modalStack.length > 0;
}

export function clearModalStackForTests(): void {
  modalStack.length = 0;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const nodes = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return nodes.filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    return !el.hasAttribute('disabled');
  });
}

/**
 * Утримує фокус клавіші `Tab` / `Shift+Tab` у межах активної верхньої модалки.
 */
export function trapTabKey(event: KeyboardEvent, container: HTMLElement | null): void {
  if (event.key !== 'Tab' || !container) return;

  const focusables = getFocusableElements(container);
  if (focusables.length === 0) {
    event.preventDefault();
    container.focus({ preventScroll: true });
    return;
  }

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement as HTMLElement | null;

  if (event.shiftKey) {
    if (!active || active === first || active === container || !container.contains(active)) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    }
    return;
  }

  if (!active || active === last || !container.contains(active)) {
    event.preventDefault();
    first.focus({ preventScroll: true });
  }
}

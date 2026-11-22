import React, { useEffect, useRef } from 'react';
import { Button } from '../ui/Button';
import { useComfortStore } from '../../core/state/useComfortStore';

interface ReadingRulerProps {
  children: React.ReactNode;
}

const TARGET_SELECTOR = '.reading-focus-item';

export const ReadingRuler: React.FC<ReadingRulerProps> = ({ children }) => {
  const readingRuler = useComfortStore((s) => s.readingRuler);
  const setReadingRuler = useComfortStore((s) => s.setReadingRuler);
  const scopeRef = useRef<HTMLDivElement | null>(null);
  const activeElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return;

    const clearActive = () => {
      if (activeElRef.current) {
        activeElRef.current.classList.remove('reading-focus-item--active');
        activeElRef.current = null;
      }
      scope.removeAttribute('data-has-active');
    };

    if (!readingRuler) {
      scope.querySelectorAll('.reading-focus-item--active').forEach((el) => {
        el.classList.remove('reading-focus-item--active');
      });
      scope.removeAttribute('data-has-active');
      activeElRef.current = null;
      return;
    }

    const activateClosest = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return;
      const item = target.closest(TARGET_SELECTOR) as HTMLElement | null;
      if (!item || !scope.contains(item)) return;
      if (activeElRef.current === item) return;

      if (activeElRef.current) {
        activeElRef.current.classList.remove('reading-focus-item--active');
      }
      item.classList.add('reading-focus-item--active');
      activeElRef.current = item;
      scope.setAttribute('data-has-active', 'true');
    };

    const handlePointerOver = (e: MouseEvent) => activateClosest(e.target);
    const handleFocusIn = (e: FocusEvent) => activateClosest(e.target);
    const handleClick = (e: MouseEvent) => activateClosest(e.target);
    const handlePointerLeave = () => {
      const focused = document.activeElement;
      if (focused && scope.contains(focused) && focused.closest(TARGET_SELECTOR)) {
        activateClosest(focused);
        return;
      }
      clearActive();
    };

    scope.addEventListener('mouseover', handlePointerOver);
    scope.addEventListener('focusin', handleFocusIn);
    scope.addEventListener('click', handleClick);
    scope.addEventListener('mouseleave', handlePointerLeave);

    return () => {
      scope.removeEventListener('mouseover', handlePointerOver);
      scope.removeEventListener('focusin', handleFocusIn);
      scope.removeEventListener('click', handleClick);
      scope.removeEventListener('mouseleave', handlePointerLeave);
      clearActive();
    };
  }, [readingRuler]);

  return (
    <div
      ref={scopeRef}
      className={`min-w-0 max-w-full ${readingRuler ? 'reading-ruler-scope--active space-y-3' : ''}`}
    >
      {readingRuler && (
        <div className="reading-ruler-bar surface-subtle px-3 py-2 rounded-[var(--radius-sm)] flex flex-wrap items-center justify-between gap-2 text-xs min-w-0 max-w-full">
          <span className="font-bold text-[var(--primary-dark)] min-w-0 break-words">
            📏 Лінійка фокусу активна · Наведіть, торкніться або перейдіть клавіатурою на абзац
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setReadingRuler(false)}
          >
            ✕ Вимкнути
          </Button>
        </div>
      )}
      {children}
    </div>
  );
};

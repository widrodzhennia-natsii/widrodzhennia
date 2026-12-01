import { useCallback, useState } from 'react';

interface UseRovingTabIndexOptions {
  itemCount: number;
  columns?: number;
  loop?: boolean;
}

export function useRovingTabIndex({
  itemCount,
  columns = 1,
  loop = true,
}: UseRovingTabIndexOptions) {
  const [activeIndex, setActiveIndex] = useState(0);

  const getItemProps = useCallback(
    (index: number) => ({
      tabIndex: index === activeIndex ? 0 : -1,
      'data-roving-index': index,
      onFocus: () => setActiveIndex(index),
      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
        if (itemCount <= 1) return;
        let next = index;

        if (e.key === 'ArrowRight') {
          next = index + 1;
        } else if (e.key === 'ArrowLeft') {
          next = index - 1;
        } else if (e.key === 'ArrowDown') {
          next = index + columns;
        } else if (e.key === 'ArrowUp') {
          next = index - columns;
        } else if (e.key === 'Home') {
          next = 0;
        } else if (e.key === 'End') {
          next = itemCount - 1;
        } else {
          return;
        }

        e.preventDefault();
        if (loop) {
          next = ((next % itemCount) + itemCount) % itemCount;
        } else {
          next = Math.max(0, Math.min(itemCount - 1, next));
        }

        setActiveIndex(next);
        const container = e.currentTarget.parentElement;
        const target = container?.querySelector<HTMLElement>(`[data-roving-index="${next}"]`);
        target?.focus();
      },
    }),
    [activeIndex, columns, itemCount, loop]
  );

  return { activeIndex, setActiveIndex, getItemProps };
}

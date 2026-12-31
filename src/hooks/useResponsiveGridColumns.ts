import { useEffect, useRef, useState } from 'react';

function resolveBreakpointColumns(width: number): number {
  if (width < 640) return 2;
  if (width < 768) return 3;
  if (width < 1024) return 4;
  return 6;
}

export function useResponsiveGridColumns<T extends HTMLElement = HTMLDivElement>() {
  const gridRef = useRef<T | null>(null);
  const [columns, setColumns] = useState<number>(() =>
    typeof window !== 'undefined' ? resolveBreakpointColumns(window.innerWidth) : 4
  );

  useEffect(() => {
    const updateColumns = () => {
      const el = gridRef.current;
      if (el && typeof window !== 'undefined') {
        const template = window.getComputedStyle(el).gridTemplateColumns;
        if (template && template !== 'none') {
          const tracks = template.trim().split(/\s+/).filter(Boolean).length;
          if (tracks > 0) {
            setColumns(tracks);
            return;
          }
        }
      }
      if (typeof window !== 'undefined') {
        setColumns(resolveBreakpointColumns(window.innerWidth));
      }
    };

    updateColumns();

    const el = gridRef.current;
    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateColumns);
      observer.observe(el);
    }

    window.addEventListener('resize', updateColumns);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateColumns);
    };
  }, []);

  return { gridRef, columns };
}

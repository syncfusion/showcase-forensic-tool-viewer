import type { GridComponent } from '@syncfusion/ej2-react-grids';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/**
 * The first tier whose limit an element's width stays under (`[['phone', 560], ['wide', Infinity]]`), so a grid can
 * pick its columns by the space it really has: the sidebar docks and expands. It re-renders when the width crosses a
 * limit, not on every pixel. Null until the element is measured. `tiers` must be a module-level constant.
 */
export function useWidthTier<T extends string>(ref: RefObject<HTMLElement | null>, tiers: readonly (readonly [T, number])[]): T | null {
  const [tier, setTier] = useState<T | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => { const w = el.clientWidth; setTier((tiers.find(([, limit]) => w < limit) ?? tiers[tiers.length - 1])[0]); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, tiers]);
  return tier;
}

/** Redraws a grid's columns when its tier changes: the Grid takes a new column width from React without drawing it. */
export function useColumnRefresh(grid: RefObject<GridComponent | null>, tier: string | null) {
  const drawn = useRef<string | null>(null);
  useEffect(() => {
    if (drawn.current !== null && drawn.current !== tier) grid.current?.refreshColumns();
    drawn.current = tier;
  }, [grid, tier]);
}

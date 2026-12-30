import type { SortComparer } from '@syncfusion/ej2-react-grids';

/**
 * Sorts a column of formatted sizes ("950.0 KB", "1.0 MB") by the byte count behind it; the text alone would put
 * "1.0 MB" before "950.0 KB". The Grid also passes both rows, which its SortComparer type leaves out.
 */
export function byBytes<F extends string>(field: F): SortComparer {
  type Row = Partial<Record<F, number>>;
  return (_x: unknown, _y: unknown, a?: Row, b?: Row) => (a?.[field] ?? 0) - (b?.[field] ?? 0);
}

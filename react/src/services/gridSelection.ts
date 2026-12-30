import type { GridComponent } from '@syncfusion/ej2-react-grids';
import { formatDateTime } from '../utils/format';

/** Conditions listed in full per column; the Excel filter's checkbox list can hold thousands. */
const MAX_LISTED = 5;

const show = (v: unknown) => (v instanceof Date ? formatDateTime(v) : String(v));

/**
 * The rows a grid shows after its own column filters (all pages), and those filters as text for a report header
 * ("; Grid filter: Status equal Deleted"). `all` is the grid's data source, returned as it is without a column filter:
 * `getFilteredRecords()` answers [] in that case.
 */
export function gridSelection<T extends object>(grid: GridComponent | null, all: T[]): { rows: T[]; summary: string } {
  const filters = grid?.filterSettings.columns ?? [];
  if (!grid || filters.length === 0) return { rows: all, summary: '' };

  const byField = new Map<string, string[]>();
  for (const f of filters) {
    const field = f.field ?? '';
    byField.set(field, [...(byField.get(field) ?? []), `${f.operator} ${show(f.value)}`]);
  }
  const text = [...byField].map(([field, conditions]) => {
    const name = grid.getColumnByField(field)?.headerText ?? field;
    return `${name} ${conditions.length > MAX_LISTED ? `(${conditions.length} conditions)` : conditions.join(', ')}`;
  });
  // The data source is a local array, so the Grid answers synchronously.
  return { rows: grid.getFilteredRecords() as T[], summary: `; Grid filter: ${text.join('; ')}` };
}

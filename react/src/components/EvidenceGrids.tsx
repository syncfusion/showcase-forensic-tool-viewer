import {
  ColumnDirective, ColumnsDirective, Filter, GridComponent, Group, Inject, Reorder, Resize, Sort, VirtualScroll,
  type ColumnModel, type RowSelectEventArgs,
} from '@syncfusion/ej2-react-grids';
import {
  ArrowDownLeft, ArrowUpRight, Contact, File, Globe, MessageSquare, Minus, Package, Phone, UserRound, type LucideIcon,
} from 'lucide-react';
import { useImperativeHandle, useRef, type Ref } from 'react';
import type { EvidenceRecord } from '../models/types';
import { byBytes } from '../utils/gridSort';
import { useColumnRefresh, useWidthTier } from '../utils/useWidthTier';
import { US_DATETIME } from './palette';

type ColumnSet = 'overview' | 'correlationSource' | 'related';

/*
 * Column templates. Each is declared once at module level and reads only fields of the record it is given
 * (syncfusion-component-patterns.md, "Templates"), so the Grid keeps a stable reference and never re-renders
 * rows because of it. The column keeps its `field`, so sorting, Excel filtering and grouping still use the
 * raw value. Meaning is never carried by colour alone: every cell shows its text, and icons are decorative.
 */
const TYPE_ICON: Record<string, LucideIcon> = {
  Call: Phone, Message: MessageSquare, BrowserHistory: Globe, File, AppArtifact: Package, Account: UserRound, Contact,
};
const DIRECTION_ICON: Record<string, LucideIcon> = { Incoming: ArrowDownLeft, Outgoing: ArrowUpRight, None: Minus };
const STATUS_TONE: Record<string, string> = { Recovered: 'success', Partial: 'warning', Deleted: 'danger' };

const typeTemplate = (r: EvidenceRecord) => {
  const Icon = TYPE_ICON[r.EvidenceType] ?? File;
  return (
    <span className="fv-cell">
      <Icon size={14} aria-hidden="true" className="fv-cell-icon" />
      <span className="fv-cell-text" title={r.EvidenceType}>{r.EvidenceType}</span>
    </span>
  );
};

const directionTemplate = (r: EvidenceRecord) => {
  const Icon = DIRECTION_ICON[r.Direction] ?? Minus;
  return (
    <span className={`fv-cell fv-direction is-${r.Direction.toLowerCase()}`}>
      <Icon size={14} aria-hidden="true" className="fv-cell-icon" />
      <span className="fv-cell-text">{r.Direction}</span>
    </span>
  );
};

const statusTemplate = (r: EvidenceRecord) => (
  <span className={`fv-badge is-${STATUS_TONE[r.RecoveryStatus] ?? 'neutral'}`}>{r.RecoveryStatus}</span>
);

const COLS: Record<string, ColumnModel> = {
  Timestamp: { field: 'Timestamp', headerText: 'Timestamp', width: 180, type: 'datetime', format: US_DATETIME },
  EvidenceType: { field: 'EvidenceType', headerText: 'Type', width: 104, template: typeTemplate },
  Application: { field: 'Application', headerText: 'Application', width: 128 },
  DeviceName: { field: 'DeviceName', headerText: 'Device', width: 120 },
  Direction: { field: 'Direction', headerText: 'Direction', width: 108, template: directionTemplate },
  Counterparty: { field: 'Counterparty', headerText: 'Counterparty', width: 184 },
  Content: { field: 'Content', headerText: 'Content', width: 260 },
  RecoveryStatus: { field: 'RecoveryStatus', headerText: 'Status', width: 108, template: statusTemplate },
  SizeDisplay: { field: 'SizeDisplay', headerText: 'Size', width: 80, allowFiltering: false, textAlign: 'Right', sortComparer: byBytes('SizeBytes') },
};

/**
 * Column sets sized to fit the content pane at 1280-1440 px without a horizontal scrollbar. The
 * Content column has no width, so it takes the remaining space (WPF star sizing) and its text is
 * clipped with an ellipsis and a tooltip.
 */
const COLUMN_SETS: Record<ColumnSet, [string, Partial<ColumnModel>?][]> = {
  overview: [['Timestamp'], ['EvidenceType'], ['Application'], ['DeviceName'], ['Direction'], ['Counterparty'], ['Content', { width: undefined, minWidth: 110 }], ['RecoveryStatus'], ['SizeDisplay']],
  correlationSource: [['Timestamp'], ['EvidenceType', { width: 140 }], ['Application'], ['DeviceName', { width: 192 }], ['Counterparty', { width: 216 }], ['Content', { width: undefined, minWidth: 110 }]],
  related: [['Timestamp'], ['EvidenceType', { width: 104 }], ['Application'], ['Direction'], ['Counterparty', { width: 190 }], ['Content', { width: undefined, minWidth: 130 }], ['RecoveryStatus', { width: 110 }]],
};

/**
 * Grid width tiers. The timestamp is never cut off in any of them; longer names are, only where the room runs out
 * (the full text is in the cell tooltip and the details panel).
 * - compact: the overview drops its Size column (the least used), so no horizontal scrollbar appears.
 * - narrow (a 1024px window with the docked sidebar): each set keeps only its key columns.
 * - phone: the same key columns at their full width, and the grid scrolls sideways. Without a width of its own the
 *   Content column would get none.
 */
const TIERS = [['phone', 560], ['narrow', 900], ['compact', 1120], ['wide', 1240], ['roomy', Infinity]] as const;
type Tier = (typeof TIERS)[number][0];

const NARROW_HIDDEN: Record<ColumnSet, string[]> = {
  overview: ['SizeDisplay', 'Application', 'Direction'],
  correlationSource: ['Application', 'DeviceName'],
  related: ['Application', 'Direction'],
};
const hiddenIn = (tier: Tier, set: ColumnSet): string[] =>
  tier === 'phone' || tier === 'narrow' ? NARROW_HIDDEN[set] : tier === 'compact' && set === 'overview' ? ['SizeDisplay'] : [];

/** Column widths that differ from the set's own, by tier. */
const NARROW_WIDTHS: Record<string, number> = { EvidenceType: 92, DeviceName: 92, Counterparty: 140, RecoveryStatus: 96 };
const PHONE_WIDTHS: Record<string, number> = { EvidenceType: 140, DeviceName: 192, Counterparty: 216, Content: 260, RecoveryStatus: 108 };
const COMPACT_OVERVIEW: Record<string, number> = { EvidenceType: 98, Application: 122, DeviceName: 96, Counterparty: 148, RecoveryStatus: 104 };
function widthsIn(tier: Tier, set: ColumnSet): Record<string, number> {
  if (tier === 'phone') return PHONE_WIDTHS;
  if (tier === 'narrow') return NARROW_WIDTHS;
  if (set === 'overview') return tier === 'compact' ? COMPACT_OVERVIEW : tier === 'roomy' ? { DeviceName: 192 } : {};
  return set === 'related' && tier !== 'compact' ? { EvidenceType: 140, Counterparty: 216 } : {};
}

/** Shown when a grid has no rows. Module level and field-free, as the component patterns require for templates. */
const EmptyRelated = () => <div className="fv-empty">No linked records to show.</div>;

interface Props {
  /** The Grid itself, for a page that needs its column filters (exports). */
  gridRef?: Ref<GridComponent>;
  id: string;
  records: EvidenceRecord[];
  columns: ColumnSet;
  allowGrouping?: boolean;
  allowFiltering?: boolean;
  /** Replaces the default "No records to display" text with a hint for the master/detail grid. */
  emptyHint?: boolean;
  onSelect?: (rec: EvidenceRecord | null) => void;
}

/** The slice of the Excel filter dialog the page needs: its element and a way to close it. */
interface FilterDialogModel { dlg?: HTMLElement; closeDialog?: () => void }
interface GridActionArgs { requestType?: string; filterModel?: FilterDialogModel }

const POPUP_EDGE = 8;
const MIN_LIST_HEIGHT = 72;

/**
 * Keeps the Excel filter popup usable. The Grid appends it to <body> at the filter icon, so a grid near the bottom of
 * the window pushed its OK / Cancel buttons off screen, and the popup stayed behind when the page pane scrolled.
 * This shrinks the value list and nudges the popup so the whole dialog (footer included) is inside the window, then
 * closes it when anything outside it scrolls or the window resizes, so it never floats away from its grid.
 */
function keepFilterPopupInView(model: FilterDialogModel) {
  const el = model.dlg;
  if (!el) return;
  const dlg: HTMLElement = el;
  const fit = () => {
    const list = dlg.querySelector<HTMLElement>('.e-checkboxlist');
    const room = window.innerHeight - 2 * POPUP_EDGE;
    const excess = dlg.offsetHeight - room;
    if (list && excess > 0) {
      const next = Math.max(MIN_LIST_HEIGHT, list.offsetHeight - excess);
      list.style.height = `${next}px`;
      if (list.parentElement) list.parentElement.style.height = `${next}px`;
    }
    const r = dlg.getBoundingClientRect();
    const dy = r.bottom > window.innerHeight - POPUP_EDGE ? window.innerHeight - POPUP_EDGE - r.bottom : r.top < POPUP_EDGE ? POPUP_EDGE - r.top : 0;
    const dx = r.right > window.innerWidth - POPUP_EDGE ? window.innerWidth - POPUP_EDGE - r.right : r.left < POPUP_EDGE ? POPUP_EDGE - r.left : 0;
    if (dy) dlg.style.top = `${dlg.offsetTop + dy}px`;
    if (dx) dlg.style.left = `${dlg.offsetLeft + dx}px`;
  };
  fit();

  // Ignore scrolls caused by the dialog opening or by its own value list.
  const openedAt = performance.now();
  const stop = () => {
    window.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('resize', onResize);
  };
  const close = () => { stop(); if (dlg.isConnected) model.closeDialog?.(); };
  function onScroll(e: Event) {
    if (!dlg.isConnected) { stop(); return; }
    if (performance.now() - openedAt < 400 || (e.target instanceof Node && dlg.contains(e.target))) return;
    close();
  }
  function onResize() { if (dlg.isConnected) fit(); else stop(); }
  window.addEventListener('scroll', onScroll, true);
  window.addEventListener('resize', onResize);
}

/** Shared SfDataGrid equivalent: sorting, Excel-style filtering, grouping, resizing, reordering, virtual scrolling. */
export function EvidenceGrid({ gridRef, id, records, columns, allowGrouping = false, allowFiltering = false, emptyHint = false, onSelect }: Props) {
  // The host measures the space the grid really has (the sidebar docks and expands), so the column set can follow it.
  const hostRef = useRef<HTMLDivElement>(null);
  const tier = useWidthTier(hostRef, TIERS);
  const grid = useRef<GridComponent>(null);
  useImperativeHandle<GridComponent | null, GridComponent | null>(gridRef, () => grid.current);
  useColumnRefresh(grid, tier);
  // Not drawn before its host is measured, so the first paint already has the right columns.
  if (!tier) return <div className="fv-grid-host" ref={hostRef} />;
  const hidden = hiddenIn(tier, columns);
  const widths = widthsIn(tier, columns);

  return (
    <div className="fv-grid-host" ref={hostRef}>
    <GridComponent
      ref={grid}
      id={id}
      dataSource={records}
      height="100%"
      enableVirtualization
      allowSorting
      allowResizing
      allowReordering={allowGrouping}
      allowGrouping={allowGrouping}
      groupSettings={{ showDropArea: allowGrouping }}
      allowFiltering={allowFiltering}
      filterSettings={{ type: 'Excel' }}
      actionComplete={(e: GridActionArgs) => { if (e.requestType === 'filterAfterOpen' && e.filterModel) keepFilterPopupInView(e.filterModel); }}
      selectionSettings={{ type: 'Single', mode: 'Row' }}
      rowSelected={(e: RowSelectEventArgs) => onSelect?.(e.data as EvidenceRecord)}
      rowDeselected={(e: RowSelectEventArgs) => { if (e.isInteracted) onSelect?.(null); }}
      gridLines="None"
      // Explicit row height for the virtual table. The earlier 24px value left the table offset by half its row
      // buffer on first paint (a blank band above row 1) when the card height followed the window height.
      rowHeight={36}
      emptyRecordTemplate={emptyHint ? EmptyRelated : undefined}
    >
      <ColumnsDirective>
        {COLUMN_SETS[columns]
          .filter(([c]) => !hidden.includes(c))
          .map(([c, over]) => (
            <ColumnDirective key={c} headerTextAlign="Center" clipMode="EllipsisWithTooltip" {...COLS[c]} {...over}
              {...(widths[c] ? { width: widths[c] } : {})} />
          ))}
      </ColumnsDirective>
      <Inject services={[Sort, Filter, Group, Resize, Reorder, VirtualScroll]} />
    </GridComponent>
    </div>
  );
}

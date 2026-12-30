import { generateFileArtifacts, generateRecords } from '../models/sampleDataGenerator';
import {
  type ActivityCell,
  type DetailItem,
  type EvidenceRecord,
  type FileArtifact,
  type GraphModel,
  type NameValuePair,
  type TimeBucket,
} from '../models/types';
import { addDays, formatDate, formatDateTime, formatMonthDay, formatNumber, hourLabel, startOfDay } from '../utils/format';
import { applyMediaFilters, createMediaAnalysisState, type MediaAnalysisState } from './mediaAnalysisViewModel';

export const GRAPH_TAB_INDEX = 1;
const DEFAULT_GRAPH_HINT =
  'Click a contact or device node to focus this page on it. Click it again (or Clear focus) to release.';
const DEFAULT_HEATMAP_HINT =
  'darker cells = more records; select a cell to filter this page to that day and hour (select it again to clear)';
const DEFAULT_CORRELATION = 'Select a record above - related evidence appears here';
const NO_CONTACT_CORRELATION = 'This record names no contact, so no other evidence is linked to it';

export type DrillSource = 'EvidenceType' | 'Application' | 'Counterparty';

const contains = (source: string | undefined, term: string) =>
  !!source && source.toLowerCase().includes(term.toLowerCase());

/** The person behind a counterparty ("Name (phone)"), or null for the placeholders "Web", "Device" and "Account". */
const contactOf = (counterparty: string) => (counterparty.includes('(') ? counterparty.split('(')[0].trim() : null);

const sameTime = (a: Date | null, b: Date | null) => (a?.getTime() ?? null) === (b?.getTime() ?? null);

/**
 * Central view model: owns all evidence records, the composite filter state, every
 * aggregation and view state. React components subscribe via useMainViewModel().
 * All visualizations read from the same filtered set (FR-14 data accuracy).
 */
export class MainViewModel {
  readonly allRecords: EvidenceRecord[];
  private readonly allFiles: FileArtifact[];
  private listeners = new Set<() => void>();
  private version = 0;

  // ---- Filter state (composite AND applied to all visualizations) ----
  selectedEvidenceType = 'All';
  selectedApplication = 'All';
  selectedDevice = 'All';
  freeTextSearch = '';
  timelineStart: Date | null = null;
  timelineEnd: Date | null = null;
  hourStart: number | null = null;
  hourEndExclusive: number | null = null;
  drillSource: DrillSource | null = null;
  drillValue: string | null = null;

  // ---- Results ----
  filteredRecords: EvidenceRecord[] = [];
  evidenceTypeCounts: NameValuePair[] = [];
  applicationCounts: NameValuePair[] = [];
  topContacts: NameValuePair[] = [];
  timelineCounts: TimeBucket[] = [];
  heatMapData: ActivityCell[] = [];
  readonly navigatorDays: TimeBucket[];

  // ---- Dropdown sources ----
  readonly evidenceTypes: string[];
  readonly applications: string[];
  readonly devices: string[];

  // ---- View state ----
  statusText = '';
  selectedTabIndex = 0;
  selectedRecord: EvidenceRecord | null = null;
  detailItems: DetailItem[] = [];
  correlationSelectedRecord: EvidenceRecord | null = null;
  correlationSummary = DEFAULT_CORRELATION;
  relatedRecords: EvidenceRecord[] = [];
  graphHint = DEFAULT_GRAPH_HINT;
  graphSelectionInfo = ' none';
  graph: GraphModel = { Nodes: [], Edges: [] };
  /** Incremented on every graph rebuild so the view can re-create the diagram. */
  graphVersion = 0;
  heatMapHint = DEFAULT_HEATMAP_HINT;
  /** Bumped by "Reset view" — the graph tab re-creates its diagram when this changes. */
  graphViewResetToken = 0;

  media: MediaAnalysisState;

  constructor(recordCount = 50_000) {
    this.allRecords = generateRecords(recordCount);
    this.allFiles = generateFileArtifacts(300);
    this.media = createMediaAnalysisState(this.allFiles);

    const distinct = (sel: (r: EvidenceRecord) => string) =>
      ['All', ...[...new Set(this.allRecords.map(sel))].sort()];
    this.evidenceTypes = distinct((r) => r.EvidenceType);
    this.applications = distinct((r) => r.Application);
    this.devices = distinct((r) => r.DeviceName);
    this.navigatorDays = this.buildNavigatorDays();

    this.applyFilters(false);
  }

  // ---------------- Store plumbing (replaces INotifyPropertyChanged) ----------------

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getVersion = () => this.version;

  private notify() {
    this.version++;
    this.listeners.forEach((l) => l());
  }

  // ---------------- Header filters (FR-10) ----------------

  setEvidenceType(v: string) { this.selectedEvidenceType = v || 'All'; this.applyFilters(); }
  setApplication(v: string) { this.selectedApplication = v || 'All'; this.applyFilters(); }
  setDevice(v: string) { this.selectedDevice = v || 'All'; this.applyFilters(); }
  setFreeTextSearch(v: string) { this.freeTextSearch = v ?? ''; this.applyFilters(); }

  /**
   * Page change. Filters belong to the page they were set on: they are dropped before the next page mounts, because
   * only Overview shows the shared filters and any other page would be narrowed without saying so.
   */
  setSelectedTabIndex(i: number) {
    if (this.selectedTabIndex === i) return;
    this.graphSelectionInfo = ' none';
    this.heatMapHint = DEFAULT_HEATMAP_HINT;
    if (this.hasActiveFilters) {
      this.resetFilterState();
      this.applyFilters(false);
    }
    this.selectedTabIndex = i;
    if (i === GRAPH_TAB_INDEX) this.rebuildGraphModel(); // fresh data each time it is opened
    this.notify();
  }

  // ---------------- Filtering (FR-09, FR-10, FR-14) ----------------

  applyFilters(notify = true) {
    const search = this.freeTextSearch.trim() ? this.freeTextSearch : '';
    const {
      selectedEvidenceType: type, selectedApplication: app, selectedDevice: device,
      timelineStart: tStart, timelineEnd: tEnd, hourStart, hourEndExclusive, drillSource, drillValue,
    } = this;

    this.filteredRecords = this.allRecords.filter((r) => {
      if (type !== 'All' && r.EvidenceType !== type) return false;
      if (app !== 'All' && r.Application !== app) return false;
      if (device !== 'All' && r.DeviceName !== device) return false;
      if (tStart && r.Timestamp < tStart) return false;
      if (tEnd && r.Timestamp >= tEnd) return false;
      if (hourStart !== null && r.Timestamp.getHours() < hourStart) return false;
      if (hourEndExclusive !== null && r.Timestamp.getHours() >= hourEndExclusive) return false;
      if (search && !(contains(r.Content, search) || contains(r.Counterparty, search) || contains(r.DeviceName, search)))
        return false;
      if (drillValue !== null) {
        if (drillSource === 'EvidenceType' && r.EvidenceType !== drillValue) return false;
        if (drillSource === 'Application' && r.Application !== drillValue) return false;
        if (drillSource === 'Counterparty' && !contains(r.Counterparty, drillValue)) return false;
      }
      return true;
    });

    this.rebuildAggregates();
    this.refreshStatus();
    this.refreshCorrelation();
    this.media = applyMediaFilters(this.allFiles, {
      ...this.media,
      mainDevice: this.selectedDevice,
      timelineStart: this.timelineStart,
      timelineEnd: this.timelineEnd,
    });
    if (this.media.selectedFile && !this.media.filteredFiles.includes(this.media.selectedFile))
      this.media = { ...this.media, selectedFile: null };
    if (this.selectedTabIndex === GRAPH_TAB_INDEX) this.rebuildGraphModel();

    if (notify) this.notify();
  }

  /** Set drill filter from a chart click; re-click same value toggles off. */
  setDrillFilter(source: DrillSource, value: string) {
    if (this.drillSource === source && this.drillValue === value) {
      this.clearDrillFilter();
      return;
    }
    this.drillSource = source;
    this.drillValue = value;
    this.applyFilters();
  }

  clearDrillFilter = () => {
    this.drillSource = null;
    this.drillValue = null;
    this.applyFilters();
  };

  clearAllFilters = () => {
    this.resetFilterState();
    this.applyFilters();
  };

  private resetFilterState() {
    this.selectedEvidenceType = this.selectedApplication = this.selectedDevice = 'All';
    this.freeTextSearch = '';
    this.timelineStart = this.timelineEnd = null;
    this.hourStart = this.hourEndExclusive = null;
    this.drillSource = this.drillValue = null;
  }

  /** True when any shared filter differs from its default (the filter bar's Reset is enabled). */
  get hasActiveFilters() {
    return this.selectedEvidenceType !== 'All' || this.selectedApplication !== 'All' || this.selectedDevice !== 'All' ||
      this.freeTextSearch.trim() !== '' || this.timelineStart !== null || this.hourStart !== null || this.drillValue !== null;
  }

  /** Removes the date (and heatmap hour) filter only. */
  clearTimelineFilter = () => {
    this.timelineStart = this.timelineEnd = null;
    this.hourStart = this.hourEndExclusive = null;
    this.applyFilters();
  };

  // ---------------- Timeline interactions ----------------

  /** Timeline column click: select that day, or clear when it is already selected. */
  toggleTimelineDay(day: Date) {
    if (sameTime(this.timelineStart, day)) {
      this.timelineStart = this.timelineEnd = null;
    } else {
      this.timelineStart = day;
      this.timelineEnd = addDays(day, 1);
    }
    this.applyFilters();
  }

  /** Range-navigator selection. Returns false (no-op) when the range is unchanged. */
  setTimelineRange(startDay: Date | null, endDay: Date | null): boolean {
    if (!startDay) return false;
    const end = endDay ? addDays(endDay, 1) : null;
    if (sameTime(this.timelineStart, startDay) && sameTime(this.timelineEnd, end)) return false;
    this.timelineStart = startDay;
    this.timelineEnd = end;
    this.applyFilters();
    return true;
  }

  /** Full-range static day list used as the navigator's source (never the live counts). */
  private buildNavigatorDays(): TimeBucket[] {
    if (this.allRecords.length === 0) return [];
    let min = Infinity;
    let max = -Infinity;
    for (const r of this.allRecords) {
      const t = r.Timestamp.getTime();
      if (t < min) min = t;
      if (t > max) max = t;
    }
    const days: TimeBucket[] = [];
    const counts = new Map<number, number>();
    for (const r of this.allRecords) {
      const k = startOfDay(r.Timestamp).getTime();
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    for (let d = startOfDay(new Date(min)); d.getTime() <= max; d = addDays(d, 1))
      days.push({ Time: d, Count: counts.get(d.getTime()) ?? 0 });
    return days;
  }

  // ---------------- Heatmap interactions (FR-07 / FR-09) ----------------

  /** Cross-filter to a heatmap day x hour cell; re-click the same cell clears it. */
  toggleHeatMapCell(cell: ActivityCell | undefined) {
    if (!cell) return;
    const sameCell =
      sameTime(this.timelineStart, cell.RealDay) &&
      sameTime(this.timelineEnd, addDays(cell.RealDay, 1)) &&
      this.hourStart === cell.RealHour;

    if (sameCell) {
      this.hourStart = this.hourEndExclusive = null;
      this.timelineStart = this.timelineEnd = null;
      this.heatMapHint = 'Heatmap drill cleared - showing all filtered records';
      this.applyFilters();
      return;
    }
    this.timelineStart = cell.RealDay;
    this.timelineEnd = addDays(cell.RealDay, 1);
    this.hourStart = cell.RealHour;
    this.hourEndExclusive = cell.RealHour + 1;
    this.heatMapHint = `Selected ${formatMonthDay(cell.RealDay)} ${hourLabel(cell.RealHour)} - showing that day and hour (${cell.Count} records)`;
    this.applyFilters();
  }

  findHeatMapCell = (dayLabel: string, hourLbl: string) =>
    this.heatMapData.find((a) => a.DayLabel === dayLabel && a.HourLabel === hourLbl);

  // ---------------- Graph (FR-05) ----------------

  /** Node tap: focus the app on a device/contact; re-tap releases. */
  onGraphNodeTapped(nodeId: string) {
    const node = this.graph.Nodes.find((n) => n.Id === nodeId);
    if (!node) return;

    if (node.Kind === 'Device') {
      if (this.selectedDevice === node.Name && this.drillValue === null) {
        this.selectedDevice = 'All';
        this.graphSelectionInfo = ' none (released)';
      } else {
        this.selectedDevice = node.Name;
        this.graphSelectionInfo = ' Device: ' + node.Name;
      }
      this.applyFilters();
    } else if (this.drillSource === 'Counterparty' && this.drillValue === node.Name) {
      this.graphSelectionInfo = ' none (released)';
      this.clearDrillFilter();
    } else {
      this.graphSelectionInfo = ` Contact: ${node.Name} (${formatNumber(node.RecordCount)} records)`;
      this.setDrillFilter('Counterparty', node.Name);
    }
  }

  /** Clear focus: release device filter + contact drill and refresh. */
  clearGraphFocus = () => {
    this.selectedDevice = 'All';
    if (this.drillSource === 'Counterparty') this.drillSource = this.drillValue = null;
    this.graphSelectionInfo = ' none';
    this.applyFilters();
  };

  resetGraphView = () => {
    this.graphViewResetToken++;
    this.notify();
  };

  /**
   * ONE device node per device, ONE contact node per contact, and an edge for EVERY
   * (contact, device) pair that co-occurs in the filtered data (label = record count).
   * Nothing is capped: a dropped pair would understate its contact's record count.
   */
  private rebuildGraphModel() {
    this.graphVersion++;
    const pairCounts = new Map<string, { Device: string; Contact: string; Count: number }>();
    for (const r of this.filteredRecords) {
      const c = contactOf(r.Counterparty);
      if (!c) continue;
      const key = r.DeviceName + '|' + c;
      const e = pairCounts.get(key);
      if (e) e.Count++;
      else pairCounts.set(key, { Device: r.DeviceName, Contact: c, Count: 1 });
    }
    const edges = [...pairCounts.values()].sort((a, b) => b.Count - a.Count);
    const contacts = [...new Set(edges.map((e) => e.Contact))].sort();
    const devices = [...new Set(edges.map((e) => e.Device))];

    const model: GraphModel = { Nodes: [], Edges: [] };
    if (contacts.length === 0 || devices.length === 0) {
      this.graphHint = 'No contact-device relationships match the current filters.';
      this.graphSelectionInfo = ' none';
      this.graph = model;
      return;
    }
    this.graphHint = DEFAULT_GRAPH_HINT;

    for (const d of devices) model.Nodes.push({ Id: 'dev:' + d, Kind: 'Device', Name: d, RecordCount: 0 });
    for (const c of contacts)
      model.Nodes.push({
        Id: 'con:' + c,
        Kind: 'Contact',
        Name: c,
        RecordCount: edges.filter((e) => e.Contact === c).reduce((s, e) => s + e.Count, 0),
      });
    for (const e of edges)
      model.Edges.push({ SourceId: 'dev:' + e.Device, TargetId: 'con:' + e.Contact, Contact: e.Contact, Device: e.Device, Count: e.Count });
    this.graph = model;
  }

  // ---------------- Details (FR-12) & Correlation (FR-06) ----------------

  setSelectedRecord(rec: EvidenceRecord | null) {
    if (this.selectedRecord === rec) return;
    this.selectedRecord = rec;
    this.detailItems = rec ? buildDetails(rec) : [];
    this.notify();
  }

  setCorrelationSelectedRecord(rec: EvidenceRecord | null) {
    if (this.correlationSelectedRecord === rec) return;
    this.correlationSelectedRecord = rec;
    this.refreshCorrelation();
    this.notify();
  }

  private refreshCorrelation() {
    const rec = this.correlationSelectedRecord;
    const name = rec ? contactOf(rec.Counterparty) : null;
    if (name) {
      const related = this.filteredRecords.filter((r) => contactOf(r.Counterparty) === name);
      this.correlationSummary = `Related evidence for '${name}' - ${formatNumber(related.length)} linked artifacts (calls, messages, contact records)`;
      this.relatedRecords = related;
    } else {
      // A file, web visit or account names no person: sharing the placeholder does not link it to anything.
      this.correlationSummary = rec ? NO_CONTACT_CORRELATION : DEFAULT_CORRELATION;
      this.relatedRecords = [];
    }
  }

  // ---------------- File & Media Analysis ----------------

  setMediaFilter(key: 'selectedFileType' | 'selectedCategory' | 'selectedRecoveryStatus', value: string) {
    this.media = applyMediaFilters(this.allFiles, { ...this.media, [key]: value || 'All' });
    if (this.media.selectedFile && !this.media.filteredFiles.includes(this.media.selectedFile))
      this.media = { ...this.media, selectedFile: null };
    this.notify();
  }

  clearMediaFilters = () => {
    // Device/timeline stay inherited from the main filter — never cleared here.
    this.media = applyMediaFilters(this.allFiles, {
      ...this.media,
      selectedFileType: 'All',
      selectedCategory: 'All',
      selectedRecoveryStatus: 'All',
    });
    this.notify();
  };

  setSelectedFile(file: FileArtifact | null) {
    if (this.media.selectedFile === file) return;
    this.media = { ...this.media, selectedFile: file };
    this.notify();
  }

  // ---------------- Status ----------------

  private refreshStatus() {
    const drill = this.drillValue !== null ? `  |  focus: ${this.drillValue}` : '';
    const timeline = this.timelineStart ? `  |  date: ${this.timelineText()}` : '';
    this.statusText = `${formatNumber(this.filteredRecords.length)} of ${formatNumber(this.allRecords.length)} records${drill}${timeline}`;
  }

  /**
   * The date filter as people read it: "all", one day, or first to last day, plus the heatmap hour.
   * `timelineEnd` is exclusive (the midnight after the last day), so it must never be printed as it is.
   */
  timelineText() {
    if (!this.timelineStart) return 'all';
    const first = formatDate(this.timelineStart);
    const last = this.timelineEnd ? formatDate(addDays(this.timelineEnd, -1)) : first;
    const days = first === last ? first : `${first} to ${last}`;
    return this.hourStart !== null ? `${days} ${hourLabel(this.hourStart)}` : days;
  }

  filterSummary() {
    return (
      `Type=${this.selectedEvidenceType}; App=${this.selectedApplication}; Device=${this.selectedDevice}; ` +
      `Search='${this.freeTextSearch}'; ` +
      `Timeline=${this.timelineText()}; ` +
      `ChartDrill=${this.drillValue ?? 'none'}`
    );
  }

  // ---------------- Aggregation ----------------

  private rebuildAggregates() {
    const recs = this.filteredRecords;
    const group = (items: EvidenceRecord[], key: (r: EvidenceRecord) => string) => {
      const m = new Map<string, number>();
      for (const r of items) {
        const k = key(r);
        m.set(k, (m.get(k) ?? 0) + 1);
      }
      return [...m].map(([Name, Value]) => ({ Name, Value })).sort((a, b) => b.Value - a.Value);
    };

    this.evidenceTypeCounts = group(recs, (r) => r.EvidenceType);
    this.applicationCounts = group(recs, (r) => r.Application);
    this.topContacts = group(
      recs.filter((r) => r.EvidenceType === 'Call' || r.EvidenceType === 'Message'),
      (r) => r.Counterparty,
    ).slice(0, 10);

    const byDay = new Map<number, number>();
    const byDayHour = new Map<number, number>();
    for (const r of recs) {
      const day = startOfDay(r.Timestamp).getTime();
      byDay.set(day, (byDay.get(day) ?? 0) + 1);
      const dh = day + r.Timestamp.getHours() * 3_600_000;
      byDayHour.set(dh, (byDayHour.get(dh) ?? 0) + 1);
    }
    this.timelineCounts = [...byDay]
      .sort(([a], [b]) => a - b)
      .map(([t, Count]) => ({ Time: new Date(t), Count }));

    // Flat cell triplets for the heatmap: one item per (day, hour) cell.
    this.heatMapData = [...byDayHour]
      .sort(([a], [b]) => a - b)
      .map(([t, count]) => {
        const d = new Date(t);
        const day = startOfDay(d);
        return {
          DayLabel: formatMonthDay(day),
          HourLabel: hourLabel(d.getHours()),
          Count: count,
          RealDay: day,
          RealHour: d.getHours(),
        };
      });
  }
}

function buildDetails(rec: EvidenceRecord): DetailItem[] {
  const items: DetailItem[] = [];
  const header = (t: string) => items.push({ Text: t, IsHeader: true });
  const row = (label: string, value: string) => items.push({ Text: `${label}:  ${value}`, IsHeader: false });

  header('Source Record');
  row('Case ID', rec.CaseId);
  row('Record ID', rec.RecordId);
  row('Device', rec.DeviceName);
  row('Application', rec.Application);
  row('Type', rec.EvidenceType);
  row('Direction', rec.Direction);
  row('Counterparty', rec.Counterparty);
  row('Timestamp (UTC)', formatDateTime(rec.Timestamp));
  row('Recovery Status', rec.RecoveryStatus);
  row('Source Info', rec.SourceInfo);
  header('Integrity Hashes');
  row('MD5', rec.HashMD5);
  row('SHA-256', rec.HashSHA256);
  return items;
}

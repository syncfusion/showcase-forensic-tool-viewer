import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import {
  AccumulationChartComponent, AccumulationDataLabel, AccumulationLegend, AccumulationSeriesCollectionDirective,
  AccumulationSeriesDirective, AccumulationTooltip, AreaSeries, BarSeries, Category, ChartComponent, ColumnSeries, DateTime,
  Inject, Legend, PieSeries, RangeNavigatorComponent, RangeTooltip, RangenavigatorSeriesCollectionDirective,
  RangenavigatorSeriesDirective, SeriesCollectionDirective, SeriesDirective, Tooltip,
  type IAccPointRenderEventArgs, type IChangedEventArgs, type IPointEventArgs, type ILabelRenderEventsArgs,
} from '@syncfusion/ej2-react-charts';
import type { GridComponent } from '@syncfusion/ej2-react-grids';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { EVIDENCE_TYPES, type ChartSnapshot, type NameValuePair, type TimeBucket } from '../models/types';
import { captureChartAsJpeg } from '../services/demoMedia';
import { showError, showInfo } from '../services/dialogService';
import { exportExcel, exportPdf } from '../services/exportService';
import { gridSelection } from '../services/gridSelection';
import { addDays, fileStamp, formatMonthDay, formatNumber, startOfDay } from '../utils/format';
import { useMainViewModel } from '../viewmodels/MainViewModelContext';
import { EvidenceGrid } from './EvidenceGrids';
import { categoryColors, PIE_LEGEND, shareOnSlice, useAppPalette, withTips } from './palette';
import { PieLegend } from './PieLegend';


const FULL_RING_END = 359.99;
const AXIS_LABEL ={ size: '10px' };
const LINE_AXIS = { rangePadding: 'Round' as const, majorGridLines: { width: 1 }, majorTickLines: { width: 0 }, lineStyle: { width: 0 }, labelStyle: AXIS_LABEL };
const CAT_AXIS = { valueType: 'Category' as const, majorGridLines: { width: 0 }, majorTickLines: { width: 0 }, lineStyle: { width: 0 }, labelStyle: AXIS_LABEL, interval: 1 };
const MARGIN = { left: 2, right: 16, top: 4, bottom: 2 };
/** The timeline's top axis label is centred on the plot's edge: extra room above keeps it whole. */
const TIMELINE_MARGIN = { ...MARGIN, top: 12 };
/** The contacts chart has long category labels ("Carlos Mendez (+1-555-0112)"): extra room on the left keeps the first letters. */
const CONTACTS_MARGIN = { left: 14, right: 16, top: 4, bottom: 2 };

export function OverviewTab() {
  const { theme, colors, chartTheme } = useAppPalette();
  const vm = useMainViewModel();
  // Evidence types are categories: each type keeps its series colour (by name) when a drill reorders the slices.
  const typeColor = categoryColors(colors.series, EVIDENCE_TYPES);
  const typeData = withTips(vm.evidenceTypeCounts, 'records', true).map((d, i) => ({ ...d, Fill: typeColor(d.Name, i) }));
  const appData = withTips(vm.applicationCounts, 'records');
  const contactData = withTips(vm.topContacts, 'records');
  const timelineCounts = vm.timelineCounts;
  const timelineData = useMemo(
    () => timelineCounts.map((b) => ({ ...b, Tip: `${formatMonthDay(b.Time)}: ${formatNumber(b.Count)} records` })),
    [timelineCounts],
  );
  // A single slice (Type dropdown or a slice click leaves one type) spans 360°, so its path starts and ends at the
  // same point and Syncfusion draws nothing. Ending a hair short of a full turn keeps the ring visible.
  const singleSlice = typeData.length === 1;
  const typeLegend = typeData.map((d) => ({ Name: d.Name, Value: d.Value, color: d.Fill }));
  const typesRef = useRef<HTMLDivElement>(null);
  const appsRef = useRef<HTMLDivElement>(null);
  const navDays = vm.navigatorDays;
  const navMin = navDays[0]?.Time;
  const navMax = navDays.length ? addDays(navDays[navDays.length - 1].Time, 1) : undefined;

  // Chart clicks are deferred (as in the WPF behaviors) so the chart finishes its own event first.
  const onCategoryClick = (source: 'EvidenceType' | 'Application' | 'Counterparty', data: NameValuePair[]) =>
    (args: IPointEventArgs) => {
      const item = data[args.pointIndex];
      if (item) setTimeout(() => vm.setDrillFilter(source, item.Name));
    };

  const onTimelineClick = (args: IPointEventArgs) => {
    const bucket: TimeBucket | undefined = vm.timelineCounts[args.pointIndex];
    if (bucket) setTimeout(() => vm.toggleTimelineDay(bucket.Time));
  };

  // The navigator also raises `changed` when it renders or its value is set programmatically;
  // only user drags (pointer down inside the navigator) may drive the filter.
  const userDragging = useRef(false);
  const onRangeChanged = (args: IChangedEventArgs) => {
    if (!userDragging.current) return;
    userDragging.current = false;
    const start = startOfDay(new Date(args.start));
    const lastDay = startOfDay(new Date(new Date(args.end).getTime() - 1));
    setTimeout(() => vm.setTimelineRange(start, lastDay));
  };

  const gridRef = useRef<GridComponent>(null);
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null);

  const onExportExcel = async () => {
    if (exporting) return;
    setExporting('excel');
    try {
      const { rows, summary } = gridSelection(gridRef.current, vm.filteredRecords);
      await exportExcel(rows, vm.filterSummary() + summary, `Evidence_Export_${fileStamp()}.xlsx`);
      showInfo('Export Complete', `Exported ${formatNumber(rows.length)} records to your downloads.`);
    } catch (ex) {
      showError('Error', `Export failed: ${(ex as Error).message}`);
    } finally {
      setExporting(null);
    }
  };

  const onExportPdf = async () => {
    if (exporting) return;
    setExporting('pdf');
    try {
      const snaps: ChartSnapshot[] = [];
      for (const [title, ref] of [['Evidence by Type', typesRef], ['Evidence by Application', appsRef]] as const) {
        const shot = await captureChartAsJpeg(ref.current);
        if (shot) snaps.push({ Title: title, ImageDataUrl: shot.dataUrl, Width: shot.width, Height: shot.height });
      }
      exportPdf(vm, snaps, `Evidence_Summary_${fileStamp()}.pdf`);
      showInfo('Export Complete', 'PDF summary exported to your downloads.');
    } catch (ex) {
      showError('Error', `PDF export failed: ${(ex as Error).message}`);
    } finally {
      setExporting(null);
    }
  };

  // The details come as one flat list; each header starts a group, and every group is laid out as its own block.
  const detailGroups = vm.detailItems.reduce<{ title: string; lines: string[] }[]>((groups, d) => {
    if (d.IsHeader) groups.push({ title: d.Text, lines: [] });
    else groups[groups.length - 1]?.lines.push(d.Text);
    return groups;
  }, []);

  const rangeValue = vm.timelineStart && vm.timelineEnd ? [vm.timelineStart, vm.timelineEnd] : navMin && navMax ? [navMin, navMax] : undefined;

  return (
    <div className="fv-overview">
      <div className="fv-chart-row">
        {/* Evidence by Type - doughnut */}
        <section className="e-card fv-panel fv-span-4">
          <div className="fv-card-head">
            <h2>Evidence by Type</h2>
            <span className="fv-hint">click a slice to filter</span>
          </div>
          <div className="fv-chart" ref={typesRef}>
            {/* Names in the legend, shares inside the slices (ink per slice); re-created on a theme change. */}
            <AccumulationChartComponent key={`${theme}-${singleSlice}`} id="chartTypes" height="100%" width="100%" theme={chartTheme} enableAnimation={false}
              margin={{ left: 0, right: 0, top: 0, bottom: 0 }}
              legendSettings={PIE_LEGEND}
              tooltip={{ enable: true, format: '${point.tooltip}' }} textRender={shareOnSlice}
              pointClick={(a: IAccPointRenderEventArgs & IPointEventArgs) => onCategoryClick('EvidenceType', vm.evidenceTypeCounts)(a)}>
              <Inject services={[PieSeries, AccumulationLegend, AccumulationDataLabel, AccumulationTooltip]} />
              <AccumulationSeriesCollectionDirective>
                <AccumulationSeriesDirective dataSource={typeData} xName="Name" yName="Value" tooltipMappingName="Tip" pointColorMapping="Fill" radius="85%" innerRadius="40%"
                  palettes={[...colors.series]} legendShape="Circle" endAngle={singleSlice ? FULL_RING_END : undefined}
                  dataLabel={{ visible: true, position: 'Inside', name: 'Value', enableRotation: false, maxWidth: 40,
                    font: { size: '10px', fontWeight: '600' } }} />
              </AccumulationSeriesCollectionDirective>
            </AccumulationChartComponent>
          </div>
          <PieLegend label="Evidence type counts" items={typeLegend} />
        </section>

        {/* Evidence by Application - bar */}
        <section className="e-card fv-panel fv-span-4">
          <div className="fv-card-head">
            <h2>Evidence by Application</h2>
            <span className="fv-hint">click a bar to filter</span>
          </div>
          <div className="fv-chart" ref={appsRef}>
            <ChartComponent key={theme} id="chartApps" useGroupingSeparator height="100%" width="100%" theme={chartTheme} enableAnimation={false} margin={MARGIN}
              primaryXAxis={CAT_AXIS} primaryYAxis={LINE_AXIS} chartArea={{ border: { width: 0 } }} legendSettings={{ visible: false }}
              tooltip={{ enable: true, format: '${point.tooltip}' }} pointClick={onCategoryClick('Application', vm.applicationCounts)}>
              <Inject services={[BarSeries, Category, Tooltip, Legend]} />
              <SeriesCollectionDirective>
                <SeriesDirective dataSource={appData} xName="Name" yName="Value" tooltipMappingName="Tip" type="Bar" fill={colors.series[0]} name="Records" columnWidth={0.78} />
              </SeriesCollectionDirective>
            </ChartComponent>
          </div>
        </section>

        {/* Top Contacts */}
        <section className="e-card fv-panel fv-span-4">
          <h2>Top Contacts - Calls &amp; Msgs</h2>
          <div className="fv-chart">
            <ChartComponent key={theme} id="chartContacts" useGroupingSeparator height="100%" width="100%" theme={chartTheme} enableAnimation={false} margin={CONTACTS_MARGIN}
              primaryXAxis={{ ...CAT_AXIS, labelStyle: { size: '9.5px' } }} primaryYAxis={LINE_AXIS}
              chartArea={{ border: { width: 0 } }} legendSettings={{ visible: false }} tooltip={{ enable: true, format: '${point.tooltip}' }}
              pointClick={onCategoryClick('Counterparty', vm.topContacts)}>
              <Inject services={[BarSeries, Category, Tooltip, Legend]} />
              <SeriesCollectionDirective>
                <SeriesDirective dataSource={contactData} xName="Name" yName="Value" tooltipMappingName="Tip" type="Bar" fill={colors.series[1]} name="Records" columnWidth={0.9} />
              </SeriesCollectionDirective>
            </ChartComponent>
          </div>
        </section>

        {/* Timeline with drag-range navigator (FR-02 + Phase 3) */}
        <section className="e-card fv-panel fv-card-wide fv-timeline-card">
          <h2>Evidence Timeline</h2>
          {/* Static full-range day list: never the live timeline counts (avoids a feedback loop). */}
          <div className="fv-navigator" onPointerDown={() => { userDragging.current = true; }}>
          <RangeNavigatorComponent key={theme} id="rangeNav" height="64px" width="100%" valueType="DateTime" theme={chartTheme}
            margin={{ top: 4, bottom: 0, left: 8, right: 8 }}
            labelRender={(a: ILabelRenderEventsArgs) => {
              const d = new Date(a.value);
              a.text = `Quarter ${Math.floor(d.getMonth() / 3) + 1}, ${d.getFullYear()}`;
            }}
            dataSource={navDays} xName="Time" yName="Count" value={rangeValue} enableDeferredUpdate allowSnapping
            intervalType="Quarter" labelPosition="Outside" labelStyle={{ size: '11px' }}
            navigatorStyleSettings={{ unselectedRegionColor: colors.navigatorUnselected, selectedRegionColor: 'transparent', thumb: { width: 8, height: 16 } }}
            // Dates show while dragging; the selected range stays visible as the filter bar's Date chip.
            tooltip={{ enable: true, displayMode: 'OnDemand', format: 'MMM d yyyy', textStyle: { size: '10px' } }} changed={onRangeChanged}>
            <Inject services={[DateTime, RangeTooltip, AreaSeries]} />
            <RangenavigatorSeriesCollectionDirective>
              <RangenavigatorSeriesDirective dataSource={navDays} xName="Time" yName="Count" type="Area" fill={colors.navigatorArea} border={{ width: 0 }} />
            </RangenavigatorSeriesCollectionDirective>
          </RangeNavigatorComponent>
          </div>
          <div className="fv-chart">
            <ChartComponent key={theme} id="chartTimeline" useGroupingSeparator height="100%" width="100%" theme={chartTheme} enableAnimation={false} margin={TIMELINE_MARGIN}
              primaryXAxis={{ valueType: 'DateTime', labelFormat: 'MMM d', intervalType: 'Months', interval: 1, edgeLabelPlacement: 'Shift',
                // Month-aligned range so ticks land on the 1st (May 1, Jun 1, ...) as in the original.
                minimum: navMin ? new Date(navMin.getFullYear(), navMin.getMonth(), 1) : undefined, maximum: navMax, rangePadding: 'None',
                majorGridLines: { width: 0 }, majorTickLines: { width: 0 }, labelStyle: AXIS_LABEL }}
              primaryYAxis={{ ...LINE_AXIS, majorGridLines: { width: 0 }, lineStyle: { width: 1 } }}
              chartArea={{ border: { width: 0 } }} legendSettings={{ visible: false }} tooltip={{ enable: true, format: '${point.tooltip}' }}
              pointClick={onTimelineClick}>
              <Inject services={[ColumnSeries, DateTime, Tooltip, Legend]} />
              <SeriesCollectionDirective>
                <SeriesDirective dataSource={timelineData} xName="Time" yName="Count" tooltipMappingName="Tip" type="Column" fill={colors.series[0]} name="Records" columnWidth={0.9} />
              </SeriesCollectionDirective>
            </ChartComponent>
          </div>
          <div className="fv-hint fv-bottom">drag navigator thumbs above to filter by range; click a column for a single day</div>
        </section>

      </div>

      <div className="fv-bottom-row">
        <section className="e-card fv-panel fv-grid-card">
          <div className="fv-card-toolbar">
            <h2>Evidence Records</h2>
            <div className="fv-toolbar-actions">
              <ButtonComponent cssClass="e-outline fv-action" disabled={vm.drillValue === null} onClick={vm.clearDrillFilter}>Clear chart filter</ButtonComponent>
              <ButtonComponent cssClass="e-outline fv-action" disabled={exporting !== null} onClick={onExportExcel}>
                <FileSpreadsheet size={16} aria-hidden="true" />
                {exporting === 'excel' ? 'Exporting…' : 'Export to Excel'}
              </ButtonComponent>
              <ButtonComponent cssClass="e-primary fv-action" disabled={exporting !== null} onClick={onExportPdf}>
                <FileDown size={16} aria-hidden="true" />
                {exporting === 'pdf' ? 'Exporting…' : 'Export PDF Summary'}
              </ButtonComponent>
            </div>
          </div>
          <EvidenceGrid
            gridRef={gridRef}
            id="evidenceGrid"
            records={vm.filteredRecords}
            columns="overview"
            allowGrouping
            allowFiltering
            onSelect={(r) => vm.setSelectedRecord(r)}
          />
        </section>

        <section className="e-card fv-panel fv-details" aria-label="Evidence Details & Traceability">
          <h2 className="fv-panel-header">Evidence Details &amp; Traceability</h2>
          <div className="fv-details-body">
            {vm.detailItems.length === 0 && <p className="fv-muted">Select a record in the grid to see its details.</p>}
            {detailGroups.map((g) => (
              <div className="fv-detail-group" key={g.title}>
                <h3>{g.title}</h3>
                {g.lines.map((line, i) => <p key={i}>{line}</p>)}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

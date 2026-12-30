import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import {
  AccumulationChartComponent, AccumulationDataLabel, AccumulationLegend, AccumulationSeriesCollectionDirective,
  AccumulationSeriesDirective, AccumulationTooltip, BarSeries, Category, ChartComponent, DataLabel, Inject as ChartInject,
  Legend, PieSeries, SeriesCollectionDirective, SeriesDirective, Tooltip,
} from '@syncfusion/ej2-react-charts';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import {
  ColumnDirective, ColumnsDirective, Filter, GridComponent, Inject, Page, Reorder, Resize, Sort,
  type RowSelectEventArgs,
} from '@syncfusion/ej2-react-grids';
import {
  Inject as PdfInject, Magnification, Navigation, PdfViewerComponent, ThumbnailView, Toolbar,
} from '@syncfusion/ej2-react-pdfviewer';
import { FileSpreadsheet, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FileArtifact } from '../models/types';
import { createDemoImage } from '../services/demoMedia';
import { showError, showInfo } from '../services/dialogService';
import { createDemoPdf, exportFileListToExcel } from '../services/exportService';
import { gridSelection } from '../services/gridSelection';
import { fileStamp, formatDateTime, formatNumber } from '../utils/format';
import { byBytes } from '../utils/gridSort';
import { useColumnRefresh, useWidthTier } from '../utils/useWidthTier';
import { selectedFileSummary } from '../viewmodels/mediaAnalysisViewModel';
import { useMainViewModel } from '../viewmodels/MainViewModelContext';
import './filter-bar.css';
import { LoadingState } from './LoadingState';
import { PieLegend } from './PieLegend';
import { PIE_LEGEND as ACC_LEGEND, categoryColors, RECOVERY_TONE, shareOnSlice, US_DATETIME, useAppPalette, withTips } from './palette';
const AXIS_LABEL = { size: '10px' };
/** Module level, so the Grid column keeps one stable comparer. */
const BY_FILE_SIZE = byBytes('FileSizeBytes');
const GRID_TIERS = [['phone', 560], ['narrow', 780], ['wide', Infinity]] as const;

/** Over eight categories: the largest seven plus "Other" (design-system.md, "Colour semantics"). */
function topSevenAndOther<T extends { Name: string; Value: number }>(data: T[]): { Name: string; Value: number }[] {
  if (data.length <= 8) return data;
  const rest = data.slice(7).reduce((sum, d) => sum + d.Value, 0);
  return [...data.slice(0, 7), { Name: 'Other', Value: rest }];
}

type Preview =
  | { kind: 'placeholder' }
  | { kind: 'pdf'; dataUrl: string }
  | { kind: 'image'; dataUrl: string }
  | { kind: 'meta'; file: FileArtifact };

/** The PDF Viewer with a loading overlay until the document is drawn, and a message when it fails. */
function PdfPreview({ dataUrl, fileName }: { dataUrl: string; fileName: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  if (state === 'failed') {
    // The viewer is unmounted on failure: its own error dialog would otherwise cover this message.
    return (
      <div className="fv-preview-error" role="alert">
        <p>{fileName} could not be opened.</p>
        <ButtonComponent cssClass="e-outline fv-action" onClick={() => { setState('loading'); setAttempt((n) => n + 1); }}>
          <RotateCcw size={16} aria-hidden="true" />
          Try again
        </ButtonComponent>
      </div>
    );
  }
  return (
    <div className={`fv-pdf-host${state === 'loading' ? ' is-loading' : ''}`}>
      <PdfViewerComponent
        key={`${dataUrl}-${attempt}`}
        id="filePdfViewer"
        documentPath={dataUrl}
        resourceUrl={`${window.location.origin}${import.meta.env.BASE_URL}ej2-pdfviewer-lib`}
        height="100%"
        toolbarSettings={{ showTooltip: true, toolbarItems: ['PageNavigationTool', 'MagnificationTool'] }}
        documentLoad={() => setState('ready')}
        documentLoadFailed={() => setState('failed')}
      >
        <PdfInject services={[Toolbar, Magnification, Navigation, ThumbnailView]} />
      </PdfViewerComponent>
      {state === 'loading' && <LoadingState variant="overlay" label="Loading document…" />}
    </div>
  );
}

function FilePreview({ file }: { file: FileArtifact | null }) {
  const [preview, setPreview] = useState<Preview>({ kind: 'placeholder' });

  useEffect(() => {
    let cancelled = false;
    if (!file) setPreview({ kind: 'placeholder' });
    else if (file.Category === 'Documents' && file.FileExtension === '.pdf')
      createDemoPdf(file).then((dataUrl) => { if (!cancelled) setPreview({ kind: 'pdf', dataUrl }); });
    else if (file.Category === 'Images') setPreview({ kind: 'image', dataUrl: createDemoImage(file) });
    else setPreview({ kind: 'meta', file });
    return () => { cancelled = true; };
  }, [file]);

  switch (preview.kind) {
    case 'placeholder':
      return <div className="fv-muted fv-center">Select a file to preview</div>;
    case 'pdf':
      return <PdfPreview dataUrl={preview.dataUrl} fileName={file?.FileName ?? 'The document'} />;
    case 'image':
      return <img className="fv-preview-image" src={preview.dataUrl} alt={`Demo preview of ${file?.FileName}`} />;
    case 'meta': {
      const f = preview.file;
      return (
        <pre className="fv-preview-meta">
          {`${f.FileName}\n\nMIME type: ${f.FileType}\nCategory: ${f.CategoryDisplay}\n` +
            `Size: ${f.SizeDisplay} (${formatNumber(f.FileSizeBytes)} bytes)\n` +
            `Recovery status: ${f.RecoveryStatus}\nDevice: ${f.DeviceName}\n` +
            `Source app: ${f.Application}\nCreated (UTC): ${formatDateTime(f.CreatedDate)}\n` +
            `Modified (UTC): ${formatDateTime(f.ModifiedDate)}\n\n` +
            `Original path: ${f.FilePath}\n\nMD5:  ${f.HashMD5}\nSHA-256:\n${f.HashSHA256}`}
        </pre>
      );
    }
  }
}

/** File + Media Analysis tab: own filters + inherited device/timeline filters. */
export function FileMediaTab() {
  const { theme, colors, chartTheme } = useAppPalette();
  const vm = useMainViewModel();
  const m = vm.media;
  const filtersChanged = m.selectedFileType !== 'All' || m.selectedCategory !== 'All' || m.selectedRecoveryStatus !== 'All';

  // File types are categories (chart series); recovery status is judged (status tones), largest first.
  const typeColor = categoryColors([...colors.series.slice(0, 7), colors.pink]);
  const typeData = withTips(topSevenAndOther(m.fileTypeCounts), 'files', true)
    .map((d, i) => ({ ...d, Fill: typeColor(d.Name, i) }));
  const sizeData = withTips(m.fileSizeByType, 'MB', false, 1);
  const recoveryData = withTips([...m.recoveryStatusCounts].sort((a, b) => b.Value - a.Value), 'files', true)
    .map((d) => ({ ...d, Fill: colors[RECOVERY_TONE[d.Name] ?? 'neutral'] }));
  const typeLegend = topSevenAndOther(m.fileTypeCounts)
    .map((d, i) => ({ ...d, color: typeColor(d.Name, i) }));
  const recoveryLegend = recoveryData.map((d) => ({ ...d, color: d.Fill }));

  const gridRef = useRef<GridComponent>(null);
  // Name and device share the width the other columns leave. A narrow card drops the app column to keep both readable;
  // on a phone every column keeps its full width and the grid scrolls sideways.
  const gridHostRef = useRef<HTMLDivElement>(null);
  const width = useWidthTier(gridHostRef, GRID_TIERS);
  const phone = width === 'phone';
  useColumnRefresh(gridRef, width);
  const [exporting, setExporting] = useState(false);
  const onExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const { rows, summary } = gridSelection(gridRef.current, m.filteredFiles);
      const own = `Type=${m.selectedFileType}; Category=${m.selectedCategory}; Status=${m.selectedRecoveryStatus}${summary}`;
      await exportFileListToExcel(rows, own, `File_Artifacts_${fileStamp()}.xlsx`);
      showInfo('Export Complete', `Exported ${formatNumber(rows.length)} file artifacts to your downloads.`);
    } catch (ex) {
      showError('Error', `Export failed: ${(ex as Error).message}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fv-media-tab">
      <section className="e-card filter-bar fv-media-filters" aria-label="File filters">
        <div className="filter-bar__intro">
          <span className="filter-bar__title">File filters</span>
          <small className="filter-bar__note">Applies to this page</small>
        </div>
        <div className="filter-field filter-field--select">
          <label className="filter-field__label" htmlFor="cboFileType">File type</label>
          <DropDownListComponent id="cboFileType" dataSource={m.fileTypes} value={m.selectedFileType}
            change={(e) => vm.setMediaFilter('selectedFileType', e.value as string)} />
        </div>
        <div className="filter-field filter-field--select">
          <label className="filter-field__label" htmlFor="cboCategory">Category</label>
          <DropDownListComponent id="cboCategory" dataSource={m.categories} value={m.selectedCategory}
            change={(e) => vm.setMediaFilter('selectedCategory', e.value as string)} />
        </div>
        <div className="filter-field filter-field--select">
          <label className="filter-field__label" htmlFor="cboStatus">Recovery status</label>
          <DropDownListComponent id="cboStatus" dataSource={m.recoveryStatuses} value={m.selectedRecoveryStatus}
            change={(e) => vm.setMediaFilter('selectedRecoveryStatus', e.value as string)} />
        </div>
        <ButtonComponent cssClass="e-outline filter-reset" disabled={!filtersChanged} onClick={vm.clearMediaFilters}>
          <RotateCcw size={14} aria-hidden="true" />
          Reset
        </ButtonComponent>
      </section>

      <div className="fv-media-top">
        <section className="e-card fv-panel fv-grid-card">
          <div className="fv-card-toolbar">
            <h2>Recovered File Artifacts ({formatNumber(m.filteredFiles.length)})</h2>
            <ButtonComponent cssClass="e-primary fv-action" disabled={exporting} onClick={onExport}>
              <FileSpreadsheet size={16} aria-hidden="true" />
              {exporting ? 'Exporting…' : 'Export File List'}
            </ButtonComponent>
          </div>
          <div className="fv-grid-host" ref={gridHostRef}>
          {width && <GridComponent ref={gridRef} id="fileGrid" dataSource={m.filteredFiles} height="100%" allowPaging pageSettings={{ pageSize: 10, pageSizes: [10, 20, 50] }}
            allowSorting allowFiltering
            allowResizing allowReordering filterSettings={{ type: 'Excel' }}
            selectionSettings={{ type: 'Single', mode: 'Row' }} gridLines="None" rowHeight={36}
            rowSelected={(e: RowSelectEventArgs) => vm.setSelectedFile(e.data as FileArtifact)}
            rowDeselected={(e: RowSelectEventArgs) => { if (e.isInteracted) vm.setSelectedFile(null); }}>
            <ColumnsDirective>
              <ColumnDirective field="FileName" headerText="File Name" width={phone ? 144 : undefined} minWidth={100} textAlign="Center" headerTextAlign="Center" clipMode="EllipsisWithTooltip" />
              <ColumnDirective field="CategoryDisplay" headerText="Category" width={phone ? 124 : 94} headerTextAlign="Center" clipMode="EllipsisWithTooltip" />
              <ColumnDirective field="SizeDisplay" headerText="Size" sortComparer={BY_FILE_SIZE} width={84} headerTextAlign="Center" textAlign="Right" clipMode="EllipsisWithTooltip" />
              <ColumnDirective field="RecoveryStatus" headerText="Status" width={92} headerTextAlign="Center" clipMode="EllipsisWithTooltip" />
              <ColumnDirective field="DeviceName" headerText="Device" width={phone ? 192 : undefined} minWidth={100} headerTextAlign="Center" clipMode="EllipsisWithTooltip" />
              {width !== 'narrow' && <ColumnDirective field="Application" headerText="App" width={104} headerTextAlign="Center" clipMode="EllipsisWithTooltip" />}
              <ColumnDirective field="CreatedDate" headerText="Created (UTC)" width={178} type="datetime" format={US_DATETIME} headerTextAlign="Center" clipMode="EllipsisWithTooltip" />
            </ColumnsDirective>
            <Inject services={[Page, Sort, Filter, Resize, Reorder]} />
          </GridComponent>}
          </div>
        </section>

        <section className="e-card fv-panel fv-preview" aria-label="File Preview">
          <h2 className="fv-panel-header">File Preview</h2>
          <div className="fv-preview-body"><FilePreview file={m.selectedFile} /></div>
          <div className="fv-preview-footer">{selectedFileSummary(m.selectedFile)}</div>
        </section>
      </div>

      <div className="fv-media-charts">
        <section className="e-card fv-panel">
          <h2>Files by Type</h2>
          <div className="fv-chart">
            <AccumulationChartComponent key={theme} id="chartFileTypes" height="100%" width="100%" theme={chartTheme} enableAnimation={false}
              margin={{ left: 0, right: 0, top: 0, bottom: 0 }} legendSettings={ACC_LEGEND} tooltip={{ enable: true, format: '${point.tooltip}' }}
              textRender={shareOnSlice}>
              <ChartInject services={[PieSeries, AccumulationLegend, AccumulationDataLabel, AccumulationTooltip]} />
              <AccumulationSeriesCollectionDirective>
                <AccumulationSeriesDirective dataSource={typeData} xName="Name" yName="Value" tooltipMappingName="Tip" pointColorMapping="Fill" radius="85%" innerRadius="40%"
                  palettes={[...colors.series]} legendShape="Circle"
                  dataLabel={{ visible: true, position: 'Inside', name: 'Value', enableRotation: false, maxWidth: 40, font: { size: '10px', fontWeight: '600' } }} />
              </AccumulationSeriesCollectionDirective>
            </AccumulationChartComponent>
          </div>
          <PieLegend label="File type counts" items={typeLegend} />
        </section>
        <section className="e-card fv-panel">
          <h2>Storage by Category (MB)</h2>
          <div className="fv-chart">
            <ChartComponent key={theme} id="chartStorage" useGroupingSeparator height="100%" width="100%" theme={chartTheme} enableAnimation={false}
              margin={{ left: 2, right: 24, top: 4, bottom: 2 }}
              primaryXAxis={{ valueType: 'Category', interval: 1, majorGridLines: { width: 0 }, majorTickLines: { width: 0 }, lineStyle: { width: 0 }, labelStyle: AXIS_LABEL }}
              primaryYAxis={{ labelFormat: 'n0', majorGridLines: { width: 1 }, majorTickLines: { width: 0 }, lineStyle: { width: 0 }, labelStyle: AXIS_LABEL }}
              chartArea={{ border: { width: 0 } }} legendSettings={{ visible: false }}
              tooltip={{ enable: true, format: '${point.tooltip}' }}>
              <ChartInject services={[BarSeries, Category, DataLabel, Tooltip, Legend]} />
              <SeriesCollectionDirective>
                <SeriesDirective dataSource={sizeData} xName="Name" yName="Value" tooltipMappingName="Tip" type="Bar" name="MB" fill={colors.series[0]} columnWidth={0.7}
                  marker={{ dataLabel: { visible: true, position: 'Outer', format: 'n0', font: { size: '9px' } } }} />
              </SeriesCollectionDirective>
            </ChartComponent>
          </div>
        </section>
        <section className="e-card fv-panel">
          <h2>Recovery Status</h2>
          <div className="fv-chart">
            <AccumulationChartComponent key={theme} id="chartRecovery" height="100%" width="100%" theme={chartTheme} enableAnimation={false}
              margin={{ left: 0, right: 0, top: 0, bottom: 0 }} legendSettings={ACC_LEGEND} tooltip={{ enable: true, format: '${point.tooltip}' }}
              textRender={shareOnSlice}>
              <ChartInject services={[PieSeries, AccumulationLegend, AccumulationDataLabel, AccumulationTooltip]} />
              <AccumulationSeriesCollectionDirective>
                <AccumulationSeriesDirective dataSource={recoveryData} xName="Name" yName="Value" tooltipMappingName="Tip" pointColorMapping="Fill" radius="85%"
                  legendShape="Circle"
                  dataLabel={{ visible: true, position: 'Inside', name: 'Value', enableRotation: false, maxWidth: 40, font: { size: '10px', fontWeight: '600' } }} />
              </AccumulationSeriesCollectionDirective>
            </AccumulationChartComponent>
          </div>
          <PieLegend label="Recovery status counts" items={recoveryLegend} />
        </section>
      </div>
    </div>
  );
}

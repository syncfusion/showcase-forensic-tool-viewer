import {
  Adaptor, HeatMapComponent, Inject, Tooltip, type ICellClickEventArgs,
} from '@syncfusion/ej2-react-heatmap';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useMainViewModel } from '../viewmodels/MainViewModelContext';
import { toBandValue } from '../models/types';
import { useAppPalette } from './palette';

/** Fixed legend bands. A cell shows its record count and takes the colour of its band (`toBandValue`, palette.heat). */
const BANDS = [
  { value: 0, label: 'Below range (<10)' },
  { value: 10, label: 'Low (10-50)' },
  { value: 50, label: 'Light (51-100)' },
  { value: 100, label: 'Moderate (101-200)' },
  { value: 200, label: 'Busy (201-300)' },
  { value: 400, label: 'Heavy (301+)' },
];

/** Cell size used by the original SfHeatMap; the width shrinks (down to MIN_CELL_W) so every hour fits the card. */
const MAX_CELL_W = 96;
const MIN_CELL_W = 38;
const CELL_H = 29;
const ROW_HEADER_W = 92;
const COL_HEADER_H = 30;

/** Day x hour activity matrix (FR-07) from the shared filtered records. */
export function ActivityHeatmapTab() {
  const { theme, colors, chartTheme } = useAppPalette();
  // Empty cells and cell borders take the card surface colour, so they read as gaps in both themes.
  const surface = colors.surface;
  const palette = BANDS.map((b, i) => ({ value: b.value, color: colors.heat[i], label: b.label }));
  const bandColor = (count: number) => colors.heat[BANDS.findIndex((b) => b.value === toBandValue(count))];
  const vm = useMainViewModel();
  const data = vm.heatMapData;

  // The matrix scrolls vertically inside its card; its width follows the card so no hour column is cut off.
  const empty = data.length === 0; // the scroll pane only exists when there are cells
  const scrollRef = useRef<HTMLDivElement>(null);
  const [paneWidth, setPaneWidth] = useState(0);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => setPaneWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [empty]);

  const { days, hours, cells, countByKey } = useMemo(() => {
    const days = [...new Set(data.map((c) => c.DayLabel))];
    // Columns run in clock order ("00:00" to "23:00" sorts as text), whatever hours the first day happens to have.
    const hours = [...new Set(data.map((c) => c.HourLabel))].sort();
    const countByKey = new Map(data.map((c) => [`${c.DayLabel}|${c.HourLabel}`, c.Count]));
    // Cell mapping: rows = days (y), columns = hours (x).
    const cells = data.map((c) => ({ Hour: c.HourLabel, Day: c.DayLabel, Value: c.Count }));
    return { days, hours, cells, countByKey };
  }, [data]);

  const cellW = hours.length && paneWidth
    ? Math.max(MIN_CELL_W, Math.min(MAX_CELL_W, Math.floor((paneWidth - 26 - ROW_HEADER_W - 8) / hours.length)))
    : MAX_CELL_W;

  const onCellClick = (args: ICellClickEventArgs) => {
    const cell = vm.findHeatMapCell(args.yLabel, args.xLabel);
    if (cell) setTimeout(() => vm.toggleHeatMapCell(cell));
  };

  return (
    <div className="fv-heatmap-tab">
      <section className="e-card fv-panel fv-banner">
        <strong>Case activity by day and hour</strong>
        <span className="fv-muted"> - {vm.heatMapHint}</span>
      </section>
      <section className="e-card fv-panel fv-heatmap-card">
        {cells.length === 0 ? (
          <p className="fv-muted fv-center" style={{ flex: 1 }}>No records match the current filters.</p>
        ) : (
          <>
            <div className="fv-heatmap-scroll" ref={scrollRef}>
              <div className="fv-heatmap-corner">Day</div>
              <HeatMapComponent
                key={theme}
                id="activityHeatMap"
                width={`${hours.length * cellW + ROW_HEADER_W}px`}
                height={`${days.length * CELL_H + COL_HEADER_H}px`}
                theme={chartTheme}
                margin={{ left: 8, right: 0, top: 0, bottom: 0 }}
                xAxis={{
                  labels: hours,
                  opposedPosition: true,
                  textStyle: { size: '11px' },
                  border: { width: 0 },
                }}
                yAxis={{
                  labels: days,
                  isInversed: true,
                  textStyle: { size: '11px' },
                  border: { width: 0 },
                  maxLabelLength: ROW_HEADER_W - 14,
                }}
                dataSource={cells}
                dataSourceSettings={{ isJsonData: true, adaptorType: 'Cell', xDataMapping: 'Hour', yDataMapping: 'Day', valueMapping: 'Value' }}
                paletteSettings={{ palette, type: 'Fixed', emptyPointColor: surface }}
                legendSettings={{ visible: false }}
                cellSettings={{ showLabel: true, textStyle: { size: '10.5px' }, border: { width: 1, color: surface } }}
                // The colour is set per cell: the control's own Fixed palette compares against the next band's start and
                // paints a lone cell in the first band's colour.
                cellRender={(args) => {
                  const count = countByKey.get(`${args.yLabel}|${args.xLabel}`);
                  if (count !== undefined) args.cellColor = bandColor(count);
                }}
                tooltipRender={(args) => {
                  const count = countByKey.get(`${args.yLabel}|${args.xLabel}`) ?? 0;
                  args.content = [`${args.yLabel} ${args.xLabel}: ${count} records`];
                }}
                cellClick={onCellClick}
              >
                <Inject services={[Tooltip, Adaptor]} />
              </HeatMapComponent>
            </div>
            <div className="fv-heatmap-legend" aria-label="Legend">
              {palette.map((p) => (
                <span key={p.value}><i style={{ background: p.color }} />{p.label}</span>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

// Colour values for what Syncfusion Charts, HeatMap and Diagram draw in SVG, which takes values, not CSS
// variables. Mirrors tokens.css (factory baseline 1.4.0) and app-theme.css; HTML elements use the CSS tokens
// directly (factory/templates/react/palette/palette.ts, design-system.md "Colour semantics").
//
// Colour that judges uses the status tones (recovery status: Recovered good, Partial watch, Deleted bad);
// colour that only tells categories apart uses `series`, never green, amber or red.
import type { IAccTextRenderEventArgs } from '@syncfusion/ej2-react-charts';
import { useTheme } from '../shell/ThemeProvider';
import type { AppTheme } from '../shell/theme';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface Palette {
  success: string;
  warning: string;
  danger: string;
  info: string;
  neutral: string;
  /** Eight category colours: blue, teal, fuchsia, slate, sky, cyan, purple, indigo. */
  series: [string, string, string, string, string, string, string, string];
  /** Heatmap intensity bands, lightest first (one blue family: intensity, not judgement). */
  heat: [string, string, string, string, string, string];
  /** Card surface: empty heatmap cells, cell borders, the diagram canvas. */
  surface: string;
  graphDevice: string;
  graphContact: string;
  graphNodeText: string;
  graphLink: string;
  navigatorArea: string;
  navigatorUnselected: string;
  /** Ink for a label inside a status-tone slice. */
  onTone: string;
  /** Stands in for series 8 where an HTML legend shows it: indigo there is the theme's default accent. */
  pink: string;
}

const PALETTES: Record<AppTheme, Palette> = {
  light: {
    success: '#027a48', warning: '#b54708', danger: '#b42318', info: '#175cd3', neutral: '#667085',
    series: ['#3b82f6', '#0d9488', '#a21caf', '#334155', '#0369a1', '#0891b2', '#a855f7', '#4f46e5'],
    heat: ['#e0f2fc', '#bcddfc', '#99c9f9', '#6eb8ef', '#48aaf1', '#1f62bb'],
    surface: '#ffffff',
    graphDevice: '#1d4ed8', graphContact: '#a21caf', graphNodeText: '#ffffff', graphLink: '#172033',
    navigatorArea: '#d6e4ff', navigatorUnselected: 'rgba(235,237,240,0.85)',
    onTone: '#ffffff',
    pink: '#e04fb8',
  },
  dark: {
    success: '#86efac', warning: '#fbbf24', danger: '#fca5a5', info: '#93c5fd', neutral: '#94a3b8',
    series: ['#3b82f6', '#2dd4bf', '#e879f9', '#64748b', '#0ea5e9', '#22d3ee', '#a855f7', '#6366f1'],
    heat: ['#e0f2fc', '#bcddfc', '#99c9f9', '#6eb8ef', '#48aaf1', '#1f62bb'],
    surface: '#111827',
    graphDevice: '#1d4ed8', graphContact: '#a21caf', graphNodeText: '#ffffff', graphLink: '#94a3b8',
    navigatorArea: '#1d5f86', navigatorUnselected: 'rgba(2,6,23,0.7)',
    onTone: '#0f172a',
    pink: '#fbcfe8',
  },
};

export const palette = (theme: AppTheme): Palette => PALETTES[theme];

/** The current theme, its palette and the Syncfusion chart theme for the frame (axes, gridlines, legend). */
export function useAppPalette() {
  const { theme } = useTheme();
  return { theme, colors: PALETTES[theme], chartTheme: theme === 'dark' ? ('Tailwind3Dark' as const) : ('Tailwind3' as const) };
}

/**
 * The colour tied to a category, not to its position; "Other" always takes series 4 (slate). With `order`
 * (the category's fixed list), a name keeps its colour when a drill or filter reorders or drops slices. Without it
 * the colours follow the position and skip slate, so no slice shares its colour with "Other".
 */
export const categoryColors = (colors: readonly string[], order?: readonly string[]) => (name: string, i: number) => {
  if (name === 'Other') return colors[3];
  const fixed = order ? order.indexOf(name) : -1;
  if (fixed >= 0) return colors[fixed % 8];
  const n = i % 7;
  return colors[n < 3 ? n : n + 1];
};

/** Recovery status is judged: each status keeps its tone wherever it appears (grid badge, chart slice). */
export const RECOVERY_TONE: Record<string, Tone> = { Recovered: 'success', Partial: 'warning', Deleted: 'danger' };

/** White or black ink, whichever has the higher contrast on `fill` (WCAG relative luminance). */
export function inkOn(fill: string): string {
  const hex = fill.replace('#', '');
  if (hex.length < 6) return '#ffffff';
  const lin = (i: number) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const l = 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? '#ffffff' : '#000000';
}

/**
 * Slice labels: the slice's whole-percent share, in ink that reads 4.5:1 on the slice colour. A slice too thin to
 * hold its label gets it on the card, as a chip in the slice's colour so the ink still reads. The chart decides that
 * after this event, so the chip colour is read when it draws.
 */
export const shareOnSlice = (args: IAccTextRenderEventArgs) => {
  const { point } = args;
  args.text = `${Math.round(point.percentage)}%`;
  args.font = { ...args.font, color: inkOn(point.color) };
  Object.defineProperty(args, 'color', {
    configurable: true, enumerable: true,
    get: () => (point.labelPosition === 'Outside' ? point.color : 'transparent'),
    set: () => {},
  });
};

/**
 * Pie and donut charts name their categories in an HTML legend under the chart (PieLegend): in a third of the
 * page the chart's own legend cut "Message" and "Recovered" to "Mess..." and "Reco...". The shares stay on the slices.
 */
export const PIE_LEGEND = { visible: false };

/**
 * Chart points with a formatted tooltip text (tooltipMappingName="Tip"), so a tooltip never shows raw digits:
 * "Message: 17,635 records · 35.3%" for a share chart, "WhatsApp: 4,120 records" otherwise.
 */
export function withTips<T extends { Name: string; Value: number }>(data: T[], unit: string, share = false, digits = 0) {
  const total = share ? data.reduce((sum, d) => sum + d.Value, 0) : 0;
  return data.map((d) => {
    const value = d.Value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    const pct = share && total ? ` · ${((d.Value / total) * 100).toFixed(1)}%` : '';
    return { ...d, Tip: `${d.Name}: ${value} ${unit}${pct}` };
  });
}

/** Grid and chart date-time display: 6/27/2026 9:15:45 AM (en-US). */
export const US_DATETIME = { type: 'dateTime', format: 'M/d/yyyy h:mm:ss a' } as const;

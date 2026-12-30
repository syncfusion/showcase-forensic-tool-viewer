import { Fingerprint, Grid3x3, LayoutDashboard, Network, FileSearch, GitCompareArrows, type LucideIcon } from 'lucide-react';

export const APP = {
  name: 'Forensic Tool Viewer',
  subtitle: 'CASE-2026-001',
  footer: 'Forensic POC · Syncfusion React',
  logo: Fingerprint,
};

export interface PageDef {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  /** Position of the page in the former tab strip; the view model still tracks it (graph rebuild on open). */
  tabIndex: number;
}

export const PAGES: PageDef[] = [
  { id: 'overview', label: 'Overview & Evidence', path: '/overview', icon: LayoutDashboard, tabIndex: 0 },
  { id: 'relationship-graph', label: 'Relationship Graph', path: '/relationship-graph', icon: Network, tabIndex: 1 },
  { id: 'correlation', label: 'Correlation', path: '/correlation', icon: GitCompareArrows, tabIndex: 2 },
  { id: 'activity-heatmap', label: 'Activity Heatmap', path: '/activity-heatmap', icon: Grid3x3, tabIndex: 3 },
  { id: 'file-media', label: 'File + Media Analysis', path: '/file-media', icon: FileSearch, tabIndex: 4 },
];

export const DEFAULT_PATH = PAGES[0].path;

import { lazy, Suspense, useLayoutEffect, useMemo, useState, type ComponentType, type MouseEvent } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { HeaderBar } from './components/HeaderBar';
import { LoadingState } from './components/LoadingState';
import { APP, DEFAULT_PATH, PAGES } from './routes';
import { AppShell, type NavItem } from './shell/AppShell';
import { ThemeToggle } from './shell/ThemeToggle';
import { MainViewModel } from './viewmodels/mainViewModel';
import { MainViewModelProvider, useMainViewModel } from './viewmodels/MainViewModelContext';
import './App.css';

// Each page is its own chunk, so the first page does not download every Syncfusion control.
const CONTENT: Record<string, ComponentType> = {
  overview: lazy(() => import('./components/OverviewTab').then((m) => ({ default: m.OverviewTab }))),
  'relationship-graph': lazy(() => import('./components/RelationshipGraphTab').then((m) => ({ default: m.RelationshipGraphTab }))),
  correlation: lazy(() => import('./components/CorrelationTab').then((m) => ({ default: m.CorrelationTab }))),
  'activity-heatmap': lazy(() => import('./components/ActivityHeatmapTab').then((m) => ({ default: m.ActivityHeatmapTab }))),
  'file-media': lazy(() => import('./components/FileMediaTab').then((m) => ({ default: m.FileMediaTab }))),
};

/**
 * Renders a page once the view model's tab index matches it. The graph page rebuilds its model when it
 * becomes the selected tab, so the page must not mount (and read the graph) before that has happened.
 */
function PageHost({ id, label, tabIndex }: { id: string; label: string; tabIndex: number }) {
  const vm = useMainViewModel();
  useLayoutEffect(() => { vm.setSelectedTabIndex(tabIndex); }, [vm, tabIndex]);
  if (vm.selectedTabIndex !== tabIndex) return null;
  const Content = CONTENT[id];
  // Keyed by page: without the key a router transition keeps the previous page and shows no indicator.
  return (
    <Suspense key={id} fallback={<LoadingState label={`Loading ${label}…`} />}>
      <Content />
    </Suspense>
  );
}

function Shell() {
  const location = useLocation();
  const navigate = useNavigate();
  const page = PAGES.find((p) => location.pathname === p.path) ?? PAGES[0];
  const onOverview = page.id === 'overview';
  const items: NavItem[] = useMemo(() => PAGES.map((p) => ({ id: p.id, label: p.label, href: `${import.meta.env.BASE_URL.replace(/\/$/, '')}${p.path}`, icon: p.icon })), []);
  const onNavigate = (id: string, event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const target = PAGES.find((p) => p.id === id);
    if (target) navigate(target.path);
  };
  return (
    <AppShell appName={APP.name} appSubtitle={APP.subtitle} logo={<APP.logo size={20} />} items={items}
      currentId={page.id} onNavigate={onNavigate} storageKey="forensic-tool-viewer-nav-collapsed"
      headerStart={<h1 className="app-header-title">{page.label}</h1>}
      headerEnd={<ThemeToggle />}
      footer={<span>{APP.footer}</span>}>
      <div className="fv-app">
        {onOverview && <HeaderBar />}
        <div className="fv-tab-content">
          <Routes>
            {PAGES.map((p) => <Route key={p.id} path={p.path} element={<PageHost id={p.id} label={p.label} tabIndex={p.tabIndex} />} />)}
            <Route path="/" element={<Navigate to={DEFAULT_PATH} replace />} />
            <Route path="*" element={<Navigate to={DEFAULT_PATH} replace />} />
          </Routes>
        </div>
      </div>
    </AppShell>
  );
}

export default function App() {
  const [vm] = useState(() => new MainViewModel(50_000));
  return (
    <MainViewModelProvider vm={vm}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Shell />
      </BrowserRouter>
    </MainViewModelProvider>
  );
}

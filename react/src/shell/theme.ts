// Light and dark Syncfusion Tailwind 3 bundles (factory design-system.md, "Syncfusion theme stylesheets").
// Only the bundle is loaded: the new one is added off-screen, then the old one is removed.
import darkThemeUrl from '@syncfusion/ej2-tailwind3-dark-theme/styles/tailwind3-dark.css?url';
import lightThemeUrl from '@syncfusion/ej2-tailwind3-theme/styles/tailwind3.css?url';

export type AppTheme = 'light' | 'dark';

export const THEME_KEY = 'forensic-tool-viewer-theme';

let active: { href: string; ready: Promise<void> } | null = null;
let sequence = 0;

export function initialTheme(): AppTheme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* storage blocked */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// The link's load event means the file has arrived, not that a frame has been drawn with it.
// Charts and the diagram measure on mount, so wait for the styles to apply and a frame to draw.
function afterAppliedFrame(): Promise<void> {
  void getComputedStyle(document.documentElement).getPropertyValue('--color-sf-fg-primary');
  void document.body?.offsetHeight;
  return new Promise(resolve => {
    const timer = window.setTimeout(resolve, 1000);
    requestAnimationFrame(() => requestAnimationFrame(() => { window.clearTimeout(timer); resolve(); }));
  });
}

export function applySyncfusionTheme(theme: AppTheme): Promise<void> {
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  const href = new URL(theme === 'dark' ? darkThemeUrl : lightThemeUrl, window.location.href).href;
  if (active?.href === href) return active.ready;
  const order = ++sequence;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.syncfusionTheme = String(order);
  const ready = new Promise<void>(resolve => {
    const done = () => {
      document.querySelectorAll<HTMLLinkElement>('link[data-syncfusion-theme]').forEach(other => {
        if (Number(other.dataset.syncfusionTheme) < order) other.remove();
      });
      void afterAppliedFrame().then(resolve);
    };
    link.addEventListener('load', done, { once: true });
    link.addEventListener('error', done, { once: true });
  });
  const previous = [...document.querySelectorAll<HTMLLinkElement>('link[data-syncfusion-theme]')].at(-1);
  if (previous) previous.after(link);
  else document.head.prepend(link);
  active = { href, ready };
  return ready;
}

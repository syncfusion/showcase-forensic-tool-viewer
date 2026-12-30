// Light and dark theme. `ready` turns true once the Syncfusion bundle for the current theme has loaded
// and a frame has been drawn with it; children mount after that so charts measure with the right styles.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { applySyncfusionTheme, initialTheme, THEME_KEY, type AppTheme } from './theme';

interface ThemeState { theme: AppTheme; ready: boolean; toggle: () => void }
const ThemeContext = createContext<ThemeState>({ theme: 'light', ready: false, toggle: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<AppTheme>(initialTheme);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void applySyncfusionTheme(theme).then(() => { if (live) setReady(true); });
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* optional */ }
    return () => { live = false; };
  }, [theme]);
  // The startup frame drawn by index.html stays until the theme has applied, so nothing shows unstyled.
  useEffect(() => { if (ready) document.getElementById('app-boot')?.remove(); }, [ready]);
  const toggle = useCallback(() => setTheme(t => (t === 'dark' ? 'light' : 'dark')), []);
  return (
    <ThemeContext.Provider value={{ theme, ready, toggle }}>
      {ready ? children : null}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);

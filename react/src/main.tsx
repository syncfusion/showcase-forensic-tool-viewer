import { registerLicense } from '@syncfusion/ej2-base'; // transitive; never a package.json dependency
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './tokens.css';
import './app-theme.css';
import App from './App.tsx';
import { ThemeProvider } from './shell/ThemeProvider';

// The key comes from the build environment (.env, see .env.example); it is never committed or logged.
const licenseKey = import.meta.env.VITE_SYNCFUSION_LICENSE_KEY;
if (licenseKey) registerLicense(licenseKey);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
);

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Syncfusion packages in shared chunks: the foundation packages together, each control package alone,
// so a page downloads only the controls it renders (factory starter template).
const FOUNDATION = /@syncfusion\/ej2-(base|data|buttons|popups|inputs|lists|splitbuttons|icons|react-base|svg-base|compression|file-utils|excel-export|pdf-export)\//
function manualChunks(id: string) {
  if (!id.includes('node_modules')) return undefined
  if (FOUNDATION.test(id)) return 'sf-foundation'
  const control = id.match(/@syncfusion\/(ej2-(?:react-)?[a-z]+)\//)
  if (control && !control[1].includes('theme')) return 'sf-' + control[1].replace(/^ej2-(react-)?/, '')
  if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'react'
  return undefined
}

// https://vite.dev/config/
export default defineConfig({
  base: '/forensic-tool-viewer/react/',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 2500,
    rollupOptions: { output: { manualChunks } },
  },
})

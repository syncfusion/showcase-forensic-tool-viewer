# Forensic Tool Viewer

A browser-based digital forensics and e-discovery showcase built with React and Syncfusion. Explore a synthetic case (`CASE-2026-001`) of 50,000 evidence records and 300 file artifacts through synchronized charts, a relationship graph, correlation grids, an activity heatmap, and file/media inspection.

> This is a demonstration app, not a production forensic platform. It generates synthetic sample data in the browser and does not connect to a backend, case database, or live forensic tooling. Do not enter real case or personal information.

## Features

- **Overview & Evidence (`/overview`)**: Filter 50,000 evidence records by device, evidence type, investigator, search text, and date range; inspect timeline and category charts with a date-time range navigator; review virtualized evidence grids; and export filtered results to Excel or PDF.
- **Relationship Graph (`/relationship-graph`)**: Explore entity and communication links in an interactive hierarchical diagram with zoom/pan and click-to-filter node selection.
- **Correlation (`/correlation`)**: Inspect correlated evidence records in a dedicated virtualized grid synchronized with active filters.
- **Activity Heatmap (`/activity-heatmap`)**: Spot temporal activity spikes across days and hours and click heatmap cells to filter matching records.
- **File + Media Analysis (`/file-media`)**: Filter 300 recovered file artifacts by file type, category, and recovery status; view distribution charts; preview images and PDFs with the standalone PDF Viewer; and export the file list to Excel.
- Light and dark themes with responsive sidebar navigation.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite |
| Navigation | React Router |
| UI and data visualization | Syncfusion EJ2 React components (DataGrid, Charts, RangeNavigator, Diagram, HeatMap, PDF Viewer, DropDownList, TextBox, Button, Toast, Dialog) |
| Icons | Lucide React |
| Sample data | Deterministic synthetic data generated in `src/models/sampleDataGenerator.ts` (50,000 records, 300 files) |

## Run locally

Prerequisites: Node.js 24 and npm.

```bash
cd frontend/react
npm ci
npm run dev
```

Open the local URL printed by Vite. The app is configured with the base path `/forensic-tool-viewer/react/`.

To create and serve a production build locally:

```bash
npm run build
npm start
```

The build is written to `frontend/react/dist`. The Node server (`server.mjs`) listens on port `8080` by default; set `PORT` to use another port. It serves the app at `/forensic-tool-viewer/react/` and also serves the unprefixed root for local hosting.

## Configuration

Syncfusion license registration reads `VITE_SYNCFUSION_LICENSE_KEY` at build time. For a licensed local build, create an untracked `.env.local` file in `frontend/react/`:

```dotenv
VITE_SYNCFUSION_LICENSE_KEY=your-license-key
```

Without a license key, Syncfusion components may display a trial banner. Do not commit license keys or other credentials.

## Project structure

```text
forensic-tool-viewer/
+-- frontend/
|   +-- react/
|       +-- public/        # Standalone PDF Viewer assets (ej2-pdfviewer-lib)
|       +-- scripts/       # Startup preload and precompression helpers
|       +-- src/
|       |   +-- components/# HeaderBar, FilterBar, and one component per page
|       |   +-- healthz/   # Status page at /healthz, outside the shell
|       |   +-- models/    # Types and deterministic sample data generator
|       |   +-- services/  # Excel/PDF export, file preview, demo media, dialogs
|       |   +-- shell/     # Application frame, sidebar, header, and theme state
|       |   +-- utils/     # Formatting, grid sorting, and width-tier helpers
|       |   +-- viewmodels/# MainViewModel, media sub-VM, and React context
|       +-- package.json
|       +-- server.mjs
|       +-- vite.config.ts
```

## Checks

Run the unit tests, linter, and production build from `frontend/react/`:

```bash
npm test
npm run lint
npm run build
```

`npm run test:browser` runs the Playwright browser checks, and `npm run evidence` captures the configured UI evidence.

## Demo data and privacy

The app creates a deterministic synthetic dataset (`CASE-2026-001`) when the page opens. There is no API or database, and no data is sent to an external service. Browser storage is used only for local UI preferences such as theme and navigation state. This showcase does not provide production authentication, chain-of-custody recordkeeping, or live forensic acquisition.

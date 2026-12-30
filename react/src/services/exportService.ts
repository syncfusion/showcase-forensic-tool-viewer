import {
  PdfBitmap,
  PdfColor,
  PdfDocument,
  PdfFontFamily,
  PdfFontStyle,
  PdfGrid,
  PdfLayoutBreakType,
  PdfLayoutFormat,
  PdfLayoutType,
  PdfPen,
  PdfSolidBrush,
  PdfStandardFont,
  PdfStringFormat,
  PointF,
  RectangleF,
  SizeF,
  type PdfGraphics,
  type PdfPage,
} from '@syncfusion/ej2-pdf-export';
import { CASE_ID } from '../models/sampleDataGenerator';
import type { ChartSnapshot, EvidenceRecord, FileArtifact } from '../models/types';
import type { MainViewModel } from '../viewmodels/mainViewModel';
import { formatDateTime, formatNumber } from '../utils/format';
import { buildXlsx, downloadBlob } from './xlsxWriter';

/** Excel / PDF report generation (FR-13): Excel via ./xlsxWriter, PDF via Syncfusion ej2-pdf-export. */

/** Lets the browser paint (button press, busy state) before a long synchronous build. */
const nextFrame = () => new Promise<void>((r) => setTimeout(r, 0));

export async function exportExcel(records: EvidenceRecord[], filters: string, fileName: string) {
  await nextFrame();
  const blob = await buildXlsx({
    name: 'Evidence',
    titleRows: [
      'Forensic Tool Viewer - Evidence Export',
      `Case ID: ${CASE_ID}`,
      `Generated: ${formatDateTime(new Date())} (local)`,
      'Filters: ' + filters,
      `Record count: ${formatNumber(records.length)}`,
    ],
    headers: ['Timestamp', 'Type', 'Application', 'Device', 'Direction', 'Counterparty', 'Content', 'Status', 'SizeBytes', 'MD5', 'SHA-256'],
    rows: records.map((r) => [
      formatDateTime(r.Timestamp), r.EvidenceType, r.Application, r.DeviceName, r.Direction,
      r.Counterparty, r.Content, r.RecoveryStatus, r.SizeBytes, r.HashMD5, r.HashSHA256,
    ]),
  });
  downloadBlob(blob, fileName);
}

/** Exports the File & Media Analysis file list to Excel (FR-13). */
export async function exportFileListToExcel(files: FileArtifact[], filters: string, fileName: string) {
  await nextFrame();
  const blob = await buildXlsx({
    name: 'File Artifacts',
    titleRows: [
      'Forensic Tool Viewer - File Artifacts Export',
      `Case ID: ${CASE_ID}`,
      `Generated: ${formatDateTime(new Date())} (local)`,
      'Filters: ' + filters,
      `File count: ${formatNumber(files.length)}`,
    ],
    headers: ['File Name', 'Extension', 'MIME Type', 'Category', 'SizeBytes', 'Size', 'Device', 'Application', 'Status', 'Created (UTC)', 'Modified (UTC)', 'MD5', 'SHA-256'],
    rows: files.map((f) => [
      f.FileName, f.FileExtension, f.FileType, f.Category, f.FileSizeBytes, f.SizeDisplay, f.DeviceName,
      f.Application, f.RecoveryStatus, formatDateTime(f.CreatedDate), formatDateTime(f.ModifiedDate), f.HashMD5, f.HashSHA256,
    ]),
  });
  downloadBlob(blob, fileName);
}

const black = () => new PdfSolidBrush(new PdfColor(0, 0, 0));
const font = (size: number, bold = false) =>
  new PdfStandardFont(PdfFontFamily.Helvetica, size, bold ? PdfFontStyle.Bold : PdfFontStyle.Regular);

/** Single-line text at (x, y) in black; the typings only expose the full pen/brush/format overload. */
const text = (g: PdfGraphics, s: string, f: PdfStandardFont, x: number, y: number) =>
  g.drawString(s, f, null as unknown as PdfPen, black(), x, y, new PdfStringFormat());

export function exportPdf(vm: MainViewModel, snapshots: ChartSnapshot[], fileName: string) {
  const doc = new PdfDocument();
  let page: PdfPage = doc.pages.add();
  let g = page.graphics;
  const width = page.getClientSize().width;
  let y = 0;

  const titleFont = font(18, true);
  const hFont = font(12, true);
  const bodyFont = font(10);
  const smallFont = font(8.5);

  text(g, 'Forensic Tool Viewer - Evidence Summary', titleFont, 0, y);
  y += 28;
  text(g, CASE_ID, hFont, 0, y);
  y += 18;
  text(g, `Generated: ${formatDateTime(new Date())} (local)`, bodyFont, 0, y);
  y += 14;

  const fLine =
    `Active filters - Type: ${vm.selectedEvidenceType} | App: ${vm.selectedApplication} | ` +
    `Device: ${vm.selectedDevice} | Search: '${vm.freeTextSearch}' | ` +
    `Timeline: ${vm.timelineText()}` +
    ` | Chart focus: ${vm.drillValue ?? 'none'}`;
  g.drawString(fLine, bodyFont, null as unknown as PdfPen, black(), 0, y, width, 60, new PdfStringFormat());
  y += 30;
  g.drawLine(new PdfPen(new PdfColor(30, 136, 229), 2), new PointF(0, y), new PointF(width, y));
  y += 12;

  // ---- KPI table: the currently displayed (filtered) counts ----
  text(g, 'Evidence by Type (current filters)', hFont, 0, y);
  y += 18;

  const grid = new PdfGrid();
  grid.columns.add(3);
  grid.headers.add(1);
  const header = grid.headers.getHeader(0);
  header.cells.getCell(0).value = 'Evidence Type';
  header.cells.getCell(1).value = 'Records';
  header.cells.getCell(2).value = '% of filtered set';
  header.style.setFont(font(9, true));
  grid.style.font = smallFont;

  const total = vm.filteredRecords.length;
  for (const p of vm.evidenceTypeCounts) {
    const row = grid.rows.addRow();
    row.cells.getCell(0).value = p.Name;
    row.cells.getCell(1).value = formatNumber(p.Value);
    row.cells.getCell(2).value = total > 0 ? ((100 * p.Value) / total).toFixed(1) + '%' : '0%';
  }
  const layout = new PdfLayoutFormat();
  layout.break = PdfLayoutBreakType.FitElement;
  layout.layout = PdfLayoutType.Paginate;
  grid.draw(page, new RectangleF(new PointF(0, y), new SizeF(width, page.getClientSize().height - y)), layout);

  // ---- chart snapshots (visual summary) ----
  page = doc.pages.add();
  g = page.graphics;
  y = 0;
  text(g, 'Visual Summary - Chart Snapshots', hFont, 0, y);
  y += 22;

  for (const snap of snapshots) {
    try {
      const img = new PdfBitmap(snap.ImageDataUrl.split(',')[1]);
      // On-screen CSS px -> PDF points (96 dpi -> 72 dpi), capped to the page width.
      const w = Math.min(width, (snap.Width * 72) / 96);
      const h = (w * snap.Height) / snap.Width;
      if (y + h > page.getClientSize().height) {
        page = doc.pages.add();
        g = page.graphics;
        y = 0;
      }
      text(g, snap.Title, bodyFont, 0, y);
      y += 16;
      g.drawImage(img, 0, y, w, h);
      y += h + 14;
    } catch (ex) {
      // Keep the rest of the report, but don't hide why a chart is missing.
      console.warn(`PDF summary: chart '${snap.Title}' skipped -`, ex);
    }
  }

  // footer
  const count = doc.pages.count;
  for (let i = 0; i < count; i++) {
    const p = doc.pages.getPageByIndex(i);
    text(p.graphics, `Forensic Tool Viewer POC - ${CASE_ID} - page ${i + 1}/${count}`, smallFont, 0, p.getClientSize().height - 10);
  }

  doc.save(fileName);
  doc.destroy();
}

/** Builds a small demo PDF for the preview panel — sample artifacts are synthetic. Returns base64. */
export async function createDemoPdf(file: FileArtifact): Promise<string> {
  const doc = new PdfDocument();
  const page = doc.pages.add();
  const g = page.graphics;
  const size = page.getClientSize();
  text(g, 'Forensic Tool Viewer - File Artifact Extract', font(16, true), 0, 0);
  g.drawString(
    `File: ${file.FileName}\nCase: ${file.CaseId}\nDevice: ${file.DeviceName}\n` +
      `Size: ${formatNumber(file.FileSizeBytes)} bytes\nStatus: ${file.RecoveryStatus}\n\n` +
      'This is a synthetic demo document generated for the POC - ' +
      'in production the recovered file bytes would be rendered here.',
    font(11), null as unknown as PdfPen, black(), 0, 40, size.width, 300, new PdfStringFormat(),
  );
  const { blobData } = await doc.save();
  doc.destroy();
  const bytes = new Uint8Array(await blobData.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return 'data:application/pdf;base64,' + btoa(bin);
}

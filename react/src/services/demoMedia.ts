import type { FileArtifact } from '../models/types';

/** Generates a deterministic per-file demo image (no real media in the sample data). */
export function createDemoImage(file: FileArtifact): string {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  let seed = 0;
  for (const ch of file.FileId) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
  const rnd = (max: number) => {
    seed = (Math.imul(seed, 1103515245) + 12345) | 0;
    return ((seed >>> 16) & 0x7fff) % max;
  };

  ctx.fillStyle = `rgb(${rnd(256)},${rnd(256)},32)`;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.ellipse(rnd(size), rnd(size), 2 + rnd(15), 2 + rnd(15), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = '14px "Segoe UI", sans-serif';
  ctx.fillText(file.FileName, 12, 26);
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.fillText(`Demo image - ${file.DeviceName}`, 12, 46);
  return canvas.toDataURL('image/png');
}

export interface CapturedChart {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Renders the SVG inside a chart container to a JPEG data URL for the PDF summary.
 * JPEG because `PdfBitmap` (ej2-pdf-export) rejects PNG; drawn at 2x so it stays sharp in the PDF.
 */
export function captureChartAsJpeg(container: HTMLElement | null, scale = 2): Promise<CapturedChart | null> {
  const svg = container?.querySelector('svg');
  if (!svg) return Promise.resolve(null);
  const { width, height } = svg.getBoundingClientRect();
  if (!width || !height) return Promise.resolve(null);

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff'; // JPEG has no alpha: flatten onto white
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.92), width, height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number, len = 2) => String(n).padStart(len, '0');

export const formatDateTime = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

export const formatDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "MMM d" (e.g. "May 3") */
export const formatMonthDay = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}`;

export const hourLabel = (h: number) => `${pad(h)}:00`;

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const addDays = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

export const formatNumber = (n: number) => n.toLocaleString('en-US');

export const fileStamp = () => {
  const d = new Date();
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
};

export function formatRecordSize(bytes: number): string {
  if (bytes <= 0) return '';
  if (bytes >= 1 << 20) return `${(bytes / 1048576).toFixed(1)} MB`;
  if (bytes >= 1 << 10) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '';
  if (bytes >= 2 ** 30) return `${(bytes / 1073741824).toFixed(2)} GB`;
  return formatRecordSize(bytes);
}

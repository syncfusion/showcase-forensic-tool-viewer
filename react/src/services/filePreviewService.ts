import type { FileArtifact, MediaCategory } from '../models/types';

/** Extension-based MIME type + category detection for recovered file artifacts. */
const MIME_BY_EXT: Record<string, string> = {
  // Images
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif',
  '.bmp': 'image/bmp', '.tiff': 'image/tiff', '.webp': 'image/webp',
  // Videos
  '.mp4': 'video/mp4', '.avi': 'video/x-msvideo', '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime', '.wmv': 'video/x-ms-wmv', '.webm': 'video/webm',
  // Audio
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.aac': 'audio/aac', '.m4a': 'audio/mp4',
  // Documents
  '.pdf': 'application/pdf', '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain', '.rtf': 'application/rtf', '.csv': 'text/csv', '.html': 'text/html',
  '.xml': 'application/xml', '.json': 'application/json',
  // Archives
  '.zip': 'application/zip', '.rar': 'application/vnd.rar', '.7z': 'application/x-7z-compressed',
  '.tar': 'application/x-tar', '.gz': 'application/gzip',
};

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff', '.webp']);
const VIDEO_EXTS = new Set(['.mp4', '.avi', '.mkv', '.mov', '.wmv', '.webm']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.aac', '.m4a']);
const ARCHIVE_EXTS = new Set(['.zip', '.rar', '.7z', '.tar', '.gz']);
const DOCUMENT_EXTS = new Set([
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.rtf', '.csv', '.html', '.xml', '.json',
]);

const extensionOf = (fileName: string) => {
  const i = fileName.lastIndexOf('.');
  return i < 0 ? '' : fileName.slice(i).toLowerCase();
};

export const determineMimeType = (fileName: string) => MIME_BY_EXT[extensionOf(fileName)] ?? 'application/octet-stream';

export function getMediaCategory(fileName: string): MediaCategory {
  const ext = extensionOf(fileName);
  if (IMAGE_EXTS.has(ext)) return 'Images';
  if (VIDEO_EXTS.has(ext)) return 'Videos';
  if (AUDIO_EXTS.has(ext)) return 'Audio';
  if (ARCHIVE_EXTS.has(ext)) return 'Archives';
  if (DOCUMENT_EXTS.has(ext)) return 'Documents';
  return 'Other';
}

/** True when the tab can render a live preview for this file type. */
export const isPreviewable = (f: FileArtifact) =>
  f.Category === 'Images' || (f.Category === 'Documents' && f.FileExtension === '.pdf');

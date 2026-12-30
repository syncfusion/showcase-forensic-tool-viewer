import { RECOVERY_STATUSES, type FileArtifact, type NameValuePair } from '../models/types';

export interface MediaAnalysisState {
  selectedFileType: string;
  selectedCategory: string;
  selectedRecoveryStatus: string;
  // inherited from the main filter
  mainDevice: string;
  timelineStart: Date | null;
  timelineEnd: Date | null;

  selectedFile: FileArtifact | null;
  filteredFiles: FileArtifact[];
  fileTypeCounts: NameValuePair[];
  fileSizeByType: NameValuePair[]; // MB
  recoveryStatusCounts: NameValuePair[];

  fileTypes: string[];
  categories: string[];
  recoveryStatuses: string[];
}

const countBy = <T>(items: T[], key: (t: T) => string) => {
  const m = new Map<string, number>();
  for (const it of items) m.set(key(it), (m.get(key(it)) ?? 0) + 1);
  return m;
};

/**
 * File & Media Analysis tab state: own filter set (type / category / status) plus the
 * shared device + timeline filters inherited from the main view model.
 */
export function createMediaAnalysisState(allFiles: FileArtifact[]): MediaAnalysisState {
  return applyMediaFilters(allFiles, {
    selectedFileType: 'All',
    selectedCategory: 'All',
    selectedRecoveryStatus: 'All',
    mainDevice: 'All',
    timelineStart: null,
    timelineEnd: null,
    selectedFile: null,
    filteredFiles: [],
    fileTypeCounts: [],
    fileSizeByType: [],
    recoveryStatusCounts: [],
    fileTypes: ['All', ...[...new Set(allFiles.map((f) => f.FileExtension))].sort()],
    categories: ['All', ...[...new Set(allFiles.map((f) => f.Category))].sort()],
    recoveryStatuses: ['All', ...RECOVERY_STATUSES],
  });
}

/** Composite AND filter: inherited device/timeline + own type/category/status. */
export function applyMediaFilters(allFiles: FileArtifact[], s: MediaAnalysisState): MediaAnalysisState {
  const filtered = allFiles
    .filter(
      (f) =>
        (s.mainDevice === 'All' || f.DeviceName === s.mainDevice) &&
        (!s.timelineStart || f.CreatedDate >= s.timelineStart) &&
        (!s.timelineEnd || f.CreatedDate < s.timelineEnd) &&
        (s.selectedFileType === 'All' || f.FileExtension === s.selectedFileType) &&
        (s.selectedCategory === 'All' || f.Category === s.selectedCategory) &&
        (s.selectedRecoveryStatus === 'All' || f.RecoveryStatus === s.selectedRecoveryStatus),
    )
    .sort((a, b) => b.CreatedDate.getTime() - a.CreatedDate.getTime());

  const fileTypeCounts = [...countBy(filtered, (f) => f.FileExtension)]
    .map(([Name, Value]) => ({ Name, Value }))
    .sort((a, b) => b.Value - a.Value);

  const sizeByCat = new Map<string, number>();
  for (const f of filtered) sizeByCat.set(f.Category, (sizeByCat.get(f.Category) ?? 0) + f.FileSizeBytes);
  const fileSizeByType = [...sizeByCat]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([Name, bytes]) => ({ Name, Value: Math.round((bytes / 1048576) * 10) / 10 }));

  const recoveryStatusCounts = [...countBy(filtered, (f) => f.RecoveryStatus)]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([Name, Value]) => ({ Name, Value }));

  return { ...s, filteredFiles: filtered, fileTypeCounts, fileSizeByType, recoveryStatusCounts };
}

export const selectedFileSummary = (f: FileArtifact | null) =>
  f ? `${f.FileName}  -  ${f.SizeDisplay}  -  ${f.RecoveryStatus}` : 'Select a file to preview';

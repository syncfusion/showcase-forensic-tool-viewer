export const EVIDENCE_TYPES = ['Call', 'Message', 'BrowserHistory', 'File', 'AppArtifact', 'Account', 'Contact'] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];
export type Direction = 'None' | 'Incoming' | 'Outgoing';
export const RECOVERY_STATUSES = ['Recovered', 'Deleted', 'Partial'] as const;
export type RecoveryStatus = (typeof RECOVERY_STATUSES)[number];
export type MediaCategory = 'Images' | 'Videos' | 'Documents' | 'Archives' | 'Audio' | 'Other';

/** Single forensic evidence record (SRS Section 8 data model). */
export interface EvidenceRecord {
  RecordId: string;
  CaseId: string;
  DeviceName: string;
  Application: string;
  EvidenceType: EvidenceType;
  Direction: Direction;
  Counterparty: string;
  Timestamp: Date;
  Content: string;
  SizeBytes: number;
  RecoveryStatus: RecoveryStatus;
  SourceInfo: string;
  HashMD5: string;
  HashSHA256: string;
  SizeDisplay: string;
}

/** A recovered file artifact (image, video, document, archive ...). */
export interface FileArtifact {
  FileId: string;
  CaseId: string;
  FileName: string;
  FileExtension: string; // ".pdf" (lowercase, includes dot)
  FileType: string; // MIME type
  FilePath: string;
  FileSizeBytes: number;
  CreatedDate: Date;
  ModifiedDate: Date;
  RecoveryStatus: RecoveryStatus;
  DeviceName: string;
  Application: string;
  HashMD5: string;
  HashSHA256: string;
  Category: MediaCategory;
  CategoryDisplay: string;
  SizeDisplay: string;
}

export interface NameValuePair {
  Name: string;
  Value: number;
}

export interface TimeBucket {
  Time: Date;
  Count: number;
}

/** One heatmap cell: Row -> DayLabel, Column -> HourLabel, Value -> Count (coloured by `toBandValue`). */
export interface ActivityCell {
  DayLabel: string;
  HourLabel: string;
  Count: number;
  RealDay: Date;
  RealHour: number;
}

export interface GraphNodeInfo {
  Id: string;
  Kind: 'Device' | 'Contact';
  Name: string;
  RecordCount: number;
}

export interface GraphEdgeInfo {
  SourceId: string;
  TargetId: string;
  Contact: string;
  Device: string;
  Count: number;
}

export interface GraphModel {
  Nodes: GraphNodeInfo[];
  Edges: GraphEdgeInfo[];
}

export interface DetailItem {
  Text: string;
  IsHeader: boolean;
}

export interface ChartSnapshot {
  Title: string;
  /** JPEG data URL — the ej2-pdf-export PdfBitmap only accepts JPEG. */
  ImageDataUrl: string;
  /** On-screen size in CSS px (the image itself is rendered at a higher pixel density). */
  Width: number;
  Height: number;
}

/** Maps a raw count to its legend band value so every cell renders exactly one legend colour. */
export const toBandValue = (count: number): number =>
  count < 10 ? 0 : count <= 50 ? 10 : count <= 100 ? 50 : count <= 200 ? 100 : count <= 300 ? 200 : 400;

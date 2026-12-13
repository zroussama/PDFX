export type WorkspaceTab = 'organize' | 'merge-split' | 'images-to-pdf' | 'optimize' | 'tools';

export interface LoadedPdfDoc {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  bytes: Uint8Array;
  metadata: PdfMetadataInfo;
  addedAt: number;
}

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
}

export interface WorkspacePage {
  uid: string;
  docId: string;
  docName: string;
  sourcePageIndex: number; // 0-based index in the source document
  rotation: 0 | 90 | 180 | 270;
  width: number;
  height: number;
  thumbnailUrl?: string;
  selected: boolean;
}

export interface LoadedImageItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  width: number;
  height: number;
  previewUrl: string;
  bytes: Uint8Array;
}

export interface ExecutionSummary {
  id: string;
  action: string;
  durationMs: number;
  inputBytes: number;
  outputBytes: number;
  outputFilename: string;
  outputCount: number;
  timestamp: number;
}

export type ImagePageSizePreset = 'auto' | 'a4' | 'letter';
export type ImageOrientation = 'auto' | 'portrait' | 'landscape';
export type ImageMarginPreset = 'none' | 'compact' | 'standard';

export interface WatermarkOptions {
  enabled: boolean;
  text: string;
  opacity: number;
  fontSize: number;
  rotation: number;
}

export interface PageNumberOptions {
  enabled: boolean;
  format: 'page-x-of-y' | 'x-slash-y' | 'x-only';
  position: 'bottom-center' | 'bottom-right' | 'top-right';
}

export interface WorkflowPreset {
  id: string;
  name: string;
  stripMetadata: boolean;
  compressStreams: boolean;
  watermark: WatermarkOptions;
  pageNumbers: PageNumberOptions;
}

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  const value = bytes / Math.pow(k, i);
  return `${value >= 100 || i === 0 ? value.toFixed(0) : value.toFixed(1)} ${sizes[i]}`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.max(1, Math.round(ms))} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function ensureCollisionSafeFilename(
  rawName: string,
  usedNames: Set<string>,
): string {
  const sanitized = rawName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim() || 'document.pdf';
  if (!usedNames.has(sanitized.toLowerCase())) {
    usedNames.add(sanitized.toLowerCase());
    return sanitized;
  }

  const lastDot = sanitized.lastIndexOf('.');
  const base = lastDot > 0 ? sanitized.slice(0, lastDot) : sanitized;
  const ext = lastDot > 0 ? sanitized.slice(lastDot) : '';

  let counter = 2;
  while (true) {
    const candidate = `${base} (${counter})${ext}`;
    if (!usedNames.has(candidate.toLowerCase())) {
      usedNames.add(candidate.toLowerCase());
      return candidate;
    }
    counter++;
  }
}

export function stripExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx > 0 ? filename.slice(0, idx) : filename;
}

/**
 * Parses comma-separated page range expressions like "1-3, 5, 7-9"
 * into groups of 0-based page indices.
 */
export function parseSplitRangeGroups(
  expression: string,
  maxPages: number,
): { groups: number[][]; error?: string } {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { groups: [], error: 'Enter at least one page number or range (e.g. 1-3, 4-6).' };
  }

  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  const groups: number[][] = [];

  for (const part of parts) {
    if (part.includes('-')) {
      const bounds = part.split('-').map((b) => b.trim());
      if (bounds.length !== 2 || !/^\d+$/.test(bounds[0]) || !/^\d+$/.test(bounds[1])) {
        return { groups: [], error: `Invalid range "${part}". Use format like 1-3.` };
      }
      const start = parseInt(bounds[0], 10);
      const end = parseInt(bounds[1], 10);
      if (start < 1 || end < 1 || start > maxPages || end > maxPages) {
        return {
          groups: [],
          error: `Range "${part}" exceeds document bounds (1–${maxPages}).`,
        };
      }
      if (start > end) {
        return { groups: [], error: `Range "${part}" has start greater than end.` };
      }
      const group: number[] = [];
      for (let i = start; i <= end; i++) {
        group.push(i - 1);
      }
      groups.push(group);
    } else {
      if (!/^\d+$/.test(part)) {
        return { groups: [], error: `Invalid page number "${part}".` };
      }
      const pageNum = parseInt(part, 10);
      if (pageNum < 1 || pageNum > maxPages) {
        return {
          groups: [],
          error: `Page ${pageNum} is outside document bounds (1–${maxPages}).`,
        };
      }
      groups.push([pageNum - 1]);
    }
  }

  return { groups };
}

export function triggerDownload(
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
): void {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

export async function isValidPdfBytes(bytes: Uint8Array): Promise<boolean> {
  if (bytes.length < 8) return false;
  const headerSlice = bytes.slice(0, 1024);
  const headerText = new TextDecoder('ascii', { fatal: false }).decode(headerSlice);
  return headerText.includes('%PDF-');
}

export async function extractDroppedFiles(dataTransfer: DataTransfer): Promise<File[]> {
  const items = dataTransfer.items;
  if (!items || items.length === 0) {
    return Array.from(dataTransfer.files);
  }

  const files: File[] = [];

  async function walkEntry(entry: FileSystemEntry): Promise<void> {
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry;
      await new Promise<void>((resolve) => {
        fileEntry.file(
          (f) => {
            files.push(f);
            resolve();
          },
          () => resolve(),
        );
      });
    } else if (entry.isDirectory) {
      const dirEntry = entry as FileSystemDirectoryEntry;
      const reader = dirEntry.createReader();
      const readBatch = (): Promise<FileSystemEntry[]> =>
        new Promise((resolve) => {
          reader.readEntries(
            (entries) => resolve(entries),
            () => resolve([]),
          );
        });

      let batch = await readBatch();
      while (batch.length > 0) {
        for (const child of batch) {
          await walkEntry(child);
        }
        batch = await readBatch();
      }
    }
  }

  const entries: FileSystemEntry[] = [];
  for (let i = 0; i < items.length; i++) {
    const entry = items[i].webkitGetAsEntry?.();
    if (entry) {
      entries.push(entry);
    } else {
      const fallback = items[i].getAsFile();
      if (fallback) files.push(fallback);
    }
  }

  for (const entry of entries) {
    await walkEntry(entry);
  }

  return files;
}

export async function normalizeImageForPdf(
  file: File,
): Promise<{
  bytes: Uint8Array;
  mimeType: 'image/jpeg' | 'image/png';
  width: number;
  height: number;
  previewUrl: string;
}> {
  const rawBuffer = await file.arrayBuffer();
  const rawBytes = new Uint8Array(rawBuffer);
  const blob = new Blob([rawBytes], { type: file.type || 'image/png' });
  const objectUrl = URL.createObjectURL(blob);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Unable to decode image "${file.name}".`));
    el.src = objectUrl;
  });

  const width = img.naturalWidth || 1;
  const height = img.naturalHeight || 1;

  if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
    return {
      bytes: rawBytes,
      mimeType: 'image/jpeg',
      width,
      height,
      previewUrl: objectUrl,
    };
  }

  if (file.type === 'image/png') {
    return {
      bytes: rawBytes,
      mimeType: 'image/png',
      width,
      height,
      previewUrl: objectUrl,
    };
  }

  // Convert WebP / GIF / BMP / SVG to PNG via canvas for deterministic PDF embedding
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    URL.revokeObjectURL(objectUrl);
    throw new Error('Canvas 2D context unavailable.');
  }
  ctx.drawImage(img, 0, 0);

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error(`Failed to convert "${file.name}" to PNG.`));
    }, 'image/png');
  });

  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
  return {
    bytes: pngBytes,
    mimeType: 'image/png',
    width,
    height,
    previewUrl: objectUrl,
  };
}

export async function createSamplePdfBytes(
  docTitle = 'PDFX Architecture Brief',
  pageCount = 4,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(docTitle);
  pdfDoc.setAuthor('PDFX Workspace');
  pdfDoc.setSubject('Client-Side Document Workflow Sample');
  pdfDoc.setCreator('PDFX');

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const sectionHeadings = [
    'Client-Side Byte Processing',
    'Off-Main-Thread Worker Pool',
    'Deterministic Pipeline Stages',
    'Collision-Safe Archive Export',
    'Metadata & Compression Spec',
    'Page Geometry & Rotation',
  ];

  for (let i = 0; i < pageCount; i++) {
    const page = pdfDoc.addPage([595.28, 841.89]); // A4
    const { width, height } = page.getSize();

    // Subtle dark header band
    page.drawRectangle({
      x: 0,
      y: height - 110,
      width,
      height: 110,
      color: rgb(0.06, 0.06, 0.08),
    });

    page.drawRectangle({
      x: 48,
      y: height - 112,
      width: 120,
      height: 3,
      color: rgb(0.55, 0.36, 0.96),
    });

    page.drawText('PDFX SAMPLE DOCUMENT', {
      x: 48,
      y: height - 46,
      size: 10,
      font: fontBold,
      color: rgb(0.66, 0.54, 0.98),
    });

    page.drawText(sectionHeadings[i % sectionHeadings.length], {
      x: 48,
      y: height - 76,
      size: 20,
      font: fontBold,
      color: rgb(0.95, 0.95, 0.97),
    });

    page.drawText(`Page ${i + 1} of ${pageCount}`, {
      x: width - 120,
      y: height - 46,
      size: 10,
      font: fontRegular,
      color: rgb(0.7, 0.7, 0.76),
    });

    const bodyLines = [
      `Document: ${docTitle}`,
      `Page Index: ${i + 1} (A4 Portrait · 595 × 842 pt)`,
      '',
      'This sample PDF was generated deterministically in your browser memory.',
      'Use the workspace controls to test every client-side capability:',
      '',
      '• Reorder pages via drag-and-drop or directional controls',
      '• Rotate individual or selected pages by 90°, 180°, or 270°',
      '• Split by page ranges (e.g. 1-2, 3-4) into a collision-safe ZIP bundle',
      '• Add diagonal watermarks, page numbers, or edit/strip PDF metadata',
      '• Export rendered pages as high-resolution PNG, JPEG, or WebP images',
    ];

    let cursorY = height - 170;
    for (const line of bodyLines) {
      if (line.length > 0) {
        page.drawText(line, {
          x: 48,
          y: cursorY,
          size: 11.5,
          font: line.startsWith('Document:') ? fontBold : fontRegular,
          color: rgb(0.18, 0.18, 0.22),
        });
      }
      cursorY -= 24;
    }

    // Visual geometry card on page
    page.drawRectangle({
      x: 48,
      y: 130,
      width: width - 96,
      height: 180,
      borderColor: rgb(0.84, 0.84, 0.88),
      borderWidth: 1,
      color: rgb(0.97, 0.97, 0.98),
    });

    page.drawText(`Vector Block #${i + 1}`, {
      x: 68,
      y: 280,
      size: 12,
      font: fontBold,
      color: rgb(0.45, 0.26, 0.88),
    });

    page.drawRectangle({
      x: 68,
      y: 160,
      width: 140 + (i % 3) * 55,
      height: 85,
      color: rgb(0.55, 0.36, 0.96),
      opacity: 0.16,
    });

    page.drawText('Zero server uploads · Processed locally in browser memory', {
      x: 48,
      y: 44,
      size: 9,
      font: fontRegular,
      color: rgb(0.45, 0.45, 0.5),
    });
  }

  return pdfDoc.save({ useObjectStreams: true });
}

import * as pdfjsLib from 'pdfjs-dist';
import type { PdfMetadataInfo } from '../types/pdfx';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

export interface InspectedPage {
  sourcePageIndex: number;
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
  thumbnailUrl: string;
}

export interface InspectedPdfResult {
  pageCount: number;
  metadata: PdfMetadataInfo;
  pages: InspectedPage[];
}

function normalizeRotation(deg: number): 0 | 90 | 180 | 270 {
  const normalized = ((deg % 360) + 360) % 360;
  if (normalized === 90 || normalized === 180 || normalized === 270) {
    return normalized;
  }
  return 0;
}

export async function inspectAndRenderPdf(
  bytes: Uint8Array,
  onProgress?: (rendered: number, total: number) => void,
): Promise<InspectedPdfResult> {
  const dataCopy = new Uint8Array(bytes.byteLength);
  dataCopy.set(bytes);

  const loadingTask = pdfjsLib.getDocument({ data: dataCopy });
  const pdfDoc = await loadingTask.promise;

  let metadata: PdfMetadataInfo = {
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
  };

  try {
    const meta = await pdfDoc.getMetadata();
    const info = (meta.info || {}) as Record<string, unknown>;
    metadata = {
      title: typeof info.Title === 'string' ? info.Title : '',
      author: typeof info.Author === 'string' ? info.Author : '',
      subject: typeof info.Subject === 'string' ? info.Subject : '',
      keywords: typeof info.Keywords === 'string' ? info.Keywords : '',
      creator: typeof info.Creator === 'string' ? info.Creator : '',
      producer: typeof info.Producer === 'string' ? info.Producer : '',
    };
  } catch {
    // Some malformed PDFs omit standard info dictionaries
  }

  const pageCount = pdfDoc.numPages;
  const pages: InspectedPage[] = [];

  for (let i = 1; i <= pageCount; i++) {
    const page = await pdfDoc.getPage(i);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetWidth = 280;
    const scale = Math.min(1.5, targetWidth / Math.max(baseViewport.width, 1));
    const thumbViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(thumbViewport.width));
    canvas.height = Math.max(1, Math.floor(thumbViewport.height));

    const ctx = canvas.getContext('2d');
    let thumbnailUrl = '';
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport: thumbViewport }).promise;
      thumbnailUrl = canvas.toDataURL('image/jpeg', 0.82);
    }

    pages.push({
      sourcePageIndex: i - 1,
      width: Math.round(baseViewport.width),
      height: Math.round(baseViewport.height),
      rotation: normalizeRotation(page.rotate || 0),
      thumbnailUrl,
    });

    page.cleanup();
    onProgress?.(i, pageCount);
  }

  await pdfDoc.destroy();
  return { pageCount, metadata, pages };
}

export async function renderPdfPagesToImageFiles(
  bytes: Uint8Array,
  pageIndices: number[],
  options: {
    format: 'image/png' | 'image/jpeg' | 'image/webp';
    scale: number;
    quality: number;
    baseFilename: string;
  },
  onProgress?: (done: number, total: number) => void,
): Promise<Array<{ filename: string; bytes: Uint8Array; mimeType: string }>> {
  const dataCopy = new Uint8Array(bytes.byteLength);
  dataCopy.set(bytes);

  const loadingTask = pdfjsLib.getDocument({ data: dataCopy });
  const pdfDoc = await loadingTask.promise;

  const ext =
    options.format === 'image/png'
      ? 'png'
      : options.format === 'image/webp'
        ? 'webp'
        : 'jpg';

  const outputs: Array<{ filename: string; bytes: Uint8Array; mimeType: string }> = [];

  for (let idx = 0; idx < pageIndices.length; idx++) {
    const pageIndex = pageIndices[idx];
    const page = await pdfDoc.getPage(pageIndex + 1);
    const viewport = page.getViewport({ scale: options.scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D rendering context.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error(`Failed to encode page ${pageIndex + 1}.`));
        },
        options.format,
        options.quality,
      );
    });

    const imgBytes = new Uint8Array(await blob.arrayBuffer());
    const padded = String(pageIndex + 1).padStart(3, '0');
    outputs.push({
      filename: `${options.baseFilename}_page-${padded}.${ext}`,
      bytes: imgBytes,
      mimeType: options.format,
    });

    page.cleanup();
    onProgress?.(idx + 1, pageIndices.length);
  }

  await pdfDoc.destroy();
  return outputs;
}

/**
 * Re-rasterizes each page at chosen DPI scale and JPEG quality inside a new PDF,
 * reducing heavy scanned or image-dense PDFs deterministically.
 */
export async function rasterCompressPdfPages(
  bytes: Uint8Array,
  scale: number,
  jpegQuality: number,
): Promise<Array<{ jpegBytes: Uint8Array; widthPt: number; heightPt: number }>> {
  const dataCopy = new Uint8Array(bytes.byteLength);
  dataCopy.set(bytes);

  const loadingTask = pdfjsLib.getDocument({ data: dataCopy });
  const pdfDoc = await loadingTask.promise;

  const results: Array<{ jpegBytes: Uint8Array; widthPt: number; heightPt: number }> = [];

  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(renderViewport.width));
    canvas.height = Math.max(1, Math.floor(renderViewport.height));

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable for raster compression.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport: renderViewport }).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error(`Failed to compress page ${i}.`));
        },
        'image/jpeg',
        jpegQuality,
      );
    });

    results.push({
      jpegBytes: new Uint8Array(await blob.arrayBuffer()),
      widthPt: baseViewport.width,
      heightPt: baseViewport.height,
    });
    page.cleanup();
  }

  await pdfDoc.destroy();
  return results;
}

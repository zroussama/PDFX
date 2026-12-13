import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import JSZip from 'jszip';
import type {
  ImageMarginPreset,
  ImageOrientation,
  ImagePageSizePreset,
  PageNumberOptions,
  PdfMetadataInfo,
  WatermarkOptions,
} from '../types/pdfx';

export interface WorkerPageInstruction {
  docId: string;
  sourcePageIndex: number;
  rotation: 0 | 90 | 180 | 270;
}

export interface WorkerDocBuffer {
  id: string;
  name: string;
  bytes: Uint8Array;
}

export type WorkerRequest =
  | {
      id: string;
      type: 'BUILD_ORGANIZED_PDF';
      docs: WorkerDocBuffer[];
      pages: WorkerPageInstruction[];
      watermark?: WatermarkOptions;
      pageNumbers?: PageNumberOptions;
      metadata?: PdfMetadataInfo | null;
      stripMetadata?: boolean;
      useObjectStreams?: boolean;
    }
  | {
      id: string;
      type: 'MERGE_PDFS';
      docs: WorkerDocBuffer[];
      interleave: boolean;
      useObjectStreams?: boolean;
    }
  | {
      id: string;
      type: 'SPLIT_PDF';
      doc: WorkerDocBuffer;
      groups: number[][];
      baseName: string;
    }
  | {
      id: string;
      type: 'IMAGES_TO_PDF';
      images: Array<{
        name: string;
        mimeType: 'image/jpeg' | 'image/png';
        bytes: Uint8Array;
      }>;
      pageSize: ImagePageSizePreset;
      orientation: ImageOrientation;
      margin: ImageMarginPreset;
    }
  | {
      id: string;
      type: 'PACK_RASTER_PDF';
      pages: Array<{
        jpegBytes: Uint8Array;
        widthPt: number;
        heightPt: number;
      }>;
      metadata?: PdfMetadataInfo | null;
      stripMetadata?: boolean;
    }
  | {
      id: string;
      type: 'BUNDLE_ZIP';
      files: Array<{
        filename: string;
        bytes: Uint8Array;
      }>;
    };

export type WorkerResponse =
  | {
      id: string;
      ok: true;
      bytes: Uint8Array;
      durationMs: number;
      outputCount: number;
    }
  | {
      id: string;
      ok: false;
      error: string;
    };

function ensureSafeZipName(rawName: string, used: Set<string>): string {
  const sanitized = rawName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim() || 'file.pdf';
  if (!used.has(sanitized.toLowerCase())) {
    used.add(sanitized.toLowerCase());
    return sanitized;
  }
  const dot = sanitized.lastIndexOf('.');
  const base = dot > 0 ? sanitized.slice(0, dot) : sanitized;
  const ext = dot > 0 ? sanitized.slice(dot) : '';
  let n = 2;
  while (true) {
    const candidate = `${base} (${n})${ext}`;
    if (!used.has(candidate.toLowerCase())) {
      used.add(candidate.toLowerCase());
      return candidate;
    }
    n++;
  }
}

async function applyOverlays(
  pdfDoc: PDFDocument,
  watermark?: WatermarkOptions,
  pageNumbers?: PageNumberOptions,
): Promise<void> {
  const pages = pdfDoc.getPages();
  if (pages.length === 0) return;

  const needFont =
    (watermark?.enabled && watermark.text.trim().length > 0) || pageNumbers?.enabled;
  if (!needFont) return;

  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const total = pages.length;

  pages.forEach((page, idx) => {
    const { width, height } = page.getSize();

    if (watermark?.enabled && watermark.text.trim().length > 0) {
      const text = watermark.text.trim();
      const fontSize = Math.max(12, Math.min(96, watermark.fontSize || 42));
      const textWidth = helveticaBold.widthOfTextAtSize(text, fontSize);
      const angle = watermark.rotation ?? -35;
      const rad = (angle * Math.PI) / 180;

      // Center rotated text around page center
      const cx = width / 2;
      const cy = height / 2;
      const dx = (textWidth / 2) * Math.cos(rad) - (fontSize / 3) * Math.sin(rad);
      const dy = (textWidth / 2) * Math.sin(rad) + (fontSize / 3) * Math.cos(rad);

      page.drawText(text, {
        x: cx - dx,
        y: cy - dy,
        size: fontSize,
        font: helveticaBold,
        color: rgb(0.54, 0.36, 0.96),
        opacity: Math.max(0.05, Math.min(0.85, watermark.opacity ?? 0.22)),
        rotate: degrees(angle),
      });
    }

    if (pageNumbers?.enabled) {
      const label =
        pageNumbers.format === 'page-x-of-y'
          ? `Page ${idx + 1} of ${total}`
          : pageNumbers.format === 'x-slash-y'
            ? `${idx + 1} / ${total}`
            : `${idx + 1}`;
      const size = 10;
      const textWidth = helvetica.widthOfTextAtSize(label, size);

      let x = (width - textWidth) / 2;
      let y = 24;

      if (pageNumbers.position === 'bottom-right') {
        x = Math.max(24, width - textWidth - 32);
        y = 24;
      } else if (pageNumbers.position === 'top-right') {
        x = Math.max(24, width - textWidth - 32);
        y = Math.max(24, height - 30);
      }

      page.drawText(label, {
        x,
        y,
        size,
        font: helvetica,
        color: rgb(0.32, 0.32, 0.38),
      });
    }
  });
}

function applyMetadata(
  pdfDoc: PDFDocument,
  metadata?: PdfMetadataInfo | null,
  stripMetadata?: boolean,
): void {
  if (stripMetadata) {
    pdfDoc.setTitle('');
    pdfDoc.setAuthor('');
    pdfDoc.setSubject('');
    pdfDoc.setKeywords([]);
    pdfDoc.setCreator('');
    pdfDoc.setProducer('');
    return;
  }

  if (metadata) {
    pdfDoc.setTitle(metadata.title || '');
    pdfDoc.setAuthor(metadata.author || '');
    pdfDoc.setSubject(metadata.subject || '');
    const kw = metadata.keywords
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    pdfDoc.setKeywords(kw);
    pdfDoc.setCreator(metadata.creator || 'PDFX');
    pdfDoc.setProducer(metadata.producer || 'PDFX Client Engine');
  }
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  const startedAt = performance.now();

  try {
    if (req.type === 'BUILD_ORGANIZED_PDF') {
      const sourceDocs = new Map<string, PDFDocument>();
      for (const d of req.docs) {
        sourceDocs.set(d.id, await PDFDocument.load(d.bytes, { ignoreEncryption: true }));
      }

      const outDoc = await PDFDocument.create();
      for (const spec of req.pages) {
        const src = sourceDocs.get(spec.docId);
        if (!src) continue;
        const [copied] = await outDoc.copyPages(src, [spec.sourcePageIndex]);
        copied.setRotation(degrees(spec.rotation));
        outDoc.addPage(copied);
      }

      await applyOverlays(outDoc, req.watermark, req.pageNumbers);
      applyMetadata(outDoc, req.metadata, req.stripMetadata);

      const outBytes = await outDoc.save({
        useObjectStreams: req.useObjectStreams ?? true,
      });

      const resp: WorkerResponse = {
        id: req.id,
        ok: true,
        bytes: outBytes,
        durationMs: performance.now() - startedAt,
        outputCount: 1,
      };
      self.postMessage(resp, { transfer: [outBytes.buffer] });
      return;
    }

    if (req.type === 'MERGE_PDFS') {
      const loadedDocs = await Promise.all(
        req.docs.map((d) => PDFDocument.load(d.bytes, { ignoreEncryption: true })),
      );
      const merged = await PDFDocument.create();

      if (!req.interleave) {
        for (const src of loadedDocs) {
          const indices = src.getPageIndices();
          const copied = await merged.copyPages(src, indices);
          copied.forEach((p) => merged.addPage(p));
        }
      } else {
        const maxPages = Math.max(...loadedDocs.map((d) => d.getPageCount()), 0);
        for (let p = 0; p < maxPages; p++) {
          for (const src of loadedDocs) {
            if (p < src.getPageCount()) {
              const [copied] = await merged.copyPages(src, [p]);
              merged.addPage(copied);
            }
          }
        }
      }

      const outBytes = await merged.save({
        useObjectStreams: req.useObjectStreams ?? true,
      });
      const resp: WorkerResponse = {
        id: req.id,
        ok: true,
        bytes: outBytes,
        durationMs: performance.now() - startedAt,
        outputCount: 1,
      };
      self.postMessage(resp, { transfer: [outBytes.buffer] });
      return;
    }

    if (req.type === 'SPLIT_PDF') {
      const src = await PDFDocument.load(req.doc.bytes, { ignoreEncryption: true });

      if (req.groups.length === 1) {
        const single = await PDFDocument.create();
        const copied = await single.copyPages(src, req.groups[0]);
        copied.forEach((p) => single.addPage(p));
        const outBytes = await single.save({ useObjectStreams: true });
        const resp: WorkerResponse = {
          id: req.id,
          ok: true,
          bytes: outBytes,
          durationMs: performance.now() - startedAt,
          outputCount: 1,
        };
        self.postMessage(resp, { transfer: [outBytes.buffer] });
        return;
      }

      const zip = new JSZip();
      const usedNames = new Set<string>();

      for (let i = 0; i < req.groups.length; i++) {
        const group = req.groups[i];
        const partDoc = await PDFDocument.create();
        const copied = await partDoc.copyPages(src, group);
        copied.forEach((p) => partDoc.addPage(p));
        const partBytes = await partDoc.save({ useObjectStreams: true });

        const firstPage = group[0] + 1;
        const lastPage = group[group.length - 1] + 1;
        const suffix =
          firstPage === lastPage ? `p${firstPage}` : `p${firstPage}-${lastPage}`;
        const rawName = `${req.baseName}_${suffix}.pdf`;
        const safeName = ensureSafeZipName(rawName, usedNames);
        zip.file(safeName, partBytes);
      }

      const zipBytes = await zip.generateAsync({
        type: 'uint8array',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      const resp: WorkerResponse = {
        id: req.id,
        ok: true,
        bytes: zipBytes,
        durationMs: performance.now() - startedAt,
        outputCount: req.groups.length,
      };
      self.postMessage(resp, { transfer: [zipBytes.buffer] });
      return;
    }

    if (req.type === 'IMAGES_TO_PDF') {
      const pdfDoc = await PDFDocument.create();
      pdfDoc.setCreator('PDFX');
      pdfDoc.setProducer('PDFX Image Pipeline');

      const marginPt =
        req.margin === 'none' ? 0 : req.margin === 'compact' ? 20 : 42;

      for (const imgItem of req.images) {
        const embedded =
          imgItem.mimeType === 'image/jpeg'
            ? await pdfDoc.embedJpg(imgItem.bytes)
            : await pdfDoc.embedPng(imgItem.bytes);

        const imgW = embedded.width;
        const imgH = embedded.height;

        let pageW = imgW + marginPt * 2;
        let pageH = imgH + marginPt * 2;

        if (req.pageSize === 'a4') {
          pageW = 595.28;
          pageH = 841.89;
        } else if (req.pageSize === 'letter') {
          pageW = 612;
          pageH = 792;
        }

        if (req.pageSize !== 'auto') {
          const isLandscapeImg = imgW > imgH;
          const wantLandscape =
            req.orientation === 'landscape' ||
            (req.orientation === 'auto' && isLandscapeImg);
          if (wantLandscape && pageW < pageH) {
            [pageW, pageH] = [pageH, pageW];
          } else if (!wantLandscape && pageW > pageH) {
            [pageW, pageH] = [pageH, pageW];
          }
        }

        const page = pdfDoc.addPage([pageW, pageH]);
        const availW = Math.max(10, pageW - marginPt * 2);
        const availH = Math.max(10, pageH - marginPt * 2);
        const scale = Math.min(availW / imgW, availH / imgH);
        const drawW = imgW * scale;
        const drawH = imgH * scale;
        const x = (pageW - drawW) / 2;
        const y = (pageH - drawH) / 2;

        page.drawImage(embedded, { x, y, width: drawW, height: drawH });
      }

      const outBytes = await pdfDoc.save({ useObjectStreams: true });
      const resp: WorkerResponse = {
        id: req.id,
        ok: true,
        bytes: outBytes,
        durationMs: performance.now() - startedAt,
        outputCount: 1,
      };
      self.postMessage(resp, { transfer: [outBytes.buffer] });
      return;
    }

    if (req.type === 'PACK_RASTER_PDF') {
      const pdfDoc = await PDFDocument.create();
      for (const p of req.pages) {
        const embedded = await pdfDoc.embedJpg(p.jpegBytes);
        const page = pdfDoc.addPage([p.widthPt, p.heightPt]);
        page.drawImage(embedded, {
          x: 0,
          y: 0,
          width: p.widthPt,
          height: p.heightPt,
        });
      }
      applyMetadata(pdfDoc, req.metadata, req.stripMetadata);
      const outBytes = await pdfDoc.save({ useObjectStreams: true });
      const resp: WorkerResponse = {
        id: req.id,
        ok: true,
        bytes: outBytes,
        durationMs: performance.now() - startedAt,
        outputCount: 1,
      };
      self.postMessage(resp, { transfer: [outBytes.buffer] });
      return;
    }

    if (req.type === 'BUNDLE_ZIP') {
      const zip = new JSZip();
      const used = new Set<string>();
      for (const f of req.files) {
        const safeName = ensureSafeZipName(f.filename, used);
        zip.file(safeName, f.bytes);
      }
      const zipBytes = await zip.generateAsync({
        type: 'uint8array',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });
      const resp: WorkerResponse = {
        id: req.id,
        ok: true,
        bytes: zipBytes,
        durationMs: performance.now() - startedAt,
        outputCount: req.files.length,
      };
      self.postMessage(resp, { transfer: [zipBytes.buffer] });
      return;
    }
  } catch (err) {
    const resp: WorkerResponse = {
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : 'Worker processing failed.',
    };
    self.postMessage(resp);
  }
};

import {
  PDFArray,
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFDropdown,
  PDFHexString,
  PDFName,
  PDFRawStream,
  PDFString,
  PDFTextField,
  StandardFonts,
  decodePDFRawStream,
  degrees,
  rgb,
} from 'pdf-lib';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import JSZip from 'jszip';

async function getPdfJs() {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();
  return pdfjsLib;
}

// ============================================================================
// 1. Structural & Imposition Transformations (100% Vector pdf-lib)
// ============================================================================

export async function reversePdfPages(bytes: Uint8Array): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const indices = src.getPageIndices().reverse();
  const copied = await out.copyPages(src, indices);
  copied.forEach((p) => out.addPage(p));
  return out.save({ useObjectStreams: true });
}

export async function rotatePdfCustomDegrees(
  bytes: Uint8Array,
  angleDeg: number,
  pageIndices?: number[],
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const targets = new Set(pageIndices ?? src.getPageIndices());

  for (let i = 0; i < src.getPageCount(); i++) {
    const srcPage = src.getPage(i);
    const { width, height } = srcPage.getSize();

    if (!targets.has(i) || Math.abs(angleDeg % 360) < 0.01) {
      const [copied] = await out.copyPages(src, [i]);
      out.addPage(copied);
      continue;
    }

    // For multiples of 90°, use native PDF page rotation; otherwise embed & transform
    const normalized = ((angleDeg % 360) + 360) % 360;
    if (
      normalized === 90 ||
      normalized === 180 ||
      normalized === 270
    ) {
      const [copied] = await out.copyPages(src, [i]);
      const current = copied.getRotation().angle;
      copied.setRotation(degrees(current + normalized));
      out.addPage(copied);
    } else {
      const embedded = await out.embedPage(srcPage);
      const rad = (angleDeg * Math.PI) / 180;
      const newPage = out.addPage([width, height]);
      const cx = width / 2;
      const cy = height / 2;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const drawX = cx - (width / 2) * cos + (height / 2) * sin;
      const drawY = cy - (width / 2) * sin - (height / 2) * cos;
      newPage.drawPage(embedded, {
        x: drawX,
        y: drawY,
        width,
        height,
        rotate: degrees(angleDeg),
      });
    }
  }
  return out.save({ useObjectStreams: true });
}

export async function insertBlankPageIntoPdf(
  bytes: Uint8Array,
  insertAtOneBased: number,
  preset: 'match' | 'a4' | 'letter' = 'match',
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const total = src.getPageCount();
  const clampedPos = Math.max(0, Math.min(total, insertAtOneBased - 1));

  let blankW = 595.28;
  let blankH = 841.89;
  if (preset === 'letter') {
    blankW = 612;
    blankH = 792;
  } else if (preset === 'match' && total > 0) {
    const refPage = src.getPage(Math.min(clampedPos, total - 1));
    const size = refPage.getSize();
    blankW = size.width;
    blankH = size.height;
  }

  for (let i = 0; i <= total; i++) {
    if (i === clampedPos) {
      out.addPage([blankW, blankH]);
    }
    if (i < total) {
      const [copied] = await out.copyPages(src, [i]);
      out.addPage(copied);
    }
  }

  return out.save({ useObjectStreams: true });
}

export async function dividePdfPages(
  bytes: Uint8Array,
  direction: 'vertical' | 'horizontal',
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();

  for (let i = 0; i < src.getPageCount(); i++) {
    const srcPage = src.getPage(i);
    const { width, height } = srcPage.getSize();

    if (direction === 'vertical') {
      const halfW = width / 2;
      const leftEmbed = await out.embedPage(srcPage, {
        left: 0,
        bottom: 0,
        right: halfW,
        top: height,
      });
      const rightEmbed = await out.embedPage(srcPage, {
        left: halfW,
        bottom: 0,
        right: width,
        top: height,
      });
      const p1 = out.addPage([halfW, height]);
      p1.drawPage(leftEmbed, { x: 0, y: 0 });
      const p2 = out.addPage([halfW, height]);
      p2.drawPage(rightEmbed, { x: 0, y: 0 });
    } else {
      const halfH = height / 2;
      const topEmbed = await out.embedPage(srcPage, {
        left: 0,
        bottom: halfH,
        right: width,
        top: height,
      });
      const bottomEmbed = await out.embedPage(srcPage, {
        left: 0,
        bottom: 0,
        right: width,
        top: halfH,
      });
      const p1 = out.addPage([width, halfH]);
      p1.drawPage(topEmbed, { x: 0, y: 0 });
      const p2 = out.addPage([width, halfH]);
      p2.drawPage(bottomEmbed, { x: 0, y: 0 });
    }
  }

  return out.save({ useObjectStreams: true });
}

export async function posterizePdfPages(
  bytes: Uint8Array,
  cols: number,
  rows: number,
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const safeCols = Math.max(1, Math.min(6, cols));
  const safeRows = Math.max(1, Math.min(6, rows));

  for (let i = 0; i < src.getPageCount(); i++) {
    const srcPage = src.getPage(i);
    const { width, height } = srcPage.getSize();
    const tileW = width / safeCols;
    const tileH = height / safeRows;

    for (let r = safeRows - 1; r >= 0; r--) {
      for (let c = 0; c < safeCols; c++) {
        const embedded = await out.embedPage(srcPage, {
          left: c * tileW,
          bottom: r * tileH,
          right: (c + 1) * tileW,
          top: (r + 1) * tileH,
        });
        const tilePage = out.addPage([tileW, tileH]);
        tilePage.drawPage(embedded, { x: 0, y: 0 });
      }
    }
  }

  return out.save({ useObjectStreams: true });
}

export async function nUpGridPdf(
  bytes: Uint8Array,
  cols: number,
  rows: number,
  spacingPt = 16,
  landscape = true,
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();

  const sheetW = landscape ? 841.89 : 595.28;
  const sheetH = landscape ? 595.28 : 841.89;
  const perSheet = Math.max(1, cols * rows);
  const margin = Math.max(8, spacingPt);

  const cellW = (sheetW - margin * (cols + 1)) / cols;
  const cellH = (sheetH - margin * (rows + 1)) / rows;

  const totalPages = src.getPageCount();
  for (let start = 0; start < totalPages; start += perSheet) {
    const sheet = out.addPage([sheetW, sheetH]);
    for (let slot = 0; slot < perSheet; slot++) {
      const idx = start + slot;
      if (idx >= totalPages) break;

      const srcPage = src.getPage(idx);
      const embedded = await out.embedPage(srcPage);
      const scale = Math.min(cellW / embedded.width, cellH / embedded.height);
      const drawW = embedded.width * scale;
      const drawH = embedded.height * scale;

      const col = slot % cols;
      const row = Math.floor(slot / cols);
      const cellX = margin + col * (cellW + margin);
      const cellY = sheetH - margin - (row + 1) * cellH - row * margin;

      sheet.drawPage(embedded, {
        x: cellX + (cellW - drawW) / 2,
        y: cellY + (cellH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }

  return out.save({ useObjectStreams: true });
}

export async function combineToSingleContinuousPage(
  bytes: Uint8Array,
  gapPt = 16,
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const count = src.getPageCount();
  if (count === 0) return out.save();

  const embeddedPages = [];
  let maxW = 0;
  let totalH = 0;
  for (let i = 0; i < count; i++) {
    const emb = await out.embedPage(src.getPage(i));
    embeddedPages.push(emb);
    maxW = Math.max(maxW, emb.width);
    totalH += emb.height + (i < count - 1 ? gapPt : 0);
  }

  const singlePage = out.addPage([Math.max(100, maxW), Math.max(100, totalH)]);
  let cursorY = totalH;
  for (const emb of embeddedPages) {
    cursorY -= emb.height;
    singlePage.drawPage(emb, {
      x: (maxW - emb.width) / 2,
      y: cursorY,
      width: emb.width,
      height: emb.height,
    });
    cursorY -= gapPt;
  }

  return out.save({ useObjectStreams: true });
}

export function computeBookletOrder(pageCount: number): number[] {
  const padded = Math.ceil(pageCount / 4) * 4;
  const order: number[] = [];
  let left = 1;
  let right = padded;
  while (left < right) {
    // Front of sheet: [right, left]
    order.push(right <= pageCount ? right - 1 : -1);
    order.push(left <= pageCount ? left - 1 : -1);
    // Back of sheet: [left + 1, right - 1]
    order.push(left + 1 <= pageCount ? left : -1);
    order.push(right - 1 <= pageCount ? right - 2 : -1);
    left += 2;
    right -= 2;
  }
  return order;
}

export async function buildBookletPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const order = computeBookletOrder(src.getPageCount());
  const sheetW = 841.89; // A4 Landscape
  const sheetH = 595.28;
  const halfW = sheetW / 2;

  for (let i = 0; i < order.length; i += 2) {
    const sheet = out.addPage([sheetW, sheetH]);
    for (let side = 0; side < 2; side++) {
      const pageIndex = order[i + side];
      if (pageIndex < 0) continue;
      const emb = await out.embedPage(src.getPage(pageIndex));
      const scale = Math.min((halfW - 24) / emb.width, (sheetH - 24) / emb.height);
      const drawW = emb.width * scale;
      const drawH = emb.height * scale;
      const xOffset = side === 0 ? 0 : halfW;
      sheet.drawPage(emb, {
        x: xOffset + (halfW - drawW) / 2,
        y: (sheetH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }

  return out.save({ useObjectStreams: true });
}

export async function standardizePageSizePdf(
  bytes: Uint8Array,
  preset: 'a4' | 'letter' | 'legal',
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const target =
    preset === 'a4'
      ? { w: 595.28, h: 841.89 }
      : preset === 'letter'
        ? { w: 612, h: 792 }
        : { w: 612, h: 1008 };

  for (let i = 0; i < src.getPageCount(); i++) {
    const emb = await out.embedPage(src.getPage(i));
    const isLandscape = emb.width > emb.height;
    const pageW = isLandscape ? target.h : target.w;
    const pageH = isLandscape ? target.w : target.h;
    const scale = Math.min(pageW / emb.width, pageH / emb.height);
    const drawW = emb.width * scale;
    const drawH = emb.height * scale;
    const page = out.addPage([pageW, pageH]);
    page.drawPage(emb, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return out.save({ useObjectStreams: true });
}

export async function cropPdfMargins(
  bytes: Uint8Array,
  margins: { top: number; right: number; bottom: number; left: number },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const newW = Math.max(40, width - margins.left - margins.right);
    const newH = Math.max(40, height - margins.top - margins.bottom);
    page.setCropBox(margins.left, margins.bottom, newW, newH);
    page.setMediaBox(margins.left, margins.bottom, newW, newH);
  }
  return doc.save({ useObjectStreams: true });
}

// ============================================================================
// 2. Annotations, Stamps, Signatures, Header/Footer, Forms, Security
// ============================================================================

export async function addHeaderFooterToPdf(
  bytes: Uint8Array,
  options: { headerText: string; footerText: string; includeDate: boolean; includePageNumbers: boolean },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const dateLabel = new Date().toISOString().slice(0, 10);

  pages.forEach((page, idx) => {
    const { height } = page.getSize();
    const header = [
      options.headerText.trim(),
      options.includeDate ? dateLabel : '',
    ]
      .filter(Boolean)
      .join('  ·  ');

    const footerParts = [
      options.footerText.trim(),
      options.includePageNumbers ? `Page ${idx + 1} of ${pages.length}` : '',
    ].filter(Boolean);
    const footer = footerParts.join('  ·  ');

    if (header) {
      page.drawText(header, {
        x: 36,
        y: Math.max(20, height - 28),
        size: 9.5,
        font,
        color: rgb(0.32, 0.32, 0.38),
      });
    }

    if (footer) {
      page.drawText(footer, {
        x: 36,
        y: 22,
        size: 9.5,
        font,
        color: rgb(0.32, 0.32, 0.38),
      });
    }
  });

  return doc.save({ useObjectStreams: true });
}

export async function stampOrSignPdf(
  bytes: Uint8Array,
  options: {
    pageIndex: number; // -1 means all pages
    kind: 'signature-png' | 'stamp' | 'text';
    pngBytes?: Uint8Array;
    text?: string;
    xPercent: number;
    yPercent: number;
    colorHex?: string;
  },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  const embeddedSig =
    options.kind === 'signature-png' && options.pngBytes
      ? await doc.embedPng(options.pngBytes)
      : null;

  const parseHex = (hex = '#8B5CF6') => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return rgb(0.55, 0.36, 0.96);
    return rgb(
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255,
    );
  };

  const pages = doc.getPages();
  pages.forEach((page, idx) => {
    if (options.pageIndex >= 0 && idx !== options.pageIndex) return;
    const { width, height } = page.getSize();
    const x = Math.max(24, Math.min(width - 140, (options.xPercent / 100) * width));
    const y = Math.max(24, Math.min(height - 60, (1 - options.yPercent / 100) * height));

    if (embeddedSig) {
      const targetW = 150;
      const scale = targetW / Math.max(1, embeddedSig.width);
      page.drawImage(embeddedSig, {
        x,
        y,
        width: targetW,
        height: embeddedSig.height * scale,
      });
    } else if (options.kind === 'stamp') {
      const label = (options.text || 'APPROVED').toUpperCase();
      const tint = parseHex(options.colorHex || '#8B5CF6');
      const tw = fontBold.widthOfTextAtSize(label, 14);
      page.drawRectangle({
        x: x - 10,
        y: y - 8,
        width: tw + 20,
        height: 28,
        borderWidth: 2,
        borderColor: tint,
        color: tint,
        opacity: 0.1,
      });
      page.drawText(label, {
        x,
        y,
        size: 14,
        font: fontBold,
        color: tint,
      });
    } else if (options.text?.trim()) {
      page.drawText(options.text.trim(), {
        x,
        y,
        size: 13,
        font: fontRegular,
        color: parseHex(options.colorHex || '#18181B'),
      });
    }
  });

  return doc.save({ useObjectStreams: true });
}

export async function sanitizeCleanPdf(
  bytes: Uint8Array,
  options: {
    removeAnnotations: boolean;
    stripMetadata: boolean;
    removeScripts: boolean;
    flattenForms: boolean;
  },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });

  if (options.flattenForms) {
    try {
      doc.getForm().flatten();
    } catch {
      // Document may not contain AcroForm dictionary
    }
  }

  if (options.removeAnnotations) {
    for (const page of doc.getPages()) {
      page.node.delete(PDFName.of('Annots'));
    }
  }

  if (options.removeScripts) {
    doc.catalog.delete(PDFName.of('OpenAction'));
    doc.catalog.delete(PDFName.of('AA'));
    const names = doc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
    if (names) {
      names.delete(PDFName.of('JavaScript'));
    }
  }

  if (options.stripMetadata) {
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setCreator('');
    doc.setProducer('');
    doc.catalog.delete(PDFName.of('Metadata'));
  }

  return doc.save({ useObjectStreams: true });
}

export async function generateTableOfContentsPdf(
  bytes: Uint8Array,
  entries: Array<{ title: string; pageOneBased: number }>,
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const fontBold = await out.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await out.embedFont(StandardFonts.Helvetica);

  const tocPage = out.addPage([595.28, 841.89]);
  const { width, height } = tocPage.getSize();
  tocPage.drawText('Table of Contents', {
    x: 48,
    y: height - 64,
    size: 20,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.14),
  });

  let y = height - 108;
  for (const item of entries) {
    if (y < 60) break;
    const titleText = item.title.trim() || `Section (Page ${item.pageOneBased})`;
    const pageText = String(item.pageOneBased + 1); // shifted by TOC page
    tocPage.drawText(titleText, {
      x: 48,
      y,
      size: 11.5,
      font: fontRegular,
      color: rgb(0.18, 0.18, 0.24),
    });
    tocPage.drawText(pageText, {
      x: width - 64,
      y,
      size: 11.5,
      font: fontBold,
      color: rgb(0.45, 0.26, 0.88),
    });
    y -= 24;
  }

  const copied = await out.copyPages(src, src.getPageIndices());
  copied.forEach((p) => out.addPage(p));
  return out.save({ useObjectStreams: true });
}

// ============================================================================
// 3. Forms Inspection, Creation, Filling
// ============================================================================

export interface InspectedFormField {
  name: string;
  kind: 'text' | 'checkbox' | 'dropdown' | 'other';
  value: string | boolean;
  options?: string[];
}

export async function inspectPdfFormFields(
  bytes: Uint8Array,
): Promise<InspectedFormField[]> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  return form.getFields().map((field) => {
    const name = field.getName();
    if (field instanceof PDFTextField) {
      return { name, kind: 'text', value: field.getText() ?? '' };
    }
    if (field instanceof PDFCheckBox) {
      return { name, kind: 'checkbox', value: field.isChecked() };
    }
    if (field instanceof PDFDropdown) {
      return {
        name,
        kind: 'dropdown',
        value: field.getSelected()[0] ?? '',
        options: field.getOptions(),
      };
    }
    return { name, kind: 'other', value: '' };
  });
}

export async function fillPdfFormFields(
  bytes: Uint8Array,
  updates: Record<string, string | boolean>,
  flattenAfterFill: boolean,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  for (const field of form.getFields()) {
    const val = updates[field.getName()];
    if (val === undefined) continue;
    if (field instanceof PDFTextField && typeof val === 'string') {
      field.setText(val);
    } else if (field instanceof PDFCheckBox && typeof val === 'boolean') {
      if (val) field.check();
      else field.uncheck();
    } else if (field instanceof PDFDropdown && typeof val === 'string') {
      if (val) field.select(val);
    }
  }
  if (flattenAfterFill) form.flatten();
  return doc.save({ useObjectStreams: true });
}

export async function addFormFieldToPdf(
  bytes: Uint8Array,
  spec: {
    pageIndex: number;
    kind: 'text' | 'checkbox' | 'dropdown';
    fieldName: string;
    label: string;
    optionsCsv?: string;
    x: number;
    y: number;
  },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.getPage(Math.max(0, Math.min(doc.getPageCount() - 1, spec.pageIndex)));

  if (spec.label.trim()) {
    page.drawText(spec.label.trim(), {
      x: spec.x,
      y: spec.y + 28,
      size: 10,
      font,
      color: rgb(0.2, 0.2, 0.24),
    });
  }

  const safeName = spec.fieldName.trim() || `field_${Date.now()}`;
  if (spec.kind === 'text') {
    const tf = form.createTextField(safeName);
    tf.addToPage(page, { x: spec.x, y: spec.y, width: 200, height: 22 });
  } else if (spec.kind === 'checkbox') {
    const cb = form.createCheckBox(safeName);
    cb.addToPage(page, { x: spec.x, y: spec.y, width: 18, height: 18 });
  } else {
    const dd = form.createDropdown(safeName);
    const opts = (spec.optionsCsv || 'Option A, Option B')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    dd.addOptions(opts.length ? opts : ['Option A', 'Option B']);
    dd.addToPage(page, { x: spec.x, y: spec.y, width: 200, height: 22 });
  }

  return doc.save({ useObjectStreams: true });
}

// ============================================================================
// 4. Embedded Attachments & OCG Layers
// ============================================================================

export interface PdfAttachmentEntry {
  name: string;
  size: number;
  bytes: Uint8Array;
}

function decodePdfString(obj: unknown): string {
  if (obj instanceof PDFString || obj instanceof PDFHexString) {
    return obj.decodeText();
  }
  return '';
}

export async function listPdfAttachments(
  bytes: Uint8Array,
): Promise<PdfAttachmentEntry[]> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const namesDict = doc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
  if (!namesDict) return [];
  const embeddedDict = namesDict.lookupMaybe(PDFName.of('EmbeddedFiles'), PDFDict);
  if (!embeddedDict) return [];
  const namesArr = embeddedDict.lookupMaybe(PDFName.of('Names'), PDFArray);
  if (!namesArr) return [];

  const entries: PdfAttachmentEntry[] = [];
  for (let i = 0; i < namesArr.size(); i += 2) {
    const rawName = doc.context.lookup(namesArr.get(i));
    const fileSpec = doc.context.lookupMaybe(namesArr.get(i + 1), PDFDict);
    if (!fileSpec) continue;
    const ef = fileSpec.lookupMaybe(PDFName.of('EF'), PDFDict);
    if (!ef) continue;
    const stream = ef.lookup(PDFName.of('F'));
    if (!(stream instanceof PDFRawStream)) continue;
    const decoded = decodePDFRawStream(stream).decode();
    const filename =
      decodePdfString(fileSpec.get(PDFName.of('UF'))) ||
      decodePdfString(fileSpec.get(PDFName.of('F'))) ||
      decodePdfString(rawName) ||
      `attachment_${entries.length + 1}`;
    entries.push({
      name: filename,
      size: decoded.byteLength,
      bytes: decoded,
    });
  }
  return entries;
}

export async function attachFileToPdf(
  pdfBytes: Uint8Array,
  attachmentBytes: Uint8Array,
  filename: string,
  mimeType: string,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  await doc.attach(attachmentBytes, filename, {
    mimeType: mimeType || 'application/octet-stream',
    description: `Attached via PDFX (${filename})`,
    creationDate: new Date(),
    modificationDate: new Date(),
  });
  return doc.save({ useObjectStreams: true });
}

export async function inspectOcgLayers(bytes: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const ocProps = doc.catalog.lookupMaybe(PDFName.of('OCProperties'), PDFDict);
  if (!ocProps) return [];
  const ocgs = ocProps.lookupMaybe(PDFName.of('OCGs'), PDFArray);
  if (!ocgs) return [];
  const names: string[] = [];
  for (let i = 0; i < ocgs.size(); i++) {
    const ocgDict = doc.context.lookupMaybe(ocgs.get(i), PDFDict);
    if (!ocgDict) continue;
    const label = decodePdfString(ocgDict.get(PDFName.of('Name')));
    names.push(label || `Layer ${i + 1}`);
  }
  return names;
}

// ============================================================================
// 5. Pixel Appearance (Invert / Greyscale / Background Tint / Blank Scan / Diff)
// ============================================================================

export async function transformPdfAppearance(
  bytes: Uint8Array,
  mode: 'invert' | 'greyscale' | 'background' | 'tint',
  hexColor = '#18181B',
): Promise<Uint8Array> {
  if (mode === 'background') {
    const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const out = await PDFDocument.create();
    const clean = hexColor.replace('#', '');
    const r = parseInt(clean.slice(0, 2) || '18', 16) / 255;
    const g = parseInt(clean.slice(2, 4) || '18', 16) / 255;
    const b = parseInt(clean.slice(4, 6) || '1B', 16) / 255;

    for (let i = 0; i < src.getPageCount(); i++) {
      const emb = await out.embedPage(src.getPage(i));
      const page = out.addPage([emb.width, emb.height]);
      page.drawRectangle({
        x: 0,
        y: 0,
        width: emb.width,
        height: emb.height,
        color: rgb(r, g, b),
      });
      page.drawPage(emb, { x: 0, y: 0 });
    }
    return out.save({ useObjectStreams: true });
  }

  const pdfjsLib = await getPdfJs();
  const copy = new Uint8Array(bytes);
  const pdfJs = await pdfjsLib.getDocument({ data: copy }).promise;
  const out = await PDFDocument.create();

  const clean = hexColor.replace('#', '');
  const tintR = parseInt(clean.slice(0, 2) || '8B', 16);
  const tintG = parseInt(clean.slice(2, 4) || '5C', 16);
  const tintB = parseInt(clean.slice(4, 6) || 'F6', 16);

  for (let i = 1; i <= pdfJs.numPages; i++) {
    const page = await pdfJs.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: 1.5 });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    for (let p = 0; p < d.length; p += 4) {
      if (mode === 'invert') {
        d[p] = 255 - d[p];
        d[p + 1] = 255 - d[p + 1];
        d[p + 2] = 255 - d[p + 2];
      } else if (mode === 'greyscale') {
        const lum = Math.round(0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]);
        d[p] = lum;
        d[p + 1] = lum;
        d[p + 2] = lum;
      } else if (mode === 'tint') {
        // Map dark ink pixels toward chosen color while preserving white paper
        const lum = (0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) / 255;
        const inkStrength = 1 - lum;
        d[p] = Math.round(255 * (1 - inkStrength) + tintR * inkStrength);
        d[p + 1] = Math.round(255 * (1 - inkStrength) + tintG * inkStrength);
        d[p + 2] = Math.round(255 * (1 - inkStrength) + tintB * inkStrength);
      }
    }
    ctx.putImageData(imgData, 0, 0);

    const jpgBlob = await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('Encode failed'))), 'image/jpeg', 0.88),
    );
    const embedded = await out.embedJpg(new Uint8Array(await jpgBlob.arrayBuffer()));
    const outPage = out.addPage([baseVp.width, baseVp.height]);
    outPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: baseVp.width,
      height: baseVp.height,
    });
    page.cleanup();
  }

  await pdfJs.destroy();
  return out.save({ useObjectStreams: true });
}

export async function removeBlankPagesFromPdf(
  bytes: Uint8Array,
): Promise<{ pdfBytes: Uint8Array; removedPages: number[]; keptCount: number }> {
  const pdfjsLib = await getPdfJs();
  const copy = new Uint8Array(bytes);
  const pdfJs = await pdfjsLib.getDocument({ data: copy }).promise;
  const removedPages: number[] = [];
  const keptIndices: number[] = [];

  for (let i = 1; i <= pdfJs.numPages; i++) {
    const page = await pdfJs.getPage(i);
    const textContent = await page.getTextContent();
    const hasText = textContent.items.some(
      (item) => 'str' in item && item.str.trim().length > 0,
    );

    let hasVisualContent = hasText;
    if (!hasVisualContent) {
      const vp = page.getViewport({ scale: 0.35 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(vp.width));
      canvas.height = Math.max(1, Math.floor(vp.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let nonWhitePixels = 0;
        for (let p = 0; p < data.length; p += 4) {
          if (data[p] < 245 || data[p + 1] < 245 || data[p + 2] < 245) {
            nonWhitePixels++;
          }
        }
        hasVisualContent = nonWhitePixels > (canvas.width * canvas.height) * 0.002;
      }
    }

    if (hasVisualContent) {
      keptIndices.push(i - 1);
    } else {
      removedPages.push(i);
    }
    page.cleanup();
  }
  await pdfJs.destroy();

  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const safeIndices = keptIndices.length > 0 ? keptIndices : [0];
  const copied = await out.copyPages(src, safeIndices);
  copied.forEach((p) => out.addPage(p));
  return {
    pdfBytes: await out.save({ useObjectStreams: true }),
    removedPages,
    keptCount: out.getPageCount(),
  };
}

export async function compareTwoPdfsVisual(
  bytesA: Uint8Array,
  bytesB: Uint8Array,
  pageOneBased: number,
): Promise<{
  leftUrl: string;
  rightUrl: string;
  diffUrl: string;
  diffPercent: number;
  totalPagesMax: number;
}> {
  const pdfjsLib = await getPdfJs();
  const docA = await pdfjsLib.getDocument({ data: new Uint8Array(bytesA) }).promise;
  const docB = await pdfjsLib.getDocument({ data: new Uint8Array(bytesB) }).promise;
  const totalPagesMax = Math.max(docA.numPages, docB.numPages);

  const renderPage = async (doc: PDFDocumentProxy, pageNum: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 680;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (pageNum <= doc.numPages) {
      const page = await doc.getPage(pageNum);
      const baseVp = page.getViewport({ scale: 1 });
      const scale = Math.min(canvas.width / baseVp.width, canvas.height / baseVp.height);
      const vp = page.getViewport({ scale });
      canvas.width = Math.max(1, Math.floor(vp.width));
      canvas.height = Math.max(1, Math.floor(vp.height));
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
      page.cleanup();
    }
    return canvas;
  };

  const cA = await renderPage(docA, pageOneBased);
  const cB = await renderPage(docB, pageOneBased);
  await docA.destroy();
  await docB.destroy();

  const w = Math.max(cA.width, cB.width);
  const h = Math.max(cA.height, cB.height);
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const diffCtx = diffCanvas.getContext('2d')!;

  const dataA = cA.getContext('2d')!.getImageData(0, 0, cA.width, cA.height);
  const dataB = cB.getContext('2d')!.getImageData(0, 0, cB.width, cB.height);
  const outImg = diffCtx.createImageData(w, h);

  let changedPixels = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const outIdx = (y * w + x) * 4;
      const inA = x < cA.width && y < cA.height ? (y * cA.width + x) * 4 : -1;
      const inB = x < cB.width && y < cB.height ? (y * cB.width + x) * 4 : -1;

      const rA = inA >= 0 ? dataA.data[inA] : 255;
      const gA = inA >= 0 ? dataA.data[inA + 1] : 255;
      const bA = inA >= 0 ? dataA.data[inA + 2] : 255;
      const rB = inB >= 0 ? dataB.data[inB] : 255;
      const gB = inB >= 0 ? dataB.data[inB + 1] : 255;
      const bB = inB >= 0 ? dataB.data[inB + 2] : 255;

      const delta = Math.abs(rA - rB) + Math.abs(gA - gB) + Math.abs(bA - bB);
      if (delta > 36) {
        changedPixels++;
        outImg.data[outIdx] = 168;
        outImg.data[outIdx + 1] = 85;
        outImg.data[outIdx + 2] = 247;
        outImg.data[outIdx + 3] = 255;
      } else {
        const muted = Math.round((rA + gA + bA) / 3);
        outImg.data[outIdx] = muted;
        outImg.data[outIdx + 1] = muted;
        outImg.data[outIdx + 2] = muted;
        outImg.data[outIdx + 3] = 255;
      }
    }
  }
  diffCtx.putImageData(outImg, 0, 0);

  return {
    leftUrl: cA.toDataURL('image/png'),
    rightUrl: cB.toDataURL('image/png'),
    diffUrl: diffCanvas.toDataURL('image/png'),
    diffPercent: Number(((changedPixels / Math.max(1, w * h)) * 100).toFixed(2)),
    totalPagesMax,
  };
}

// ============================================================================
// 6. Convert FROM PDF (BMP, TIFF, JSON, Tables/CSV, DOCX, PPTX, PDF/A)
// ============================================================================

export function encodeBmpFromImageData(img: ImageData): Uint8Array {
  const { width, height, data } = img;
  const rowStride = Math.ceil((width * 3) / 4) * 4;
  const pixelArraySize = rowStride * height;
  const fileSize = 54 + pixelArraySize;
  const buf = new Uint8Array(fileSize);
  const view = new DataView(buf.buffer);

  // BITMAPFILEHEADER
  buf[0] = 0x42; // 'B'
  buf[1] = 0x4d; // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelArraySize, true);

  for (let y = 0; y < height; y++) {
    const srcY = height - 1 - y; // BMP is bottom-up
    const rowStart = 54 + y * rowStride;
    for (let x = 0; x < width; x++) {
      const s = (srcY * width + x) * 4;
      const d = rowStart + x * 3;
      buf[d] = data[s + 2];
      buf[d + 1] = data[s + 1];
      buf[d + 2] = data[s];
    }
  }
  return buf;
}

export function encodeTiffFromImageData(img: ImageData): Uint8Array {
  const { width, height, data } = img;
  const rgbSize = width * height * 3;
  const headerSize = 8;
  const ifdEntries = 10;
  const ifdOffset = headerSize + rgbSize;
  const ifdSize = 2 + ifdEntries * 12 + 4;
  const bpsOffset = ifdOffset + ifdSize;
  const totalSize = bpsOffset + 6;

  const buf = new Uint8Array(totalSize);
  const view = new DataView(buf.buffer);

  // Little-endian TIFF header
  buf[0] = 0x49;
  buf[1] = 0x49;
  view.setUint16(2, 42, true);
  view.setUint32(4, ifdOffset, true);

  // RGB pixels
  for (let i = 0, p = 8; i < data.length; i += 4, p += 3) {
    buf[p] = data[i];
    buf[p + 1] = data[i + 1];
    buf[p + 2] = data[i + 2];
  }

  // BitsPerSample [8, 8, 8]
  view.setUint16(bpsOffset, 8, true);
  view.setUint16(bpsOffset + 2, 8, true);
  view.setUint16(bpsOffset + 4, 8, true);

  // IFD
  view.setUint16(ifdOffset, ifdEntries, true);
  const writeTag = (idx: number, tag: number, type: number, count: number, value: number) => {
    const off = ifdOffset + 2 + idx * 12;
    view.setUint16(off, tag, true);
    view.setUint16(off + 2, type, true);
    view.setUint32(off + 4, count, true);
    view.setUint32(off + 8, value, true);
  };

  writeTag(0, 256, 4, 1, width); // ImageWidth
  writeTag(1, 257, 4, 1, height); // ImageLength
  writeTag(2, 258, 3, 3, bpsOffset); // BitsPerSample
  writeTag(3, 259, 3, 1, 1); // Compression = None
  writeTag(4, 262, 3, 1, 2); // PhotometricInterpretation = RGB
  writeTag(5, 273, 4, 1, 8); // StripOffsets
  writeTag(6, 277, 3, 1, 3); // SamplesPerPixel
  writeTag(7, 278, 4, 1, height); // RowsPerStrip
  writeTag(8, 279, 4, 1, rgbSize); // StripByteCounts
  writeTag(9, 284, 3, 1, 1); // PlanarConfiguration = Chunky
  view.setUint32(ifdOffset + 2 + ifdEntries * 12, 0, true);

  return buf;
}

export async function exportPdfAsBmpOrTiffZip(
  bytes: Uint8Array,
  format: 'bmp' | 'tiff',
  baseName: string,
): Promise<Uint8Array> {
  const pdfjsLib = await getPdfJs();
  const pdfJs = await pdfjsLib.getDocument({ data: new Uint8Array(bytes) }).promise;
  const zip = new JSZip();

  for (let i = 1; i <= pdfJs.numPages; i++) {
    const page = await pdfJs.getPage(i);
    const vp = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const encoded =
      format === 'bmp'
        ? encodeBmpFromImageData(imgData)
        : encodeTiffFromImageData(imgData);
    const pad = String(i).padStart(3, '0');
    zip.file(`${baseName}_page-${pad}.${format}`, encoded);
    page.cleanup();
  }

  await pdfJs.destroy();
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export interface ExtractedPdfStructure {
  pageCount: number;
  metadata: Record<string, unknown>;
  pages: Array<{
    page: number;
    width: number;
    height: number;
    text: string;
    rows: string[][];
  }>;
}

export async function extractPdfStructureAndTables(
  bytes: Uint8Array,
): Promise<ExtractedPdfStructure> {
  const pdfjsLib = await getPdfJs();
  const pdfJs = await pdfjsLib.getDocument({ data: new Uint8Array(bytes) }).promise;
  let info: Record<string, unknown> = {};
  try {
    const meta = await pdfJs.getMetadata();
    info = (meta.info || {}) as Record<string, unknown>;
  } catch {
    info = {};
  }

  const pages: ExtractedPdfStructure['pages'] = [];

  for (let i = 1; i <= pdfJs.numPages; i++) {
    const page = await pdfJs.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();

    // Group items into visual rows by Y coordinate
    const rowBuckets = new Map<number, Array<{ x: number; str: string }>>();
    for (const item of tc.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const x = item.transform[4];
      const yBucket = Math.round(item.transform[5] / 6) * 6;
      const bucket = rowBuckets.get(yBucket) ?? [];
      bucket.push({ x, str: item.str.trim() });
      rowBuckets.set(yBucket, bucket);
    }

    const sortedYs = Array.from(rowBuckets.keys()).sort((a, b) => b - a);
    const rows = sortedYs.map((y) =>
      rowBuckets
        .get(y)!
        .sort((a, b) => a.x - b.x)
        .map((c) => c.str),
    );
    const text = rows.map((r) => r.join(' ')).join('\n');

    pages.push({
      page: i,
      width: Math.round(vp.width),
      height: Math.round(vp.height),
      text,
      rows,
    });
    page.cleanup();
  }

  await pdfJs.destroy();
  return { pageCount: pages.length, metadata: info, pages };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function buildDocxFromPdfBytes(bytes: Uint8Array): Promise<Uint8Array> {
  const structure = await extractPdfStructureAndTables(bytes);
  const paragraphs = structure.pages
    .flatMap((p) => [`Page ${p.page}`, ...p.text.split('\n'), ''])
    .map(
      (line) =>
        `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`,
    )
    .join('');

  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${paragraphs}<w:sectPr/></w:body>
</w:document>`,
  );

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export async function buildPptxFromPdfBytes(bytes: Uint8Array): Promise<Uint8Array> {
  const structure = await extractPdfStructureAndTables(bytes);
  const zip = new JSZip();

  const slideOverrides = structure.pages
    .map(
      (_, idx) =>
        `<Override PartName="/ppt/slides/slide${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
    )
    .join('');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${slideOverrides}
</Types>`,
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`,
  );

  const sldIds = structure.pages
    .map((_, idx) => `<p:sldId id="${256 + idx}" r:id="rId${idx + 1}"/>`)
    .join('');
  const presRels = structure.pages
    .map(
      (_, idx) =>
        `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${idx + 1}.xml"/>`,
    )
    .join('');

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldIdLst>${sldIds}</p:sldIdLst>
  <p:sldSz cx="9144000" cy="6858000"/>
</p:presentation>`,
  );
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${presRels}</Relationships>`,
  );

  structure.pages.forEach((p, idx) => {
    const paras = p.text
      .split('\n')
      .slice(0, 24)
      .map((line) => `<a:p><a:r><a:t>${escapeXml(line)}</a:t></a:r></a:p>`)
      .join('');
    zip.file(
      `ppt/slides/slide${idx + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree>
    <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
    <p:grpSpPr/>
    <p:sp>
      <p:nvSpPr><p:cNvPr id="2" name="SlideText"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
      <p:spPr><a:xfrm><a:off x="457200" y="457200"/><a:ext cx="8229600" cy="5943600"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      <p:txBody><a:bodyPr/><a:lstStyle/>${paras || '<a:p><a:r><a:t>(Blank Slide)</a:t></a:r></a:p>'}</p:txBody>
    </p:sp>
  </p:spTree></p:cSld>
</p:sld>`,
    );
  });

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

// ============================================================================
// 7. Convert TO PDF (TXT, JSON, Markdown, RTF, EML, SVG, BMP, CBZ, DOCX/XLSX/PPTX/EPUB/XPS)
// ============================================================================

async function renderLinesToPdf(
  title: string,
  lines: Array<{ text: string; bold?: boolean; color?: [number, number, number]; mono?: boolean }>,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setCreator('PDFX Converter');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.Courier);

  const pageW = 595.28;
  const pageH = 841.89;
  const marginX = 48;
  const maxChars = 84;

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - 56;

  page.drawText(title, {
    x: marginX,
    y,
    size: 14,
    font: fontBold,
    color: rgb(0.45, 0.26, 0.88),
  });
  y -= 28;

  for (const line of lines) {
    // Wrap long lines cleanly
    const raw = line.text.replace(/[^\x20-\x7E\t]/g, ' ');
    const chunks: string[] = [];
    if (raw.length === 0) {
      chunks.push('');
    } else {
      for (let i = 0; i < raw.length; i += maxChars) {
        chunks.push(raw.slice(i, i + maxChars));
      }
    }

    for (const chunk of chunks) {
      if (y < 48) {
        page = doc.addPage([pageW, pageH]);
        y = pageH - 52;
      }
      if (chunk.length > 0) {
        const font = line.mono ? fontMono : line.bold ? fontBold : fontRegular;
        const [r, g, b] = line.color ?? [0.14, 0.14, 0.18];
        page.drawText(chunk, {
          x: marginX,
          y,
          size: line.mono ? 9.5 : 10.5,
          font,
          color: rgb(r, g, b),
        });
      }
      y -= 15;
    }
  }

  return doc.save({ useObjectStreams: true });
}

export async function convertFileToPdf(file: File): Promise<Uint8Array> {
  const lower = file.name.toLowerCase();
  const rawBytes = new Uint8Array(await file.arrayBuffer());

  // 1. Vector/Raster images decoded through browser Canvas → PNG → PDF
  if (
    lower.endsWith('.svg') ||
    lower.endsWith('.bmp') ||
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.heic') ||
    lower.endsWith('.tiff') ||
    lower.endsWith('.tif')
  ) {
    const blob = new Blob([rawBytes], {
      type: lower.endsWith('.svg') ? 'image/svg+xml' : file.type || 'image/png',
    });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () =>
          reject(
            new Error(
              `Browser codec could not natively decode "${file.name}". Convert to PNG/JPG/SVG or use TXT/DOCX/CBZ.`,
            ),
          );
        el.src = url;
      });
      const w = img.naturalWidth || 800;
      const h = img.naturalHeight || 600;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const pngBlob = await new Promise<Blob>((res, rej) =>
        canvas.toBlob((b) => (b ? res(b) : rej(new Error('PNG encode failed'))), 'image/png'),
      );
      const doc = await PDFDocument.create();
      const embedded = await doc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
      const page = doc.addPage([embedded.width, embedded.height]);
      page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
      return doc.save({ useObjectStreams: true });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // 2. CBZ Comic Archive → image pages in PDF
  if (lower.endsWith('.cbz')) {
    const zip = await JSZip.loadAsync(rawBytes);
    const imgNames = Object.keys(zip.files)
      .filter((n) => /\.(jpe?g|png|webp)$/i.test(n) && !zip.files[n].dir)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (imgNames.length === 0) {
      throw new Error('No JPG/PNG/WebP images found inside CBZ archive.');
    }
    const doc = await PDFDocument.create();
    for (const name of imgNames) {
      const bytes = await zip.file(name)!.async('uint8array');
      const isJpg = /\.jpe?g$/i.test(name);
      if (isJpg) {
        const emb = await doc.embedJpg(bytes);
        const p = doc.addPage([emb.width, emb.height]);
        p.drawImage(emb, { x: 0, y: 0, width: emb.width, height: emb.height });
      } else {
        const emb = await doc.embedPng(bytes);
        const p = doc.addPage([emb.width, emb.height]);
        p.drawImage(emb, { x: 0, y: 0, width: emb.width, height: emb.height });
      }
    }
    return doc.save({ useObjectStreams: true });
  }

  // 3. ZIP-backed document formats (DOCX, XLSX, PPTX, EPUB, XPS)
  if (
    lower.endsWith('.docx') ||
    lower.endsWith('.xlsx') ||
    lower.endsWith('.pptx') ||
    lower.endsWith('.epub') ||
    lower.endsWith('.xps')
  ) {
    const zip = await JSZip.loadAsync(rawBytes);
    const xmlFiles = Object.keys(zip.files)
      .filter((n) => /\.(xml|xhtml|html|fpage)$/i.test(n) && !zip.files[n].dir)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const extractedLines: Array<{ text: string; bold?: boolean }> = [];
    const parser = new DOMParser();

    for (const name of xmlFiles) {
      if (
        lower.endsWith('.docx') &&
        !name.includes('document.xml')
      ) {
        continue;
      }
      if (
        lower.endsWith('.pptx') &&
        !name.startsWith('ppt/slides/slide')
      ) {
        continue;
      }
      const xmlStr = await zip.file(name)!.async('string');
      const dom = parser.parseFromString(xmlStr, 'text/xml');
      const rawText = (dom.documentElement.textContent || '').trim();
      if (rawText) {
        extractedLines.push({ text: `[${name}]`, bold: true });
        rawText.split(/\r?\n/).forEach((l) => {
          if (l.trim()) extractedLines.push({ text: l.trim() });
        });
        extractedLines.push({ text: '' });
      }
    }

    if (extractedLines.length === 0) {
      extractedLines.push({ text: `Converted archive document: ${file.name}` });
    }
    return renderLinesToPdf(file.name, extractedLines);
  }

  // 4. Text-based formats (TXT, JSON, Markdown, RTF, EML, CSV, fallback printable ASCII)
  const text = new TextDecoder('utf-8', { fatal: false }).decode(rawBytes);

  if (lower.endsWith('.json')) {
    let pretty = text;
    try {
      pretty = JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      pretty = text;
    }
    const lines = pretty.split(/\r?\n/).map((line) => {
      const isKey = /^\s*"[^"]+"\s*:/.test(line);
      return {
        text: line,
        mono: true,
        color: isKey ? ([0.45, 0.26, 0.88] as [number, number, number]) : ([0.14, 0.14, 0.18] as [number, number, number]),
      };
    });
    return renderLinesToPdf(file.name, lines);
  }

  if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
    const lines = text.split(/\r?\n/).map((line) => {
      if (/^#{1,3}\s+/.test(line)) {
        return {
          text: line.replace(/^#{1,6}\s+/, ''),
          bold: true,
          color: [0.45, 0.26, 0.88] as [number, number, number],
        };
      }
      return { text: line.replace(/[*`]/g, '') };
    });
    return renderLinesToPdf(file.name, lines);
  }

  if (lower.endsWith('.rtf')) {
    const stripped = text
      .replace(/\\par[d]?/g, '\n')
      .replace(/\\[a-z]+-?\d* ?/gi, '')
      .replace(/[{}]/g, '')
      .trim();
    return renderLinesToPdf(
      file.name,
      stripped.split(/\r?\n/).map((l) => ({ text: l })),
    );
  }

  // Plain TXT, EML, CSV, or printable extraction
  return renderLinesToPdf(
    file.name,
    text.split(/\r?\n/).map((l) => ({ text: l })),
  );
}

// ============================================================================
// 8. Web Crypto AES-256-GCM Offline Vault (Encrypt / Decrypt PDF)
// ============================================================================

export async function encryptPdfWithPassword(
  pdfBytes: Uint8Array,
  filename: string,
  password: string,
): Promise<Uint8Array> {
  if (!password) throw new Error('Enter a password to encrypt.');

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );

  const safeCopy = new Uint8Array(pdfBytes.byteLength);
  safeCopy.set(pdfBytes);
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, safeCopy),
  );

  const toB64 = (arr: Uint8Array) => {
    let bin = '';
    for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin);
  };

  const payload = JSON.stringify({
    format: 'PDFX-AES256-GCM-V1',
    filename,
    salt: toB64(salt),
    iv: toB64(iv),
    ciphertext: toB64(encrypted),
  });

  return new TextEncoder().encode(payload);
}

export async function decryptPdfVault(
  vaultBytes: Uint8Array,
  password: string,
): Promise<{ filename: string; pdfBytes: Uint8Array }> {
  const raw = new TextDecoder().decode(vaultBytes);
  const parsed = JSON.parse(raw) as {
    format?: string;
    filename: string;
    salt: string;
    iv: string;
    ciphertext: string;
  };
  if (parsed.format !== 'PDFX-AES256-GCM-V1') {
    throw new Error('Not a valid PDFX AES-256 encrypted vault file.');
  }

  const fromB64 = (b64: string) => {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };

  const salt = fromB64(parsed.salt);
  const iv = fromB64(parsed.iv);
  const ciphertext = fromB64(parsed.ciphertext);

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );

  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext,
    );
    return {
      filename: parsed.filename || 'decrypted.pdf',
      pdfBytes: new Uint8Array(decrypted),
    };
  } catch {
    throw new Error('Incorrect password or corrupted vault file.');
  }
}

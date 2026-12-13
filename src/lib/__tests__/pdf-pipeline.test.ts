import { describe, expect, it } from 'vitest';
import { PDFDocument, degrees } from 'pdf-lib';
import JSZip from 'jszip';
import {
  createSamplePdfBytes,
  ensureCollisionSafeFilename,
  formatBytes,
  formatDuration,
  isValidPdfBytes,
  parseSplitRangeGroups,
} from '../utils';

import {
  addFormFieldToPdf,
  attachFileToPdf,
  buildBookletPdf,
  combineToSingleContinuousPage,
  computeBookletOrder,
  dividePdfPages,
  encodeBmpFromImageData,
  encodeTiffFromImageData,
  fillPdfFormFields,
  inspectPdfFormFields,
  listPdfAttachments,
  nUpGridPdf,
  reversePdfPages,
  sanitizeCleanPdf,
} from '../advancedPdfTools';

import {
  buildXlsxFromMarkdown,
  extractTableFromLines,
  filterExcludedTokens,
  mergeLinesWithPolicy,
  parseMarkdownTables,
  type ExclusionRegion,
  type PositionedToken,
} from '../ocrEngine';

async function createLabeledPdf(pageCount: number, label: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 1; i <= pageCount; i += 1) {
    const page = doc.addPage([595, 842]);
    page.drawText(`${label} - Page ${i}`, { x: 40, y: 780, size: 14 });
  }
  return doc.save({ useObjectStreams: true });
}

describe('PDFX deterministic pipeline invariants', () => {
  it('parses valid single pages and ranges and rejects invalid bounds or syntax', () => {
    expect(parseSplitRangeGroups('1-2, 4', 4)).toEqual({
      groups: [[0, 1], [3]],
    });

    const outOfBounds = parseSplitRangeGroups('1-5', 4);
    expect(outOfBounds.groups).toEqual([]);
    expect(outOfBounds.error).toContain('exceeds document bounds');

    const reversed = parseSplitRangeGroups('3-2', 4);
    expect(reversed.groups).toEqual([]);
    expect(reversed.error).toContain('start greater than end');

    const malformed = parseSplitRangeGroups('1-a', 4);
    expect(malformed.groups).toEqual([]);
    expect(malformed.error).toBeDefined();

    const empty = parseSplitRangeGroups('   ', 4);
    expect(empty.groups).toEqual([]);
    expect(empty.error).toBeDefined();
  });

  it('resolves duplicate filenames deterministically without collision', () => {
    const used = new Set<string>();
    expect(ensureCollisionSafeFilename('report.pdf', used)).toBe('report.pdf');
    expect(ensureCollisionSafeFilename('report.pdf', used)).toBe('report (2).pdf');
    expect(ensureCollisionSafeFilename('REPORT.pdf', used)).toBe('REPORT (3).pdf');
  });

  it('formats byte sizes and durations deterministically', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatDuration(14.2)).toBe('14 ms');
    expect(formatDuration(1520)).toBe('1.52 s');
  });

  it('validates PDF headers and generates multi-page sample PDFs', async () => {
    const sample = await createSamplePdfBytes('Test Brief', 3);
    expect(await isValidPdfBytes(sample)).toBe(true);
    expect(await isValidPdfBytes(new Uint8Array([1, 2, 3, 4]))).toBe(false);

    const parsed = await PDFDocument.load(sample);
    expect(parsed.getPageCount()).toBe(3);
    expect(parsed.getTitle()).toBe('Test Brief');
  });

  it('merges PDFs sequentially and interleaved while preserving page count and rotation', async () => {
    const bytesA = await createLabeledPdf(2, 'DocA');
    const bytesB = await createLabeledPdf(3, 'DocB');

    const docA = await PDFDocument.load(bytesA);
    const docB = await PDFDocument.load(bytesB);

    // Sequential merge
    const sequential = await PDFDocument.create();
    for (const src of [docA, docB]) {
      const copied = await sequential.copyPages(src, src.getPageIndices());
      copied.forEach((p) => sequential.addPage(p));
    }
    expect(sequential.getPageCount()).toBe(5);

    // Interleaved merge (A1, B1, A2, B2, B3) with rotation on first page
    const interleaved = await PDFDocument.create();
    const maxPages = Math.max(docA.getPageCount(), docB.getPageCount());
    for (let i = 0; i < maxPages; i += 1) {
      if (i < docA.getPageCount()) {
        const [p] = await interleaved.copyPages(docA, [i]);
        if (i === 0) p.setRotation(degrees(90));
        interleaved.addPage(p);
      }
      if (i < docB.getPageCount()) {
        const [p] = await interleaved.copyPages(docB, [i]);
        interleaved.addPage(p);
      }
    }
    expect(interleaved.getPageCount()).toBe(5);
    expect(interleaved.getPage(0).getRotation().angle).toBe(90);
  });

  it('splits a PDF by range groups and bundles collision-safe PDFs inside a ZIP archive', async () => {
    const sourceBytes = await createLabeledPdf(4, 'Source');
    const sourceDoc = await PDFDocument.load(sourceBytes);
    const { groups } = parseSplitRangeGroups('1-2, 3-4, 1-2', 4);
    expect(groups).toHaveLength(3);

    const zip = new JSZip();
    const used = new Set<string>();

    for (const group of groups) {
      const part = await PDFDocument.create();
      const copied = await part.copyPages(sourceDoc, group);
      copied.forEach((p) => part.addPage(p));
      const partBytes = await part.save({ useObjectStreams: true });
      const rawName = `source_p${group[0] + 1}-${group[group.length - 1] + 1}.pdf`;
      zip.file(ensureCollisionSafeFilename(rawName, used), partBytes);
    }

    const zipBytes = await zip.generateAsync({ type: 'uint8array' });
    const reopened = await JSZip.loadAsync(zipBytes);
    const filenames = Object.keys(reopened.files).sort();

    expect(filenames).toEqual([
      'source_p1-2 (2).pdf',
      'source_p1-2.pdf',
      'source_p3-4.pdf',
    ]);

    const firstPartBytes = await reopened.file('source_p1-2.pdf')!.async('uint8array');
    const firstPartDoc = await PDFDocument.load(firstPartBytes);
    expect(firstPartDoc.getPageCount()).toBe(2);
  });

  it('performs reverse, divide, N-up, single-page stitching, and booklet imposition', async () => {
    const src4 = await createLabeledPdf(4, 'Impose');

    const reversed = await PDFDocument.load(await reversePdfPages(src4));
    expect(reversed.getPageCount()).toBe(4);

    const divided = await PDFDocument.load(await dividePdfPages(src4, 'vertical'));
    expect(divided.getPageCount()).toBe(8);

    const twoUp = await PDFDocument.load(await nUpGridPdf(src4, 2, 1, 12));
    expect(twoUp.getPageCount()).toBe(2);

    const single = await PDFDocument.load(await combineToSingleContinuousPage(src4, 10));
    expect(single.getPageCount()).toBe(1);

    expect(computeBookletOrder(4)).toEqual([3, 0, 1, 2]);
    const booklet = await PDFDocument.load(await buildBookletPdf(src4));
    expect(booklet.getPageCount()).toBe(2);
  });

  it('embeds/extracts attachments, creates/fills/flattens forms, and strips metadata', async () => {
    const basePdf = await createLabeledPdf(1, 'FormsAndAttachments');
    const noteBytes = new TextEncoder().encode('hello attachment');

    const withAttachment = await attachFileToPdf(
      basePdf,
      noteBytes,
      'notes.txt',
      'text/plain',
    );
    const listed = await listPdfAttachments(withAttachment);
    expect(listed).toHaveLength(1);
    expect(listed[0].name).toBe('notes.txt');
    expect(new TextDecoder().decode(listed[0].bytes)).toBe('hello attachment');

    const withField = await addFormFieldToPdf(basePdf, {
      pageIndex: 0,
      kind: 'text',
      fieldName: 'applicant',
      label: 'Applicant',
      x: 50,
      y: 200,
    });
    const inspected = await inspectPdfFormFields(withField);
    expect(inspected).toHaveLength(1);
    expect(inspected[0].name).toBe('applicant');

    const filled = await fillPdfFormFields(withField, { applicant: 'Oussama' }, true);
    const afterFlatten = await inspectPdfFormFields(filled);
    expect(afterFlatten).toHaveLength(0);

    const sanitized = await sanitizeCleanPdf(filled, {
      removeAnnotations: true,
      stripMetadata: true,
      removeScripts: true,
      flattenForms: true,
    });
    const cleanDoc = await PDFDocument.load(sanitized);
    expect(cleanDoc.getTitle() ?? '').toBe('');
  });

  it('encodes valid binary BMP and TIFF headers from ImageData', () => {
    const fakeImg = {
      width: 2,
      height: 2,
      data: new Uint8ClampedArray(16).fill(255),
    } as unknown as ImageData;

    const bmp = encodeBmpFromImageData(fakeImg);
    expect(bmp[0]).toBe(0x42);
    expect(bmp[1]).toBe(0x4d);

    const tiff = encodeTiffFromImageData(fakeImg);
    expect(tiff[0]).toBe(0x49);
    expect(tiff[1]).toBe(0x49);
    expect(tiff[2]).toBe(42);
  });

  it('merges OCR lines cleanly under guided/smart/none policies while keeping headings and lists intact', () => {
    const raw = [
      '# Architecture Overview',
      'Client-side OCR extracts',
      '中文English混合文本.',
      'Next sentence begins here.',
      '- First item',
      '- Second item',
    ];

    const guided = mergeLinesWithPolicy(raw, 'guided');
    expect(guided).toContain('# Architecture Overview');
    expect(guided).toContain('Client-side OCR extracts 中文 English 混合文本.');
    expect(guided).toContain('Next sentence begins here.');
    expect(guided).toContain('- First item\n\n- Second item');

    const smart = mergeLinesWithPolicy(['Short title.', 'Wrapped line'], 'smart');
    expect(smart).toBe('Short title.\n\nWrapped line');

    const none = mergeLinesWithPolicy(['Line one', 'Line two'], 'none');
    expect(none).toBe('Line one\nLine two');
  });

  it('extracts GFM tables via Draw-a-Table separator lines and filters exclusion regions', () => {
    const tokens: PositionedToken[] = [
      { text: 'CONFIDENTIAL WATERMARK', xPct: 30, yPct: 5, wPct: 30, hPct: 3 },
      { text: 'Item', xPct: 10, yPct: 20, wPct: 10, hPct: 3 },
      { text: 'Qty', xPct: 45, yPct: 20, wPct: 8, hPct: 3 },
      { text: 'Total', xPct: 75, yPct: 20, wPct: 10, hPct: 3 },
      { text: 'Widget A', xPct: 10, yPct: 35, wPct: 15, hPct: 3 },
      { text: '12', xPct: 45, yPct: 35, wPct: 5, hPct: 3 },
      { text: '240.50', xPct: 75, yPct: 35, wPct: 12, hPct: 3 },
    ];

    const regions: ExclusionRegion[] = [
      { id: 'hdr', pageIndex: 'all', xPct: 0, yPct: 0, wPct: 100, hPct: 12 },
    ];

    const filtered = filterExcludedTokens(tokens, regions, 0);
    expect(filtered.some((t) => t.text.includes('WATERMARK'))).toBe(false);

    const { markdown, rows } = extractTableFromLines(
      tokens,
      [35, 65],
      [28],
      regions,
      0,
    );
    expect(rows).toEqual([
      ['Item', 'Qty', 'Total'],
      ['Widget A', '12', '240.50'],
    ]);
    expect(markdown).toContain('| Item | Qty | Total |');
    expect(markdown).toContain('| --- | --- | --- |');
    expect(markdown).toContain('| Widget A | 12 | 240.50 |');
  });

  it('parses Markdown tables (ignoring fenced code) and generates valid OpenXML .xlsx workbooks', async () => {
    const md = [
      '## Page 2',
      '',
      '```markdown',
      '| Ignored | Code |',
      '| --- | --- |',
      '| foo | bar |',
      '```',
      '',
      '| **Metric** | Value |',
      '| --- | --- |',
      '| Pages | 42 |',
      '| Latency | 12.5 |',
    ].join('\n');

    const tables = parseMarkdownTables(md);
    expect(tables).toHaveLength(1);
    expect(tables[0].label).toBe('Page 2 1');
    expect(tables[0].headers).toEqual(['**Metric**', 'Value']);

    const { bytes, tableCount, rowCount } = await buildXlsxFromMarkdown(md, {
      tablesOnly: true,
      stripMdSyntax: true,
      writeNumeric: true,
    });
    expect(tableCount).toBe(1);
    expect(rowCount).toBe(2);

    const zip = await JSZip.loadAsync(bytes);
    const workbookXml = await zip.file('xl/workbook.xml')!.async('string');
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
    expect(workbookXml).toContain('Page 2 1');
    expect(sheetXml).toContain('Metric');
    expect(sheetXml).not.toContain('**Metric**');
    expect(sheetXml).toContain('<c r="B2" t="n"><v>42</v></c>');
    expect(sheetXml).toContain('<c r="B3" t="n"><v>12.5</v></c>');
  });
});

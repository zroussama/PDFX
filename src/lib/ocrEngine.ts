import JSZip from 'jszip';

export type PdfClassificationKind = 'TextBased' | 'Scanned' | 'ImageBased' | 'Mixed';
export type OcrModePolicy = 'hybrid' | 'force-ocr' | 'text-only';
export type ParagraphPolicy = 'guided' | 'smart' | 'none';
export type OcrLanguageCode = 'eng' | 'chi_sim' | 'eng+chi_sim' | 'fra';

export interface PositionedToken {
  text: string;
  xPct: number; // 0..100 left-to-right
  yPct: number; // 0..100 top-to-bottom
  wPct: number;
  hPct: number;
  confidence?: number;
}

export interface ExclusionRegion {
  id: string;
  pageIndex: number | 'all'; // 0-based or 'all'
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

export interface PageClassification {
  pageNumber: number; // 1-based
  textChars: number;
  needsOcr: boolean;
}

export interface PdfClassificationSummary {
  kind: PdfClassificationKind;
  totalPages: number;
  pagesNeedingOcr: number[]; // 1-based page numbers
  pages: PageClassification[];
  durationMs: number;
}

export interface OcrNotice {
  pageNumber: number;
  kind: 'skipped' | 'failed';
  message: string;
}

export interface PageExtractionResult {
  pageNumber: number;
  source: 'text-layer' | 'ocr' | 'skipped' | 'failed';
  confidence?: number;
  markdown: string;
  tokens: PositionedToken[];
}

export interface PdfOcrConversionResult {
  classification: PdfClassificationSummary;
  markdown: string;
  pages: PageExtractionResult[];
  notices: OcrNotice[];
  averageConfidence: number | null;
}

export interface ParsedMarkdownTable {
  id: string;
  label: string;
  headers: string[];
  rows: string[][];
}

async function getPdfJs() {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();
  return pdfjsLib;
}

/**
 * Normalize OCR/text strings: strip zero-width chars, collapse runs of spaces,
 * and normalize spacing between CJK and Latin tokens.
 */
export function cleanOcrText(input: string): string {
  return input
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/([\u4e00-\u9fff])([A-Za-z0-9])/g, '$1 $2')
    .replace(/([A-Za-z0-9])([\u4e00-\u9fff])/g, '$1 $2')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function filterExcludedTokens(
  tokens: PositionedToken[],
  regions: ExclusionRegion[],
  pageIndexZeroBased: number,
): PositionedToken[] {
  const active = regions.filter(
    (r) => r.pageIndex === 'all' || r.pageIndex === pageIndexZeroBased,
  );
  if (active.length === 0) return tokens;

  return tokens.filter((tok) => {
    const cx = tok.xPct + tok.wPct / 2;
    const cy = tok.yPct + tok.hPct / 2;
    return !active.some(
      (r) =>
        cx >= r.xPct &&
        cx <= r.xPct + r.wPct &&
        cy >= r.yPct &&
        cy <= r.yPct + r.hPct,
    );
  });
}

function groupTokensIntoLines(tokens: PositionedToken[]): PositionedToken[][] {
  if (tokens.length === 0) return [];
  const sorted = [...tokens].sort((a, b) => a.yPct - b.yPct || a.xPct - b.xPct);
  const lines: PositionedToken[][] = [];
  let current: PositionedToken[] = [];
  let currentY = -100;

  for (const tok of sorted) {
    const lineThreshold = Math.max(1.1, (tok.hPct || 1.4) * 0.65);
    if (current.length === 0 || Math.abs(tok.yPct - currentY) <= lineThreshold) {
      current.push(tok);
      currentY =
        current.reduce((sum, item) => sum + item.yPct, 0) / current.length;
    } else {
      current.sort((a, b) => a.xPct - b.xPct);
      lines.push(current);
      current = [tok];
      currentY = tok.yPct;
    }
  }
  if (current.length > 0) {
    current.sort((a, b) => a.xPct - b.xPct);
    lines.push(current);
  }
  return lines;
}

function isHeadingOrListOrTable(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return (
    /^#{1,6}\s/.test(trimmed) ||
    /^[-*•]\s/.test(trimmed) ||
    /^\d+[.)]\s/.test(trimmed) ||
    /^\|.*\|$/.test(trimmed)
  );
}

/**
 * Joins wrapped OCR/text lines into clean paragraphs according to the chosen policy
 * while keeping headings, lists, and Markdown tables intact.
 */
export function mergeLinesWithPolicy(
  rawLines: string[],
  policy: ParagraphPolicy,
): string {
  const cleaned = rawLines.map(cleanOcrText);
  if (policy === 'none') {
    return cleaned.filter(Boolean).join('\n');
  }

  const out: string[] = [];
  let buffer = '';

  const flush = () => {
    if (buffer.trim()) {
      out.push(buffer.trim());
      buffer = '';
    }
  };

  for (let i = 0; i < cleaned.length; i++) {
    const line = cleaned[i];
    if (!line) {
      flush();
      continue;
    }

    if (isHeadingOrListOrTable(line)) {
      flush();
      out.push(line);
      continue;
    }

    if (!buffer) {
      buffer = line;
      continue;
    }

    const endsSentence = /[.!?。！？:：]$/.test(buffer);
    if (policy === 'guided') {
      if (endsSentence && line.length > 0 && /^[A-Z0-9\u4e00-\u9fff]/.test(line)) {
        flush();
        buffer = line;
      } else if (buffer.endsWith('-')) {
        buffer = `${buffer.slice(0, -1)}${line}`;
      } else {
        buffer = `${buffer} ${line}`;
      }
    } else {
      // 'smart': aggressively join wrapped lines unless sentence clearly broke or line is short title
      if (endsSentence && buffer.length < 48) {
        flush();
        buffer = line;
      } else if (buffer.endsWith('-')) {
        buffer = `${buffer.slice(0, -1)}${line}`;
      } else {
        buffer = `${buffer} ${line}`;
      }
    }
  }
  flush();

  return out.join('\n\n');
}

export function tokensToMarkdown(
  tokens: PositionedToken[],
  policy: ParagraphPolicy,
): string {
  const lines = groupTokensIntoLines(tokens).map((lineTokens) => {
    // Detect tabular gaps within a single visual line
    let text = '';
    for (let i = 0; i < lineTokens.length; i++) {
      const curr = lineTokens[i];
      if (i === 0) {
        text = curr.text;
      } else {
        const prev = lineTokens[i - 1];
        const gap = curr.xPct - (prev.xPct + prev.wPct);
        text += gap > 4.5 ? `  ${curr.text}` : ` ${curr.text}`;
      }
    }
    return text;
  });

  return mergeLinesWithPolicy(lines, policy);
}

/**
 * Cut positioned text or OCR tokens into a GitHub-Flavored Markdown table
 * using user-drawn vertical (xPct) and horizontal (yPct) separator lines.
 */
export function extractTableFromLines(
  tokens: PositionedToken[],
  verticalXPcts: number[],
  horizontalYPcts: number[],
  regions: ExclusionRegion[] = [],
  pageIndexZeroBased = 0,
): { markdown: string; rows: string[][] } {
  const filtered = filterExcludedTokens(tokens, regions, pageIndexZeroBased);
  const xs = [...verticalXPcts]
    .filter((n) => Number.isFinite(n) && n > 0 && n < 100)
    .sort((a, b) => a - b);
  const ys = [...horizontalYPcts]
    .filter((n) => Number.isFinite(n) && n > 0 && n < 100)
    .sort((a, b) => a - b);

  const colBounds = [0, ...xs, 100];

  // If no horizontal lines were drawn, cluster naturally by visual lines
  let rowBands: Array<{ minY: number; maxY: number; items: PositionedToken[] }> = [];
  if (ys.length > 0) {
    const yBounds = [0, ...ys, 100];
    for (let r = 0; r < yBounds.length - 1; r++) {
      const minY = yBounds[r];
      const maxY = yBounds[r + 1];
      const items = filtered.filter((t) => {
        const cy = t.yPct + t.hPct / 2;
        return cy >= minY && cy < maxY;
      });
      if (items.length > 0) {
        rowBands.push({ minY, maxY, items });
      }
    }
  } else {
    const visualLines = groupTokensIntoLines(filtered);
    rowBands = visualLines.map((items) => ({
      minY: Math.min(...items.map((t) => t.yPct)),
      maxY: Math.max(...items.map((t) => t.yPct + t.hPct)),
      items,
    }));
  }

  const rows: string[][] = rowBands.map((band) => {
    const cells: string[] = [];
    for (let c = 0; c < colBounds.length - 1; c++) {
      const minX = colBounds[c];
      const maxX = colBounds[c + 1];
      const inCell = band.items
        .filter((t) => {
          const cx = t.xPct + t.wPct / 2;
          return cx >= minX && cx < maxX;
        })
        .sort((a, b) => a.yPct - b.yPct || a.xPct - b.xPct);
      const cellStr = cleanOcrText(inCell.map((t) => t.text).join(' ')).replace(
        /\|/g,
        '\\|',
      );
      cells.push(cellStr);
    }
    return cells;
  });

  // Drop rows that are completely empty
  const nonEmptyRows = rows.filter((r) => r.some((cell) => cell.length > 0));
  if (nonEmptyRows.length === 0) {
    return { markdown: '', rows: [] };
  }

  const colCount = nonEmptyRows[0].length;
  const header = nonEmptyRows[0];
  const separator = Array.from({ length: colCount }, () => '---');
  const body = nonEmptyRows.slice(1);

  const formatRow = (r: string[]) =>
    `| ${r.map((c) => c || ' ').join(' | ')} |`;

  const markdown = [
    formatRow(header),
    formatRow(separator),
    ...body.map(formatRow),
  ].join('\n');

  return { markdown, rows: nonEmptyRows };
}

/**
 * Classify a PDF in browser memory (~10-50ms) into TextBased / Scanned / ImageBased / Mixed
 * along with the exact list of 1-based pages requiring OCR.
 */
export async function classifyPdfPages(
  bytes: Uint8Array,
): Promise<PdfClassificationSummary> {
  const t0 = performance.now();
  const pdfjsLib = await getPdfJs();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) });
  const pdf = await loadingTask.promise;

  const pages: PageClassification[] = [];
  const pagesNeedingOcr: number[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    let textChars = 0;
    for (const item of tc.items) {
      if ('str' in item) {
        textChars += item.str.replace(/\s+/g, '').length;
      }
    }
    const needsOcr = textChars < 12;
    pages.push({ pageNumber: p, textChars, needsOcr });
    if (needsOcr) pagesNeedingOcr.push(p);
  }

  let kind: PdfClassificationKind = 'TextBased';
  if (pagesNeedingOcr.length === 0) {
    kind = 'TextBased';
  } else if (pagesNeedingOcr.length === pdf.numPages) {
    const totalChars = pages.reduce((s, p) => s + p.textChars, 0);
    kind = totalChars === 0 ? 'ImageBased' : 'Scanned';
  } else {
    kind = 'Mixed';
  }

  return {
    kind,
    totalPages: pdf.numPages,
    pagesNeedingOcr,
    pages,
    durationMs: performance.now() - t0,
  };
}

export async function extractPageTokensFromPdf(
  bytes: Uint8Array,
  pageNumberOneBased: number,
): Promise<PositionedToken[]> {
  const pdfjsLib = await getPdfJs();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(pageNumberOneBased);
  const vp = page.getViewport({ scale: 1 });
  const tc = await page.getTextContent();

  const tokens: PositionedToken[] = [];
  for (const item of tc.items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const tx = item.transform;
    const xPt = tx[4];
    const yPtTop = vp.height - tx[5];
    const fontHeightPt = Math.hypot(tx[2], tx[3]) || item.height || 10;
    const xPct = Math.max(0, Math.min(100, (xPt / vp.width) * 100));
    const yPct = Math.max(
      0,
      Math.min(100, ((yPtTop - fontHeightPt) / vp.height) * 100),
    );
    const wPct = Math.max(0.5, Math.min(100 - xPct, (item.width / vp.width) * 100));
    const hPct = Math.max(0.8, Math.min(20, (fontHeightPt / vp.height) * 100));

    tokens.push({
      text: item.str,
      xPct,
      yPct,
      wPct,
      hPct,
    });
  }
  return tokens;
}

async function renderPdfPageToPngBlob(
  bytes: Uint8Array,
  pageNumberOneBased: number,
  scale = 2,
): Promise<{ blob: Blob; width: number; height: number }> {
  const pdfjsLib = await getPdfJs();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(pageNumberOneBased);
  const vp = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(vp.width));
  canvas.height = Math.max(1, Math.floor(vp.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, canvas, viewport: vp }).promise;

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to encode PDF page raster for OCR.'));
    }, 'image/png');
  });

  return { blob, width: canvas.width, height: canvas.height };
}

async function runTesseractOnImageSource(
  source: Blob | File | HTMLCanvasElement,
  width: number,
  height: number,
  language: OcrLanguageCode,
): Promise<{ tokens: PositionedToken[]; confidence: number; rawText: string }> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(language);
  try {
    const result = await worker.recognize(source, {}, { blocks: true });
    const data = result.data;
    const confidence = Math.round(data.confidence ?? 0);

    const tokens: PositionedToken[] = [];
    const blocks = data.blocks ?? [];
    for (const block of blocks) {
      for (const para of block.paragraphs ?? []) {
        for (const line of para.lines ?? []) {
          for (const word of line.words ?? []) {
            if (!word.text?.trim()) continue;
            const b = word.bbox;
            const xPct = Math.max(0, Math.min(100, (b.x0 / width) * 100));
            const yPct = Math.max(0, Math.min(100, (b.y0 / height) * 100));
            const wPct = Math.max(
              0.4,
              Math.min(100 - xPct, ((b.x1 - b.x0) / width) * 100),
            );
            const hPct = Math.max(
              0.8,
              Math.min(20, ((b.y1 - b.y0) / height) * 100),
            );
            tokens.push({
              text: word.text,
              xPct,
              yPct,
              wPct,
              hPct,
              confidence: word.confidence,
            });
          }
        }
      }
    }

    return {
      tokens,
      confidence,
      rawText: data.text ?? '',
    };
  } finally {
    await worker.terminate();
  }
}

export async function convertPdfWithOcrAndLayout(
  bytes: Uint8Array,
  options: {
    ocrMode: OcrModePolicy;
    paragraphPolicy: ParagraphPolicy;
    language: OcrLanguageCode;
    regions: ExclusionRegion[];
    onProgress?: (pageNum: number, total: number, stage: string) => void;
  },
): Promise<PdfOcrConversionResult> {
  const classification = await classifyPdfPages(bytes);
  const pages: PageExtractionResult[] = [];
  const notices: OcrNotice[] = [];
  const confidences: number[] = [];

  for (let p = 1; p <= classification.totalPages; p++) {
    const pageMeta = classification.pages[p - 1];
    const shouldRunOcr =
      options.ocrMode === 'force-ocr' ||
      (options.ocrMode === 'hybrid' && pageMeta.needsOcr);

    if (options.ocrMode === 'text-only' && pageMeta.needsOcr) {
      notices.push({
        pageNumber: p,
        kind: 'skipped',
        message: `Page ${p} has no selectable text layer (OCR skipped in Text-Only mode).`,
      });
      pages.push({
        pageNumber: p,
        source: 'skipped',
        markdown: `<!-- OCR skipped on Page ${p} -->`,
        tokens: [],
      });
      continue;
    }

    if (!shouldRunOcr) {
      options.onProgress?.(p, classification.totalPages, 'Extracting local text layer');
      const rawTokens = await extractPageTokensFromPdf(bytes, p);
      const filtered = filterExcludedTokens(rawTokens, options.regions, p - 1);
      const md = tokensToMarkdown(filtered, options.paragraphPolicy);
      pages.push({
        pageNumber: p,
        source: 'text-layer',
        confidence: 100,
        markdown: md,
        tokens: filtered,
      });
      confidences.push(100);
      continue;
    }

    options.onProgress?.(p, classification.totalPages, 'Running local Tesseract OCR');
    try {
      const rendered = await renderPdfPageToPngBlob(bytes, p, 2);
      const ocr = await runTesseractOnImageSource(
        rendered.blob,
        rendered.width,
        rendered.height,
        options.language,
      );
      const filtered = filterExcludedTokens(ocr.tokens, options.regions, p - 1);
      const md =
        filtered.length > 0
          ? tokensToMarkdown(filtered, options.paragraphPolicy)
          : mergeLinesWithPolicy(ocr.rawText.split(/\r?\n/), options.paragraphPolicy);

      pages.push({
        pageNumber: p,
        source: 'ocr',
        confidence: ocr.confidence,
        markdown: md || `<!-- OCR completed with empty text on Page ${p} -->`,
        tokens: filtered,
      });
      confidences.push(ocr.confidence);
    } catch (err) {
      const reason =
        err instanceof Error ? err.message : 'Local OCR worker failed.';
      notices.push({
        pageNumber: p,
        kind: 'failed',
        message: `Page ${p} OCR failed (${reason}).`,
      });
      pages.push({
        pageNumber: p,
        source: 'failed',
        markdown: `<!-- OCR failed on Page ${p}: ${reason} -->`,
        tokens: [],
      });
    }
  }

  const fullMarkdown = pages
    .map((pg) => `## Page ${pg.pageNumber}\n\n${pg.markdown}`)
    .join('\n\n---\n\n');

  const averageConfidence =
    confidences.length > 0
      ? Math.round(confidences.reduce((a, b) => a + b, 0) / confidences.length)
      : null;

  return {
    classification,
    markdown: fullMarkdown,
    pages,
    notices,
    averageConfidence,
  };
}

export async function ocrImageFileToMarkdown(
  file: File,
  options: {
    language: OcrLanguageCode;
    paragraphPolicy: ParagraphPolicy;
    regions?: ExclusionRegion[];
  },
): Promise<{
  markdown: string;
  tokens: PositionedToken[];
  confidence: number;
  width: number;
  height: number;
}> {
  const bitmap = await createImageBitmap(file);
  const width = bitmap.width;
  const height = bitmap.height;
  bitmap.close();

  const ocr = await runTesseractOnImageSource(
    file,
    width,
    height,
    options.language,
  );
  const filtered = filterExcludedTokens(ocr.tokens, options.regions ?? [], 0);
  const markdown =
    filtered.length > 0
      ? tokensToMarkdown(filtered, options.paragraphPolicy)
      : mergeLinesWithPolicy(ocr.rawText.split(/\r?\n/), options.paragraphPolicy);

  return {
    markdown,
    tokens: filtered,
    confidence: ocr.confidence,
    width,
    height,
  };
}

// ============================================================================
// Markdown -> Excel (.xlsx) Parser & OpenXML Generator
// ============================================================================

export function stripMarkdownFormatting(cell: string): string {
  return cell
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .trim();
}

function splitMarkdownTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, '|').trim());
}

function isMarkdownDividerRow(line: string): boolean {
  const cells = splitMarkdownTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

/**
 * Parse GFM tables from Markdown while ignoring tables inside ``` fenced code blocks
 * and tagging each table with its nearest `Page N` heading if present.
 */
export function parseMarkdownTables(markdown: string): ParsedMarkdownTable[] {
  const lines = markdown.split(/\r?\n/);
  const tables: ParsedMarkdownTable[] = [];
  let inFence = false;
  let currentLabel = 'Table';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const pageHeading = line.match(/^#{1,4}\s+.*?(Page\s+\d+)/i);
    if (pageHeading) {
      currentLabel = pageHeading[1];
    }

    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      lines[i + 1].includes('|') &&
      isMarkdownDividerRow(lines[i + 1])
    ) {
      const headers = splitMarkdownTableRow(line);
      const rows: string[][] = [];
      let j = i + 2;
      while (j < lines.length && lines[j].trim().includes('|') && !/^\s*```/.test(lines[j])) {
        if (isMarkdownDividerRow(lines[j])) break;
        const rowCells = splitMarkdownTableRow(lines[j]);
        const normalized = Array.from(
          { length: headers.length },
          (_, idx) => rowCells[idx] ?? '',
        );
        rows.push(normalized);
        j++;
      }
      tables.push({
        id: `table-${tables.length + 1}`,
        label: `${currentLabel} ${tables.length + 1}`,
        headers,
        rows,
      });
      i = j - 1;
    }
  }

  return tables;
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(zeroBasedIndex: number): string {
  let n = zeroBasedIndex + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function sanitizeSheetName(raw: string, fallbackIndex: number): string {
  const cleaned = raw.replace(/[\\/*?:[\]]/g, '').trim() || `Sheet ${fallbackIndex}`;
  return cleaned.slice(0, 31);
}

function buildWorksheetXml(
  rows: string[][],
  options: { stripMdSyntax: boolean; writeNumeric: boolean },
): string {
  const rowXml = rows
    .map((cells, rIdx) => {
      const cellsXml = cells
        .map((rawVal, cIdx) => {
          const val = options.stripMdSyntax
            ? stripMarkdownFormatting(rawVal)
            : rawVal;
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          if (
            options.writeNumeric &&
            val !== '' &&
            /^-?\d+(?:\.\d+)?$/.test(val.replace(/,/g, ''))
          ) {
            const num = Number(val.replace(/,/g, ''));
            if (Number.isFinite(num)) {
              return `<c r="${ref}" t="n"><v>${num}</v></c>`;
            }
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(val)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cellsXml}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowXml}</sheetData>
</worksheet>`;
}

export async function buildXlsxFromMarkdown(
  markdown: string,
  options: {
    tablesOnly: boolean;
    stripMdSyntax: boolean;
    writeNumeric: boolean;
  },
): Promise<{ bytes: Uint8Array; tableCount: number; rowCount: number }> {
  const tables = parseMarkdownTables(markdown);
  const sheets: Array<{ name: string; rows: string[][] }> = [];

  if (tables.length > 0) {
    const usedNames = new Set<string>();
    tables.forEach((tbl, idx) => {
      let name = sanitizeSheetName(tbl.label, idx + 1);
      let n = 2;
      while (usedNames.has(name)) {
        name = sanitizeSheetName(`${tbl.label.slice(0, 26)}_${n++}`, idx + 1);
      }
      usedNames.add(name);
      sheets.push({
        name,
        rows: [tbl.headers, ...tbl.rows],
      });
    });
  }

  if (!options.tablesOnly || sheets.length === 0) {
    const docLines = markdown
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .map((l) => [l]);
    if (docLines.length > 0) {
      sheets.push({
        name: 'Document Content',
        rows: docLines,
      });
    }
  }

  if (sheets.length === 0) {
    sheets.push({ name: 'Empty', rows: [['No rows extracted']] });
  }

  const zip = new JSZip();

  const sheetOverrides = sheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheetOverrides}
</Types>`,
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
  );

  const sheetsXml = sheets
    .map(
      (s, i) =>
        `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
    )
    .join('');

  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheetsXml}</sheets>
</workbook>`,
  );

  const relsXml = sheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
    )
    .join('');

  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${relsXml}
</Relationships>`,
  );

  sheets.forEach((s, i) => {
    zip.file(`xl/worksheets/sheet${i + 1}.xml`, buildWorksheetXml(s.rows, options));
  });

  const bytes = await zip.generateAsync({ type: 'uint8array' });
  const rowCount = tables.reduce((sum, t) => sum + t.rows.length, 0);
  return { bytes, tableCount: tables.length, rowCount };
}

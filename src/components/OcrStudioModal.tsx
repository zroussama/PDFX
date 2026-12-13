import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconBorderHorizontal,
  IconBorderVertical,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCopy,
  IconDownload,
  IconFileTypeXls,
  IconLanguage,
  IconMarkdown,
  IconPhotoScan,
  IconScan,
  IconSquareOff,
  IconTable,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import type { LoadedPdfDoc } from '../types/pdfx';
import {
  buildXlsxFromMarkdown,
  classifyPdfPages,
  convertPdfWithOcrAndLayout,
  extractPageTokensFromPdf,
  extractTableFromLines,
  ocrImageFileToMarkdown,
  parseMarkdownTables,
  type ExclusionRegion,
  type OcrLanguageCode,
  type OcrModePolicy,
  type OcrNotice,
  type ParagraphPolicy,
  type PdfClassificationSummary,
  type PositionedToken,
} from '../lib/ocrEngine';
import { formatBytes, stripExtension } from '../lib/utils';

type OcrStudioSubTab = 'pdf' | 'draw-table' | 'image' | 'md2xlsx';
type DrawToolMode = 'vertical' | 'horizontal' | 'exclude';
type UiLocale = 'en' | 'zh';

const COPY = {
  en: {
    pdfTab: 'PDF → Markdown & OCR',
    drawTab: 'Draw-a-Table & Exclude',
    imgTab: 'Image → Markdown',
    xlsxTab: 'Markdown → Excel',
    ocrModeLabel: 'OCR Mode',
    langLabel: 'OCR Language',
    paraLabel: 'Paragraph Merge',
    runPdfOcr: 'Run OCR & Extract Markdown',
    running: 'Processing...',
    noPdfPrompt: 'Load a PDF document in the workspace or upload one to run OCR & text extraction.',
    copyMd: 'Copy Markdown',
    copied: 'Copied',
    downloadMd: 'Download .md',
    sendToExcel: 'Export to Excel (.xlsx)',
    applyAllPages: 'Apply cuts & exclusions to all pages',
    extractTable: 'Extract Table Markdown',
    uploadImages: 'Add PNG / JPEG Images',
    runImgOcr: 'Recognize Images to Markdown',
    tablesOnly: 'Export tables only',
    stripSyntax: 'Strip Markdown syntax',
    numericCells: 'Parse numeric cells',
    exportXlsx: 'Export .xlsx Workbook',
  },
  zh: {
    pdfTab: 'PDF 转 Markdown & OCR',
    drawTab: '画线提表 & 区域排除',
    imgTab: '图片转 Markdown',
    xlsxTab: 'Markdown 转 Excel',
    ocrModeLabel: 'OCR 模式',
    langLabel: '识别语言',
    paraLabel: '段落合并',
    runPdfOcr: '执行 OCR 并提取 Markdown',
    running: '正在处理...',
    noPdfPrompt: '请先在工作区加载 PDF 文档，以执行分类、OCR 识别与文本提取。',
    copyMd: '复制 Markdown',
    copied: '已复制',
    downloadMd: '下载 .md',
    sendToExcel: '导出为 Excel (.xlsx)',
    applyAllPages: '将分割线与排除框应用到全部页面',
    extractTable: '提取表格 Markdown',
    uploadImages: '添加 PNG / JPEG 图片',
    runImgOcr: '识别图片为 Markdown',
    tablesOnly: '仅导出 GFM 表格',
    stripSyntax: '移除 Markdown 语法',
    numericCells: '自动转换数字单元格',
    exportXlsx: '导出 .xlsx 工作簿',
  },
} as const;

interface OcrStudioModalProps {
  activeDoc: LoadedPdfDoc | null;
  initialMode?: string;
  onLoadSample: () => Promise<void>;
  onRecordDownload: (
    action: string,
    bytes: Uint8Array,
    filename: string,
    mimeType: string,
    inputBytes: number,
    durationMs: number,
  ) => void;
}

export const OcrStudioModal: React.FC<OcrStudioModalProps> = ({
  activeDoc,
  initialMode,
  onLoadSample,
  onRecordDownload,
}) => {
  const [locale, setLocale] = useState<UiLocale>('en');
  const t = COPY[locale];

  const [subTab, setSubTab] = useState<OcrStudioSubTab>(() => {
    if (initialMode === 'image') return 'image';
    if (initialMode === 'md2xlsx') return 'md2xlsx';
    return 'pdf';
  });

  // OCR settings
  const [ocrMode, setOcrMode] = useState<OcrModePolicy>('hybrid');
  const [language, setLanguage] = useState<OcrLanguageCode>('eng');
  const [paragraphPolicy, setParagraphPolicy] = useState<ParagraphPolicy>('guided');

  // Status
  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [classification, setClassification] =
    useState<PdfClassificationSummary | null>(null);

  // Results
  const [markdownOutput, setMarkdownOutput] = useState<string>('');
  const [notices, setNotices] = useState<OcrNotice[]>([]);
  const [avgConfidence, setAvgConfidence] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  // Draw-a-Table & Exclude Regions
  const [drawPage, setDrawPage] = useState(1);
  const [drawTool, setDrawTool] = useState<DrawToolMode>('vertical');
  const [applyAllPages, setApplyAllPages] = useState(true);
  const [verticalLines, setVerticalLines] = useState<Record<number, number[]>>({});
  const [horizontalLines, setHorizontalLines] = useState<Record<number, number[]>>({});
  const [regions, setRegions] = useState<ExclusionRegion[]>([]);
  const [dragBoxStart, setDragBoxStart] = useState<{ x: number; y: number } | null>(null);
  const [dragBoxCurr, setDragBoxCurr] = useState<{ x: number; y: number } | null>(null);
  const [cachedPageTokens, setCachedPageTokens] = useState<Record<number, PositionedToken[]>>({});
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Image -> Markdown queue
  const [imgFiles, setImgFiles] = useState<
    Array<{ id: string; file: File; previewUrl: string; name: string; size: number }>
  >([]);

  // Markdown -> Excel options
  const [excelMarkdown, setExcelMarkdown] = useState<string>(
    `## Page 1\n\n| Item | Qty | Total |\n| --- | --- | --- |\n| **PDF Engine** | 1 | 0 |\n| **OCR Worker** | 2 | 128.50 |`,
  );
  const [tablesOnly, setTablesOnly] = useState(true);
  const [stripMdSyntax, setStripMdSyntax] = useState(true);
  const [writeNumeric, setWriteNumeric] = useState(true);

  useEffect(() => {
    return () => {
      imgFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    };
  }, [imgFiles]);

  // Fast PDF classifier (~10-50ms) whenever activeDoc changes
  useEffect(() => {
    if (!activeDoc) {
      setClassification(null);
      return;
    }
    let cancelled = false;
    classifyPdfPages(activeDoc.bytes)
      .then((res) => {
        if (!cancelled) setClassification(res);
      })
      .catch(() => {
        if (!cancelled) setClassification(null);
      });
    setDrawPage(1);
    setCachedPageTokens({});
    return () => {
      cancelled = true;
    };
  }, [activeDoc]);

  // Render PDF page for Draw-a-Table & Region Exclusion
  useEffect(() => {
    if (subTab !== 'draw-table' || !activeDoc) return;
    let cancelled = false;
    (async () => {
      try {
        const pdfDoc = await pdfjsLib.getDocument({
          data: new Uint8Array(activeDoc.bytes),
        }).promise;
        const p = Math.max(1, Math.min(pdfDoc.numPages, drawPage));
        const page = await pdfDoc.getPage(p);
        const vp = page.getViewport({ scale: 1.35 });
        const canvas = drawCanvasRef.current;
        if (!canvas || cancelled) {
          await pdfDoc.destroy();
          return;
        }
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
        }
        page.cleanup();
        await pdfDoc.destroy();
      } catch {
        // Ignore transient cleanup
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [subTab, activeDoc, drawPage]);

  const activeVerticalLines = useMemo(() => {
    return verticalLines[applyAllPages ? 0 : drawPage] ?? [];
  }, [verticalLines, applyAllPages, drawPage]);

  const activeHorizontalLines = useMemo(() => {
    return horizontalLines[applyAllPages ? 0 : drawPage] ?? [];
  }, [horizontalLines, applyAllPages, drawPage]);

  const activeRegions = useMemo(() => {
    return regions.filter(
      (r) => r.pageIndex === 'all' || r.pageIndex === drawPage - 1,
    );
  }, [regions, drawPage]);

  const parsedTables = useMemo(
    () => parseMarkdownTables(excelMarkdown),
    [excelMarkdown],
  );

  const handleRunPdfOcr = async () => {
    if (!activeDoc) return;
    setBusy(true);
    setError(null);
    setNotices([]);
    const t0 = performance.now();

    try {
      const res = await convertPdfWithOcrAndLayout(activeDoc.bytes, {
        ocrMode,
        paragraphPolicy,
        language,
        regions,
        onProgress: (p, total, stage) => {
          setProgressText(`${stage} (${p}/${total})...`);
        },
      });

      setClassification(res.classification);
      setMarkdownOutput(res.markdown);
      setNotices(res.notices);
      setAvgConfidence(res.averageConfidence);

      const tokenMap: Record<number, PositionedToken[]> = {};
      res.pages.forEach((pg) => {
        if (pg.tokens.length > 0) tokenMap[pg.pageNumber] = pg.tokens;
      });
      setCachedPageTokens((prev) => ({ ...prev, ...tokenMap }));

      if (parseMarkdownTables(res.markdown).length > 0) {
        setExcelMarkdown(res.markdown);
      }

      setProgressText(
        `Completed ${res.pages.length} page(s) in ${Math.round(performance.now() - t0)} ms`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF OCR extraction failed.');
      setProgressText(null);
    } finally {
      setBusy(false);
    }
  };

  const getOverlayPct = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  };

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = getOverlayPct(e);
    const key = applyAllPages ? 0 : drawPage;

    if (drawTool === 'vertical') {
      setVerticalLines((prev) => ({
        ...prev,
        [key]: [...(prev[key] ?? []), Number(pt.x.toFixed(2))],
      }));
    } else if (drawTool === 'horizontal') {
      setHorizontalLines((prev) => ({
        ...prev,
        [key]: [...(prev[key] ?? []), Number(pt.y.toFixed(2))],
      }));
    } else {
      setDragBoxStart(pt);
      setDragBoxCurr(pt);
    }
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drawTool !== 'exclude' || !dragBoxStart) return;
    setDragBoxCurr(getOverlayPct(e));
  };

  const handleOverlayPointerUp = () => {
    if (drawTool !== 'exclude' || !dragBoxStart || !dragBoxCurr) return;
    const xPct = Math.min(dragBoxStart.x, dragBoxCurr.x);
    const yPct = Math.min(dragBoxStart.y, dragBoxCurr.y);
    const wPct = Math.abs(dragBoxCurr.x - dragBoxStart.x);
    const hPct = Math.abs(dragBoxCurr.y - dragBoxStart.y);

    if (wPct >= 1.5 && hPct >= 1.5) {
      setRegions((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          pageIndex: applyAllPages ? 'all' : drawPage - 1,
          xPct,
          yPct,
          wPct,
          hPct,
        },
      ]);
    }
    setDragBoxStart(null);
    setDragBoxCurr(null);
  };

  const handleExtractDrawnTable = async () => {
    if (!activeDoc) return;
    setBusy(true);
    setError(null);

    try {
      const targetPages = applyAllPages
        ? Array.from({ length: activeDoc.pageCount }, (_, i) => i + 1)
        : [drawPage];

      const sections: string[] = [];
      for (const pNum of targetPages) {
        setProgressText(`Cutting table on page ${pNum}/${activeDoc.pageCount}...`);
        let tokens = cachedPageTokens[pNum];
        if (!tokens || tokens.length === 0) {
          tokens = await extractPageTokensFromPdf(activeDoc.bytes, pNum);
          if (tokens.length === 0 && ocrMode !== 'text-only') {
            // Fallback: run OCR on page if scanned
            const ocrRes = await convertPdfWithOcrAndLayout(activeDoc.bytes, {
              ocrMode: 'force-ocr',
              paragraphPolicy: 'none',
              language,
              regions,
            });
            const found = ocrRes.pages.find((pg) => pg.pageNumber === pNum);
            tokens = found?.tokens ?? [];
          }
        }

        const key = applyAllPages ? 0 : pNum;
        const vLines = verticalLines[key] ?? [];
        const hLines = horizontalLines[key] ?? [];
        const tableRes = extractTableFromLines(
          tokens,
          vLines,
          hLines,
          regions,
          pNum - 1,
        );
        if (tableRes.markdown) {
          sections.push(`## Page ${pNum}\n\n${tableRes.markdown}`);
        }
      }

      const md = sections.join('\n\n---\n\n');
      if (!md) {
        setError(
          'No text tokens detected inside the table grid. For scanned pages, run OCR first or switch OCR Mode to Hybrid/Force Local OCR.',
        );
      } else {
        setMarkdownOutput(md);
        setExcelMarkdown(md);
        setSubTab('pdf');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Draw-table extraction failed.');
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  const handleAddImages = (files: FileList | null) => {
    if (!files) return;
    const incoming = Array.from(files).filter(
      (f) =>
        f.type.startsWith('image/') ||
        /\.(png|jpe?g|webp)$/i.test(f.name),
    );
    setImgFiles((prev) => {
      const seen = new Set(prev.map((x) => `${x.name}:${x.size}`));
      const next = [...prev];
      for (const f of incoming) {
        const key = `${f.name}:${f.size}`;
        if (seen.has(key)) continue;
        seen.add(key);
        next.push({
          id: crypto.randomUUID(),
          file: f,
          previewUrl: URL.createObjectURL(f),
          name: f.name,
          size: f.size,
        });
      }
      return next;
    });
  };

  const handleRunImageOcr = async () => {
    if (imgFiles.length === 0) return;
    setBusy(true);
    setError(null);
    const t0 = performance.now();
    try {
      const blocks: string[] = [];
      const confs: number[] = [];
      for (let i = 0; i < imgFiles.length; i++) {
        const item = imgFiles[i];
        setProgressText(`OCR on ${item.name} (${i + 1}/${imgFiles.length})...`);
        const res = await ocrImageFileToMarkdown(item.file, {
          language,
          paragraphPolicy,
          regions,
        });
        confs.push(res.confidence);
        blocks.push(`## ${item.name}\n\n${res.markdown}`);
      }
      const merged = blocks.join('\n\n---\n\n');
      setMarkdownOutput(merged);
      setExcelMarkdown(merged);
      setAvgConfidence(
        confs.length > 0
          ? Math.round(confs.reduce((a, b) => a + b, 0) / confs.length)
          : null,
      );
      setProgressText(
        `Recognized ${imgFiles.length} image(s) in ${Math.round(performance.now() - t0)} ms`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image OCR failed.');
      setProgressText(null);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadMarkdown = () => {
    if (!markdownOutput.trim()) return;
    const bytes = new TextEncoder().encode(markdownOutput);
    const base = activeDoc ? stripExtension(activeDoc.name) : 'pdfx_ocr';
    onRecordDownload(
      'OCR & Extract Markdown',
      bytes,
      `${base}.md`,
      'text/markdown',
      activeDoc?.size ?? bytes.byteLength,
      12,
    );
  };

  const handleExportXlsx = async () => {
    setBusy(true);
    setError(null);
    const t0 = performance.now();
    try {
      const res = await buildXlsxFromMarkdown(excelMarkdown, {
        tablesOnly,
        stripMdSyntax,
        writeNumeric,
      });
      const base = activeDoc ? stripExtension(activeDoc.name) : 'pdfx_tables';
      onRecordDownload(
        `Markdown to Excel (${res.tableCount} tables)`,
        res.bytes,
        `${base}.xlsx`,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        new TextEncoder().encode(excelMarkdown).byteLength,
        performance.now() - t0,
      );
      setProgressText(`Exported ${res.tableCount} table(s) / ${res.rowCount} rows to .xlsx`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Excel export failed.');
    } finally {
      setBusy(false);
    }
  };

  const previewDragRect = useMemo(() => {
    if (!dragBoxStart || !dragBoxCurr) return null;
    return {
      left: Math.min(dragBoxStart.x, dragBoxCurr.x),
      top: Math.min(dragBoxStart.y, dragBoxCurr.y),
      width: Math.abs(dragBoxCurr.x - dragBoxStart.x),
      height: Math.abs(dragBoxCurr.y - dragBoxStart.y),
    };
  }, [dragBoxStart, dragBoxCurr]);

  return (
    <div className="space-y-5">
      {/* Top Studio Mode Switcher + Bilingual Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3.5">
        <div
          role="tablist"
          aria-label="OCR Studio workflows"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              { id: 'pdf', label: t.pdfTab, Icon: IconScan },
              { id: 'draw-table', label: t.drawTab, Icon: IconTable },
              { id: 'image', label: t.imgTab, Icon: IconPhotoScan },
              { id: 'md2xlsx', label: t.xlsxTab, Icon: IconFileTypeXls },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#8B5CF6] bg-[#8B5CF6] text-white'
                    : 'border-zinc-800 bg-[#09090B] text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <Icon stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setLocale((l) => (l === 'en' ? 'zh' : 'en'))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#09090B] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white"
        >
          <IconLanguage stroke={1.75} className="h-3.5 w-3.5 text-[#A855F7]" aria-hidden="true" />
          <span>{locale === 'en' ? 'English | 简体中文' : '简体中文 | English'}</span>
        </button>
      </div>

      {/* Shared OCR & Paragraph Controls (shown for PDF, Draw-Table, and Image) */}
      {subTab !== 'md2xlsx' && (
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-800 bg-[#09090B] p-3.5 sm:grid-cols-3">
          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
              {t.ocrModeLabel}
            </label>
            <select
              value={ocrMode}
              onChange={(e) => setOcrMode(e.target.value as OcrModePolicy)}
              className="w-full rounded-lg border border-zinc-800 bg-[#111115] px-2.5 py-1.5 text-xs text-zinc-100"
            >
              <option value="hybrid">Hybrid (Text Layer + Local OCR)</option>
              <option value="force-ocr">Force Local Tesseract OCR</option>
              <option value="text-only">Text Layer Only (Skip Scanned)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
              {t.langLabel}
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as OcrLanguageCode)}
              className="w-full rounded-lg border border-zinc-800 bg-[#111115] px-2.5 py-1.5 text-xs text-zinc-100"
            >
              <option value="eng">English (eng)</option>
              <option value="chi_sim">简体中文 (chi_sim)</option>
              <option value="eng+chi_sim">Bilingual EN + 简体中文</option>
              <option value="fra">Français (fra)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1">
              {t.paraLabel}
            </label>
            <select
              value={paragraphPolicy}
              onChange={(e) => setParagraphPolicy(e.target.value as ParagraphPolicy)}
              className="w-full rounded-lg border border-zinc-800 bg-[#111115] px-2.5 py-1.5 text-xs text-zinc-100"
            >
              <option value="guided">Guided (Preserve Headings & Lists)</option>
              <option value="smart">Smart (Join Wrapped Lines)</option>
              <option value="none">None (Raw Line Breaks)</option>
            </select>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-900/70 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-200"
        >
          {error}
        </div>
      )}

      {progressText && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#8B5CF6]/40 bg-[#161322] px-3.5 py-2 text-xs text-zinc-200">
          <span>{progressText}</span>
          {avgConfidence !== null && (
            <span className="font-mono-tabular text-[#C084FC]">
              Confidence: {avgConfidence}%
            </span>
          )}
        </div>
      )}

      {/* TAB 1: PDF -> Markdown & OCR */}
      {subTab === 'pdf' && (
        <div className="space-y-4">
          {!activeDoc ? (
            <div className="rounded-xl border border-zinc-800 bg-[#09090B] p-8 text-center">
              <IconScan stroke={1.65} className="mx-auto h-9 w-9 text-[#A855F7]" aria-hidden="true" />
              <p className="mt-3 text-sm text-zinc-300">{t.noPdfPrompt}</p>
              <button
                type="button"
                onClick={onLoadSample}
                className="mt-4 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
              >
                Load Sample PDF
              </button>
            </div>
          ) : (
            <>
              {/* Classification Readout */}
              {classification && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#09090B] px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-semibold text-zinc-100">
                      Classification:{' '}
                      <span className="text-[#A855F7]">{classification.kind}</span>
                    </span>
                    <span className="text-zinc-600">·</span>
                    <span className="font-mono-tabular text-zinc-300">
                      {classification.totalPages} pages
                    </span>
                    <span className="text-zinc-600">·</span>
                    <span className="font-mono-tabular text-zinc-400">
                      {classification.pagesNeedingOcr.length === 0
                        ? '0 pages need OCR (instant text-layer extraction)'
                        : `${classification.pagesNeedingOcr.length} page(s) need OCR: p${classification.pagesNeedingOcr.join(', p')}`}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-zinc-500">
                    {Math.round(classification.durationMs)} ms
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRunPdfOcr}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-45"
                >
                  <IconScan stroke={1.75} className="h-4 w-4" aria-hidden="true" />
                  <span>{busy ? t.running : t.runPdfOcr}</span>
                </button>

                {regions.length > 0 && (
                  <span className="font-mono-tabular text-xs text-zinc-400">
                    {regions.length} exclusion zone(s) active
                  </span>
                )}
              </div>

              {notices.length > 0 && (
                <div className="rounded-lg border border-amber-800/60 bg-amber-950/25 p-3 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                    <IconAlertTriangle stroke={1.75} className="h-4 w-4" aria-hidden="true" />
                    <span>OCR Notices ({notices.length})</span>
                  </div>
                  <ul className="space-y-0.5 text-xs text-amber-200/80">
                    {notices.map((n, idx) => (
                      <li key={idx}>• {n.message}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: Draw-a-Table & Region Exclusion */}
      {subTab === 'draw-table' && (
        <div className="space-y-4">
          {!activeDoc ? (
            <div className="rounded-xl border border-zinc-800 bg-[#09090B] p-8 text-center">
              <IconTable stroke={1.65} className="mx-auto h-9 w-9 text-[#A855F7]" aria-hidden="true" />
              <p className="mt-3 text-sm text-zinc-300">{t.noPdfPrompt}</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#09090B] p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDrawTool('vertical')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      drawTool === 'vertical'
                        ? 'border-[#8B5CF6] bg-[#8B5CF6] text-white'
                        : 'border-zinc-800 bg-[#111115] text-zinc-300'
                    }`}
                  >
                    <IconBorderVertical stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Vertical Cut</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawTool('horizontal')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      drawTool === 'horizontal'
                        ? 'border-[#8B5CF6] bg-[#8B5CF6] text-white'
                        : 'border-zinc-800 bg-[#111115] text-zinc-300'
                    }`}
                  >
                    <IconBorderHorizontal stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Horizontal Cut</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawTool('exclude')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      drawTool === 'exclude'
                        ? 'border-red-500 bg-red-600 text-white'
                        : 'border-zinc-800 bg-[#111115] text-zinc-300'
                    }`}
                  >
                    <IconSquareOff stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Exclude Box</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={drawPage <= 1}
                    onClick={() => setDrawPage((p) => Math.max(1, p - 1))}
                    className="rounded border border-zinc-800 p-1 text-zinc-300 disabled:opacity-30"
                  >
                    <IconChevronLeft stroke={1.75} className="h-4 w-4" />
                  </button>
                  <span className="font-mono-tabular text-xs text-zinc-200">
                    Page {drawPage} / {activeDoc.pageCount}
                  </span>
                  <button
                    type="button"
                    disabled={drawPage >= activeDoc.pageCount}
                    onClick={() =>
                      setDrawPage((p) => Math.min(activeDoc.pageCount, p + 1))
                    }
                    className="rounded border border-zinc-800 p-1 text-zinc-300 disabled:opacity-30"
                  >
                    <IconChevronRight stroke={1.75} className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <label className="inline-flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyAllPages}
                    onChange={(e) => setApplyAllPages(e.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                  <span>{t.applyAllPages}</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const key = applyAllPages ? 0 : drawPage;
                      if (drawTool === 'vertical') {
                        setVerticalLines((prev) => ({
                          ...prev,
                          [key]: (prev[key] ?? []).slice(0, -1),
                        }));
                      } else if (drawTool === 'horizontal') {
                        setHorizontalLines((prev) => ({
                          ...prev,
                          [key]: (prev[key] ?? []).slice(0, -1),
                        }));
                      } else {
                        setRegions((prev) => prev.slice(0, -1));
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#09090B] px-2.5 py-1 text-zinc-300 hover:bg-zinc-900"
                  >
                    <IconArrowBackUp stroke={1.75} className="h-3.5 w-3.5" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const key = applyAllPages ? 0 : drawPage;
                      setVerticalLines((prev) => ({ ...prev, [key]: [] }));
                      setHorizontalLines((prev) => ({ ...prev, [key]: [] }));
                      setRegions([]);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#09090B] px-2.5 py-1 text-red-400 hover:bg-red-950/30"
                  >
                    <IconTrash stroke={1.75} className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              {/* Interactive Canvas + Cut/Exclusion Overlay */}
              <div className="flex max-h-[44vh] justify-center overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                <div
                  ref={overlayRef}
                  onPointerDown={handleOverlayPointerDown}
                  onPointerMove={handleOverlayPointerMove}
                  onPointerUp={handleOverlayPointerUp}
                  className="relative inline-block cursor-crosshair select-none"
                >
                  <canvas ref={drawCanvasRef} className="block max-w-full rounded shadow" />

                  {/* Vertical table cut lines */}
                  {activeVerticalLines.map((x, idx) => (
                    <span
                      key={`v-${idx}`}
                      style={{ left: `${x}%` }}
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#8B5CF6] shadow-[0_0_8px_rgba(139,92,246,0.9)]"
                    />
                  ))}

                  {/* Horizontal table cut lines */}
                  {activeHorizontalLines.map((y, idx) => (
                    <span
                      key={`h-${idx}`}
                      style={{ top: `${y}%` }}
                      className="pointer-events-none absolute inset-x-0 h-0.5 bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.9)]"
                    />
                  ))}

                  {/* Saved exclusion boxes */}
                  {activeRegions.map((r) => (
                    <span
                      key={r.id}
                      style={{
                        left: `${r.xPct}%`,
                        top: `${r.yPct}%`,
                        width: `${r.wPct}%`,
                        height: `${r.hPct}%`,
                      }}
                      className="pointer-events-none absolute border-2 border-red-500 bg-red-500/20"
                    />
                  ))}

                  {/* Active dragging box */}
                  {previewDragRect && (
                    <span
                      style={{
                        left: `${previewDragRect.left}%`,
                        top: `${previewDragRect.top}%`,
                        width: `${previewDragRect.width}%`,
                        height: `${previewDragRect.height}%`,
                      }}
                      className="pointer-events-none absolute border-2 border-dashed border-red-400 bg-red-500/25"
                    />
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleExtractDrawnTable}
                className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-40"
              >
                <IconTable stroke={1.75} className="h-4 w-4" aria-hidden="true" />
                <span>{t.extractTable}</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* TAB 3: Image -> Markdown */}
      {subTab === 'image' && (
        <div className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#8B5CF6]/60 bg-[#09090B] px-6 py-7 text-center hover:border-[#A855F7]">
            <IconUpload stroke={1.75} className="h-7 w-7 text-[#A855F7]" aria-hidden="true" />
            <span className="mt-2.5 text-sm font-medium text-zinc-100">
              {t.uploadImages}
            </span>
            <span className="mt-1 text-xs text-zinc-400">
              Deduplicated local Tesseract OCR queue · PNG, JPEG, WebP
            </span>
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                handleAddImages(e.target.files);
                e.target.value = '';
              }}
            />
          </label>

          {imgFiles.length > 0 && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {imgFiles.map((item) => (
                  <div
                    key={item.id}
                    className="relative rounded-lg border border-zinc-800 bg-[#09090B] p-2"
                  >
                    <img
                      src={item.previewUrl}
                      alt={item.name}
                      className="h-20 w-full rounded object-cover"
                    />
                    <p className="mt-1.5 truncate text-[11px] text-zinc-200">{item.name}</p>
                    <p className="font-mono-tabular text-[10px] text-zinc-500">
                      {formatBytes(item.size)}
                    </p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleRunImageOcr}
                className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-45"
              >
                <IconPhotoScan stroke={1.75} className="h-4 w-4" aria-hidden="true" />
                <span>{busy ? t.running : t.runImgOcr}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Markdown Output Preview (shared for PDF / Draw-Table / Image) */}
      {subTab !== 'md2xlsx' && markdownOutput && (
        <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-[#09090B] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
              <IconMarkdown stroke={1.75} className="h-4 w-4 text-[#A855F7]" aria-hidden="true" />
              <span>Extracted Markdown Preview</span>
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(markdownOutput);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1600);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#111115] px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-900"
              >
                {copied ? (
                  <IconCheck stroke={1.75} className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <IconCopy stroke={1.75} className="h-3.5 w-3.5" />
                )}
                <span>{copied ? t.copied : t.copyMd}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-100 hover:bg-zinc-800"
              >
                <IconDownload stroke={1.75} className="h-3.5 w-3.5" />
                <span>{t.downloadMd}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExcelMarkdown(markdownOutput);
                  setSubTab('md2xlsx');
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#8B5CF6]/20 border border-[#8B5CF6]/50 px-2.5 py-1 text-xs font-medium text-[#C4B5FD] hover:bg-[#8B5CF6]/30"
              >
                <IconFileTypeXls stroke={1.75} className="h-3.5 w-3.5" />
                <span>{t.sendToExcel}</span>
              </button>
            </div>
          </div>

          <textarea
            rows={9}
            value={markdownOutput}
            onChange={(e) => setMarkdownOutput(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-[#111115] p-3 font-mono-tabular text-xs leading-relaxed text-zinc-200 focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>
      )}

      {/* TAB 4: Markdown -> Excel (.xlsx) */}
      {subTab === 'md2xlsx' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-[#09090B] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-900">
              <IconUpload stroke={1.75} className="h-3.5 w-3.5 text-[#A855F7]" />
              <span>Load .md File</span>
              <input
                type="file"
                accept=".md,.markdown,.txt"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setExcelMarkdown(await f.text());
                  e.target.value = '';
                }}
              />
            </label>

            <span className="font-mono-tabular text-xs text-zinc-400">
              Detected {parsedTables.length} GFM table(s) ·{' '}
              {parsedTables.reduce((s, tbl) => s + tbl.rows.length, 0)} data row(s)
            </span>
          </div>

          <textarea
            rows={7}
            value={excelMarkdown}
            onChange={(e) => setExcelMarkdown(e.target.value)}
            placeholder="Paste GitHub-Flavored Markdown containing tables..."
            className="w-full rounded-lg border border-zinc-800 bg-[#09090B] p-3 font-mono-tabular text-xs text-zinc-200 focus:border-[#8B5CF6] focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={tablesOnly}
                onChange={(e) => setTablesOnly(e.target.checked)}
                className="accent-[#8B5CF6]"
              />
              <span>{t.tablesOnly}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={stripMdSyntax}
                onChange={(e) => setStripMdSyntax(e.target.checked)}
                className="accent-[#8B5CF6]"
              />
              <span>{t.stripSyntax}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={writeNumeric}
                onChange={(e) => setWriteNumeric(e.target.checked)}
                className="accent-[#8B5CF6]"
              />
              <span>{t.numericCells}</span>
            </label>
          </div>

          {parsedTables.length > 0 && (
            <div className="max-h-40 overflow-auto rounded-lg border border-zinc-800 bg-[#09090B] p-3 space-y-2">
              {parsedTables.map((tbl) => (
                <div key={tbl.id} className="text-xs">
                  <p className="font-semibold text-[#A855F7]">
                    {tbl.label} ({tbl.rows.length} rows × {tbl.headers.length} cols)
                  </p>
                  <p className="truncate font-mono-tabular text-[11px] text-zinc-400">
                    {tbl.headers.join(' | ')}
                  </p>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={busy || !excelMarkdown.trim()}
            onClick={handleExportXlsx}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-40"
          >
            <IconFileTypeXls stroke={1.75} className="h-4 w-4" aria-hidden="true" />
            <span>{t.exportXlsx}</span>
          </button>
        </div>
      )}
    </div>
  );
};

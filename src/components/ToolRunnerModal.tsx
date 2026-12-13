import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Upload,
  X,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PdfxToolDefinition } from '../data/toolsCatalog';
import { getToolIcon } from '../lib/toolIcons';
import type { LoadedPdfDoc } from '../types/pdfx';
import {
  addFormFieldToPdf,
  addHeaderFooterToPdf,
  attachFileToPdf,
  buildBookletPdf,
  buildDocxFromPdfBytes,
  buildPptxFromPdfBytes,
  combineToSingleContinuousPage,
  compareTwoPdfsVisual,
  convertFileToPdf,
  cropPdfMargins,
  decryptPdfVault,
  dividePdfPages,
  encryptPdfWithPassword,
  exportPdfAsBmpOrTiffZip,
  extractPdfStructureAndTables,
  fillPdfFormFields,
  generateTableOfContentsPdf,
  insertBlankPageIntoPdf,
  inspectOcgLayers,
  inspectPdfFormFields,
  listPdfAttachments,
  nUpGridPdf,
  posterizePdfPages,
  removeBlankPagesFromPdf,
  reversePdfPages,
  rotatePdfCustomDegrees,
  sanitizeCleanPdf,
  stampOrSignPdf,
  standardizePageSizePdf,
  transformPdfAppearance,
  type InspectedFormField,
  type PdfAttachmentEntry,
} from '../lib/advancedPdfTools';
import { pdfWorkerClient } from '../lib/workerClient';
import { formatBytes, stripExtension } from '../lib/utils';
import { OcrStudioModal } from './OcrStudioModal';

interface ToolRunnerModalProps {
  tool: PdfxToolDefinition;
  docs: LoadedPdfDoc[];
  onClose: () => void;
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

export const ToolRunnerModal: React.FC<ToolRunnerModalProps> = ({
  tool,
  docs,
  onClose,
  onLoadSample,
  onRecordDownload,
}) => {
  const ToolIcon = getToolIcon(tool);
  const [selectedDocId, setSelectedDocId] = useState<string>(docs[0]?.id ?? '');
  const [compareDocBId, setCompareDocBId] = useState<string>(
    docs[1]?.id ?? docs[0]?.id ?? '',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Specialized tool states
  const [customAngle, setCustomAngle] = useState(5);
  const [insertAt, setInsertAt] = useState(1);
  const [blankPreset, setBlankPreset] = useState<'match' | 'a4' | 'letter'>('match');
  const [divideDir, setDivideDir] = useState<'vertical' | 'horizontal'>('vertical');
  const [gridCols, setGridCols] = useState(2);
  const [gridRows, setGridRows] = useState(tool.runnerMode === 'modal:nup' ? 1 : 2);
  const [gridSpacing, setGridSpacing] = useState(16);
  const [singleGap, setSingleGap] = useState(16);
  const [fixSize, setFixSize] = useState<'a4' | 'letter' | 'legal'>('a4');
  const [cropMarginsState, setCropMarginsState] = useState({
    top: 24,
    right: 24,
    bottom: 24,
    left: 24,
  });
  const [headerText, setHeaderText] = useState('PDFX Workspace');
  const [footerText, setFooterText] = useState('Confidential');
  const [includeDate, setIncludeDate] = useState(true);
  const [includePageNums, setIncludePageNums] = useState(true);

  const [appearanceMode, setAppearanceMode] = useState<
    'invert' | 'greyscale' | 'background' | 'tint'
  >((tool.presetArg as 'invert' | 'greyscale' | 'background' | 'tint') || 'invert');
  const [appearanceHex, setAppearanceHex] = useState('#18181B');

  // Sign / Stamp / Edit
  const [signMode, setSignMode] = useState<'signature-png' | 'stamp' | 'text'>(
    tool.presetArg === 'stamp'
      ? 'stamp'
      : tool.presetArg === 'text'
        ? 'text'
        : 'signature-png',
  );
  const [stampText, setStampText] = useState('APPROVED');
  const [stampColor, setStampColor] = useState('#8B5CF6');
  const [targetPageNum, setTargetPageNum] = useState(1);
  const [applyAllPages, setApplyAllPages] = useState(false);
  const [posX, setPosX] = useState(65);
  const [posY, setPosY] = useState(82);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingSig = useRef(false);

  // Reader & Compare
  const [readerPage, setReaderPage] = useState(1);
  const [readerZoom, setReaderZoom] = useState(1.1);
  const readerCanvasRef = useRef<HTMLCanvasElement>(null);
  const [compareResult, setCompareResult] = useState<{
    leftUrl: string;
    rightUrl: string;
    diffUrl: string;
    diffPercent: number;
    totalPagesMax: number;
  } | null>(null);

  // Forms
  const [formFields, setFormFields] = useState<InspectedFormField[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string | boolean>>({});
  const [newFieldKind, setNewFieldKind] = useState<'text' | 'checkbox' | 'dropdown'>('text');
  const [newFieldName, setNewFieldName] = useState('full_name');
  const [newFieldLabel, setNewFieldLabel] = useState('Full Name');
  const [newFieldOptions, setNewFieldOptions] = useState('Option A, Option B, Option C');

  // Attachments & OCG & Dimensions
  const [attachments, setAttachments] = useState<PdfAttachmentEntry[]>([]);
  const [ocgLayers, setOcgLayers] = useState<string[]>([]);
  const [pageDims, setPageDims] = useState<Array<{ page: number; w: number; h: number }>>([]);
  const [tocInput, setTocInput] = useState('1: Introduction\n2: Architecture\n3: Summary');

  // Convert to / from PDF
  const [convertFormat, setConvertFormat] = useState<string>(tool.presetArg || 'json');
  const [jsonPreview, setJsonPreview] = useState<string>('');
  const [vaultPassword, setVaultPassword] = useState('');
  const [secureAction, setSecureAction] = useState<string>(tool.presetArg || 'encrypt');

  const activeDoc = docs.find((d) => d.id === selectedDocId) ?? docs[0] ?? null;
  const compareDocB = docs.find((d) => d.id === compareDocBId) ?? docs[1] ?? docs[0] ?? null;

  useEffect(() => {
    if (docs.length > 0 && !selectedDocId) {
      setSelectedDocId(docs[0].id);
    }
  }, [docs, selectedDocId]);

  // Reader rendering
  useEffect(() => {
    if (tool.runnerMode !== 'modal:reader' || !activeDoc) return;
    let cancelled = false;
    (async () => {
      try {
        const pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(activeDoc.bytes) }).promise;
        const clamped = Math.max(1, Math.min(pdfDoc.numPages, readerPage));
        const page = await pdfDoc.getPage(clamped);
        const vp = page.getViewport({ scale: readerZoom });
        const canvas = readerCanvasRef.current;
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
  }, [tool.runnerMode, activeDoc, readerPage, readerZoom]);

  // Load contextual inspections
  useEffect(() => {
    if (!activeDoc) return;
    if (tool.runnerMode === 'modal:attachments') {
      listPdfAttachments(activeDoc.bytes).then(setAttachments).catch(() => setAttachments([]));
    } else if (tool.runnerMode === 'modal:ocg') {
      inspectOcgLayers(activeDoc.bytes).then(setOcgLayers).catch(() => setOcgLayers([]));
    } else if (tool.runnerMode === 'modal:forms') {
      inspectPdfFormFields(activeDoc.bytes)
        .then((fields) => {
          setFormFields(fields);
          const init: Record<string, string | boolean> = {};
          fields.forEach((f) => {
            init[f.name] = f.value;
          });
          setFormValues(init);
        })
        .catch(() => setFormFields([]));
    } else if (tool.runnerMode === 'modal:page-dimensions') {
      (async () => {
        const pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(activeDoc.bytes) }).promise;
        const list: Array<{ page: number; w: number; h: number }> = [];
        for (let i = 1; i <= pdfDoc.numPages; i++) {
          const p = await pdfDoc.getPage(i);
          const vp = p.getViewport({ scale: 1 });
          list.push({ page: i, w: Math.round(vp.width), h: Math.round(vp.height) });
          p.cleanup();
        }
        await pdfDoc.destroy();
        setPageDims(list);
      })().catch(() => setPageDims([]));
    } else if (tool.runnerMode === 'modal:compare' && compareDocB) {
      compareTwoPdfsVisual(activeDoc.bytes, compareDocB.bytes, readerPage)
        .then(setCompareResult)
        .catch(() => setCompareResult(null));
    }
  }, [tool.runnerMode, activeDoc, compareDocB, readerPage]);

  const isOcrStudio = tool.runnerMode === 'modal:ocr-studio';
  const needsSourcePdf =
    !isOcrStudio &&
    tool.runnerMode !== 'modal:convert-to-pdf' &&
    !(tool.runnerMode === 'modal:secure' && secureAction === 'decrypt');

  const clearSignaturePad = () => {
    const c = sigCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx?.clearRect(0, 0, c.width, c.height);
  };

  const handleSigPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = sigCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const rect = c.getBoundingClientRect();
    isDrawingSig.current = true;
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingSig.current) return;
    const c = sigCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const rect = c.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const runPdfExport = async (
    label: string,
    suffix: string,
    mimeType: string,
    fn: () => Promise<Uint8Array>,
  ) => {
    if (!activeDoc) return;
    setError(null);
    setInfo(null);
    setBusy(true);
    const t0 = performance.now();
    try {
      const outBytes = await fn();
      const base = stripExtension(activeDoc.name);
      const ext =
        mimeType === 'application/zip'
          ? 'zip'
          : mimeType === 'application/json'
            ? 'json'
            : mimeType === 'text/csv'
              ? 'csv'
              : mimeType.includes('wordprocessingml')
                ? 'docx'
                : mimeType.includes('presentationml')
                  ? 'pptx'
                  : suffix.endsWith('.pdfx')
                    ? ''
                    : 'pdf';
      const finalName = suffix.includes('.')
        ? `${base}_${suffix}`
        : `${base}_${suffix}.${ext}`;
      onRecordDownload(
        label,
        outBytes,
        finalName,
        mimeType,
        activeDoc.size,
        performance.now() - t0,
      );
      setInfo(`Exported ${finalName} (${formatBytes(outBytes.byteLength)}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleConvertUploadToPdf = async (file: File) => {
    setError(null);
    setInfo(null);
    setBusy(true);
    const t0 = performance.now();
    try {
      const outBytes = await convertFileToPdf(file);
      const outName = `${stripExtension(file.name)}.pdf`;
      onRecordDownload(
        tool.name,
        outBytes,
        outName,
        'application/pdf',
        file.size,
        performance.now() - t0,
      );
      setInfo(`Converted ${file.name} → ${outName} (${formatBytes(outBytes.byteLength)}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDecryptVaultUpload = async (file: File) => {
    setError(null);
    setInfo(null);
    setBusy(true);
    const t0 = performance.now();
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const decrypted = await decryptPdfVault(buf, vaultPassword);
      onRecordDownload(
        'Decrypt PDF Vault',
        decrypted.pdfBytes,
        decrypted.filename,
        'application/pdf',
        buf.byteLength,
        performance.now() - t0,
      );
      setInfo(`Unlocked ${decrypted.filename}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decryption failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tool-runner-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#111115] shadow-2xl ${
          isOcrStudio ? 'max-w-5xl' : 'max-w-3xl'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800 px-6 py-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-[#09090B] text-[#A855F7]">
              <ToolIcon stroke={1.65} className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="tool-runner-title"
                className="font-display text-lg font-semibold text-zinc-100"
              >
                {tool.name}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">{tool.description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tool dialog"
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-900/70 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-200"
            >
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-lg border border-emerald-900/60 bg-emerald-950/25 px-3.5 py-2.5 text-xs text-emerald-200">
              {info}
            </div>
          )}

          {/* Source document selector */}
          {needsSourcePdf && docs.length === 0 ? (
            <div className="rounded-xl border border-zinc-800 bg-[#09090B] p-8 text-center">
              <ToolIcon stroke={1.65} className="mx-auto h-8 w-8 text-[#A855F7]" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-zinc-200">
                Load a PDF document to run {tool.name}
              </p>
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
              {(needsSourcePdf || isOcrStudio) && activeDoc && (
                <div>
                  <label
                    htmlFor="runner-doc-select"
                    className="block text-xs font-medium text-zinc-400 mb-1.5"
                  >
                    Source PDF
                  </label>
                  <select
                    id="runner-doc-select"
                    value={activeDoc.id}
                    onChange={(e) => setSelectedDocId(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
                  >
                    {docs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.pageCount} pages · {formatBytes(d.size)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* OCR & Extract Studio (PDF -> Markdown, Draw-a-Table, Image -> Markdown, Markdown -> Excel) */}
              {isOcrStudio && (
                <OcrStudioModal
                  activeDoc={activeDoc}
                  initialMode={tool.presetArg}
                  onLoadSample={onLoadSample}
                  onRecordDownload={onRecordDownload}
                />
              )}

              {/* Reader */}
              {tool.runnerMode === 'modal:reader' && activeDoc && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={readerPage <= 1}
                        onClick={() => setReaderPage((p) => Math.max(1, p - 1))}
                        className="rounded border border-zinc-800 p-1 text-zinc-300 hover:bg-zinc-800 disabled:opacity-30"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="font-mono-tabular text-xs text-zinc-200">
                        Page {readerPage} / {activeDoc.pageCount}
                      </span>
                      <button
                        type="button"
                        disabled={readerPage >= activeDoc.pageCount}
                        onClick={() =>
                          setReaderPage((p) => Math.min(activeDoc.pageCount, p + 1))
                        }
                        className="rounded border border-zinc-800 p-1 text-zinc-300 hover:bg-zinc-800 disabled:opacity-30"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[0.8, 1.1, 1.4].map((z) => (
                        <button
                          key={z}
                          type="button"
                          onClick={() => setReaderZoom(z)}
                          className={`rounded px-2 py-1 font-mono-tabular text-xs ${
                            readerZoom === z
                              ? 'bg-[#8B5CF6] text-white'
                              : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {Math.round(z * 100)}%
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex max-h-[52vh] justify-center overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                    <canvas ref={readerCanvasRef} className="rounded shadow-lg" />
                  </div>
                </div>
              )}

              {/* Compare PDFs */}
              {tool.runnerMode === 'modal:compare' && activeDoc && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Compare Against Document B
                    </label>
                    <select
                      value={compareDocB?.id ?? ''}
                      onChange={(e) => setCompareDocBId(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100"
                    >
                      {docs.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.pageCount} pages)
                        </option>
                      ))}
                    </select>
                  </div>
                  {compareResult && (
                    <>
                      <div className="flex items-center justify-between text-xs text-zinc-300">
                        <span className="font-mono-tabular">
                          Page {readerPage} / {compareResult.totalPagesMax}
                        </span>
                        <span className="font-mono-tabular text-[#A855F7]">
                          Pixel Diff: {compareResult.diffPercent}%
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2">
                          <p className="mb-1.5 text-[11px] text-zinc-400">Document A</p>
                          <img src={compareResult.leftUrl} alt="Document A" className="w-full rounded" />
                        </div>
                        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2">
                          <p className="mb-1.5 text-[11px] text-zinc-400">Document B</p>
                          <img src={compareResult.rightUrl} alt="Document B" className="w-full rounded" />
                        </div>
                        <div className="rounded-lg border border-[#8B5CF6]/50 bg-zinc-950 p-2">
                          <p className="mb-1.5 text-[11px] text-[#C4B5FD]">Highlighted Diff</p>
                          <img src={compareResult.diffUrl} alt="Visual Diff" className="w-full rounded" />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Custom Rotate */}
              {tool.runnerMode === 'modal:custom-rotate' && activeDoc && (
                <div className="space-y-4">
                  <label className="flex justify-between text-xs text-zinc-300">
                    <span>Rotation Angle (degrees)</span>
                    <span className="font-mono-tabular text-[#A855F7]">{customAngle}°</span>
                  </label>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    step={0.5}
                    value={customAngle}
                    onChange={(e) => setCustomAngle(Number(e.target.value))}
                    className="w-full accent-[#8B5CF6]"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runPdfExport(tool.name, 'rotated', 'application/pdf', () =>
                        rotatePdfCustomDegrees(activeDoc.bytes, customAngle),
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Rotate & Download PDF</span>
                  </button>
                </div>
              )}

              {/* Reverse */}
              {tool.runnerMode === 'modal:reverse' && activeDoc && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runPdfExport('Reverse Pages', 'reversed', 'application/pdf', () =>
                      reversePdfPages(activeDoc.bytes),
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Reverse All {activeDoc.pageCount} Pages & Download</span>
                </button>
              )}

              {/* Blank Page */}
              {tool.runnerMode === 'modal:blank-page' && activeDoc && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">
                        Insert Before Page (1–{activeDoc.pageCount + 1})
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={activeDoc.pageCount + 1}
                        value={insertAt}
                        onChange={(e) => setInsertAt(Number(e.target.value))}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 font-mono-tabular text-sm text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Page Size</label>
                      <select
                        value={blankPreset}
                        onChange={(e) =>
                          setBlankPreset(e.target.value as 'match' | 'a4' | 'letter')
                        }
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100"
                      >
                        <option value="match">Match Document</option>
                        <option value="a4">A4</option>
                        <option value="letter">US Letter</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runPdfExport('Add Blank Page', 'with_blank', 'application/pdf', () =>
                        insertBlankPageIntoPdf(activeDoc.bytes, insertAt, blankPreset),
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Insert Blank Page & Download</span>
                  </button>
                </div>
              )}

              {/* Divide Pages */}
              {tool.runnerMode === 'modal:divide' && activeDoc && (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    {(['vertical', 'horizontal'] as const).map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => setDivideDir(dir)}
                        className={`rounded-lg border px-4 py-2 text-xs font-medium capitalize ${
                          divideDir === dir
                            ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-zinc-100'
                            : 'border-zinc-800 bg-[#09090B] text-zinc-400'
                        }`}
                      >
                        Split {dir}ly
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runPdfExport('Divide Pages', `divided_${divideDir}`, 'application/pdf', () =>
                        dividePdfPages(activeDoc.bytes, divideDir),
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Divide & Download PDF</span>
                  </button>
                </div>
              )}

              {/* N-up / Grid Combine / Posterize */}
              {(tool.runnerMode === 'modal:nup' ||
                tool.runnerMode === 'modal:grid-combine' ||
                tool.runnerMode === 'modal:posterize') &&
                activeDoc && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">Columns</label>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={gridCols}
                          onChange={(e) => setGridCols(Math.max(1, Number(e.target.value)))}
                          className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 font-mono-tabular text-sm text-zinc-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">Rows</label>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={gridRows}
                          onChange={(e) => setGridRows(Math.max(1, Number(e.target.value)))}
                          className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 font-mono-tabular text-sm text-zinc-100"
                        />
                      </div>
                      {tool.runnerMode !== 'modal:posterize' && (
                        <div>
                          <label className="block text-xs text-zinc-400 mb-1">
                            Spacing (pt)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={64}
                            value={gridSpacing}
                            onChange={(e) => setGridSpacing(Number(e.target.value))}
                            className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 font-mono-tabular text-sm text-zinc-100"
                          />
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runPdfExport(
                          tool.name,
                          tool.runnerMode === 'modal:posterize' ? 'posterized' : 'grid',
                          'application/pdf',
                          () =>
                            tool.runnerMode === 'modal:posterize'
                              ? posterizePdfPages(activeDoc.bytes, gridCols, gridRows)
                              : nUpGridPdf(activeDoc.bytes, gridCols, gridRows, gridSpacing),
                        )
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Build & Download PDF</span>
                    </button>
                  </div>
                )}

              {/* Combine to Single Page */}
              {tool.runnerMode === 'modal:single-page' && activeDoc && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Vertical Gap Between Pages (pt)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={singleGap}
                      onChange={(e) => setSingleGap(Number(e.target.value))}
                      className="w-32 rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 font-mono-tabular text-sm text-zinc-100"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runPdfExport('Combine to Single Page', 'continuous', 'application/pdf', () =>
                        combineToSingleContinuousPage(activeDoc.bytes, singleGap),
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Stitch to 1 Page & Download</span>
                  </button>
                </div>
              )}

              {/* Booklet */}
              {tool.runnerMode === 'modal:booklet' && activeDoc && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runPdfExport('PDF Booklet', 'booklet', 'application/pdf', () =>
                      buildBookletPdf(activeDoc.bytes),
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Arrange Saddle-Stitch Booklet & Download</span>
                </button>
              )}

              {/* Attachments & PDF to ZIP */}
              {tool.runnerMode === 'modal:attachments' && activeDoc && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Attach File to PDF</span>
                      <input
                        type="file"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const bytes = new Uint8Array(await f.arrayBuffer());
                          await runPdfExport('Add Attachment', 'attached', 'application/pdf', () =>
                            attachFileToPdf(activeDoc.bytes, bytes, f.name, f.type),
                          );
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      disabled={busy || docs.length === 0}
                      onClick={() =>
                        runPdfExport('PDF to ZIP', 'archive.zip', 'application/zip', async () => {
                          const res = await pdfWorkerClient.execute({
                            type: 'BUNDLE_ZIP',
                            files: docs.map((d) => ({
                              filename: d.name,
                              bytes: new Uint8Array(d.bytes),
                            })),
                          });
                          return res.bytes;
                        })
                      }
                      className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Package All {docs.length} PDFs as ZIP</span>
                    </button>
                  </div>

                  <div className="rounded-lg border border-zinc-800 bg-[#09090B] p-4">
                    <p className="text-xs font-medium text-zinc-300 mb-2">
                      Embedded Attachments ({attachments.length})
                    </p>
                    {attachments.length === 0 ? (
                      <p className="text-xs text-zinc-500">No embedded files found in this PDF.</p>
                    ) : (
                      <ul className="divide-y divide-zinc-800">
                        {attachments.map((att, idx) => (
                          <li key={idx} className="flex items-center justify-between py-2 text-xs">
                            <span className="font-mono-tabular text-zinc-200">
                              {att.name} ({formatBytes(att.size)})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onRecordDownload(
                                  'Extract Attachment',
                                  att.bytes,
                                  att.name,
                                  'application/octet-stream',
                                  att.size,
                                  1,
                                )
                              }
                              className="text-[#A855F7] hover:underline"
                            >
                              Download
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {/* Sign / Stamp / Edit Text */}
              {tool.runnerMode === 'modal:sign-stamp' && activeDoc && (
                <div className="space-y-4">
                  <div className="flex gap-1.5 rounded-lg bg-[#09090B] p-1 border border-zinc-800">
                    {(
                      [
                        { id: 'signature-png', label: 'Draw Signature' },
                        { id: 'stamp', label: 'Stamp' },
                        { id: 'text', label: 'Add Text' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSignMode(m.id)}
                        className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
                          signMode === m.id
                            ? 'bg-[#8B5CF6] text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {signMode === 'signature-png' ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>Draw handwritten signature below</span>
                        <button
                          type="button"
                          onClick={clearSignaturePad}
                          className="text-zinc-300 hover:text-white"
                        >
                          Clear Pad
                        </button>
                      </div>
                      <canvas
                        ref={sigCanvasRef}
                        width={520}
                        height={140}
                        onPointerDown={handleSigPointerDown}
                        onPointerMove={handleSigPointerMove}
                        onPointerUp={() => {
                          isDrawingSig.current = false;
                        }}
                        onPointerLeave={() => {
                          isDrawingSig.current = false;
                        }}
                        className="w-full cursor-crosshair rounded-lg border border-zinc-700 bg-white touch-none"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          {signMode === 'stamp' ? 'Stamp Label' : 'Text Content'}
                        </label>
                        <input
                          type="text"
                          value={stampText}
                          onChange={(e) => setStampText(e.target.value)}
                          className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">Ink Color</label>
                        <input
                          type="color"
                          value={stampColor}
                          onChange={(e) => setStampColor(e.target.value)}
                          className="h-9 w-20 rounded border border-zinc-800 bg-[#09090B]"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">X Position (%)</label>
                      <input
                        type="number"
                        min={5}
                        max={85}
                        value={posX}
                        onChange={(e) => setPosX(Number(e.target.value))}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-1.5 font-mono-tabular text-xs text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Y Position (%)</label>
                      <input
                        type="number"
                        min={5}
                        max={92}
                        value={posY}
                        onChange={(e) => setPosY(Number(e.target.value))}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-1.5 font-mono-tabular text-xs text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Page</label>
                      <input
                        type="number"
                        min={1}
                        max={activeDoc.pageCount}
                        disabled={applyAllPages}
                        value={targetPageNum}
                        onChange={(e) => setTargetPageNum(Number(e.target.value))}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-1.5 font-mono-tabular text-xs text-zinc-100 disabled:opacity-40"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-zinc-300">
                    <input
                      type="checkbox"
                      checked={applyAllPages}
                      onChange={(e) => setApplyAllPages(e.target.checked)}
                      className="accent-[#8B5CF6]"
                    />
                    <span>Apply to all pages</span>
                  </label>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      let pngBytes: Uint8Array | undefined;
                      if (signMode === 'signature-png' && sigCanvasRef.current) {
                        const blob = await new Promise<Blob>((res, rej) =>
                          sigCanvasRef.current!.toBlob(
                            (b) => (b ? res(b) : rej(new Error('Signature empty'))),
                            'image/png',
                          ),
                        );
                        pngBytes = new Uint8Array(await blob.arrayBuffer());
                      }
                      await runPdfExport(tool.name, 'signed', 'application/pdf', () =>
                        stampOrSignPdf(activeDoc.bytes, {
                          pageIndex: applyAllPages ? -1 : targetPageNum - 1,
                          kind: signMode,
                          pngBytes,
                          text: stampText,
                          xPercent: posX,
                          yPercent: posY,
                          colorHex: stampColor,
                        }),
                      );
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Apply & Download PDF</span>
                  </button>
                </div>
              )}

              {/* Crop */}
              {tool.runnerMode === 'modal:crop' && activeDoc && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                      <div key={side}>
                        <label className="block text-xs capitalize text-zinc-400 mb-1">
                          {side} (pt)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={300}
                          value={cropMarginsState[side]}
                          onChange={(e) =>
                            setCropMarginsState((prev) => ({
                              ...prev,
                              [side]: Math.max(0, Number(e.target.value)),
                            }))
                          }
                          className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 font-mono-tabular text-sm text-zinc-100"
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runPdfExport('Crop PDF', 'cropped', 'application/pdf', () =>
                        cropPdfMargins(activeDoc.bytes, cropMarginsState),
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Crop & Download PDF</span>
                  </button>
                </div>
              )}

              {/* Header & Footer */}
              {tool.runnerMode === 'modal:header-footer' && activeDoc && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Header Text</label>
                      <input
                        type="text"
                        value={headerText}
                        onChange={(e) => setHeaderText(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Footer Text</label>
                      <input
                        type="text"
                        value={footerText}
                        onChange={(e) => setFooterText(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-zinc-300">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={includeDate}
                        onChange={(e) => setIncludeDate(e.target.checked)}
                        className="accent-[#8B5CF6]"
                      />
                      <span>Include Date</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={includePageNums}
                        onChange={(e) => setIncludePageNums(e.target.checked)}
                        className="accent-[#8B5CF6]"
                      />
                      <span>Include Page Numbers</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runPdfExport('Header & Footer', 'header_footer', 'application/pdf', () =>
                        addHeaderFooterToPdf(activeDoc.bytes, {
                          headerText,
                          footerText,
                          includeDate,
                          includePageNumbers: includePageNums,
                        }),
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Apply Header & Footer</span>
                  </button>
                </div>
              )}

              {/* Appearance: Invert / Greyscale / Background / Tint */}
              {tool.runnerMode === 'modal:appearance' && activeDoc && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(
                      [
                        { id: 'invert', label: 'Invert Dark' },
                        { id: 'greyscale', label: 'Greyscale' },
                        { id: 'background', label: 'Background' },
                        { id: 'tint', label: 'Text Color' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAppearanceMode(m.id)}
                        className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                          appearanceMode === m.id
                            ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-zinc-100'
                            : 'border-zinc-800 bg-[#09090B] text-zinc-400'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {(appearanceMode === 'background' || appearanceMode === 'tint') && (
                    <div className="flex items-center gap-3">
                      <label className="text-xs text-zinc-400">Pick Color:</label>
                      <input
                        type="color"
                        value={appearanceHex}
                        onChange={(e) => setAppearanceHex(e.target.value)}
                        className="h-9 w-16 rounded border border-zinc-800 bg-[#09090B]"
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runPdfExport(tool.name, appearanceMode, 'application/pdf', () =>
                        transformPdfAppearance(activeDoc.bytes, appearanceMode, appearanceHex),
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Apply & Download PDF</span>
                  </button>
                </div>
              )}

              {/* Remove Annotations */}
              {tool.runnerMode === 'modal:remove-annots' && activeDoc && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runPdfExport('Remove Annotations', 'no_annots', 'application/pdf', () =>
                      sanitizeCleanPdf(activeDoc.bytes, {
                        removeAnnotations: true,
                        stripMetadata: false,
                        removeScripts: false,
                        flattenForms: false,
                      }),
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Strip All Annotations & Download</span>
                </button>
              )}

              {/* Forms (Create & Fill) */}
              {tool.runnerMode === 'modal:forms' && activeDoc && (
                <div className="space-y-5">
                  <div className="rounded-lg border border-zinc-800 bg-[#09090B] p-4 space-y-3">
                    <h3 className="text-xs font-semibold text-zinc-200">
                      Existing Form Fields ({formFields.length})
                    </h3>
                    {formFields.length === 0 ? (
                      <p className="text-xs text-zinc-500">
                        No AcroForm fields detected yet. Add fields below to make this PDF fillable.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {formFields.map((f) => (
                          <div key={f.name} className="flex items-center justify-between gap-3">
                            <span className="font-mono-tabular text-xs text-zinc-300">
                              {f.name}
                            </span>
                            {f.kind === 'checkbox' ? (
                              <input
                                type="checkbox"
                                checked={Boolean(formValues[f.name])}
                                onChange={(e) =>
                                  setFormValues((v) => ({ ...v, [f.name]: e.target.checked }))
                                }
                                className="accent-[#8B5CF6]"
                              />
                            ) : f.kind === 'dropdown' && f.options ? (
                              <select
                                value={String(formValues[f.name] ?? '')}
                                onChange={(e) =>
                                  setFormValues((v) => ({ ...v, [f.name]: e.target.value }))
                                }
                                className="rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-100"
                              >
                                {f.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="text"
                                value={String(formValues[f.name] ?? '')}
                                onChange={(e) =>
                                  setFormValues((v) => ({ ...v, [f.name]: e.target.value }))
                                }
                                className="w-52 rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-100"
                              />
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runPdfExport('Form Filler', 'filled', 'application/pdf', () =>
                              fillPdfFormFields(activeDoc.bytes, formValues, false),
                            )
                          }
                          className="rounded-lg bg-[#8B5CF6] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                        >
                          Save Filled Form PDF
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-zinc-800 bg-[#09090B] p-4 space-y-3">
                    <h3 className="text-xs font-semibold text-zinc-200">
                      Add New Form Field (Page 1)
                    </h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <select
                        value={newFieldKind}
                        onChange={(e) =>
                          setNewFieldKind(e.target.value as 'text' | 'checkbox' | 'dropdown')
                        }
                        className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
                      >
                        <option value="text">Text Field</option>
                        <option value="checkbox">Checkbox</option>
                        <option value="dropdown">Dropdown</option>
                      </select>
                      <input
                        type="text"
                        value={newFieldName}
                        onChange={(e) => setNewFieldName(e.target.value)}
                        placeholder="Field ID"
                        className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono-tabular text-xs text-zinc-100"
                      />
                      <input
                        type="text"
                        value={newFieldLabel}
                        onChange={(e) => setNewFieldLabel(e.target.value)}
                        placeholder="Visible Label"
                        className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
                      />
                    </div>
                    {newFieldKind === 'dropdown' && (
                      <input
                        type="text"
                        value={newFieldOptions}
                        onChange={(e) => setNewFieldOptions(e.target.value)}
                        placeholder="Comma-separated options"
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
                      />
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runPdfExport('Form Creator', 'with_field', 'application/pdf', () =>
                          addFormFieldToPdf(activeDoc.bytes, {
                            pageIndex: 0,
                            kind: newFieldKind,
                            fieldName: newFieldName,
                            label: newFieldLabel,
                            optionsCsv: newFieldOptions,
                            x: 54,
                            y: 120,
                          }),
                        )
                      }
                      className="rounded-lg border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 px-3.5 py-2 text-xs font-medium text-[#C4B5FD] hover:bg-[#8B5CF6]/25"
                    >
                      Add Field & Download PDF
                    </button>
                  </div>
                </div>
              )}

              {/* Remove Blank Pages */}
              {tool.runnerMode === 'modal:remove-blanks' && activeDoc && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError(null);
                    const t0 = performance.now();
                    try {
                      const res = await removeBlankPagesFromPdf(activeDoc.bytes);
                      onRecordDownload(
                        'Remove Blank Pages',
                        res.pdfBytes,
                        `${stripExtension(activeDoc.name)}_no_blanks.pdf`,
                        'application/pdf',
                        activeDoc.size,
                        performance.now() - t0,
                      );
                      setInfo(
                        res.removedPages.length > 0
                          ? `Removed ${res.removedPages.length} blank page(s): ${res.removedPages.join(', ')}.`
                          : 'No blank pages detected — exported verified PDF.',
                      );
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Scan failed.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Scan & Remove Blank Pages</span>
                </button>
              )}

              {/* Bookmarks & Table of Contents */}
              {tool.runnerMode === 'modal:bookmarks' && activeDoc && (
                <div className="space-y-3">
                  <label className="block text-xs text-zinc-400">
                    Entries (one per line: <code>PageNumber: Section Title</code>)
                  </label>
                  <textarea
                    rows={5}
                    value={tocInput}
                    onChange={(e) => setTocInput(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090B] p-3 font-mono-tabular text-xs text-zinc-100"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const entries = tocInput
                        .split(/\r?\n/)
                        .map((line) => {
                          const [pStr, ...rest] = line.split(':');
                          const pNum = Math.max(1, parseInt(pStr.trim(), 10) || 1);
                          return {
                            pageOneBased: pNum,
                            title: rest.join(':').trim() || line.trim(),
                          };
                        })
                        .filter((e) => e.title);
                      return runPdfExport('Table of Contents', 'toc', 'application/pdf', () =>
                        generateTableOfContentsPdf(activeDoc.bytes, entries),
                      );
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Generate Table of Contents & Download</span>
                  </button>
                </div>
              )}

              {/* OCG Manager */}
              {tool.runnerMode === 'modal:ocg' && activeDoc && (
                <div className="rounded-lg border border-zinc-800 bg-[#09090B] p-4">
                  <p className="text-xs font-semibold text-zinc-200 mb-2">
                    Optional Content Groups ({ocgLayers.length})
                  </p>
                  {ocgLayers.length === 0 ? (
                    <p className="text-xs text-zinc-500">
                      This PDF does not contain named Optional Content Group layers.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-zinc-300">
                      {ocgLayers.map((layer, i) => (
                        <li key={i} className="font-mono-tabular">
                          {String(i + 1).padStart(2, '0')} · {layer}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Convert TO PDF */}
              {tool.runnerMode === 'modal:convert-to-pdf' && (
                <div className="space-y-4">
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#8B5CF6]/60 bg-[#09090B] px-6 py-10 text-center hover:border-[#A855F7]">
                    <Upload className="h-7 w-7 text-[#A855F7]" aria-hidden="true" />
                    <span className="mt-3 text-sm font-medium text-zinc-100">
                      Select a file for {tool.name}
                    </span>
                    <span className="mt-1 text-xs text-zinc-400">
                      Supports TXT, JSON, Markdown, RTF, EML, SVG, BMP, PNG, JPG, WebP, CBZ, DOCX, XLSX, PPTX, EPUB, XPS
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleConvertUploadToPdf(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              )}

              {/* Convert FROM PDF */}
              {tool.runnerMode === 'modal:convert-from-pdf' && activeDoc && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'json', label: 'JSON' },
                        { id: 'tables', label: 'CSV Tables' },
                        { id: 'docx', label: 'DOCX' },
                        { id: 'pptx', label: 'PowerPoint' },
                        { id: 'bmp', label: 'BMP (ZIP)' },
                        { id: 'tiff', label: 'TIFF (ZIP)' },
                        { id: 'pdfa', label: 'PDF/A' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setConvertFormat(opt.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          convertFormat === opt.id
                            ? 'border-[#8B5CF6] bg-[#8B5CF6] text-white'
                            : 'border-zinc-800 bg-[#09090B] text-zinc-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {jsonPreview && (
                    <pre className="max-h-48 overflow-auto rounded-lg border border-zinc-800 bg-[#09090B] p-3 font-mono-tabular text-[11px] text-zinc-300">
                      {jsonPreview.slice(0, 3000)}
                    </pre>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (convertFormat === 'json') {
                        const structure = await extractPdfStructureAndTables(activeDoc.bytes);
                        const jsonStr = JSON.stringify(structure, null, 2);
                        setJsonPreview(jsonStr);
                        await runPdfExport('PDF to JSON', 'extracted.json', 'application/json', async () =>
                          new TextEncoder().encode(jsonStr),
                        );
                      } else if (convertFormat === 'tables') {
                        const structure = await extractPdfStructureAndTables(activeDoc.bytes);
                        const csv = structure.pages
                          .flatMap((p) =>
                            p.rows.map((row) =>
                              row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','),
                            ),
                          )
                          .join('\n');
                        setJsonPreview(csv);
                        await runPdfExport('Extract Tables', 'tables.csv', 'text/csv', async () =>
                          new TextEncoder().encode(csv),
                        );
                      } else if (convertFormat === 'docx') {
                        await runPdfExport(
                          'PDF to DOCX',
                          'document.docx',
                          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                          () => buildDocxFromPdfBytes(activeDoc.bytes),
                        );
                      } else if (convertFormat === 'pptx') {
                        await runPdfExport(
                          'PDF to PowerPoint',
                          'slides.pptx',
                          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                          () => buildPptxFromPdfBytes(activeDoc.bytes),
                        );
                      } else if (convertFormat === 'bmp' || convertFormat === 'tiff') {
                        await runPdfExport(
                          `PDF to ${convertFormat.toUpperCase()}`,
                          `${convertFormat}.zip`,
                          'application/zip',
                          () =>
                            exportPdfAsBmpOrTiffZip(
                              activeDoc.bytes,
                              convertFormat,
                              stripExtension(activeDoc.name),
                            ),
                        );
                      } else {
                        await runPdfExport('PDF to PDF/A', 'archival_pdfa', 'application/pdf', () =>
                          sanitizeCleanPdf(activeDoc.bytes, {
                            removeAnnotations: true,
                            stripMetadata: false,
                            removeScripts: true,
                            flattenForms: true,
                          }),
                        );
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export {convertFormat.toUpperCase()}</span>
                  </button>
                </div>
              )}

              {/* Page Dimensions Inspector */}
              {tool.runnerMode === 'modal:page-dimensions' && activeDoc && (
                <div className="overflow-x-auto rounded-lg border border-zinc-800 bg-[#09090B]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-800 text-zinc-400">
                        <th className="px-4 py-2">Page</th>
                        <th className="px-4 py-2 text-right">Points (pt)</th>
                        <th className="px-4 py-2 text-right">Millimeters (mm)</th>
                        <th className="px-4 py-2 text-right">Orientation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70 font-mono-tabular">
                      {pageDims.map((p) => (
                        <tr key={p.page}>
                          <td className="px-4 py-2 text-zinc-200">{p.page}</td>
                          <td className="px-4 py-2 text-right text-zinc-300">
                            {p.w} × {p.h}
                          </td>
                          <td className="px-4 py-2 text-right text-zinc-400">
                            {Math.round(p.w * 0.352778)} × {Math.round(p.h * 0.352778)}
                          </td>
                          <td className="px-4 py-2 text-right text-[#A855F7]">
                            {p.w > p.h ? 'Landscape' : 'Portrait'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Fix Page Size */}
              {tool.runnerMode === 'modal:fix-page-size' && activeDoc && (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    {(['a4', 'letter', 'legal'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setFixSize(sz)}
                        className={`rounded-lg border px-4 py-2 text-xs font-medium uppercase ${
                          fixSize === sz
                            ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-zinc-100'
                            : 'border-zinc-800 bg-[#09090B] text-zinc-400'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runPdfExport('Fix Page Size', fixSize, 'application/pdf', () =>
                        standardizePageSizePdf(activeDoc.bytes, fixSize),
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Standardize Pages & Download</span>
                  </button>
                </div>
              )}

              {/* Linearize / Repair / Remove Restrictions */}
              {tool.runnerMode === 'modal:repair' && activeDoc && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runPdfExport(tool.name, 'rebuilt', 'application/pdf', () =>
                      sanitizeCleanPdf(activeDoc.bytes, {
                        removeAnnotations: false,
                        stripMetadata: false,
                        removeScripts: false,
                        flattenForms: false,
                      }),
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Rebuild & Download Clean PDF</span>
                </button>
              )}

              {/* Secure PDF */}
              {tool.runnerMode === 'modal:secure' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'encrypt', label: 'Encrypt (AES-256)' },
                        { id: 'decrypt', label: 'Decrypt Vault' },
                        { id: 'sanitize', label: 'Sanitize PDF' },
                        { id: 'flatten', label: 'Flatten Forms' },
                      ] as const
                    ).map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => setSecureAction(act.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          secureAction === act.id
                            ? 'border-[#8B5CF6] bg-[#8B5CF6] text-white'
                            : 'border-zinc-800 bg-[#09090B] text-zinc-300'
                        }`}
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>

                  {(secureAction === 'encrypt' || secureAction === 'decrypt') && (
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">
                        Vault Password (PBKDF2 + AES-256-GCM)
                      </label>
                      <input
                        type="password"
                        value={vaultPassword}
                        onChange={(e) => setVaultPassword(e.target.value)}
                        placeholder="Enter passphrase..."
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100"
                      />
                    </div>
                  )}

                  {secureAction === 'encrypt' && activeDoc && (
                    <button
                      type="button"
                      disabled={busy || !vaultPassword}
                      onClick={() =>
                        runPdfExport(
                          'Encrypt PDF (AES-256)',
                          'vault.pdfx',
                          'application/octet-stream',
                          () =>
                            encryptPdfWithPassword(
                              activeDoc.bytes,
                              activeDoc.name,
                              vaultPassword,
                            ),
                        )
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Encrypt & Download .pdfx Vault</span>
                    </button>
                  )}

                  {secureAction === 'decrypt' && (
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Select .pdfx Vault File to Decrypt</span>
                      <input
                        type="file"
                        accept=".pdfx"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleDecryptVaultUpload(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}

                  {(secureAction === 'sanitize' || secureAction === 'flatten') && activeDoc && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runPdfExport(
                          secureAction === 'flatten' ? 'Flatten PDF' : 'Sanitize PDF',
                          secureAction,
                          'application/pdf',
                          () =>
                            sanitizeCleanPdf(activeDoc.bytes, {
                              removeAnnotations: secureAction === 'sanitize',
                              stripMetadata: secureAction === 'sanitize',
                              removeScripts: secureAction === 'sanitize',
                              flattenForms: true,
                            }),
                        )
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>
                        {secureAction === 'flatten'
                          ? 'Flatten & Download PDF'
                          : 'Sanitize & Download PDF'}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

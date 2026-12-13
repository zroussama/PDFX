import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import type {
  ExecutionSummary,
  ImageMarginPreset,
  ImageOrientation,
  ImagePageSizePreset,
  LoadedImageItem,
  LoadedPdfDoc,
  PageNumberOptions,
  PdfMetadataInfo,
  WatermarkOptions,
  WorkflowPreset,
  WorkspacePage,
  WorkspaceTab,
} from './types/pdfx';
import {
  createSamplePdfBytes,
  ensureCollisionSafeFilename,
  isValidPdfBytes,
  normalizeImageForPdf,
  stripExtension,
  triggerDownload,
} from './lib/utils';
import {
  inspectAndRenderPdf,
  rasterCompressPdfPages,
  renderPdfPagesToImageFiles,
} from './lib/pdfRenderer';
import { pdfWorkerClient } from './lib/workerClient';
import { TopBar, type OnePageSectionId } from './components/TopBar';
import { Dropzone } from './components/Dropzone';
import { OrganizeView } from './components/OrganizeView';
import { MergeSplitView } from './components/MergeSplitView';
import { ImagesToPdfView } from './components/ImagesToPdfView';
import { OptimizeView } from './components/OptimizeView';
import { ExecutionHistory } from './components/ExecutionHistory';
import { ToolsCatalogView } from './components/ToolsCatalogView';
import { ToolRunnerModal } from './components/ToolRunnerModal';
import {
  CategoriesGridSection,
  HeroAndPillarsSection,
  OrganizeSpotlightSection,
  PopularToolsSection,
  TrustMetricsAndFooter,
} from './components/OnePageSections';
import type { PdfxToolDefinition, ToolCategoryId } from './data/toolsCatalog';
import {
  scrollToPdfxSection,
  usePdfxSmoothScroll,
} from './hooks/usePdfxSmoothScroll';

const PRESET_STORAGE_KEY = 'pdfx_workflow_presets_v1';

const DEFAULT_PRESETS: WorkflowPreset[] = [
  {
    id: 'preset-clean-share',
    name: 'Clean Share (Strip Metadata)',
    stripMetadata: true,
    compressStreams: true,
    watermark: {
      enabled: false,
      text: 'CONFIDENTIAL',
      opacity: 0.22,
      fontSize: 44,
      rotation: -35,
    },
    pageNumbers: {
      enabled: true,
      format: 'page-x-of-y',
      position: 'bottom-center',
    },
  },
  {
    id: 'preset-draft-watermark',
    name: 'Draft Review Watermark',
    stripMetadata: false,
    compressStreams: true,
    watermark: {
      enabled: true,
      text: 'DRAFT',
      opacity: 0.2,
      fontSize: 52,
      rotation: -35,
    },
    pageNumbers: {
      enabled: true,
      format: 'x-slash-y',
      position: 'bottom-right',
    },
  },
];

function loadSavedPresets(): WorkflowPreset[] {
  try {
    const raw = localStorage.getItem(PRESET_STORAGE_KEY);
    if (!raw) return DEFAULT_PRESETS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PRESETS;
  } catch {
    return DEFAULT_PRESETS;
  }
}

export function App() {
  const [activeTab, setActiveTab] = useState<Exclude<WorkspaceTab, 'tools'>>('organize');
  const [activeSection, setActiveSection] = useState<OnePageSectionId>('studio');
  const [catalogCategory, setCatalogCategory] = useState<ToolCategoryId | 'all'>('all');
  const [docs, setDocs] = useState<LoadedPdfDoc[]>([]);
  const [pages, setPages] = useState<WorkspacePage[]>([]);
  const [images, setImages] = useState<LoadedImageItem[]>([]);
  const [runs, setRuns] = useState<ExecutionSummary[]>([]);
  const [presets, setPresets] = useState<WorkflowPreset[]>(loadSavedPresets);

  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [courtExpanded, setCourtExpanded] = useState(false);
  const [shotHold, setShotHold] = useState(false);
  const [activeToolModal, setActiveToolModal] = useState<PdfxToolDefinition | null>(null);

  const globalFileInputRef = useRef<HTMLInputElement>(null);
  const smoothScopeRef = useRef<HTMLDivElement>(null);
  const usedDownloadNamesRef = useRef<Set<string>>(new Set());
  const shotHoldTimerRef = useRef<number | null>(null);

  usePdfxSmoothScroll(smoothScopeRef, {
    smooth: 0.85,
    effects: true,
    refreshKey: `${activeTab}-${catalogCategory}-${docs.length}-${pages.length}-${images.length}-${runs.length}`,
  });

  const handleNavigateSection = useCallback((section: OnePageSectionId) => {
    setActiveSection(section);
    scrollToPdfxSection(section);
  }, []);

  const handleOpenStudioTab = useCallback((tab: WorkspaceTab) => {
    if (tab === 'tools') {
      handleNavigateSection('all-tools');
      return;
    }
    setActiveTab(tab);
    setActiveSection('studio');
    scrollToPdfxSection('studio');
  }, [handleNavigateSection]);

  const handleLaunchTool = useCallback(
    (tool: PdfxToolDefinition) => {
      if (tool.runnerMode === 'tab:organize') handleOpenStudioTab('organize');
      else if (tool.runnerMode === 'tab:merge-split') handleOpenStudioTab('merge-split');
      else if (tool.runnerMode === 'tab:images-to-pdf') handleOpenStudioTab('images-to-pdf');
      else if (tool.runnerMode === 'tab:optimize') handleOpenStudioTab('optimize');
      else setActiveToolModal(tool);
    },
    [handleOpenStudioTab],
  );

  const holdCourtForShot = useCallback(() => {
    setShotHold(true);
    if (shotHoldTimerRef.current !== null) {
      window.clearTimeout(shotHoldTimerRef.current);
    }
    shotHoldTimerRef.current = window.setTimeout(() => {
      setShotHold(false);
    }, 1150);
  }, []);

  useEffect(() => {
    return () => {
      if (shotHoldTimerRef.current !== null) {
        window.clearTimeout(shotHoldTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(presets));
    } catch {
      // Ignore storage quota issues
    }
  }, [presets]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    };
  }, [images]);

  const recordAndDownload = useCallback(
    (
      action: string,
      bytes: Uint8Array,
      rawFilename: string,
      mimeType: string,
      inputBytes: number,
      durationMs: number,
      outputCount = 1,
    ) => {
      const safeName = ensureCollisionSafeFilename(
        rawFilename,
        usedDownloadNamesRef.current,
      );
      triggerDownload(bytes, safeName, mimeType);
      setRuns((prev) => [
        {
          id: crypto.randomUUID(),
          action,
          durationMs,
          inputBytes,
          outputBytes: bytes.byteLength,
          outputFilename: safeName,
          outputCount,
          timestamp: Date.now(),
        },
        ...prev.slice(0, 9),
      ]);
    },
    [],
  );

  const ingestPdfBytes = useCallback(
    async (name: string, bytes: Uint8Array) => {
      const valid = await isValidPdfBytes(bytes);
      if (!valid) {
        throw new Error(`"${name}" is not a valid PDF document.`);
      }

      const inspected = await inspectAndRenderPdf(bytes, (done, total) => {
        setStatusMessage(`Rendering ${name} (${done}/${total})...`);
      });

      const docId = crypto.randomUUID();
      const newDoc: LoadedPdfDoc = {
        id: docId,
        name,
        size: bytes.byteLength,
        pageCount: inspected.pageCount,
        bytes,
        metadata: inspected.metadata,
        addedAt: Date.now(),
      };

      const newPages: WorkspacePage[] = inspected.pages.map((p) => ({
        uid: crypto.randomUUID(),
        docId,
        docName: name,
        sourcePageIndex: p.sourcePageIndex,
        rotation: p.rotation,
        width: p.width,
        height: p.height,
        thumbnailUrl: p.thumbnailUrl,
        selected: false,
      }));

      setDocs((prev) => [...prev, newDoc]);
      setPages((prev) => [...prev, ...newPages]);
    },
    [],
  );

  const handleFilesAccepted = useCallback(
    async (fileList: File[]) => {
      if (fileList.length === 0) return;
      holdCourtForShot();
      setErrorBanner(null);
      setBusy(true);

      let addedPdfs = 0;
      let addedImgs = 0;
      const errors: string[] = [];

      try {
        for (const file of fileList) {
          const lower = file.name.toLowerCase();
          const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
          const isImage =
            file.type.startsWith('image/') ||
            lower.endsWith('.jpg') ||
            lower.endsWith('.jpeg') ||
            lower.endsWith('.png') ||
            lower.endsWith('.webp');

          if (isPdf) {
            try {
              setStatusMessage(`Loading ${file.name}...`);
              const buf = await file.arrayBuffer();
              await ingestPdfBytes(file.name, new Uint8Array(buf));
              addedPdfs++;
            } catch (err) {
              errors.push(
                err instanceof Error ? err.message : `Failed to load ${file.name}.`,
              );
            }
          } else if (isImage) {
            try {
              setStatusMessage(`Decoding ${file.name}...`);
              const norm = await normalizeImageForPdf(file);
              const item: LoadedImageItem = {
                id: crypto.randomUUID(),
                name: file.name,
                mimeType: norm.mimeType,
                size: norm.bytes.byteLength,
                width: norm.width,
                height: norm.height,
                previewUrl: norm.previewUrl,
                bytes: norm.bytes,
              };
              setImages((prev) => [...prev, item]);
              addedImgs++;
            } catch (err) {
              errors.push(
                err instanceof Error ? err.message : `Failed to decode ${file.name}.`,
              );
            }
          }
        }

        if (addedImgs > 0 && addedPdfs === 0 && docs.length === 0) {
          setActiveTab('images-to-pdf');
        } else if (addedPdfs > 0 && activeTab === 'images-to-pdf') {
          setActiveTab('organize');
        }

        if (addedPdfs === 0 && addedImgs === 0 && errors.length === 0) {
          setErrorBanner('No supported PDF or image files (JPG, PNG, WebP) were found.');
        } else if (errors.length > 0) {
          setErrorBanner(errors.join(' '));
        }
      } finally {
        setBusy(false);
        setStatusMessage(null);
      }
    },
    [activeTab, docs.length, ingestPdfBytes],
  );

  const handleLoadSample = useCallback(async () => {
    holdCourtForShot();
    setErrorBanner(null);
    setBusy(true);
    setStatusMessage('Generating sample PDF in browser memory...');
    try {
      const sampleName =
        docs.length === 0
          ? 'PDFX_Architecture_Brief.pdf'
          : `PDFX_Sample_${docs.length + 1}.pdf`;
      const sampleBytes = await createSamplePdfBytes(
        stripExtension(sampleName),
        4,
      );
      await ingestPdfBytes(sampleName, sampleBytes);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to generate sample PDF.',
      );
    } finally {
      setBusy(false);
      setStatusMessage(null);
    }
  }, [docs.length, ingestPdfBytes]);

  // Page Organizer handlers
  const handleSelectAll = () =>
    setPages((prev) => prev.map((p) => ({ ...p, selected: true })));

  const handleClearSelection = () =>
    setPages((prev) => prev.map((p) => ({ ...p, selected: false })));

  const handleSelectPattern = (pattern: 'odd' | 'even') =>
    setPages((prev) =>
      prev.map((p, idx) => ({
        ...p,
        selected: pattern === 'odd' ? (idx + 1) % 2 === 1 : (idx + 1) % 2 === 0,
      })),
    );

  const handleTogglePageSelect = (uid: string) =>
    setPages((prev) =>
      prev.map((p) => (p.uid === uid ? { ...p, selected: !p.selected } : p)),
    );

  const handleRotatePage = (uid: string, delta: 90 | -90 | 180) =>
    setPages((prev) =>
      prev.map((p) => {
        if (p.uid !== uid) return p;
        const next = (((p.rotation + delta) % 360) + 360) % 360;
        return { ...p, rotation: next as WorkspacePage['rotation'] };
      }),
    );

  const handleRotateSelected = (delta: 90) =>
    setPages((prev) =>
      prev.map((p) => {
        if (!p.selected) return p;
        const next = (((p.rotation + delta) % 360) + 360) % 360;
        return { ...p, rotation: next as WorkspacePage['rotation'] };
      }),
    );

  const handleDuplicatePage = (uid: string) =>
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.uid === uid);
      if (idx === -1) return prev;
      const clone: WorkspacePage = {
        ...prev[idx],
        uid: crypto.randomUUID(),
        selected: false,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, clone);
      return next;
    });

  const handleDeletePage = (uid: string) =>
    setPages((prev) => prev.filter((p) => p.uid !== uid));

  const handleDeleteSelected = () =>
    setPages((prev) => prev.filter((p) => !p.selected));

  const handleReorderPages = (fromIndex: number, toIndex: number) =>
    setPages((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });

  const handleClearWorkspace = () => {
    setDocs([]);
    setPages([]);
    setErrorBanner(null);
  };

  const handleExportOrganizedPdf = async (selectedOnly: boolean) => {
    const targetPages = selectedOnly ? pages.filter((p) => p.selected) : pages;
    if (targetPages.length === 0) return;

    setErrorBanner(null);
    setBusy(true);
    setStatusMessage('Building PDF in Web Worker...');

    try {
      const docIdsNeeded = new Set(targetPages.map((p) => p.docId));
      const relevantDocs = docs
        .filter((d) => docIdsNeeded.has(d.id))
        .map((d) => ({
          id: d.id,
          name: d.name,
          bytes: new Uint8Array(d.bytes),
        }));

      const inputBytes = relevantDocs.reduce((s, d) => s + d.bytes.byteLength, 0);

      const res = await pdfWorkerClient.execute({
        type: 'BUILD_ORGANIZED_PDF',
        docs: relevantDocs,
        pages: targetPages.map((p) => ({
          docId: p.docId,
          sourcePageIndex: p.sourcePageIndex,
          rotation: p.rotation,
        })),
        useObjectStreams: true,
      });

      const base = docs[0] ? stripExtension(docs[0].name) : 'pdfx_document';
      const outName = selectedOnly ? `${base}_extracted.pdf` : `${base}_edited.pdf`;

      recordAndDownload(
        selectedOnly ? 'Extract Selected Pages' : 'Export Organized PDF',
        res.bytes,
        outName,
        'application/pdf',
        inputBytes,
        res.durationMs,
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'PDF export failed.');
    } finally {
      setBusy(false);
      setStatusMessage(null);
    }
  };

  const handleExportPagesAsImages = async (
    selectedOnly: boolean,
    format: 'image/png' | 'image/jpeg' | 'image/webp',
    scale: number,
  ) => {
    const targetPages = selectedOnly ? pages.filter((p) => p.selected) : pages;
    if (targetPages.length === 0) return;

    setErrorBanner(null);
    setBusy(true);
    const startedAt = performance.now();

    try {
      // Group target pages by docId while preserving global output ordering
      const exportedFiles: Array<{ filename: string; bytes: Uint8Array; mimeType: string }> =
        [];
      const usedNames = new Set<string>();

      for (let i = 0; i < targetPages.length; i++) {
        const p = targetPages[i];
        const doc = docs.find((d) => d.id === p.docId);
        if (!doc) continue;

        setStatusMessage(`Rasterizing page ${i + 1} of ${targetPages.length}...`);
        const rendered = await renderPdfPagesToImageFiles(
          doc.bytes,
          [p.sourcePageIndex],
          {
            format,
            scale,
            quality: 0.9,
            baseFilename: stripExtension(doc.name),
          },
        );
        if (rendered[0]) {
          const safe = ensureCollisionSafeFilename(rendered[0].filename, usedNames);
          exportedFiles.push({ ...rendered[0], filename: safe });
        }
      }

      const inputBytes = docs.reduce((s, d) => s + d.size, 0);

      if (exportedFiles.length === 1) {
        const single = exportedFiles[0];
        recordAndDownload(
          'Export Page as Image',
          single.bytes,
          single.filename,
          single.mimeType,
          inputBytes,
          performance.now() - startedAt,
          1,
        );
      } else if (exportedFiles.length > 1) {
        setStatusMessage('Bundling ZIP archive in Web Worker...');
        const zipRes = await pdfWorkerClient.execute({
          type: 'BUNDLE_ZIP',
          files: exportedFiles.map((f) => ({ filename: f.filename, bytes: f.bytes })),
        });
        const base = docs[0] ? stripExtension(docs[0].name) : 'pdfx_pages';
        recordAndDownload(
          `Export ${exportedFiles.length} Pages as Images`,
          zipRes.bytes,
          `${base}_images.zip`,
          'application/zip',
          inputBytes,
          performance.now() - startedAt,
          exportedFiles.length,
        );
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to render pages to images.',
      );
    } finally {
      setBusy(false);
      setStatusMessage(null);
    }
  };

  // Merge & Split handlers
  const handleMoveDoc = (index: number, delta: -1 | 1) => {
    setDocs((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleRemoveDoc = (docId: string) => {
    setDocs((prev) => prev.filter((d) => d.id !== docId));
    setPages((prev) => prev.filter((p) => p.docId !== docId));
  };

  const handleMergeDocs = async (interleave: boolean) => {
    if (docs.length === 0) return;
    setErrorBanner(null);
    setBusy(true);
    setStatusMessage('Merging PDFs in Web Worker...');

    try {
      const inputBytes = docs.reduce((s, d) => s + d.size, 0);
      const res = await pdfWorkerClient.execute({
        type: 'MERGE_PDFS',
        docs: docs.map((d) => ({
          id: d.id,
          name: d.name,
          bytes: new Uint8Array(d.bytes),
        })),
        interleave,
        useObjectStreams: true,
      });

      const base = stripExtension(docs[0].name);
      recordAndDownload(
        interleave ? 'Interleave Merge PDFs' : 'Merge PDFs',
        res.bytes,
        `${base}_merged.pdf`,
        'application/pdf',
        inputBytes,
        res.durationMs,
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'PDF merge failed.');
    } finally {
      setBusy(false);
      setStatusMessage(null);
    }
  };

  const handleSplitDoc = async (docId: string, groups: number[][]) => {
    const doc = docs.find((d) => d.id === docId);
    if (!doc || groups.length === 0) return;

    setErrorBanner(null);
    setBusy(true);
    setStatusMessage('Splitting PDF in Web Worker...');

    try {
      const base = stripExtension(doc.name);
      const res = await pdfWorkerClient.execute({
        type: 'SPLIT_PDF',
        doc: {
          id: doc.id,
          name: doc.name,
          bytes: new Uint8Array(doc.bytes),
        },
        groups,
        baseName: base,
      });

      const isZip = groups.length > 1;
      recordAndDownload(
        isZip ? `Split PDF (${groups.length} parts)` : 'Extract Page Range',
        res.bytes,
        isZip ? `${base}_split.zip` : `${base}_extracted.pdf`,
        isZip ? 'application/zip' : 'application/pdf',
        doc.size,
        res.durationMs,
        groups.length,
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'PDF split failed.');
    } finally {
      setBusy(false);
      setStatusMessage(null);
    }
  };

  // Images to PDF handlers
  const handleMoveImage = (index: number, delta: -1 | 1) => {
    setImages((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleRemoveImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleClearImages = () => {
    images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    setImages([]);
  };

  const handleBuildImagesPdf = async (options: {
    pageSize: ImagePageSizePreset;
    orientation: ImageOrientation;
    margin: ImageMarginPreset;
  }) => {
    if (images.length === 0) return;
    setErrorBanner(null);
    setBusy(true);
    setStatusMessage('Encoding images into PDF...');

    try {
      const inputBytes = images.reduce((s, i) => s + i.size, 0);
      const res = await pdfWorkerClient.execute({
        type: 'IMAGES_TO_PDF',
        images: images.map((img) => ({
          name: img.name,
          mimeType: img.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png',
          bytes: new Uint8Array(img.bytes),
        })),
        pageSize: options.pageSize,
        orientation: options.orientation,
        margin: options.margin,
      });

      const base = stripExtension(images[0].name);
      recordAndDownload(
        `Images to PDF (${images.length} images)`,
        res.bytes,
        `${base}_bundle.pdf`,
        'application/pdf',
        inputBytes,
        res.durationMs,
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Image-to-PDF conversion failed.',
      );
    } finally {
      setBusy(false);
      setStatusMessage(null);
    }
  };

  // Optimize & Pipeline handlers
  const handleSavePreset = (preset: Omit<WorkflowPreset, 'id'>) => {
    setPresets((prev) => [{ ...preset, id: crypto.randomUUID() }, ...prev]);
  };

  const handleDeletePreset = (id: string) => {
    setPresets((prev) => prev.filter((p) => p.id !== id));
  };

  const handleRunOptimize = async (options: {
    mode: 'lossless' | 'raster';
    rasterDocId?: string;
    rasterScale: number;
    rasterQuality: number;
    watermark: WatermarkOptions;
    pageNumbers: PageNumberOptions;
    metadata: PdfMetadataInfo;
    stripMetadata: boolean;
  }) => {
    if (docs.length === 0) return;
    setErrorBanner(null);
    setBusy(true);

    try {
      if (options.mode === 'raster') {
        const targetDoc =
          docs.find((d) => d.id === options.rasterDocId) ?? docs[0];
        if (!targetDoc) return;

        setStatusMessage(`Re-compressing ${targetDoc.name}...`);
        const startedAt = performance.now();
        const rasterPages = await rasterCompressPdfPages(
          targetDoc.bytes,
          options.rasterScale,
          options.rasterQuality,
        );
        const res = await pdfWorkerClient.execute({
          type: 'PACK_RASTER_PDF',
          pages: rasterPages,
          metadata: options.metadata,
          stripMetadata: options.stripMetadata,
        });

        const base = stripExtension(targetDoc.name);
        recordAndDownload(
          'Raster Re-Compress PDF',
          res.bytes,
          `${base}_compressed.pdf`,
          'application/pdf',
          targetDoc.size,
          performance.now() - startedAt,
        );
      } else {
        setStatusMessage('Running lossless optimization pipeline...');
        const docIdsNeeded = new Set(pages.map((p) => p.docId));
        const relevantDocs = docs
          .filter((d) => docIdsNeeded.has(d.id))
          .map((d) => ({
            id: d.id,
            name: d.name,
            bytes: new Uint8Array(d.bytes),
          }));
        const inputBytes = relevantDocs.reduce((s, d) => s + d.bytes.byteLength, 0);

        const res = await pdfWorkerClient.execute({
          type: 'BUILD_ORGANIZED_PDF',
          docs: relevantDocs,
          pages: pages.map((p) => ({
            docId: p.docId,
            sourcePageIndex: p.sourcePageIndex,
            rotation: p.rotation,
          })),
          watermark: options.watermark,
          pageNumbers: options.pageNumbers,
          metadata: options.metadata,
          stripMetadata: options.stripMetadata,
          useObjectStreams: true,
        });

        const base = docs[0] ? stripExtension(docs[0].name) : 'pdfx_optimized';
        recordAndDownload(
          'Optimize & Pipeline Export',
          res.bytes,
          `${base}_optimized.pdf`,
          'application/pdf',
          inputBytes,
          res.durationMs,
        );
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Optimization pipeline failed.',
      );
    } finally {
      setBusy(false);
      setStatusMessage(null);
    }
  };

  const hasWorkspaceFiles =
    (activeTab === 'images-to-pdf' && images.length > 0) ||
    (activeTab !== 'images-to-pdf' && docs.length > 0);
  const showCompactDropzone = hasWorkspaceFiles && !courtExpanded && !shotHold;
  const scoredCount = docs.length + images.length;
  const scoredBytes =
    docs.reduce((sum, d) => sum + d.size, 0) +
    images.reduce((sum, i) => sum + i.size, 0);

  return (
    <div className="min-h-screen bg-[#09090B] text-[#E4E4E7]">
      <input
        ref={globalFileInputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesAccepted(Array.from(e.target.files));
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      <TopBar
        activeSection={activeSection}
        onNavigateSection={handleNavigateSection}
        onTriggerAddFiles={() => globalFileInputRef.current?.click()}
      />

      <div id="smooth-wrapper" ref={smoothScopeRef}>
        <div id="smooth-content">
          <main className="mx-auto max-w-[1440px] px-4 pb-12 pt-20 sm:px-6">
            <HeroAndPillarsSection
              onOpenStudio={() => {
                setCourtExpanded(true);
                handleNavigateSection('studio');
              }}
              onBrowseFiles={() => globalFileInputRef.current?.click()}
            />

            {/* Interactive PDFX Studio */}
            <section
              id="studio"
              aria-labelledby="studio-heading"
              className="mt-6 border-t border-zinc-800/70 pt-12"
            >
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2
                    id="studio-heading"
                    className="font-display text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl"
                  >
                    Interactive PDF Studio
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-zinc-400">
                    Drop files onto the backboard or pick a live workspace below.
                  </p>
                </div>

                <div
                  role="tablist"
                  aria-label="Studio modes"
                  className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-800 bg-[#111115] p-1"
                >
                  {(
                    [
                      { id: 'organize', label: 'Organize' },
                      { id: 'merge-split', label: 'Merge & Split' },
                      { id: 'images-to-pdf', label: 'Images to PDF' },
                      { id: 'optimize', label: 'Optimize' },
                    ] as const
                  ).map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(tab.id)}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#8B5CF6] text-white'
                            : 'text-zinc-400 hover:text-zinc-100'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Error Alert */}
              {errorBanner && (
                <div
                  role="alert"
                  className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-red-900/70 bg-red-950/30 px-4 py-3 text-xs text-red-200"
                >
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                    <span>{errorBanner}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorBanner(null)}
                    aria-label="Dismiss error"
                    className="rounded p-1 text-red-300 hover:bg-red-900/40"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Active Processing Banner */}
              {busy && statusMessage && (
                <div
                  aria-live="polite"
                  className="mb-6 flex items-center gap-3 rounded-xl border border-[#8B5CF6]/40 bg-[#161322] px-4 py-3 text-xs font-medium text-zinc-100"
                >
                  <Loader2 className="h-4 w-4 animate-spin text-[#A855F7]" aria-hidden="true" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {/* Backboard Dropzone */}
              <div className="mb-8">
                <Dropzone
                  compact={showCompactDropzone}
                  canCollapse={hasWorkspaceFiles}
                  onToggleCompact={() => setCourtExpanded((prev) => !prev)}
                  scoredCount={scoredCount}
                  scoredBytes={scoredBytes}
                  onFilesAccepted={handleFilesAccepted}
                  onLoadSample={handleLoadSample}
                  acceptLabel={
                    activeTab === 'images-to-pdf'
                      ? 'JPG, PNG, or WebP images'
                      : 'PDFs, images (JPG, PNG, WebP), or folders'
                  }
                />
              </div>

              {/* Active Studio Workspace */}
              {activeTab === 'organize' && (docs.length > 0 || pages.length > 0) && (
                <OrganizeView
                  docs={docs}
                  pages={pages}
                  latestRun={runs[0]}
                  busy={busy}
                  onSelectAll={handleSelectAll}
                  onClearSelection={handleClearSelection}
                  onSelectPattern={handleSelectPattern}
                  onTogglePageSelect={handleTogglePageSelect}
                  onRotatePage={handleRotatePage}
                  onRotateSelected={handleRotateSelected}
                  onDuplicatePage={handleDuplicatePage}
                  onDeletePage={handleDeletePage}
                  onDeleteSelected={handleDeleteSelected}
                  onReorderPages={handleReorderPages}
                  onExportOrganizedPdf={handleExportOrganizedPdf}
                  onExportPagesAsImages={handleExportPagesAsImages}
                  onClearWorkspace={handleClearWorkspace}
                />
              )}

              {activeTab === 'merge-split' && (
                <MergeSplitView
                  docs={docs}
                  busy={busy}
                  onMoveDoc={handleMoveDoc}
                  onRemoveDoc={handleRemoveDoc}
                  onMergeDocs={handleMergeDocs}
                  onSplitDoc={handleSplitDoc}
                  onLoadSample={handleLoadSample}
                />
              )}

              {activeTab === 'images-to-pdf' && (
                <ImagesToPdfView
                  images={images}
                  busy={busy}
                  onAddImagesClick={() => globalFileInputRef.current?.click()}
                  onMoveImage={handleMoveImage}
                  onRemoveImage={handleRemoveImage}
                  onClearImages={handleClearImages}
                  onBuildPdf={handleBuildImagesPdf}
                />
              )}

              {activeTab === 'optimize' && (
                <OptimizeView
                  docs={docs}
                  pageCount={pages.length}
                  busy={busy}
                  presets={presets}
                  onSavePreset={handleSavePreset}
                  onDeletePreset={handleDeletePreset}
                  onRunOptimize={handleRunOptimize}
                  onLoadSample={handleLoadSample}
                />
              )}

              {/* Real Measured Worker Export History */}
              <ExecutionHistory runs={runs} />
            </section>

            {/* Popular PDF Tools 4x2 Bento */}
            <PopularToolsSection
              onLaunchTool={handleLaunchTool}
              onJumpToCatalog={() => handleNavigateSection('all-tools')}
            />

            {/* Organize & Manage Spotlight 4x2 Bento */}
            <OrganizeSpotlightSection
              onLaunchTool={handleLaunchTool}
              onJumpToCatalog={() => handleNavigateSection('all-tools')}
            />

            {/* Explore All 6 Categories */}
            <CategoriesGridSection
              onSelectCategory={(cat) => {
                setCatalogCategory(cat);
                handleNavigateSection('all-tools');
              }}
            />

            {/* Full Searchable Tools Directory */}
            <section
              id="all-tools"
              className="mt-14 border-t border-zinc-800/70 pt-14"
            >
              <ToolsCatalogView
                selectedCategory={catalogCategory}
                onSelectCategory={setCatalogCategory}
                onLaunchTool={handleLaunchTool}
              />
            </section>

            {/* Quantitative Proof Strip & Footer */}
            <TrustMetricsAndFooter
              onOpenStudioTab={handleOpenStudioTab}
              onScrollToSection={handleNavigateSection}
            />
          </main>
        </div>
      </div>

      {activeToolModal && (
        <ToolRunnerModal
          tool={activeToolModal}
          docs={docs}
          onClose={() => setActiveToolModal(null)}
          onLoadSample={handleLoadSample}
          onRecordDownload={(action, bytes, filename, mimeType, inputBytes, durationMs) =>
            recordAndDownload(action, bytes, filename, mimeType, inputBytes, durationMs)
          }
        />
      )}
    </div>
  );
}

export default App;

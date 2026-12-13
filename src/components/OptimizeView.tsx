import React, { useEffect, useState } from 'react';
import {
  Sliders,
  Download,
  BookmarkPlus,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import type {
  LoadedPdfDoc,
  PageNumberOptions,
  PdfMetadataInfo,
  WatermarkOptions,
  WorkflowPreset,
} from '../types/pdfx';
import { formatBytes } from '../lib/utils';

interface OptimizeViewProps {
  docs: LoadedPdfDoc[];
  pageCount: number;
  busy: boolean;
  presets: WorkflowPreset[];
  onSavePreset: (preset: Omit<WorkflowPreset, 'id'>) => void;
  onDeletePreset: (id: string) => void;
  onRunOptimize: (options: {
    mode: 'lossless' | 'raster';
    rasterDocId?: string;
    rasterScale: number;
    rasterQuality: number;
    watermark: WatermarkOptions;
    pageNumbers: PageNumberOptions;
    metadata: PdfMetadataInfo;
    stripMetadata: boolean;
  }) => void;
  onLoadSample: () => void;
}

export const OptimizeView: React.FC<OptimizeViewProps> = ({
  docs,
  pageCount,
  busy,
  presets,
  onSavePreset,
  onDeletePreset,
  onRunOptimize,
  onLoadSample,
}) => {
  const primaryDoc = docs[0] ?? null;

  const [mode, setMode] = useState<'lossless' | 'raster'>('lossless');
  const [rasterDocId, setRasterDocId] = useState<string>('');
  const [rasterScale, setRasterScale] = useState<number>(1.3);
  const [rasterQuality, setRasterQuality] = useState<number>(0.72);

  const [watermark, setWatermark] = useState<WatermarkOptions>({
    enabled: false,
    text: 'CONFIDENTIAL',
    opacity: 0.22,
    fontSize: 44,
    rotation: -35,
  });

  const [pageNumbers, setPageNumbers] = useState<PageNumberOptions>({
    enabled: false,
    format: 'page-x-of-y',
    position: 'bottom-center',
  });

  const [stripMetadata, setStripMetadata] = useState(false);
  const [metadata, setMetadata] = useState<PdfMetadataInfo>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
  });

  const [presetName, setPresetName] = useState('');

  useEffect(() => {
    if (primaryDoc) {
      setMetadata({ ...primaryDoc.metadata });
      if (!rasterDocId) setRasterDocId(primaryDoc.id);
    }
  }, [primaryDoc, rasterDocId]);

  const handleApplyPreset = (preset: WorkflowPreset) => {
    setStripMetadata(preset.stripMetadata);
    setWatermark({ ...preset.watermark });
    setPageNumbers({ ...preset.pageNumbers });
    setMode('lossless');
  };

  const handleCreatePreset = () => {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSavePreset({
      name: trimmed,
      stripMetadata,
      compressStreams: mode === 'lossless',
      watermark: { ...watermark },
      pageNumbers: { ...pageNumbers },
    });
    setPresetName('');
  };

  if (docs.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-[#111115] p-10 text-center">
        <p className="text-sm font-medium text-zinc-200">
          No PDF documents loaded for optimization
        </p>
        <p className="mt-1.5 text-xs text-zinc-400">
          Load a PDF document to compress, edit or strip metadata, add watermarks,
          and insert page numbers.
        </p>
        <button
          type="button"
          onClick={onLoadSample}
          className="mt-5 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#7C3AED]"
        >
          Load Sample PDF
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
      {/* Left 2 Columns: Compression, Watermark, Page Numbers, Metadata */}
      <div className="space-y-6 lg:col-span-2">
        {/* Compression Mode */}
        <section className="rounded-xl border border-zinc-800 bg-[#111115] p-6">
          <div className="flex items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-zinc-100">
                <Sliders className="h-4 w-4 text-[#A855F7]" aria-hidden="true" />
                <span>Compression & Rebuild</span>
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Choose lossless object-stream packing or raster downsampling for image-heavy scans.
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-zinc-400">
              {pageCount} {pageCount === 1 ? 'page' : 'pages'}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('lossless')}
              className={`rounded-lg border p-4 text-left transition-colors ${
                mode === 'lossless'
                  ? 'border-[#8B5CF6] bg-[#161322]'
                  : 'border-zinc-800 bg-[#09090B] hover:border-zinc-700'
              }`}
            >
              <p className="text-sm font-semibold text-zinc-100">
                Lossless Object Streams
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Preserves vector text, fonts, watermarks, and page numbers across your organized workspace.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('raster')}
              className={`rounded-lg border p-4 text-left transition-colors ${
                mode === 'raster'
                  ? 'border-[#8B5CF6] bg-[#161322]'
                  : 'border-zinc-800 bg-[#09090B] hover:border-zinc-700'
              }`}
            >
              <p className="text-sm font-semibold text-zinc-100">
                Rasterize & Re-Compress
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Re-encodes pages as compressed JPEG streams to shrink heavy scanned documents.
              </p>
            </button>
          </div>

          {mode === 'raster' && (
            <div className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-zinc-800/80 bg-[#09090B] p-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="raster-doc"
                  className="block text-xs font-medium text-zinc-400 mb-1.5"
                >
                  Target Document
                </label>
                <select
                  id="raster-doc"
                  value={rasterDocId || primaryDoc?.id || ''}
                  onChange={(e) => setRasterDocId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({formatBytes(d.size)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="raster-scale"
                  className="flex justify-between text-xs font-medium text-zinc-400 mb-1.5"
                >
                  <span>Render Scale</span>
                  <span className="font-mono-tabular text-zinc-200">{rasterScale}x</span>
                </label>
                <input
                  id="raster-scale"
                  type="range"
                  min={0.75}
                  max={2.0}
                  step={0.25}
                  value={rasterScale}
                  onChange={(e) => setRasterScale(Number(e.target.value))}
                  className="w-full accent-[#8B5CF6]"
                />
              </div>

              <div>
                <label
                  htmlFor="raster-quality"
                  className="flex justify-between text-xs font-medium text-zinc-400 mb-1.5"
                >
                  <span>JPEG Quality</span>
                  <span className="font-mono-tabular text-zinc-200">
                    {Math.round(rasterQuality * 100)}%
                  </span>
                </label>
                <input
                  id="raster-quality"
                  type="range"
                  min={0.35}
                  max={0.92}
                  step={0.05}
                  value={rasterQuality}
                  onChange={(e) => setRasterQuality(Number(e.target.value))}
                  className="w-full accent-[#8B5CF6]"
                />
              </div>
            </div>
          )}
        </section>

        {/* Watermark & Page Numbers */}
        {mode === 'lossless' && (
          <section className="rounded-xl border border-zinc-800 bg-[#111115] p-6 space-y-6">
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">
                    Diagonal Watermark
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Stamp deterministic vector text across every exported page.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={watermark.enabled}
                    onChange={(e) =>
                      setWatermark((w) => ({ ...w, enabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#8B5CF6]"
                  />
                  <span>Enable</span>
                </label>
              </div>

              {watermark.enabled && (
                <div className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-zinc-800/80 bg-[#09090B] p-4 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <label
                      htmlFor="wm-text"
                      className="block text-xs font-medium text-zinc-400 mb-1.5"
                    >
                      Watermark Text
                    </label>
                    <input
                      id="wm-text"
                      type="text"
                      value={watermark.text}
                      onChange={(e) =>
                        setWatermark((w) => ({ ...w, text: e.target.value }))
                      }
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs text-zinc-400 mb-1.5">
                      <span>Opacity</span>
                      <span className="font-mono-tabular text-zinc-200">
                        {Math.round(watermark.opacity * 100)}%
                      </span>
                    </label>
                    <input
                      type="range"
                      min={0.08}
                      max={0.75}
                      step={0.02}
                      value={watermark.opacity}
                      onChange={(e) =>
                        setWatermark((w) => ({ ...w, opacity: Number(e.target.value) }))
                      }
                      className="w-full accent-[#8B5CF6]"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs text-zinc-400 mb-1.5">
                      <span>Font Size</span>
                      <span className="font-mono-tabular text-zinc-200">
                        {watermark.fontSize} pt
                      </span>
                    </label>
                    <input
                      type="range"
                      min={18}
                      max={80}
                      step={2}
                      value={watermark.fontSize}
                      onChange={(e) =>
                        setWatermark((w) => ({ ...w, fontSize: Number(e.target.value) }))
                      }
                      className="w-full accent-[#8B5CF6]"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs text-zinc-400 mb-1.5">
                      <span>Angle</span>
                      <span className="font-mono-tabular text-zinc-200">
                        {watermark.rotation}°
                      </span>
                    </label>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      step={5}
                      value={watermark.rotation}
                      onChange={(e) =>
                        setWatermark((w) => ({ ...w, rotation: Number(e.target.value) }))
                      }
                      className="w-full accent-[#8B5CF6]"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-zinc-800/80 pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">
                    Page Numbers
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Insert crisp running page numbers onto exported sheets.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pageNumbers.enabled}
                    onChange={(e) =>
                      setPageNumbers((p) => ({ ...p, enabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#8B5CF6]"
                  />
                  <span>Enable</span>
                </label>
              </div>

              {pageNumbers.enabled && (
                <div className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-zinc-800/80 bg-[#09090B] p-4 sm:grid-cols-2">
                  <div>
                    <span className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Format
                    </span>
                    <select
                      value={pageNumbers.format}
                      onChange={(e) =>
                        setPageNumbers((p) => ({
                          ...p,
                          format: e.target.value as PageNumberOptions['format'],
                        }))
                      }
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
                    >
                      <option value="page-x-of-y">Page 1 of N</option>
                      <option value="x-slash-y">1 / N</option>
                      <option value="x-only">1</option>
                    </select>
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Position
                    </span>
                    <select
                      value={pageNumbers.position}
                      onChange={(e) =>
                        setPageNumbers((p) => ({
                          ...p,
                          position: e.target.value as PageNumberOptions['position'],
                        }))
                      }
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
                    >
                      <option value="bottom-center">Bottom Center</option>
                      <option value="bottom-right">Bottom Right</option>
                      <option value="top-right">Top Right</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Metadata Cleanup */}
        <section className="rounded-xl border border-zinc-800 bg-[#111115] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <ShieldCheck className="h-4 w-4 text-[#A855F7]" aria-hidden="true" />
                <span>Document Metadata</span>
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Edit PDF info fields or strip all identifying metadata before sharing.
              </p>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={stripMetadata}
                onChange={(e) => setStripMetadata(e.target.checked)}
                className="h-4 w-4 accent-[#8B5CF6]"
              />
              <span>Strip All Metadata</span>
            </label>
          </div>

          {!stripMetadata && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(
                [
                  ['title', 'Title'],
                  ['author', 'Author'],
                  ['subject', 'Subject'],
                  ['keywords', 'Keywords (comma-separated)'],
                  ['creator', 'Creator Application'],
                  ['producer', 'Producer'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label
                    htmlFor={`meta-${field}`}
                    className="block text-xs font-medium text-zinc-400 mb-1"
                  >
                    {label}
                  </label>
                  <input
                    id={`meta-${field}`}
                    type="text"
                    value={metadata[field]}
                    onChange={(e) =>
                      setMetadata((m) => ({ ...m, [field]: e.target.value }))
                    }
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Run Pipeline & Saved Presets */}
      <aside className="space-y-6">
        <div className="rounded-xl border border-zinc-800 bg-[#111115] p-6">
          <h3 className="font-display text-base font-semibold text-zinc-100">
            Run Pipeline
          </h3>
          <p className="mt-1 text-xs text-zinc-400">
            Executes deterministically in a dedicated Web Worker and downloads the processed PDF.
          </p>

          <dl className="mt-4 space-y-2 border-y border-zinc-800/80 py-3 text-xs">
            <div className="flex justify-between">
              <dt className="text-zinc-400">Engine Mode</dt>
              <dd className="font-medium text-zinc-200">
                {mode === 'lossless' ? 'Lossless Streams' : 'Raster JPEG'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Watermark</dt>
              <dd className="font-medium text-zinc-200">
                {mode === 'lossless' && watermark.enabled ? watermark.text || 'On' : 'Off'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Page Numbers</dt>
              <dd className="font-medium text-zinc-200">
                {mode === 'lossless' && pageNumbers.enabled ? 'Enabled' : 'Off'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Metadata</dt>
              <dd className="font-medium text-zinc-200">
                {stripMetadata ? 'Strip All' : 'Preserve / Update'}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onRunOptimize({
                mode,
                rasterDocId: rasterDocId || primaryDoc?.id,
                rasterScale,
                rasterQuality,
                watermark,
                pageNumbers,
                metadata,
                stripMetadata,
              })
            }
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-40"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? 'Processing...' : 'Optimize & Download PDF'}</span>
          </button>
        </div>

        {/* Saved Presets */}
        <div className="rounded-xl border border-zinc-800 bg-[#111115] p-6">
          <h3 className="text-sm font-semibold text-zinc-100">Saved Presets</h3>
          <p className="mt-1 text-xs text-zinc-400">
            Save watermark, numbering, and privacy configurations locally.
          </p>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Preset name..."
              className="min-w-0 flex-1 rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-[#8B5CF6] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCreatePreset}
              disabled={!presetName.trim()}
              aria-label="Save preset"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800 disabled:opacity-40 shrink-0"
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save</span>
            </button>
          </div>

          <ul className="mt-4 space-y-2">
            {presets.map((preset) => (
              <li
                key={preset.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-[#09090B] px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="min-w-0 flex-1 text-left text-xs font-medium text-zinc-200 hover:text-[#A855F7] truncate"
                >
                  {preset.name}
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePreset(preset.id)}
                  aria-label={`Delete preset ${preset.name}`}
                  className="rounded p-1 text-zinc-500 transition-colors hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
};

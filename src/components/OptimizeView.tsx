import React, { useEffect, useState } from 'react';
import {
  IconAdjustmentsHorizontal,
  IconBookmarkPlus,
  IconDownload,
  IconShieldCheck,
  IconTrash,
} from '@tabler/icons-react';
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
  const [rasterScale, setRasterScale] = useState<number>(1.25);
  const [rasterQuality, setRasterQuality] = useState<number>(0.7);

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
      <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-200">
          Add a PDF file above to shrink or finish it
        </p>
        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          Reduce file size, add page numbers, stamp a watermark, or remove private document details.
        </p>
        <button
          type="button"
          onClick={onLoadSample}
          className="mt-5 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#7C3AED]"
        >
          Try Sample PDF
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
      {/* Left 2 Columns */}
      <div className="space-y-6 lg:col-span-2">
        {/* Compression Mode */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
          <div className="flex items-center justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800/80">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                <IconAdjustmentsHorizontal stroke={1.75} className="h-4 w-4 text-[#7C3AED] dark:text-[#A855F7]" aria-hidden="true" />
                <span>File Size &amp; Quality</span>
              </h2>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Choose crisp text quality or stronger size reduction for scanned documents.
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
              {pageCount} {pageCount === 1 ? 'page' : 'pages'}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('lossless')}
              className={`rounded-lg border p-4 text-left transition-colors ${
                mode === 'lossless'
                  ? 'border-[#8B5CF6] bg-violet-50/70 dark:bg-[#161322]'
                  : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#09090B] dark:hover:border-zinc-700'
              }`}
            >
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Keep Text Crisp
              </p>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Best for reports, contracts, and forms. Keeps text sharp and supports watermarks &amp; page numbers.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('raster')}
              className={`rounded-lg border p-4 text-left transition-colors ${
                mode === 'raster'
                  ? 'border-[#8B5CF6] bg-violet-50/70 dark:bg-[#161322]'
                  : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#09090B] dark:hover:border-zinc-700'
              }`}
            >
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Make File Smaller
              </p>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Best for large scanned PDFs or photo documents that need a smaller file size for email.
              </p>
            </button>
          </div>

          {mode === 'raster' && (
            <div className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-3 dark:border-zinc-800/80 dark:bg-[#09090B]">
              <div>
                <label
                  htmlFor="raster-doc"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                >
                  Choose File
                </label>
                <select
                  id="raster-doc"
                  value={rasterDocId || primaryDoc?.id || ''}
                  onChange={(e) => setRasterDocId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#8B5CF6] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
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
                  className="flex justify-between text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                >
                  <span>Page Sharpness</span>
                  <span className="font-mono-tabular text-zinc-800 dark:text-zinc-200">{rasterScale}x</span>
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
                  className="flex justify-between text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                >
                  <span>Image Quality</span>
                  <span className="font-mono-tabular text-zinc-800 dark:text-zinc-200">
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
          <section className="rounded-xl border border-zinc-200 bg-white p-6 space-y-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Add Watermark
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Place faint diagonal text (like &quot;CONFIDENTIAL&quot; or &quot;DRAFT&quot;) on every page.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={watermark.enabled}
                    onChange={(e) =>
                      setWatermark((w) => ({ ...w, enabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#8B5CF6]"
                  />
                  <span>Turn On</span>
                </label>
              </div>

              {watermark.enabled && (
                <div className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-3 dark:border-zinc-800/80 dark:bg-[#09090B]">
                  <div className="sm:col-span-3">
                    <label
                      htmlFor="wm-text"
                      className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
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
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#8B5CF6] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs text-zinc-600 dark:text-zinc-400 mb-1.5">
                      <span>Transparency</span>
                      <span className="font-mono-tabular text-zinc-800 dark:text-zinc-200">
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
                    <label className="flex justify-between text-xs text-zinc-600 dark:text-zinc-400 mb-1.5">
                      <span>Text Size</span>
                      <span className="font-mono-tabular text-zinc-800 dark:text-zinc-200">
                        {watermark.fontSize}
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
                    <label className="flex justify-between text-xs text-zinc-600 dark:text-zinc-400 mb-1.5">
                      <span>Tilt Angle</span>
                      <span className="font-mono-tabular text-zinc-800 dark:text-zinc-200">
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

            <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800/80">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Add Page Numbers
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Number every page automatically at the top or bottom.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pageNumbers.enabled}
                    onChange={(e) =>
                      setPageNumbers((p) => ({ ...p, enabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#8B5CF6]"
                  />
                  <span>Turn On</span>
                </label>
              </div>

              {pageNumbers.enabled && (
                <div className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-2 dark:border-zinc-800/80 dark:bg-[#09090B]">
                  <div>
                    <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Number Style
                    </span>
                    <select
                      value={pageNumbers.format}
                      onChange={(e) =>
                        setPageNumbers((p) => ({
                          ...p,
                          format: e.target.value as PageNumberOptions['format'],
                        }))
                      }
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#8B5CF6] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      <option value="page-x-of-y">Page 1 of N</option>
                      <option value="x-slash-y">1 / N</option>
                      <option value="x-only">1</option>
                    </select>
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Placement
                    </span>
                    <select
                      value={pageNumbers.position}
                      onChange={(e) =>
                        setPageNumbers((p) => ({
                          ...p,
                          position: e.target.value as PageNumberOptions['position'],
                        }))
                      }
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#8B5CF6] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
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
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                <IconShieldCheck stroke={1.75} className="h-4 w-4 text-[#7C3AED] dark:text-[#A855F7]" aria-hidden="true" />
                <span>Document Details (Title &amp; Author)</span>
              </h3>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                Edit document info or clear all hidden details before sharing.
              </p>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={stripMetadata}
                onChange={(e) => setStripMetadata(e.target.checked)}
                className="h-4 w-4 accent-[#8B5CF6]"
              />
              <span>Remove All Details</span>
            </label>
          </div>

          {!stripMetadata && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(
                [
                  ['title', 'Title'],
                  ['author', 'Author'],
                  ['subject', 'Subject'],
                  ['keywords', 'Keywords'],
                  ['creator', 'Created With'],
                  ['producer', 'Saved By'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label
                    htmlFor={`meta-${field}`}
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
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
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-[#8B5CF6] focus:outline-none dark:border-zinc-800 dark:bg-[#09090B] dark:text-zinc-100"
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Download & Saved Presets */}
      <aside className="space-y-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
          <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Ready to Download
          </h3>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Creates your finished PDF right on your computer.
          </p>

          <dl className="mt-4 space-y-2 border-y border-zinc-200 py-3 text-xs dark:border-zinc-800/80">
            <div className="flex justify-between">
              <dt className="text-zinc-500 dark:text-zinc-400">Mode</dt>
              <dd className="font-medium text-zinc-800 dark:text-zinc-200">
                {mode === 'lossless' ? 'Keep Text Crisp' : 'Smaller File Size'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500 dark:text-zinc-400">Watermark</dt>
              <dd className="font-medium text-zinc-800 dark:text-zinc-200">
                {mode === 'lossless' && watermark.enabled ? watermark.text || 'On' : 'Off'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500 dark:text-zinc-400">Page Numbers</dt>
              <dd className="font-medium text-zinc-800 dark:text-zinc-200">
                {mode === 'lossless' && pageNumbers.enabled ? 'On' : 'Off'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500 dark:text-zinc-400">Document Info</dt>
              <dd className="font-medium text-zinc-800 dark:text-zinc-200">
                {stripMetadata ? 'Removed' : 'Kept / Updated'}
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
            <IconDownload stroke={1.85} className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? 'Creating PDF...' : 'Download Finished PDF'}</span>
          </button>
        </div>

        {/* Saved Presets */}
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Quick Shortcuts</h3>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            One-click settings you can reuse anytime.
          </p>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Shortcut name..."
              className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#8B5CF6] focus:outline-none dark:border-zinc-800 dark:bg-[#09090B] dark:text-zinc-100 dark:placeholder:text-zinc-600"
            />
            <button
              type="button"
              onClick={handleCreatePreset}
              disabled={!presetName.trim()}
              aria-label="Save shortcut"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-40 shrink-0"
            >
              <IconBookmarkPlus stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save</span>
            </button>
          </div>

          <ul className="mt-4 space-y-2">
            {presets.map((preset) => (
              <li
                key={preset.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800/80 dark:bg-[#09090B]"
              >
                <button
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="min-w-0 flex-1 text-left text-xs font-medium text-zinc-800 hover:text-[#7C3AED] dark:text-zinc-200 dark:hover:text-[#A855F7] truncate"
                >
                  {preset.name}
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePreset(preset.id)}
                  aria-label={`Delete shortcut ${preset.name}`}
                  className="rounded p-1 text-zinc-400 transition-colors hover:text-red-600 dark:text-zinc-500 dark:hover:text-red-400"
                >
                  <IconTrash stroke={1.75} className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
};

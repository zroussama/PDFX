import React, { useState } from 'react';
import {
  IconArrowLeft,
  IconArrowRight,
  IconDownload,
  IconPhotoPlus,
  IconTrash,
} from '@tabler/icons-react';
import type {
  ImageMarginPreset,
  ImageOrientation,
  ImagePageSizePreset,
  LoadedImageItem,
} from '../types/pdfx';
import { formatBytes } from '../lib/utils';

interface ImagesToPdfViewProps {
  images: LoadedImageItem[];
  highlightImageIds?: string[];
  busy: boolean;
  onAddImagesClick: () => void;
  onMoveImage: (index: number, delta: -1 | 1) => void;
  onRemoveImage: (id: string) => void;
  onClearImages: () => void;
  onBuildPdf: (options: {
    pageSize: ImagePageSizePreset;
    orientation: ImageOrientation;
    margin: ImageMarginPreset;
  }) => void;
}

export const ImagesToPdfView: React.FC<ImagesToPdfViewProps> = ({
  images,
  highlightImageIds = [],
  busy,
  onAddImagesClick,
  onMoveImage,
  onRemoveImage,
  onClearImages,
  onBuildPdf,
}) => {
  const [pageSize, setPageSize] = useState<ImagePageSizePreset>('a4');
  const [orientation, setOrientation] = useState<ImageOrientation>('auto');
  const [margin, setMargin] = useState<ImageMarginPreset>('compact');

  return (
    <div className="space-y-6">
      {/* Settings bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Paper Size
            </span>
            <div className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800/80 dark:bg-[#09090B]">
              {(
                [
                  { id: 'auto', label: 'Fit Photo' },
                  { id: 'a4', label: 'A4' },
                  { id: 'letter', label: 'US Letter' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPageSize(opt.id)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    pageSize === opt.id
                      ? 'bg-[#8B5CF6] text-white'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {pageSize !== 'auto' && (
            <div>
              <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Page Direction
              </span>
              <div className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800/80 dark:bg-[#09090B]">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'portrait', label: 'Vertical' },
                    { id: 'landscape', label: 'Horizontal' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOrientation(opt.id)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      orientation === opt.id
                        ? 'bg-[#8B5CF6] text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              White Border
            </span>
            <div className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800/80 dark:bg-[#09090B]">
              {(
                [
                  { id: 'none', label: 'None' },
                  { id: 'compact', label: 'Small' },
                  { id: 'standard', label: 'Normal' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMargin(opt.id)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    margin === opt.id
                      ? 'bg-[#8B5CF6] text-white'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {images.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={onClearImages}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-500 transition-colors hover:text-red-600 dark:border-zinc-800 dark:text-zinc-400 dark:hover:text-red-400 disabled:opacity-40 whitespace-nowrap"
            >
              Remove All
            </button>
          )}
          <button
            type="button"
            disabled={busy || images.length === 0}
            onClick={() => onBuildPdf({ pageSize, orientation, margin })}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-40 whitespace-nowrap"
          >
            <IconDownload stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create PDF ({images.length})</span>
          </button>
        </div>
      </div>

      {/* Empty queue or grid */}
      {images.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
          <IconPhotoPlus stroke={1.65} className="mx-auto h-9 w-9 text-[#7C3AED] dark:text-[#A855F7]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-zinc-900 dark:text-zinc-200">
            No photos added yet
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Add JPG, PNG, or WebP photos to turn them into a single PDF document.
          </p>
          <button
            type="button"
            onClick={onAddImagesClick}
            className="mt-5 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#7C3AED]"
          >
            Choose Photos
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {images.map((img, index) => {
            const isHighlighted = highlightImageIds.includes(img.id);
            return (
              <div
                key={img.id}
                className={`flex flex-col rounded-xl border bg-white p-3 shadow-2xs transition-all dark:bg-[#111115] dark:shadow-none ${
                  isHighlighted
                    ? 'border-[#8B5CF6] ring-2 ring-[#8B5CF6]/25'
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
                    Photo {index + 1}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-zinc-500">
                    {formatBytes(img.size)}
                  </span>
                </div>

                <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 p-2 dark:border-zinc-800/80 dark:bg-zinc-950">
                  <img
                    src={img.previewUrl}
                    alt={img.name}
                    className="max-h-full max-w-full rounded-sm object-contain"
                  />
                </div>

                <div className="mt-2.5 min-w-0">
                  <p className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200" title={img.name}>
                    {img.name}
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
                    {img.width} × {img.height} px
                  </p>
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-zinc-100 pt-2 dark:border-zinc-800/80">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={index === 0 || busy}
                      onClick={() => onMoveImage(index, -1)}
                      aria-label={`Move ${img.name} earlier`}
                      className="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 disabled:opacity-25"
                    >
                      <IconArrowLeft stroke={1.75} className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === images.length - 1 || busy}
                      onClick={() => onMoveImage(index, 1)}
                      aria-label={`Move ${img.name} later`}
                      className="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 disabled:opacity-25"
                    >
                      <IconArrowRight stroke={1.75} className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onRemoveImage(img.id)}
                    aria-label={`Remove ${img.name}`}
                    className="rounded p-1.5 text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-400 disabled:opacity-30"
                  >
                    <IconTrash stroke={1.75} className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

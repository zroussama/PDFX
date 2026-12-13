import React, { useState } from 'react';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCopy,
  IconDownload,
  IconFileExport,
  IconPhoto,
  IconRotateClockwise2,
  IconSquare,
  IconSquareCheck,
  IconTrash,
} from '@tabler/icons-react';
import type { ExecutionSummary, LoadedPdfDoc, WorkspacePage } from '../types/pdfx';
import { formatBytes, formatDuration } from '../lib/utils';

interface OrganizeViewProps {
  docs: LoadedPdfDoc[];
  pages: WorkspacePage[];
  latestRun?: ExecutionSummary;
  highlightDocId?: string | null;
  busy: boolean;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onSelectPattern: (pattern: 'odd' | 'even') => void;
  onTogglePageSelect: (uid: string) => void;
  onRotatePage: (uid: string, delta: 90 | -90 | 180) => void;
  onRotateSelected: (delta: 90) => void;
  onDuplicatePage: (uid: string) => void;
  onDeletePage: (uid: string) => void;
  onDeleteSelected: () => void;
  onReorderPages: (fromIndex: number, toIndex: number) => void;
  onExportOrganizedPdf: (selectedOnly: boolean) => void;
  onExportPagesAsImages: (
    selectedOnly: boolean,
    format: 'image/png' | 'image/jpeg' | 'image/webp',
    scale: number,
  ) => void;
  onClearWorkspace: () => void;
}

export const OrganizeView: React.FC<OrganizeViewProps> = ({
  docs,
  pages,
  latestRun,
  highlightDocId,
  busy,
  onSelectAll,
  onClearSelection,
  onSelectPattern,
  onTogglePageSelect,
  onRotatePage,
  onRotateSelected,
  onDuplicatePage,
  onDeletePage,
  onDeleteSelected,
  onReorderPages,
  onExportOrganizedPdf,
  onExportPagesAsImages,
  onClearWorkspace,
}) => {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [showImageExport, setShowImageExport] = useState(false);
  const [imgFormat, setImgFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>(
    'image/png',
  );
  const [imgScale, setImgScale] = useState<number>(2);

  const selectedCount = pages.filter((p) => p.selected).length;
  const totalBytes = docs.reduce((sum, d) => sum + d.size, 0);

  return (
    <div className="space-y-5">
      {/* Document strip & summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800/80">
        <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-700 dark:text-zinc-300">
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
            {docs.length} {docs.length === 1 ? 'File' : 'Files'}
          </span>
          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
            ·
          </span>
          <span className="font-mono-tabular text-zinc-700 dark:text-zinc-300">
            {pages.length} {pages.length === 1 ? 'page' : 'pages'}
          </span>
          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
            ·
          </span>
          <span className="font-mono-tabular text-zinc-500 dark:text-zinc-400">
            {formatBytes(totalBytes)}
          </span>
          {selectedCount > 0 && (
            <>
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                ·
              </span>
              <span className="font-mono-tabular font-medium text-[#7C3AED] dark:text-[#A855F7]">
                {selectedCount} selected
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-4">
          {latestRun && (
            <span className="hidden sm:inline-flex items-center gap-1.5 font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
              <span>Last saved:</span>
              <span className="text-zinc-700 dark:text-zinc-300">
                {formatBytes(latestRun.outputBytes)}
              </span>
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                ·
              </span>
              <span className="text-[#7C3AED] dark:text-[#A855F7]">
                {formatDuration(latestRun.durationMs)}
              </span>
            </span>
          )}
          <button
            type="button"
            onClick={onClearWorkspace}
            disabled={busy}
            className="text-xs font-medium text-zinc-500 transition-colors hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 disabled:opacity-40"
          >
            Start Over
          </button>
        </div>
      </div>

      {/* Action toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-3 shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onSelectAll}
            className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono-tabular text-xs text-zinc-700 transition-colors hover:border-[#8B5CF6]/50 hover:bg-violet-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-200 dark:hover:bg-[#8B5CF6]/10 whitespace-nowrap"
          >
            Select All
          </button>
          <button
            type="button"
            onClick={() => onSelectPattern('odd')}
            className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono-tabular text-xs text-zinc-700 transition-colors hover:border-[#8B5CF6]/50 hover:bg-violet-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-200 dark:hover:bg-[#8B5CF6]/10 whitespace-nowrap"
          >
            Odd Pages
          </button>
          <button
            type="button"
            onClick={() => onSelectPattern('even')}
            className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono-tabular text-xs text-zinc-700 transition-colors hover:border-[#8B5CF6]/50 hover:bg-violet-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-200 dark:hover:bg-[#8B5CF6]/10 whitespace-nowrap"
          >
            Even Pages
          </button>
          {selectedCount > 0 && (
            <button
              type="button"
              onClick={onClearSelection}
              className="rounded-md border border-zinc-200 bg-transparent px-2.5 py-1 font-mono-tabular text-xs text-zinc-500 transition-colors hover:border-zinc-300 hover:text-zinc-800 dark:border-white/10 dark:bg-white/[0.02] dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-zinc-200 whitespace-nowrap"
            >
              Unselect ({selectedCount})
            </button>
          )}

          {selectedCount > 0 && (
            <>
              <span className="mx-1 h-4 w-px bg-zinc-200 dark:bg-zinc-800" aria-hidden="true" />
              <button
                type="button"
                onClick={() => onRotateSelected(90)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-40 whitespace-nowrap"
              >
                <IconRotateClockwise2 stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Rotate</span>
              </button>
              <button
                type="button"
                onClick={() => onExportOrganizedPdf(true)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-40 whitespace-nowrap"
              >
                <IconFileExport stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Selected Pages</span>
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-100 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-red-400 dark:hover:border-red-900/60 dark:hover:bg-red-950/30 disabled:opacity-40 whitespace-nowrap"
              >
                <IconTrash stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImageExport((prev) => !prev)}
            disabled={busy || pages.length === 0}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
              showImageExport
                ? 'border-[#8B5CF6] bg-violet-50 text-[#7C3AED] dark:bg-[#8B5CF6]/15 dark:text-zinc-100'
                : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            <IconPhoto stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save as Photos</span>
          </button>

          <button
            type="button"
            onClick={() => onExportOrganizedPdf(false)}
            disabled={busy || pages.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-40 whitespace-nowrap"
          >
            <IconDownload stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{busy ? 'Saving...' : 'Download PDF'}</span>
          </button>
        </div>
      </div>

      {/* PDF to Images Export Drawer */}
      {showImageExport && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Photo Format
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
                {(
                  [
                    { value: 'image/png', label: 'PNG' },
                    { value: 'image/jpeg', label: 'JPEG' },
                    { value: 'image/webp', label: 'WebP' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setImgFormat(opt.value)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      imgFormat === opt.value
                        ? 'bg-[#8B5CF6] text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Sharpness
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
                {[
                  { scale: 1, label: 'Standard' },
                  { scale: 2, label: 'Sharp' },
                  { scale: 3, label: 'High' },
                ].map((s) => (
                  <button
                    key={s.scale}
                    type="button"
                    onClick={() => setImgScale(s.scale)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      imgScale === s.scale
                        ? 'bg-[#8B5CF6] text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedCount > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onExportPagesAsImages(true, imgFormat, imgScale)}
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-40 whitespace-nowrap"
              >
                Save Selected ({selectedCount})
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => onExportPagesAsImages(false, imgFormat, imgScale)}
              className="rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-40 whitespace-nowrap"
            >
              Save All Pages ({pages.length})
            </button>
          </div>
        </div>
      )}

      {/* Hint for non-IT users */}
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Tip: Drag any page card to reorder it, click a page to select it, or use the buttons below each page.
      </p>

      {/* Page thumbnail grid */}
      <div className="grid grid-cols-2 gap-4 pb-10 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {pages.map((page, index) => {
          const isDropTarget = dragOverIndex === index && dragIndex !== index;
          const isJustAdded = highlightDocId === page.docId;
          return (
            <div
              key={page.uid}
              draggable={!busy}
              onDragStart={(e) => {
                setDragIndex(index);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(index));
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverIndex !== index) setDragOverIndex(index);
              }}
              onDragLeave={() => {
                if (dragOverIndex === index) setDragOverIndex(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== index) {
                  onReorderPages(dragIndex, index);
                }
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              className={`group relative flex flex-col rounded-xl border p-3 transition-all duration-150 ${
                page.selected
                  ? 'border-[#8B5CF6] bg-violet-50/70 dark:bg-[#161322]'
                  : isDropTarget
                    ? 'border-[#A855F7] bg-white dark:bg-[#111115]'
                    : isJustAdded
                      ? 'border-[#8B5CF6] bg-white ring-2 ring-[#8B5CF6]/25 dark:bg-[#111115]'
                      : 'border-zinc-200 bg-white hover:border-zinc-300 shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none dark:hover:border-zinc-700'
              }`}
            >
              {/* Top row: index & selection toggle */}
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Page {index + 1}
                </span>

                <button
                  type="button"
                  onClick={() => onTogglePageSelect(page.uid)}
                  aria-label={page.selected ? `Deselect page ${index + 1}` : `Select page ${index + 1}`}
                  className="text-zinc-400 transition-colors hover:text-[#7C3AED] dark:hover:text-[#A855F7]"
                >
                  {page.selected ? (
                    <IconSquareCheck stroke={1.75} className="h-4 w-4 text-[#7C3AED] dark:text-[#A855F7]" />
                  ) : (
                    <IconSquare stroke={1.75} className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Page preview canvas */}
              <button
                type="button"
                onClick={() => onTogglePageSelect(page.uid)}
                className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 p-2 cursor-pointer dark:border-zinc-800/80 dark:bg-zinc-950"
              >
                {page.thumbnailUrl ? (
                  <img
                    src={page.thumbnailUrl}
                    alt={`Page ${index + 1} from ${page.docName}`}
                    className="max-h-full max-w-full rounded-sm object-contain shadow-sm transition-transform duration-150"
                    style={{ transform: `rotate(${page.rotation}deg)` }}
                  />
                ) : (
                  <span className="font-mono-tabular text-xs text-zinc-500">
                    Page {index + 1}
                  </span>
                )}
              </button>

              {/* Metadata */}
              <div className="mt-2.5 min-w-0">
                <p className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200" title={page.docName}>
                  {page.docName}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  {page.rotation !== 0 ? `Rotated ${page.rotation}°` : `Original page ${page.sourcePageIndex + 1}`}
                </p>
              </div>

              {/* Per-page controls */}
              <div className="mt-2.5 flex items-center justify-between gap-1 border-t border-zinc-100 pt-2 dark:border-zinc-800/80">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={index === 0 || busy}
                    onClick={() => onReorderPages(index, index - 1)}
                    aria-label={`Move page ${index + 1} earlier`}
                    title="Move Left"
                    className="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 disabled:opacity-25"
                  >
                    <IconArrowLeft stroke={1.75} className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === pages.length - 1 || busy}
                    onClick={() => onReorderPages(index, index + 1)}
                    aria-label={`Move page ${index + 1} later`}
                    title="Move Right"
                    className="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 disabled:opacity-25"
                  >
                    <IconArrowRight stroke={1.75} className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onRotatePage(page.uid, 90)}
                    aria-label={`Rotate page ${index + 1} by 90 degrees`}
                    title="Rotate 90°"
                    className="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 disabled:opacity-30"
                  >
                    <IconRotateClockwise2 stroke={1.75} className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onDuplicatePage(page.uid)}
                    aria-label={`Duplicate page ${index + 1}`}
                    title="Duplicate"
                    className="rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 disabled:opacity-30"
                  >
                    <IconCopy stroke={1.75} className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onDeletePage(page.uid)}
                    aria-label={`Delete page ${index + 1}`}
                    title="Remove page"
                    className="rounded p-1.5 text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-400 disabled:opacity-30"
                  >
                    <IconTrash stroke={1.75} className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

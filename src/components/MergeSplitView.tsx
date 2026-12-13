import React, { useMemo, useState } from 'react';
import {
  IconArrowDown,
  IconArrowUp,
  IconDownload,
  IconFileScissors,
  IconFileStack,
  IconFileTypeZip,
  IconTrash,
} from '@tabler/icons-react';
import type { LoadedPdfDoc } from '../types/pdfx';
import { formatBytes, parseSplitRangeGroups } from '../lib/utils';

interface MergeSplitViewProps {
  docs: LoadedPdfDoc[];
  busy: boolean;
  onMoveDoc: (index: number, delta: -1 | 1) => void;
  onRemoveDoc: (docId: string) => void;
  onMergeDocs: (interleave: boolean) => void;
  onSplitDoc: (docId: string, groups: number[][]) => void;
  onLoadSample: () => void;
}

export const MergeSplitView: React.FC<MergeSplitViewProps> = ({
  docs,
  busy,
  onMoveDoc,
  onRemoveDoc,
  onMergeDocs,
  onSplitDoc,
  onLoadSample,
}) => {
  const [interleave, setInterleave] = useState(false);
  const [selectedSplitDocId, setSelectedSplitDocId] = useState<string>('');
  const [splitMode, setSplitMode] = useState<'ranges' | 'interval'>('ranges');
  const [rangeExpression, setRangeExpression] = useState('1-2, 3-4');
  const [intervalSize, setIntervalSize] = useState(1);

  const activeSplitDoc = useMemo(() => {
    return docs.find((d) => d.id === selectedSplitDocId) ?? docs[0] ?? null;
  }, [docs, selectedSplitDocId]);

  const splitPreview = useMemo(() => {
    if (!activeSplitDoc) return { groups: [] as number[][], error: undefined };
    if (splitMode === 'ranges') {
      return parseSplitRangeGroups(rangeExpression, activeSplitDoc.pageCount);
    }
    const step = Math.max(1, Math.min(activeSplitDoc.pageCount, intervalSize || 1));
    const groups: number[][] = [];
    for (let i = 0; i < activeSplitDoc.pageCount; i += step) {
      const chunk: number[] = [];
      for (let j = i; j < Math.min(i + step, activeSplitDoc.pageCount); j++) {
        chunk.push(j);
      }
      groups.push(chunk);
    }
    return { groups, error: undefined };
  }, [activeSplitDoc, splitMode, rangeExpression, intervalSize]);

  if (docs.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-[#111115] p-10 text-center">
        <p className="text-sm font-medium text-zinc-200">
          No PDF documents loaded in the workspace
        </p>
        <p className="mt-1.5 text-xs text-zinc-400">
          Add one or more PDF files above to merge documents or split page ranges.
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
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
      {/* Left Panel: Merge PDFs */}
      <section className="rounded-xl border border-zinc-800 bg-[#111115] p-6">
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800/80 pb-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-zinc-100">
              <IconFileStack stroke={1.75} className="h-4.5 w-4.5 text-[#A855F7]" aria-hidden="true" />
              <span>Merge Documents</span>
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Order documents below and combine into a single PDF file.
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-zinc-400">
            {docs.length} {docs.length === 1 ? 'file' : 'files'}
          </span>
        </div>

        <ul className="mt-4 divide-y divide-zinc-800/70 rounded-lg border border-zinc-800/80 bg-[#09090B]">
          {docs.map((doc, idx) => (
            <li
              key={doc.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-zinc-100">
                  {doc.name}
                </p>
                <p className="mt-0.5 font-mono-tabular text-xs text-zinc-500">
                  {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                  {formatBytes(doc.size)}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0 || busy}
                  onClick={() => onMoveDoc(idx, -1)}
                  aria-label={`Move ${doc.name} up`}
                  className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-25"
                >
                  <IconArrowUp stroke={1.75} className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === docs.length - 1 || busy}
                  onClick={() => onMoveDoc(idx, 1)}
                  aria-label={`Move ${doc.name} down`}
                  className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-25"
                >
                  <IconArrowDown stroke={1.75} className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onRemoveDoc(doc.id)}
                  aria-label={`Remove ${doc.name}`}
                  className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-red-950/50 hover:text-red-400 disabled:opacity-30"
                >
                  <IconTrash stroke={1.75} className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={interleave}
              onChange={(e) => setInterleave(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 accent-[#8B5CF6]"
            />
            <span>Interleave pages (A1, B1, A2, B2)</span>
          </label>

          <button
            type="button"
            disabled={busy || docs.length === 0}
            onClick={() => onMergeDocs(interleave)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-40 whitespace-nowrap"
          >
            <IconDownload stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Merge & Download PDF</span>
          </button>
        </div>
      </section>

      {/* Right Panel: Split & Extract */}
      <section className="rounded-xl border border-zinc-800 bg-[#111115] p-6">
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800/80 pb-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-zinc-100">
              <IconFileScissors stroke={1.75} className="h-4.5 w-4.5 text-[#A855F7]" aria-hidden="true" />
              <span>Split & Extract</span>
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Split by page ranges or fixed intervals into a collision-safe ZIP archive.
            </p>
          </div>
          {activeSplitDoc && (
            <span className="font-mono-tabular text-xs text-zinc-400">
              {activeSplitDoc.pageCount} pages
            </span>
          )}
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="split-doc-select"
              className="block text-xs font-medium text-zinc-400 mb-1.5"
            >
              Source Document
            </label>
            <select
              id="split-doc-select"
              value={activeSplitDoc?.id ?? ''}
              onChange={(e) => setSelectedSplitDocId(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
            >
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.pageCount} pages)
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-zinc-400 mb-1.5">
              Split Mode
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#09090B] p-1 border border-zinc-800/80">
              <button
                type="button"
                onClick={() => setSplitMode('ranges')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  splitMode === 'ranges'
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                By Page Ranges
              </button>
              <button
                type="button"
                onClick={() => setSplitMode('interval')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  splitMode === 'interval'
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Every N Pages
              </button>
            </div>
          </div>

          {splitMode === 'ranges' ? (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="split-range-input"
                  className="block text-xs font-medium text-zinc-400"
                >
                  Range Expression (comma-separated)
                </label>
                {activeSplitDoc && !splitPreview.error && splitPreview.groups.length > 0 && (
                  <span className="font-mono-tabular text-[11px] text-emerald-400">
                    {splitPreview.groups.reduce((acc, g) => acc + g.length, 0)} valid{' '}
                    {splitPreview.groups.reduce((acc, g) => acc + g.length, 0) === 1
                      ? 'page'
                      : 'pages'}{' '}
                    (1–{activeSplitDoc.pageCount})
                  </span>
                )}
              </div>
              <input
                id="split-range-input"
                type="text"
                value={rangeExpression}
                onChange={(e) => setRangeExpression(e.target.value)}
                placeholder="e.g. 1-2, 3, 4-6"
                aria-invalid={Boolean(splitPreview.error)}
                className={`w-full rounded-lg border bg-[#09090B] px-3 py-2 font-mono-tabular text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none ${
                  splitPreview.error
                    ? 'border-red-500/70 focus:border-red-400'
                    : 'border-zinc-800 focus:border-[#8B5CF6]'
                }`}
              />
              {splitPreview.error && (
                <p className="mt-1.5 text-xs text-red-400" role="alert">
                  {splitPreview.error}
                </p>
              )}
            </div>
          ) : (
            <div>
              <label
                htmlFor="split-interval-input"
                className="block text-xs font-medium text-zinc-400 mb-1.5"
              >
                Pages per Output File
              </label>
              <input
                id="split-interval-input"
                type="number"
                min={1}
                max={activeSplitDoc?.pageCount ?? 1}
                value={intervalSize}
                onChange={(e) => setIntervalSize(Math.max(1, Number(e.target.value)))}
                className="w-32 rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 font-mono-tabular text-sm text-zinc-100 focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
          )}

          {/* Output preview */}
          {!splitPreview.error && splitPreview.groups.length > 0 && (
            <div className="rounded-lg border border-zinc-800/80 bg-[#09090B] p-3">
              <p className="text-xs font-medium text-zinc-400 mb-2">
                Planned Output ({splitPreview.groups.length}{' '}
                {splitPreview.groups.length === 1 ? 'PDF file' : 'PDF files in ZIP'})
              </p>
              <div className="flex flex-wrap gap-2">
                {splitPreview.groups.slice(0, 12).map((grp, i) => {
                  const first = grp[0] + 1;
                  const last = grp[grp.length - 1] + 1;
                  return (
                    <span
                      key={i}
                      className="rounded border border-zinc-800 bg-zinc-900 px-2 py-1 font-mono-tabular text-[11px] text-zinc-300"
                    >
                      Part {i + 1}: {first === last ? `p${first}` : `p${first}–${last}`}
                    </span>
                  );
                })}
                {splitPreview.groups.length > 12 && (
                  <span className="px-2 py-1 font-mono-tabular text-[11px] text-zinc-500">
                    +{splitPreview.groups.length - 12} more
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={
                busy ||
                !activeSplitDoc ||
                Boolean(splitPreview.error) ||
                splitPreview.groups.length === 0
              }
              onClick={() =>
                activeSplitDoc && onSplitDoc(activeSplitDoc.id, splitPreview.groups)
              }
              className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED] disabled:opacity-40 whitespace-nowrap"
            >
              <IconFileTypeZip stroke={1.75} className="h-4 w-4" aria-hidden="true" />
              <span>
                {splitPreview.groups.length > 1
                  ? 'Split & Download ZIP'
                  : 'Extract & Download PDF'}
              </span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

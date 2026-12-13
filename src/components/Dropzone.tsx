import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import {
  IconFileUpload,
  IconFolderOpen,
  IconMaximize,
  IconMinimize,
  IconSparkles,
} from '@tabler/icons-react';
import { extractDroppedFiles, formatBytes } from '../lib/utils';
import { StrokeAccent } from './StrokeAccent';

gsap.registerPlugin(DrawSVGPlugin);

interface DropzoneProps {
  theme: 'light' | 'dark';
  onFilesAccepted: (files: File[]) => void;
  onLoadSample?: () => void;
  compact?: boolean;
  onToggleCompact?: () => void;
  canCollapse?: boolean;
  scoredCount: number;
  scoredBytes: number;
  acceptLabel?: string;
}

const TRAJECTORY_POINTS = [
  { x: '3%', y: '92%' },
  { x: '13%', y: '70%' },
  { x: '25%', y: '50%' },
  { x: '39%', y: '32%' },
  { x: '54%', y: '18%' },
  { x: '69%', y: '9%' },
  { x: '84%', y: '7%' },
  { x: '96%', y: '14%' },
];

function FileGlyph({ kind }: { kind: 'PDF' | 'IMG' }) {
  return (
    <div className="relative h-12 w-10 text-[#8B5CF6] dark:text-[#A78BFA]" aria-hidden="true">
      <svg
        viewBox="0 0 40 48"
        className="h-full w-full overflow-visible fill-white stroke-current dark:fill-[#15131B]"
        strokeWidth={1.35}
      >
        <path d="M4 1h22l10 10v34a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Z" />
        <path d="M26 1v10h10" />
        <path className="stroke-zinc-300 dark:stroke-[#55515F]" fill="none" d="M9 20h18M9 27h18M9 34h11" />
      </svg>
      <span
        className={`absolute bottom-1 left-1 rounded px-1 py-0.5 font-mono-tabular text-[7px] font-semibold tracking-wider text-white ${
          kind === 'IMG' ? 'bg-[#A855F7]' : 'bg-[#7C3AED]'
        }`}
      >
        {kind}
      </span>
    </div>
  );
}

export const Dropzone: React.FC<DropzoneProps> = ({
  theme,
  onFilesAccepted,
  onLoadSample,
  compact = false,
  onToggleCompact,
  canCollapse = false,
  scoredCount,
  scoredBytes,
  acceptLabel = 'PDFs or photos (JPG, PNG, WebP)',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [isDragging, setIsDragging] = useState(false);
  const [shotKey, setShotKey] = useState(0);
  const [isScoring, setIsScoring] = useState(false);
  const [shotLabel, setShotLabel] = useState('PDFX_Sample_Document.pdf');
  const [shotKind, setShotKind] = useState<'PDF' | 'IMG'>('PDF');
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

  const dragDepth = useRef(0);
  const shotTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const courtDrawRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (shotTimerRef.current !== null) {
        window.clearTimeout(shotTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = courtDrawRef.current;
    if (!el || compact) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', () => {
      gsap.set(el.querySelectorAll('.pdfx-trajectory-arc, .pdfx-backboard-stroke'), {
        drawSVG: isDragging || isScoring ? '100%' : '0%',
      });
    });

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const arc = el.querySelectorAll('.pdfx-trajectory-arc');
        const board = el.querySelectorAll('.pdfx-backboard-stroke');

        if (isScoring) {
          gsap.fromTo(
            arc,
            { drawSVG: '0%' },
            {
              drawSVG: '100%',
              duration: 0.4,
              ease: 'power2.out',
              clearProps: 'strokeDasharray,strokeDashoffset',
            },
          );
          gsap.fromTo(
            board,
            { drawSVG: '0%' },
            {
              drawSVG: '100%',
              duration: 0.45,
              delay: 0.15,
              ease: 'power2.out',
              clearProps: 'strokeDasharray,strokeDashoffset',
            },
          );
        } else if (isDragging) {
          gsap.fromTo(
            arc,
            { drawSVG: '0%' },
            {
              drawSVG: '100%',
              duration: 0.5,
              ease: 'power2.out',
              clearProps: 'strokeDasharray,strokeDashoffset',
            },
          );
          gsap.fromTo(
            board,
            { drawSVG: '0%' },
            {
              drawSVG: '100%',
              duration: 0.45,
              ease: 'power2.out',
              clearProps: 'strokeDasharray,strokeDashoffset',
            },
          );
        } else {
          gsap.set([arc, board], { drawSVG: '0%' });
        }
      }, el);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, [compact, isDragging, isScoring, shotKey]);

  const triggerShotAnimation = (filename: string, kind: 'PDF' | 'IMG') => {
    setShotLabel(filename);
    setShotKind(kind);
    setShotKey((k) => k + 1);
    setIsScoring(true);
    if (shotTimerRef.current !== null) {
      window.clearTimeout(shotTimerRef.current);
    }
    shotTimerRef.current = window.setTimeout(
      () => setIsScoring(false),
      prefersReducedMotion ? 120 : 800,
    );
  };

  const handleIngestWithShot = (files: File[]) => {
    if (files.length === 0) return;
    const first = files[0];
    const isPdf =
      first.type === 'application/pdf' || first.name.toLowerCase().endsWith('.pdf');
    triggerShotAnimation(first.name, isPdf ? 'PDF' : 'IMG');
    onFilesAccepted(files);
  };

  const handleTakeDemoShot = () => {
    if (!onLoadSample) return;
    triggerShotAnimation('Sample_Document.pdf', 'PDF');
    onLoadSample();
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
    const rect = e.currentTarget.getBoundingClientRect();
    setPointer({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current -= 1;
    if (dragDepth.current <= 0) {
      dragDepth.current = 0;
      setIsDragging(false);
      setPointer(null);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = 0;
    setIsDragging(false);
    setPointer(null);
    const files = await extractDroppedFiles(e.dataTransfer);
    if (files.length > 0) {
      handleIngestWithShot(files);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (list && list.length > 0) {
      handleIngestWithShot(Array.from(list));
    }
    e.target.value = '';
  };

  const logomarkSrc = theme === 'dark' ? '/logomark_fit.png' : '/logomark_light_fit.png';

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPointer({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onMouseLeave={() => setPointer(null)}
      className="relative"
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
        onChange={handleInputChange}
        className="hidden"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        onChange={handleInputChange}
        className="hidden"
      />

      {compact ? (
        <div
          className={`relative overflow-hidden rounded-xl border px-5 py-4 transition-colors duration-150 ${
            isDragging
              ? 'border-[#8B5CF6] bg-violet-50 dark:border-[#C084FC] dark:bg-[#161322]'
              : 'border-zinc-200 bg-white hover:border-zinc-300 shadow-xs dark:border-zinc-800 dark:bg-[#111115] dark:hover:border-zinc-700 dark:shadow-none'
          }`}
        >
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {/* Mini hoop icon with spring recoil on score */}
              <motion.div
                key={`mini-hoop-${shotKey}`}
                animate={
                  isScoring && !prefersReducedMotion
                    ? { y: [0, 5, -2, 0], scaleX: [1, 1.08, 0.96, 1] }
                    : { y: 0, scaleX: 1 }
                }
                transition={{ duration: 0.45, ease: [0.34, 1.56, 0.64, 1] }}
                className="relative flex h-11 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-[#8B5CF6]/35 bg-violet-50/70 dark:border-[#8B5CF6]/40 dark:bg-[#09090B]"
                aria-hidden="true"
              >
                {scoredCount > 0 && (
                  <StrokeAccent
                    variant="ring"
                    active
                    triggerKey={scoredCount}
                    duration={0.5}
                    strokeColor="#8B5CF6"
                    strokeWidth={1.75}
                    className="pointer-events-none absolute -inset-1 h-[calc(100%+8px)] w-[calc(100%+8px)] opacity-75"
                  />
                )}
                <div className="h-3.5 w-6 rounded-t-sm border-2 border-[#8B5CF6]" />
                <div className="-mt-0.5 h-1.5 w-8 rounded-full border-2 border-[#A855F7]" />
                <svg
                  viewBox="0 0 24 12"
                  className="h-2.5 w-6 fill-none stroke-[#7C3AED]/60 dark:stroke-[#C4B5FD]/60"
                  strokeWidth={1.3}
                >
                  <path d="M2 1h20l-4 10H6L2 1Z" />
                  <path d="M8 1l2 10M16 1l-2 10" />
                </svg>
              </motion.div>

              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                  {isDragging ? 'Release to add files' : `Drop more ${acceptLabel} anytime`}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="font-mono-tabular font-medium text-zinc-700 dark:text-zinc-300">
                    {scoredCount} {scoredCount === 1 ? 'file' : 'files'} added
                  </span>
                  <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                    ·
                  </span>
                  <span className="font-mono-tabular text-zinc-500 dark:text-zinc-400">
                    {formatBytes(scoredBytes)}
                  </span>
                  <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                    ·
                  </span>
                  <span>Private on your device</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg bg-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED] whitespace-nowrap"
              >
                + Add More Files
              </button>
              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-transparent dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-zinc-100 whitespace-nowrap"
              >
                <IconFolderOpen stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Folder</span>
              </button>
              {onToggleCompact && (
                <button
                  type="button"
                  onClick={onToggleCompact}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-medium text-[#7C3AED] transition-colors hover:bg-violet-100 dark:border-[#8B5CF6]/40 dark:bg-[#8B5CF6]/10 dark:text-[#C4B5FD] dark:hover:bg-[#8B5CF6]/20 whitespace-nowrap"
                >
                  <IconMaximize stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Expand Drop Box</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <section
          aria-label="File upload dropzone"
          className="relative min-h-[540px] overflow-hidden rounded-2xl border border-zinc-200 bg-[radial-gradient(circle_at_50%_30%,rgba(139,92,246,0.08),transparent_48%),linear-gradient(180deg,#FFFFFF,#F9FAFB)] px-4 pb-6 pt-5 shadow-sm sm:px-8 dark:border-zinc-800/90 dark:bg-[radial-gradient(circle_at_50%_34%,rgba(139,92,246,0.09),transparent_42%),linear-gradient(180deg,rgba(18,18,23,0.95),rgba(10,10,13,0.98))] dark:shadow-[0_24px_70px_rgba(0,0,0,0.35)]"
        >
          {/* Center court hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-zinc-200/70 dark:bg-white/[0.03]"
          />

          {/* Top row: Scoreboard centered + optional collapse toggle */}
          <div className="relative z-10 flex items-center justify-center">
            <motion.div
              key={`scoreboard-${scoredCount}-${shotKey}`}
              animate={
                isScoring && !prefersReducedMotion
                  ? { scale: [1, 1.05, 1] }
                  : { scale: 1 }
              }
              transition={{ delay: 0.35, duration: 0.35, ease: [0.34, 1.56, 0.64, 1] }}
              aria-live="polite"
              className={`flex h-[60px] w-[290px] items-center justify-center gap-6 rounded-lg border bg-white px-5 shadow-xs transition-colors dark:bg-[#0B0B0E] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] ${
                isScoring
                  ? 'border-[#8B5CF6]'
                  : 'border-zinc-200 dark:border-zinc-800'
              }`}
            >
              <div className="flex flex-col gap-0.5">
                <span className="font-mono-tabular text-[10px] tracking-wider text-zinc-500">
                  FILES ADDED
                </span>
                <strong className="font-mono-tabular text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                  {String(scoredCount).padStart(2, '0')}
                </strong>
              </div>
              <div className="h-7 w-px bg-zinc-200 dark:bg-zinc-800" aria-hidden="true" />
              <div className="flex flex-col items-end gap-0.5">
                <span className="font-mono-tabular text-[10px] tracking-wider text-zinc-500">
                  TOTAL SIZE
                </span>
                <strong className="font-mono-tabular text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatBytes(scoredBytes)}
                </strong>
              </div>
            </motion.div>

            {canCollapse && onToggleCompact && (
              <button
                type="button"
                onClick={onToggleCompact}
                className="absolute right-0 top-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-zinc-100 whitespace-nowrap"
              >
                <IconMinimize stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Minimize</span>
              </button>
            )}
          </div>

          {/* Backboard target zone */}
          <div
            ref={courtDrawRef}
            className="relative z-10 mx-auto mt-5 flex w-full max-w-[610px] flex-col items-center"
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Choose files or drop files onto the box"
              className={`group relative flex h-[285px] w-full flex-col items-center overflow-hidden rounded-xl border bg-[linear-gradient(rgba(139,92,246,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(139,92,246,0.05)_1px,transparent_1px)] bg-[length:28px_28px] px-6 pt-9 text-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8B5CF6] ${
                isDragging
                  ? 'border-[#8B5CF6] bg-violet-50/90 shadow-[0_0_35px_rgba(139,92,246,0.16)] dark:border-[#C084FC] dark:bg-[#161224]/90 dark:shadow-[0_0_45px_rgba(139,92,246,0.22),inset_0_0_50px_rgba(139,92,246,0.08)]'
                  : 'border-violet-300 bg-white/95 hover:border-[#8B5CF6] hover:shadow-[0_0_24px_rgba(139,92,246,0.1)] dark:border-[#8B5CF6]/65 dark:bg-[#0C0C10]/80 dark:hover:border-[#A855F7] dark:hover:shadow-[0_0_30px_rgba(139,92,246,0.12)]'
              }`}
            >
              {/* Magnetic radial pointer glow */}
              {pointer && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(320px circle at ${pointer.x}px ${pointer.y}px, rgba(139, 92, 246, ${
                      isDragging ? 0.14 : 0.06
                    }), transparent 70%)`,
                  }}
                />
              )}

              {/* Backboard corner brackets */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 h-4 w-4 border-l-2 border-t-2 border-[#8B5CF6]/70 dark:border-[#C4B5FD]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-0 h-4 w-4 border-r-2 border-t-2 border-[#8B5CF6]/70 dark:border-[#C4B5FD]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-[#8B5CF6]/70 dark:border-[#C4B5FD]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2 border-[#8B5CF6]/70 dark:border-[#C4B5FD]"
              />

              <div className="relative flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 p-1.5 shadow-xs dark:border-zinc-700/80 dark:bg-[#14121C] dark:shadow-[0_0_20px_rgba(139,92,246,0.18)]">
                <img
                  src={logomarkSrc}
                  alt="PDFX"
                  className="h-full w-full object-contain"
                />
              </div>

              <h2 className="relative mt-4 font-display text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 text-balance sm:text-2xl">
                {isDragging ? 'Release to add your files' : 'Drop your PDF or photos here'}
              </h2>
              <p className="relative mt-1.5 max-w-md text-xs text-zinc-500 dark:text-zinc-400 sm:text-sm">
                {isDragging
                  ? 'Ready — your files stay completely private on this device'
                  : `Click here or drag ${acceptLabel}`}
              </p>

              {/* Shooter's Square / Target Box + DrawSVG stroke highlight */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -bottom-px left-1/2 h-[96px] w-[156px] -translate-x-1/2 rounded-t-md border-[3px] transition-colors ${
                  isDragging || isScoring
                    ? 'border-[#8B5CF6]/45 shadow-[0_0_20px_rgba(139,92,246,0.22)]'
                    : 'border-violet-400 dark:border-[#8B5CF6] dark:shadow-[0_0_18px_rgba(139,92,246,0.16)]'
                }`}
              >
                <svg
                  viewBox="0 0 156 104"
                  fill="none"
                  className="absolute -inset-[3px] h-[96px] w-[156px]"
                  aria-hidden="true"
                >
                  <path
                    className="pdfx-backboard-stroke"
                    d="M2 104 L2 8 Q2 2 8 2 L148 2 Q154 2 154 8 L154 104"
                    stroke="#8B5CF6"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </button>

            {/* Aiming trajectory arc + dots (visible while dragging or scoring) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute left-2 top-[130px] z-20 h-[225px] w-[225px] transition-opacity duration-200 sm:left-6 ${
                isDragging || isScoring ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <svg
                viewBox="0 0 225 235"
                fill="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                <path
                  className="pdfx-trajectory-arc"
                  d="M 8 216 Q 92 22 216 32"
                  stroke="#8B5CF6"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              {TRAJECTORY_POINTS.map((pt, idx) => (
                <motion.span
                  key={idx}
                  style={{ left: pt.x, top: pt.y }}
                  animate={
                    isScoring && !prefersReducedMotion
                      ? { opacity: [0.2, 1, 0.2], scale: [0.6, 1.35, 0.7] }
                      : isDragging && !prefersReducedMotion
                        ? { opacity: [0.35, 1, 0.35], scale: [0.85, 1.2, 0.85] }
                        : { opacity: 0.5, scale: 1 }
                  }
                  transition={{
                    duration: isScoring ? 0.5 : 1.1,
                    delay: idx * 0.05,
                    repeat: isDragging && !isScoring ? Infinity : 0,
                  }}
                  className="absolute h-2 w-2 rounded-full border border-[#8B5CF6] bg-[#8B5CF6]/40"
                />
              ))}
            </div>

            {/* Hoop assembly directly below target box */}
            <div className="relative z-20 -mt-3 flex flex-col items-center" aria-hidden="true">
              <AnimatePresence>
                {isScoring && !prefersReducedMotion && (
                  <div className="pointer-events-none absolute -top-2 left-1/2 h-9 w-40 -translate-x-1/2">
                    {[0, 1, 2].map((ring) => (
                      <motion.span
                        key={`${shotKey}-wave-${ring}`}
                        initial={{ opacity: 0.85, scale: 0.72 }}
                        animate={{ opacity: 0, scale: 2.05 }}
                        exit={{ opacity: 0 }}
                        transition={{
                          delay: 0.35 + ring * 0.08,
                          duration: 0.55,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="absolute inset-0 rounded-full border border-[#8B5CF6]"
                      />
                    ))}
                  </div>
                )}
              </AnimatePresence>

              {/* Hoop + Rim + Net */}
              <motion.div
                key={`hoop-${shotKey}`}
                animate={
                  isScoring && !prefersReducedMotion
                    ? { y: [0, 7, -2, 0], scaleX: [1, 1.04, 0.98, 1] }
                    : { y: 0, scaleX: 1 }
                }
                transition={{
                  delay: 0.38,
                  duration: 0.45,
                  ease: [0.34, 1.56, 0.64, 1],
                }}
                className="relative h-[92px] w-[160px]"
              >
                <div className="absolute left-1/2 top-2 h-2.5 w-6 -translate-x-1/2 rounded-sm bg-[#6D28D9]" />
                <div
                  className={`absolute left-0 top-0 h-[22px] w-[160px] rounded-[50%] border-4 opacity-75 [clip-path:inset(0_0_48%_0)] transition-colors ${
                    isDragging || isScoring
                      ? 'border-[#8B5CF6]'
                      : 'border-[#A855F7]'
                  }`}
                />

                <motion.svg
                  key={`net-${shotKey}`}
                  viewBox="0 0 240 135"
                  preserveAspectRatio="none"
                  animate={
                    isScoring && !prefersReducedMotion
                      ? { y: [0, 8, -3, 0], scaleX: [1, 0.84, 1.05, 1], scaleY: [1, 1.2, 0.95, 1] }
                      : { y: 0, scaleX: 1, scaleY: 1 }
                  }
                  transition={{
                    delay: 0.42,
                    duration: 0.5,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="absolute left-[9px] top-3 h-[76px] w-[142px] origin-top overflow-visible fill-none stroke-[#8B5CF6]/45 dark:stroke-[#C4B5FD]/55"
                  strokeWidth={2}
                >
                  <path d="M8 8h224L194 127H46L8 8Z" vectorEffect="non-scaling-stroke" />
                  <path
                    d="M38 9l28 118M73 9l22 118M108 9l12 118M143 9l-12 118M178 9l-28 118M212 9l-48 118"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path d="M20 44h200M31 82h178" vectorEffect="non-scaling-stroke" />
                </motion.svg>

                <div
                  className={`absolute left-0 top-0 h-[22px] w-[160px] rounded-[50%] border-4 [clip-path:inset(48%_0_0_0)] transition-colors ${
                    isDragging || isScoring
                      ? 'border-[#8B5CF6]'
                      : 'border-[#A855F7]'
                  }`}
                />
              </motion.div>
            </div>

            {/* Flying File Shot Animation */}
            <AnimatePresence>
              {isScoring && !prefersReducedMotion && (
                <motion.div
                  key={`shot-${shotKey}`}
                  aria-hidden="true"
                  initial={{ x: -245, y: 80, rotate: -10, scale: 1, opacity: 1 }}
                  animate={{
                    x: [-245, -75, 0, 0],
                    y: [80, -165, -80, 35],
                    rotate: [-10, 210, 390, 520],
                    scale: [1, 0.85, 0.68, 0.44],
                    opacity: [1, 1, 1, 0],
                  }}
                  transition={{
                    duration: 0.78,
                    times: [0, 0.42, 0.68, 1],
                    ease: [0.34, 0.02, 0.55, 1],
                  }}
                  className="pointer-events-none absolute left-1/2 top-[280px] z-30 flex -translate-x-1/2 flex-col items-center gap-1.5"
                >
                  <FileGlyph kind={shotKind} />
                  <span className="max-w-[130px] truncate rounded bg-zinc-900 px-1.5 py-0.5 font-mono-tabular text-[10px] text-white dark:bg-zinc-900/90 dark:text-zinc-300">
                    {shotLabel}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Simple Action Buttons */}
          <div className="relative z-20 mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#7C3AED] whitespace-nowrap"
            >
              <IconFileUpload stroke={1.75} className="h-4 w-4" aria-hidden="true" />
              <span>Choose Files</span>
            </button>

            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-600 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <IconFolderOpen stroke={1.75} className="h-4 w-4" aria-hidden="true" />
              <span>Choose Folder</span>
            </button>

            {onLoadSample && (
              <button
                type="button"
                onClick={handleTakeDemoShot}
                disabled={isScoring}
                className="inline-flex items-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs font-medium text-[#7C3AED] transition-colors hover:border-violet-300 hover:bg-violet-100 dark:border-[#8B5CF6]/40 dark:bg-[#14121A] dark:text-[#C4B5FD] dark:hover:border-[#8B5CF6] dark:hover:bg-[#1C1726] disabled:opacity-45 whitespace-nowrap"
              >
                <IconSparkles stroke={1.75} className="h-4 w-4 text-[#8B5CF6] dark:text-[#A855F7]" aria-hidden="true" />
                <span>Try a Sample PDF</span>
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
};

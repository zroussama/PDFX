import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import {
  IconArrowRight,
  IconArrowUpRight,
  IconBolt,
  IconBrandGithub,
  IconBrandLinkedin,
  IconDeviceLaptop,
  IconFileUpload,
  IconLock,
  IconMaximize,
  IconMinimize,
  IconServerOff,
  IconShieldCheck,
  IconTool,
} from '@tabler/icons-react';
import {
  PDFX_TOOLS,
  TOOL_CATEGORIES,
  type PdfxToolDefinition,
  type ToolCategoryId,
} from '../data/toolsCatalog';
import { getCategoryIcon, getToolIcon } from '../lib/toolIcons';
import { StrokeAccent } from './StrokeAccent';
import type { WorkspaceTab } from '../types/pdfx';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

const POPULAR_TOOL_IDS = [
  'merge-pdf',
  'split-pdf',
  'compress-pdf',
  'edit-pdf',
  'jpg-to-pdf',
  'pdf-to-jpg',
  'sign-pdf',
  'encrypt-pdf',
] as const;

const ORGANIZE_SPOTLIGHT_IDS = [
  'pdf-multi-tool',
  'merge-pdf',
  'split-pdf',
  'extract-pages',
  'organize-pdf',
  'delete-pages',
  'ocr-pdf',
  'alternate-merge',
] as const;

function pickToolsByIds(ids: readonly string[]): PdfxToolDefinition[] {
  const byId = new Map(PDFX_TOOLS.map((t) => [t.id, t]));
  return ids.map((id) => byId.get(id)).filter((t): t is PdfxToolDefinition => Boolean(t));
}

interface HeroAndPillarsProps {
  onOpenStudio: () => void;
  onBrowseFiles: () => void;
}

export const HeroAndPillarsSection: React.FC<HeroAndPillarsProps> = ({
  onOpenStudio,
  onBrowseFiles,
}) => {
  const heroRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', () => {
      gsap.set(el.querySelectorAll('.pdfx-hero-svg-line'), { drawSVG: '100%' });
    });

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          '.pdfx-hero-svg-line',
          { drawSVG: '0%' },
          {
            drawSVG: '100%',
            duration: 1.05,
            stagger: 0.14,
            ease: 'power2.out',
            clearProps: 'strokeDasharray,strokeDashoffset',
          },
        );

        gsap.fromTo(
          '.pdfx-pillar-card',
          { y: 18, opacity: 0.35 },
          {
            y: 0,
            opacity: 1,
            duration: 0.6,
            stagger: 0.1,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: '.pdfx-pillars-grid',
              start: 'top 90%',
              once: true,
            },
          },
        );
      }, el);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <section ref={heroRef} className="relative pt-4 pb-12 sm:pt-8 sm:pb-16">
      {/* Subtle architectural GSAP DrawSVG vector backdrop */}
      <svg
        viewBox="0 0 1200 280"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[260px] w-full max-w-6xl opacity-45"
      >
        <path
          className="pdfx-hero-svg-line"
          d="M 40 230 Q 320 40 600 130 T 1160 60"
          stroke="#8B5CF6"
          strokeOpacity="0.28"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          className="pdfx-hero-svg-line"
          d="M 110 250 Q 430 95 760 170 T 1120 125"
          stroke="#A855F7"
          strokeOpacity="0.18"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </svg>

      <div className="relative mx-auto max-w-4xl text-center">
        <h1 className="font-display text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-5xl lg:text-6xl text-balance leading-[1.08]">
          Simple PDF Tools
          <span className="mt-1 block bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#8B5CF6] dark:from-[#A855F7] dark:via-[#C084FC] dark:to-[#8B5CF6] bg-clip-text text-transparent">
            For Everyone.
          </span>
        </h1>

        <StrokeAccent active duration={0.7} className="mx-auto mt-4 h-2.5 w-36" />

        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-base">
          Merge, split, rotate, sign, convert photos, and shrink PDFs in seconds—with no sign-up and without sending your files anywhere.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onBrowseFiles}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#7C3AED] whitespace-nowrap"
          >
            <IconFileUpload stroke={1.85} className="h-4 w-4" aria-hidden="true" />
            <span>Choose PDF or Photos</span>
          </button>

          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-zinc-800 transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#111115] dark:text-zinc-100 dark:hover:border-zinc-600 dark:hover:bg-zinc-900 whitespace-nowrap"
          >
            <span>Open Workspace</span>
            <IconArrowRight stroke={1.9} className="h-4 w-4 text-[#7C3AED] dark:text-[#A855F7]" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 inline-flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <IconLock stroke={1.75} className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>100% Private</span>
          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">·</span>
          <span>Files stay safely on your own computer</span>
        </div>
      </div>

      {/* 3 Value Pillars */}
      <div className="pdfx-pillars-grid mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="pdfx-pillar-card rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-2xs transition-colors hover:border-zinc-300 dark:border-zinc-800/90 dark:bg-[#111115] dark:shadow-none dark:hover:border-zinc-700">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-zinc-800 dark:bg-[#09090B] dark:text-emerald-400">
            <IconShieldCheck stroke={1.75} className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            100% Private
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            Everything happens right in your browser. Your documents are never uploaded to any server.
          </p>
        </div>

        <div className="pdfx-pillar-card rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-2xs transition-colors hover:border-zinc-300 dark:border-zinc-800/90 dark:bg-[#111115] dark:shadow-none dark:hover:border-zinc-700">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 text-[#7C3AED] dark:border-zinc-800 dark:bg-[#09090B] dark:text-[#A855F7]">
            <IconBolt stroke={1.75} className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Free &amp; Easy to Use
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            No account needed, no watermarks added, and no complicated settings to figure out.
          </p>
        </div>

        <div className="pdfx-pillar-card rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-2xs transition-colors hover:border-zinc-300 dark:border-zinc-800/90 dark:bg-[#111115] dark:shadow-none dark:hover:border-zinc-700">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-600 dark:border-zinc-800 dark:bg-[#09090B] dark:text-sky-400">
            <IconTool stroke={1.75} className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            <span className="font-mono-tabular">{PDFX_TOOLS.length}</span> Ready-to-Use Tools
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            One simple place to merge, split, sign, protect, and convert all your everyday files.
          </p>
        </div>
      </div>
    </section>
  );
};

interface ShowcaseGridSectionProps {
  id: string;
  title: string;
  subtitle: string;
  tools: PdfxToolDefinition[];
  categoryLabelMap: Map<ToolCategoryId, string>;
  onLaunchTool: (tool: PdfxToolDefinition) => void;
  headerAction?: {
    label: string;
    onClick: () => void;
  };
  centered?: boolean;
}

const ShowcaseBentoGrid: React.FC<ShowcaseGridSectionProps> = ({
  id,
  title,
  subtitle,
  tools,
  categoryLabelMap,
  onLaunchTool,
  headerAction,
  centered = false,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [minimized, setMinimized] = useState(false);

  useEffect(() => {
    const idRaf = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(idRaf);
  }, [minimized]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          '.pdfx-bento-card',
          { y: 18, opacity: 0.3 },
          {
            y: 0,
            opacity: 1,
            duration: 0.55,
            stagger: 0.05,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          },
        );
      }, el);
      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      id={id}
      ref={sectionRef}
      aria-labelledby={`${id}-heading`}
      className="border-t border-zinc-200 pt-14 dark:border-zinc-800/70"
    >
      <div
        className={
          centered
            ? 'mb-8 flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left'
            : 'mb-8 flex flex-wrap items-end justify-between gap-4'
        }
      >
        <div>
          <h2
            id={`${id}-heading`}
            className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-3xl text-balance"
          >
            {title}
          </h2>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerAction && (
            <button
              type="button"
              onClick={headerAction.onClick}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:border-[#8B5CF6]/60 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-200 dark:hover:text-white whitespace-nowrap shrink-0"
            >
              <span>{headerAction.label}</span>
              <IconArrowRight stroke={1.75} className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#A855F7]" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMinimized((v) => !v)}
            aria-expanded={!minimized}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:border-[#8B5CF6]/60 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-200 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            {minimized ? (
              <>
                <IconMaximize stroke={1.75} className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#A855F7]" aria-hidden="true" />
                <span>Maximize</span>
              </>
            ) : (
              <>
                <IconMinimize stroke={1.75} className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#A855F7]" aria-hidden="true" />
                <span>Minimize</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tools.map((tool) => {
            const ToolIcon = getToolIcon(tool);
            const isHovered = hoveredId === tool.id;
            const catLabel = categoryLabelMap.get(tool.category) ?? '';
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onLaunchTool(tool)}
                onMouseEnter={() => setHoveredId(tool.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(tool.id)}
                onBlur={() => setHoveredId(null)}
                className="pdfx-bento-card group relative flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 text-left shadow-2xs transition-colors duration-150 hover:border-[#8B5CF6]/65 hover:bg-violet-50/40 dark:border-zinc-800/90 dark:bg-[#111115] dark:shadow-none dark:hover:bg-[#161322] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors group-hover:border-[#8B5CF6]/45 group-hover:bg-violet-50 group-hover:text-[#7C3AED] dark:border-zinc-800 dark:bg-[#09090B] dark:text-zinc-300 dark:group-hover:bg-[#09090B] dark:group-hover:text-[#A855F7]">
                      <ToolIcon stroke={1.65} className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <IconArrowUpRight
                      stroke={1.75}
                      className="h-4 w-4 text-zinc-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#7C3AED] dark:text-zinc-600 dark:group-hover:text-[#A855F7]"
                      aria-hidden="true"
                    />
                  </div>

                  <h3 className="mt-4 text-sm font-semibold text-zinc-900 group-hover:text-zinc-950 dark:text-zinc-100 dark:group-hover:text-white">
                    {tool.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400 line-clamp-2">
                    {tool.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800/70">
                  <span className="text-[11px] font-medium text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-300">
                    {catLabel}
                  </span>
                </div>

                {isHovered && (
                  <StrokeAccent
                    active
                    duration={0.36}
                    strokeColor="#8B5CF6"
                    strokeWidth={1.75}
                    className="pointer-events-none absolute bottom-1.5 right-4 h-1.5 w-14"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};

interface PopularAndSpotlightProps {
  onLaunchTool: (tool: PdfxToolDefinition) => void;
  onJumpToCatalog: () => void;
}

export const PopularToolsSection: React.FC<PopularAndSpotlightProps> = ({
  onLaunchTool,
}) => {
  const popularTools = useMemo(() => pickToolsByIds(POPULAR_TOOL_IDS), []);
  const categoryLabelMap = useMemo(
    () => new Map(TOOL_CATEGORIES.map((c) => [c.id, c.label])),
    [],
  );

  return (
    <ShowcaseBentoGrid
      id="popular"
      title="Most Popular Tools"
      subtitle="Pick a quick task below—each one walks you through in just one or two clicks."
      tools={popularTools}
      categoryLabelMap={categoryLabelMap}
      onLaunchTool={onLaunchTool}
      centered
    />
  );
};

export const OrganizeSpotlightSection: React.FC<PopularAndSpotlightProps> = ({
  onLaunchTool,
  onJumpToCatalog,
}) => {
  const organizeTools = useMemo(() => pickToolsByIds(ORGANIZE_SPOTLIGHT_IDS), []);
  const categoryLabelMap = useMemo(
    () => new Map(TOOL_CATEGORIES.map((c) => [c.id, c.label])),
    [],
  );

  return (
    <ShowcaseBentoGrid
      id="organize-spotlight"
      title="Organize & Manage Pages"
      subtitle="Reorder, split, extract, delete, or read text from your PDF documents."
      tools={organizeTools}
      categoryLabelMap={categoryLabelMap}
      onLaunchTool={onLaunchTool}
      headerAction={{
        label: `All ${PDFX_TOOLS.length} Tools`,
        onClick: onJumpToCatalog,
      }}
    />
  );
};

interface CategoriesGridSectionProps {
  onSelectCategory: (category: ToolCategoryId) => void;
}

export const CategoriesGridSection: React.FC<CategoriesGridSectionProps> = ({
  onSelectCategory,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);

  const categoryCounts = useMemo(() => {
    const map = new Map<ToolCategoryId, number>();
    for (const tool of PDFX_TOOLS) {
      map.set(tool.category, (map.get(tool.category) ?? 0) + 1);
    }
    return map;
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          '.pdfx-cat-card',
          { y: 18, opacity: 0.3 },
          {
            y: 0,
            opacity: 1,
            duration: 0.55,
            stagger: 0.06,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          },
        );
      }, el);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);

  return (
    <section
      id="categories"
      ref={sectionRef}
      aria-labelledby="categories-heading"
      className="border-t border-zinc-200 pt-14 dark:border-zinc-800/70"
    >
      <div className="mx-auto mb-8 max-w-2xl text-center">
        <h2
          id="categories-heading"
          className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-3xl text-balance"
        >
          Browse by Category
        </h2>
        <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
          {PDFX_TOOLS.length} tools grouped into {TOOL_CATEGORIES.length} easy-to-find categories.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TOOL_CATEGORIES.map((cat) => {
          const CatIcon = getCategoryIcon(cat.id);
          const count = categoryCounts.get(cat.id) ?? 0;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="pdfx-cat-card group flex items-start gap-4 rounded-xl border border-zinc-200 bg-white p-5 text-left shadow-2xs transition-colors duration-150 hover:border-[#8B5CF6]/65 hover:bg-violet-50/40 dark:border-zinc-800/90 dark:bg-[#111115] dark:shadow-none dark:hover:bg-[#161322] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-[#7C3AED] transition-colors group-hover:border-[#8B5CF6]/60 dark:border-zinc-800 dark:bg-[#09090B] dark:text-[#A855F7]">
                <CatIcon stroke={1.7} className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-zinc-900 group-hover:text-zinc-950 dark:text-zinc-100 dark:group-hover:text-white">
                    {cat.label}
                  </h3>
                  <IconArrowUpRight
                    stroke={1.75}
                    className="h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#7C3AED] dark:text-zinc-600 dark:group-hover:text-[#A855F7]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {cat.description}
                </p>
                <p className="mt-2.5 font-mono-tabular text-xs font-medium text-[#7C3AED] dark:text-[#A855F7]">
                  {count} tools
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

interface TrustMetricsAndFooterProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenStudioTab: (tab: WorkspaceTab) => void;
  onScrollToSection: (id: 'studio' | 'popular' | 'categories' | 'all-tools' | 'privacy') => void;
}

export const TrustMetricsAndFooter: React.FC<TrustMetricsAndFooterProps> = ({
  theme,
  onToggleTheme,
  onOpenStudioTab,
  onScrollToSection,
}) => {
  const stripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const nodes = el.querySelectorAll<HTMLElement>('[data-count-target]');
        nodes.forEach((node) => {
          const target = Number(node.dataset.countTarget ?? '0');
          const suffix = node.dataset.countSuffix ?? '';
          const counter = { val: 0 };
          gsap.to(counter, {
            val: target,
            duration: 0.9,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 90%',
              once: true,
            },
            onUpdate: () => {
              node.textContent = `${Math.round(counter.val)}${suffix}`;
            },
          });
        });
      }, el);
      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <div id="privacy" className="mt-16 border-t border-zinc-200 pt-14 dark:border-zinc-800/70">
      {/* 4-column quantitative proof strip */}
      <div
        ref={stripRef}
        className="grid grid-cols-2 gap-6 rounded-2xl border border-zinc-200 bg-white px-6 py-8 shadow-2xs lg:grid-cols-4 dark:border-zinc-800/80 dark:bg-[#111115] dark:shadow-none"
      >
        <div className="text-center">
          <p
            data-count-target={PDFX_TOOLS.length}
            data-count-suffix=""
            className="font-mono-tabular text-3xl font-bold text-[#7C3AED] dark:text-[#A855F7] sm:text-4xl"
          >
            {PDFX_TOOLS.length}
          </p>
          <p className="mt-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">PDF Tools</p>
        </div>

        <div className="text-center">
          <p
            data-count-target="100"
            data-count-suffix="%"
            className="font-mono-tabular text-3xl font-bold text-emerald-600 dark:text-emerald-400 sm:text-4xl"
          >
            100%
          </p>
          <p className="mt-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">On Your Device</p>
        </div>

        <div className="text-center">
          <p
            data-count-target={TOOL_CATEGORIES.length}
            data-count-suffix=""
            className="font-mono-tabular text-3xl font-bold text-zinc-900 dark:text-zinc-100 sm:text-4xl"
          >
            {TOOL_CATEGORIES.length}
          </p>
          <p className="mt-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">Tool Categories</p>
        </div>

        <div className="text-center">
          <p className="font-mono-tabular text-3xl font-bold text-[#8B5CF6] dark:text-[#C084FC] sm:text-4xl">
            0
          </p>
          <p className="mt-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">Files Uploaded</p>
        </div>
      </div>

      {/* Product Footer */}
      <footer className="mt-14 border-t border-zinc-200 pt-10 pb-4 dark:border-zinc-800/70">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <img
              src={theme === 'dark' ? '/dark_horiz_fit.png' : '/white_horiz_fit.png'}
              alt="PDFX — PDFs. Without Limits."
              className="h-9 w-auto object-contain"
            />
            <p className="mt-3 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Simple, private PDF tools that run directly on your device—no uploads, no sign-ups.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <a
                href="https://www.linkedin.com/in/zroussama"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn profile zroussama"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-[#0A66C2]/50 hover:text-[#0A66C2] dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-300 dark:hover:border-sky-500/50 dark:hover:text-sky-400"
              >
                <IconBrandLinkedin stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                <span>linkedin.com/in/zroussama</span>
              </a>
              <a
                href="https://github.com/zroussama/PDFX"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="PDFX on GitHub"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white"
              >
                <IconBrandGithub stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                <span>github.com/zroussama/PDFX</span>
              </a>
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white"
              >
                <span>{theme === 'dark' ? 'White Theme' : 'Dark Theme'}</span>
              </button>
            </div>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold tracking-wider text-zinc-800 dark:text-zinc-200">
              Quick Tasks
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenStudioTab('organize')}
                  className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
                >
                  Edit &amp; Reorder Pages
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenStudioTab('merge-split')}
                  className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
                >
                  Merge &amp; Split PDFs
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenStudioTab('images-to-pdf')}
                  className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
                >
                  Photos to PDF
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenStudioTab('optimize')}
                  className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
                >
                  Compress &amp; Watermark
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onScrollToSection('all-tools')}
                  className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
                >
                  All {PDFX_TOOLS.length} Tools
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold tracking-wider text-zinc-800 dark:text-zinc-200">
              Your Privacy
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs text-zinc-600 dark:text-zinc-400">
              <li className="flex items-start gap-2">
                <IconDeviceLaptop stroke={1.75} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7C3AED] dark:text-[#A855F7]" aria-hidden="true" />
                <span>Works right on your computer</span>
              </li>
              <li className="flex items-start gap-2">
                <IconServerOff stroke={1.75} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>Never sends or stores your files</span>
              </li>
              <li className="flex items-start gap-2">
                <IconLock stroke={1.75} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>Safe password protection built in</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 pt-6 text-xs text-zinc-500 dark:border-zinc-800/70">
          <p>© {new Date().getFullYear()} PDFX. Simple, Private PDF Tools.</p>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href="https://www.linkedin.com/in/zroussama"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-800 dark:hover:text-zinc-300 transition-colors"
            >
              LinkedIn
            </a>
            <a
              href="https://github.com/zroussama/PDFX"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-800 dark:hover:text-zinc-300 transition-colors"
            >
              GitHub
            </a>
            <button
              type="button"
              onClick={() => onScrollToSection('studio')}
              className="hover:text-zinc-800 dark:hover:text-zinc-300 transition-colors"
            >
              Workspace
            </button>
            <button
              type="button"
              onClick={() => onScrollToSection('popular')}
              className="hover:text-zinc-800 dark:hover:text-zinc-300 transition-colors"
            >
              Popular
            </button>
            <button
              type="button"
              onClick={() => onScrollToSection('all-tools')}
              className="hover:text-zinc-800 dark:hover:text-zinc-300 transition-colors"
            >
              All Tools
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

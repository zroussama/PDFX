import React, { useEffect, useMemo, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  IconArrowUpRight,
  IconLayoutGrid,
  IconLayoutList,
  IconMaximize,
  IconMinimize,
  IconSearch,
  IconX,
} from '@tabler/icons-react';
import {
  PDFX_TOOLS,
  TOOL_CATEGORIES,
  type PdfxToolDefinition,
  type ToolCategoryId,
} from '../data/toolsCatalog';
import { getCategoryIcon, getToolIcon } from '../lib/toolIcons';
import { StrokeAccent } from './StrokeAccent';

interface ToolsCatalogViewProps {
  onLaunchTool: (tool: PdfxToolDefinition) => void;
  selectedCategory?: ToolCategoryId | 'all';
  onSelectCategory?: (category: ToolCategoryId | 'all') => void;
}

const DEFAULT_MINIMIZED_CATEGORIES: ToolCategoryId[] = [
  'edit-annotate',
  'convert-to-pdf',
  'convert-from-pdf',
  'optimize-repair',
  'secure-pdf',
];

export const ToolsCatalogView: React.FC<ToolsCatalogViewProps> = ({
  onLaunchTool,
  selectedCategory: controlledCategory,
  onSelectCategory,
}) => {
  const [query, setQuery] = useState('');
  const [internalCategory, setInternalCategory] = useState<ToolCategoryId | 'all'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [hoveredToolId, setHoveredToolId] = useState<string | null>(null);
  const [minimizedCategories, setMinimizedCategories] = useState<Set<ToolCategoryId>>(
    () => new Set(DEFAULT_MINIMIZED_CATEGORIES),
  );

  const selectedCategory = controlledCategory ?? internalCategory;
  const setSelectedCategory = (cat: ToolCategoryId | 'all') => {
    setInternalCategory(cat);
    onSelectCategory?.(cat);
    if (cat !== 'all') {
      setMinimizedCategories((prev) => {
        if (!prev.has(cat)) return prev;
        const next = new Set(prev);
        next.delete(cat);
        return next;
      });
    }
  };

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(id);
  }, [minimizedCategories, viewMode, selectedCategory, query]);

  const categoryCounts = useMemo(() => {
    const map = new Map<ToolCategoryId, number>();
    for (const tool of PDFX_TOOLS) {
      map.set(tool.category, (map.get(tool.category) ?? 0) + 1);
    }
    return map;
  }, []);

  const categoryLabelMap = useMemo(() => {
    const map = new Map<ToolCategoryId, string>();
    for (const cat of TOOL_CATEGORIES) {
      map.set(cat.id, cat.label);
    }
    return map;
  }, []);

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PDFX_TOOLS.filter((tool) => {
      if (selectedCategory !== 'all' && tool.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        (categoryLabelMap.get(tool.category) ?? '').toLowerCase().includes(q)
      );
    });
  }, [query, selectedCategory, categoryLabelMap]);

  const groupedCategories = useMemo(() => {
    return TOOL_CATEGORIES.map((cat, index) => ({
      ...cat,
      order: index + 1,
      tools: filteredTools.filter((t) => t.category === cat.id),
    })).filter((g) => g.tools.length > 0);
  }, [filteredTools]);

  const hasSearchQuery = query.trim().length > 0;
  const isFilteringSingleCategory = selectedCategory !== 'all';

  const isCategoryMinimized = (catId: ToolCategoryId) => {
    if (hasSearchQuery || isFilteringSingleCategory) return false;
    return minimizedCategories.has(catId);
  };

  const toggleCategoryMinimized = (catId: ToolCategoryId) => {
    setMinimizedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const allExpanded =
    groupedCategories.length > 0 &&
    groupedCategories.every((g) => !isCategoryMinimized(g.id));

  const toggleAllCategories = () => {
    if (allExpanded) {
      setMinimizedCategories(new Set(TOOL_CATEGORIES.map((c) => c.id)));
    } else {
      setMinimizedCategories(new Set());
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header & Controls */}
      <div
        data-speed="clamp(0.98)"
        className="flex flex-col gap-5 border-b border-zinc-200 pb-6 lg:flex-row lg:items-end lg:justify-between dark:border-zinc-800/80"
      >
        <div>
          <p className="font-mono-tabular text-xs font-medium tracking-wider text-[#7C3AED] dark:text-[#A855F7]">
            ALL TOOLS · {PDFX_TOOLS.length} READY
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-3xl text-balance">
            Find any PDF task in seconds.
          </h2>
          <StrokeAccent active duration={0.6} className="mt-2 h-2 w-32" />
          <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
            Search, filter, or minimize and maximize each category for the cleanest view.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="relative w-full sm:w-68">
            <IconSearch
              stroke={1.75}
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools (e.g. Sign, Merge, Word)..."
              aria-label="Search PDFX tools"
              className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-8 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#8B5CF6] focus:outline-none dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-200"
              >
                <IconX stroke={1.75} className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {!hasSearchQuery && !isFilteringSingleCategory && (
            <button
              type="button"
              onClick={toggleAllCategories}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:border-[#8B5CF6]/50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-200 dark:hover:text-white whitespace-nowrap"
            >
              {allExpanded ? (
                <>
                  <IconMinimize stroke={1.75} className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#A855F7]" aria-hidden="true" />
                  <span>Minimize All</span>
                </>
              ) : (
                <>
                  <IconMaximize stroke={1.75} className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#A855F7]" aria-hidden="true" />
                  <span>Maximize All</span>
                </>
              )}
            </button>
          )}

          <div
            role="group"
            aria-label="Layout view mode"
            className="flex items-center rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-[#111115]"
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <IconLayoutList stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <IconLayoutGrid stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Grid</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Tool categories"
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategory === 'all'}
          onClick={() => setSelectedCategory('all')}
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            selectedCategory === 'all'
              ? 'border-[#8B5CF6] bg-[#8B5CF6] text-white'
              : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-zinc-100'
          }`}
        >
          <span>All Tools</span>
          <span className="font-mono-tabular opacity-75">{PDFX_TOOLS.length}</span>
        </button>

        {TOOL_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          const count = categoryCounts.get(cat.id) ?? 0;
          const CatIcon = getCategoryIcon(cat.id);
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(cat.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#8B5CF6] bg-[#8B5CF6] text-white'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-zinc-100'
              }`}
            >
              <CatIcon stroke={1.75} className="h-3.5 w-3.5 opacity-85" aria-hidden="true" />
              <span>{cat.label}</span>
              <span className="font-mono-tabular opacity-75">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Empty search state */}
      {groupedCategories.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-12 text-center shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            No tools match &quot;{query}&quot;
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('all');
            }}
            className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Show All Tools
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedCategories.map((group) => {
            const CatIcon = getCategoryIcon(group.id);
            const minimized = isCategoryMinimized(group.id);
            const canToggle = !hasSearchQuery && !isFilteringSingleCategory;

            return (
              <section
                key={group.id}
                aria-labelledby={`cat-${group.id}`}
                className={`rounded-2xl border transition-colors ${
                  minimized
                    ? 'border-zinc-200 bg-white px-5 py-4 shadow-2xs hover:border-[#8B5CF6]/45 dark:border-zinc-800/90 dark:bg-[#111115] dark:shadow-none'
                    : 'border-zinc-200/80 bg-zinc-50/50 p-5 dark:border-zinc-800/80 dark:bg-[#0D0D11]'
                }`}
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 ${
                    minimized ? '' : 'mb-4 border-b border-zinc-200 pb-3.5 dark:border-zinc-800/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-[#7C3AED] shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:text-[#A855F7] dark:shadow-none">
                      <CatIcon stroke={1.75} className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3
                        id={`cat-${group.id}`}
                        className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100"
                      >
                        {String(group.order).padStart(2, '0')}. {group.label}
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">
                        {group.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 font-mono-tabular text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-400">
                      {group.tools.length} {group.tools.length === 1 ? 'tool' : 'tools'}
                    </span>

                    {canToggle && (
                      <button
                        type="button"
                        onClick={() => toggleCategoryMinimized(group.id)}
                        aria-expanded={!minimized}
                        aria-controls={`cat-panel-${group.id}`}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          minimized
                            ? 'border-violet-200 bg-violet-50 text-[#7C3AED] hover:bg-violet-100 dark:border-[#8B5CF6]/40 dark:bg-[#8B5CF6]/15 dark:text-[#C4B5FD] dark:hover:bg-[#8B5CF6]/25'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-700 dark:bg-[#111115] dark:text-zinc-200 dark:hover:border-zinc-600'
                        }`}
                      >
                        {minimized ? (
                          <>
                            <IconMaximize stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Maximize</span>
                          </>
                        ) : (
                          <>
                            <IconMinimize stroke={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Minimize</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {!minimized && (
                  <div id={`cat-panel-${group.id}`}>
                    {viewMode === 'list' ? (
                      <div className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xs dark:divide-zinc-800/75 dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
                        {group.tools.map((tool, idx) => {
                          const ToolIcon = getToolIcon(tool);
                          const isHovered = hoveredToolId === tool.id;
                          return (
                            <button
                              key={tool.id}
                              type="button"
                              onClick={() => onLaunchTool(tool)}
                              onMouseEnter={() => setHoveredToolId(tool.id)}
                              onMouseLeave={() => setHoveredToolId(null)}
                              onFocus={() => setHoveredToolId(tool.id)}
                              onBlur={() => setHoveredToolId(null)}
                              className="group relative flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-violet-50/50 dark:hover:bg-[#171422] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#8B5CF6]"
                            >
                              <div className="flex min-w-0 items-center gap-3.5">
                                <span className="hidden w-6 shrink-0 font-mono-tabular text-[11px] text-zinc-400 dark:text-zinc-600 sm:inline">
                                  {String(idx + 1).padStart(2, '0')}
                                </span>
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600 transition-colors group-hover:border-[#8B5CF6]/50 group-hover:bg-violet-50 group-hover:text-[#7C3AED] dark:border-zinc-800 dark:bg-[#09090B] dark:text-zinc-400 dark:group-hover:bg-[#09090B] dark:group-hover:text-[#A855F7]">
                                  <ToolIcon stroke={1.65} className="h-[22px] w-[22px]" aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-zinc-900 group-hover:text-zinc-950 dark:text-zinc-100 dark:group-hover:text-white truncate">
                                    {tool.name}
                                  </p>
                                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400 truncate">
                                    {tool.description}
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-3">
                                <span className="hidden md:inline text-xs font-medium text-zinc-500 transition-colors group-hover:text-[#7C3AED] dark:group-hover:text-zinc-300">
                                  Open
                                </span>
                                <IconArrowUpRight
                                  stroke={1.75}
                                  className="h-4 w-4 text-zinc-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#7C3AED] dark:text-zinc-500 dark:group-hover:text-[#A855F7]"
                                  aria-hidden="true"
                                />
                              </div>

                              {isHovered && (
                                <StrokeAccent
                                  active
                                  duration={0.38}
                                  strokeColor="#8B5CF6"
                                  strokeWidth={1.75}
                                  className="pointer-events-none absolute bottom-0.5 right-4 h-1.5 w-16"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {group.tools.map((tool) => {
                          const ToolIcon = getToolIcon(tool);
                          const isHovered = hoveredToolId === tool.id;
                          return (
                            <button
                              key={tool.id}
                              type="button"
                              onClick={() => onLaunchTool(tool)}
                              onMouseEnter={() => setHoveredToolId(tool.id)}
                              onMouseLeave={() => setHoveredToolId(null)}
                              onFocus={() => setHoveredToolId(tool.id)}
                              onBlur={() => setHoveredToolId(null)}
                              className="group relative flex items-start gap-3.5 rounded-xl border border-zinc-200 bg-white p-4 text-left shadow-2xs transition-colors duration-150 hover:border-[#8B5CF6]/60 hover:bg-violet-50/40 dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none dark:hover:bg-[#171422] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
                            >
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-600 transition-colors group-hover:border-[#8B5CF6]/50 group-hover:bg-violet-50 group-hover:text-[#7C3AED] dark:border-zinc-800 dark:bg-[#09090B] dark:text-zinc-400 dark:group-hover:bg-[#09090B] dark:group-hover:text-[#A855F7]">
                                <ToolIcon stroke={1.65} className="h-6 w-6" aria-hidden="true" />
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sm font-semibold text-zinc-900 group-hover:text-zinc-950 dark:text-zinc-100 dark:group-hover:text-white truncate">
                                    {tool.name}
                                  </span>
                                  <IconArrowUpRight
                                    stroke={1.75}
                                    className="h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#7C3AED] dark:text-zinc-500 dark:group-hover:text-[#A855F7]"
                                    aria-hidden="true"
                                  />
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                                  {tool.description}
                                </p>
                              </div>

                              {isHovered && (
                                <StrokeAccent
                                  active
                                  duration={0.38}
                                  strokeColor="#8B5CF6"
                                  strokeWidth={1.75}
                                  className="pointer-events-none absolute bottom-1.5 right-4 h-1.5 w-16"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

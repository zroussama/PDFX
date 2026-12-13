import React from 'react';
import { IconMoon, IconPlus, IconSun } from '@tabler/icons-react';

export type OnePageSectionId =
  | 'top'
  | 'studio'
  | 'popular'
  | 'categories'
  | 'all-tools'
  | 'privacy';

interface TopBarProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  activeSection: OnePageSectionId;
  onNavigateSection: (section: OnePageSectionId) => void;
  onTriggerAddFiles: () => void;
}

const NAV_ITEMS: Array<{ id: OnePageSectionId; label: string }> = [
  { id: 'studio', label: 'Workspace' },
  { id: 'popular', label: 'Popular' },
  { id: 'categories', label: 'Categories' },
  { id: 'all-tools', label: 'All Tools' },
  { id: 'privacy', label: 'Privacy' },
];

export const TopBar: React.FC<TopBarProps> = ({
  theme,
  onToggleTheme,
  activeSection,
  onNavigateSection,
  onTriggerAddFiles,
}) => {
  return (
    <header className="fixed top-0 inset-x-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090B]/90">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
        {/* Zone 1: Horizontal brand logo */}
        <button
          type="button"
          onClick={() => onNavigateSection('top')}
          aria-label="PDFX Home"
          className="inline-flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8B5CF6]"
        >
          <img
            src={theme === 'dark' ? '/dark_horiz_fit.png' : '/white_horiz_fit.png'}
            alt="PDFX"
            className="h-8 sm:h-9 w-auto object-contain shrink-0"
          />
        </button>

        {/* Zone 2: Single-line one-page navigation */}
        <nav
          aria-label="Page sections"
          className="hidden md:flex flex-nowrap items-center gap-5 lg:gap-7 shrink-0"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateSection(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8B5CF6] ${
                  active
                    ? 'text-zinc-950 dark:text-zinc-100'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#8B5CF6]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme switch + primary Add Files action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to White theme' : 'Switch to Dark theme'}
            title={theme === 'dark' ? 'Switch to White theme' : 'Switch to Dark theme'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            {theme === 'dark' ? (
              <IconSun stroke={1.85} className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <IconMoon stroke={1.85} className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onTriggerAddFiles}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-3.5 py-2 sm:px-4 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#7C3AED] active:scale-[0.99] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7]"
          >
            <IconPlus stroke={2} className="h-4 w-4" aria-hidden="true" />
            <span>Add Files</span>
          </button>
        </div>
      </div>
    </header>
  );
};

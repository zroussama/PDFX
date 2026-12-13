import React from 'react';
import { IconCircleCheck } from '@tabler/icons-react';
import type { ExecutionSummary } from '../types/pdfx';
import { formatBytes, formatDuration } from '../lib/utils';

interface ExecutionHistoryProps {
  runs: ExecutionSummary[];
}

export const ExecutionHistory: React.FC<ExecutionHistoryProps> = ({ runs }) => {
  if (runs.length === 0) return null;

  return (
    <section
      aria-label="Recent downloads"
      className="mt-10 border-t border-zinc-200 pt-6 dark:border-zinc-800/80"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-200">
          Your Recent Downloads
        </h3>
        <span className="font-mono-tabular text-xs text-zinc-500">
          {runs.length} {runs.length === 1 ? 'file' : 'files'}
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111115] dark:shadow-none">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              <th className="px-4 py-2.5 font-medium">Action</th>
              <th className="px-4 py-2.5 font-medium">Saved File</th>
              <th className="px-4 py-2.5 font-medium text-right">Before</th>
              <th className="px-4 py-2.5 font-medium text-right">After</th>
              <th className="px-4 py-2.5 font-medium text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
            {runs.map((run) => (
              <tr key={run.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-200">
                  <span className="inline-flex items-center gap-2">
                    <IconCircleCheck stroke={1.85} className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>{run.action}</span>
                  </span>
                </td>
                <td className="px-4 py-2.5 font-mono-tabular text-zinc-700 dark:text-zinc-300">
                  {run.outputFilename}
                </td>
                <td className="px-4 py-2.5 text-right font-mono-tabular text-zinc-500 dark:text-zinc-400">
                  {formatBytes(run.inputBytes)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono-tabular text-zinc-900 dark:text-zinc-200">
                  {formatBytes(run.outputBytes)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono-tabular text-[#7C3AED] dark:text-[#A855F7]">
                  {formatDuration(run.durationMs)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

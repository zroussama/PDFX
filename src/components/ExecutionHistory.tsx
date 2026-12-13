import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { ExecutionSummary } from '../types/pdfx';
import { formatBytes, formatDuration } from '../lib/utils';

interface ExecutionHistoryProps {
  runs: ExecutionSummary[];
}

export const ExecutionHistory: React.FC<ExecutionHistoryProps> = ({ runs }) => {
  if (runs.length === 0) return null;

  return (
    <section
      aria-label="Recent exports"
      className="mt-10 border-t border-zinc-800/80 pt-6"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-200">Recent Worker Exports</h3>
        <span className="font-mono-tabular text-xs text-zinc-500">
          {runs.length} {runs.length === 1 ? 'run' : 'runs'}
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#111115]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-800 text-zinc-400">
              <th className="px-4 py-2.5 font-medium">Operation</th>
              <th className="px-4 py-2.5 font-medium">Output File</th>
              <th className="px-4 py-2.5 font-medium text-right">Input Size</th>
              <th className="px-4 py-2.5 font-medium text-right">Output Size</th>
              <th className="px-4 py-2.5 font-medium text-right">Duration</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {runs.map((run) => (
              <tr key={run.id} className="hover:bg-zinc-900/50">
                <td className="px-4 py-2.5 font-medium text-zinc-200">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>{run.action}</span>
                  </span>
                </td>
                <td className="px-4 py-2.5 font-mono-tabular text-zinc-300">
                  {run.outputFilename}
                </td>
                <td className="px-4 py-2.5 text-right font-mono-tabular text-zinc-400">
                  {formatBytes(run.inputBytes)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono-tabular text-zinc-200">
                  {formatBytes(run.outputBytes)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono-tabular text-[#A855F7]">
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

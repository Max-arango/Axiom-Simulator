"use client";

import { CpuState, TrapReason } from "@/lib/cpu";

interface CpuMetricsBarProps {
  state: CpuState;
  status: "READY" | "RUNNING" | "HALTED" | "TRAP";
  trapReason: TrapReason | null;
  assembledWordCount: number;
}

export function CpuMetricsBar({
  state,
  status,
  trapReason,
  assembledWordCount,
}: CpuMetricsBarProps) {
  const statusColors = {
    READY: "bg-blue-500/20 text-blue-300 border-blue-500/30",
    RUNNING: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    HALTED: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
    TRAP: "bg-vermilion-500/20 text-vermilion-300 border-vermilion-500/30",
  };

  return (
    <div
      data-testid="cpu-metrics"
      className="flex flex-wrap items-center justify-between gap-4 font-mono text-[11px]"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span
          data-testid="cpu-status-badge"
          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 uppercase tracking-wider font-semibold ${statusColors[status]}`}
        >
          <span
            className={`size-1.5 rounded-full ${
              status === "RUNNING"
                ? "animate-pulse bg-amber-400"
                : status === "HALTED"
                ? "bg-emerald-400"
                : status === "TRAP"
                ? "bg-vermilion-400"
                : "bg-blue-400"
            }`}
            aria-hidden="true"
          />
          {status}
          {status === "TRAP" && trapReason ? `: ${trapReason}` : ""}
        </span>

        <span className="text-graphite">|</span>

        <div className="flex items-center gap-1.5 text-graphite">
          <span>CYCLES:</span>
          <span data-testid="cpu-cycle-count" className="font-bold text-ink">
            {state.cycles}
          </span>
        </div>

        <span className="text-graphite">|</span>

        <div className="flex items-center gap-1.5 text-graphite">
          <span>PC:</span>
          <span data-testid="cpu-metrics-pc" className="font-bold text-ink">
            {state.pc}
          </span>
        </div>

        <span className="text-graphite">|</span>

        <div className="flex items-center gap-1.5 text-graphite">
          <span>SP:</span>
          <span data-testid="cpu-metrics-sp" className="font-bold text-ink">
            {state.sp}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 text-graphite">
        <div>
          <span>PROGRAM SIZE:</span>{" "}
          <span className="text-ink">{assembledWordCount} words</span>
        </div>
        <span>|</span>
        <div>
          <span>RAM:</span> <span className="text-ink">729 words (0..728)</span>
        </div>
      </div>
    </div>
  );
}

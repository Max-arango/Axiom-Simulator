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
    READY: "bg-amber/15 text-amber border-amber/30",
    RUNNING: "bg-teal-soft text-teal border-teal/30",
    HALTED: "bg-muted text-graphite border-line",
    TRAP: "bg-vermilion-soft text-vermilion border-vermilion/30",
  };

  return (
    <div
      data-testid="cpu-metrics"
      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-card px-4 py-3 font-mono text-xs shadow-xs"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span
          data-testid="cpu-status-badge"
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold uppercase tracking-wider ${statusColors[status]}`}
        >
          <span
            className={`size-1.5 rounded-full ${
              status === "RUNNING"
                ? "animate-pulse bg-teal"
                : status === "HALTED"
                ? "bg-graphite"
                : status === "TRAP"
                ? "bg-vermilion"
                : "bg-amber"
            }`}
            aria-hidden="true"
          />
          {status}
          {status === "TRAP" && trapReason ? `: ${trapReason}` : ""}
        </span>

        <span className="text-graphite">|</span>

        <div className="flex items-center gap-1.5 text-graphite">
          <span>CYCLES:</span>
          <span data-testid="cpu-cycle-count" className="tabular-nums font-bold text-ink">
            {state.cycles}
          </span>
        </div>

        <span className="text-graphite">|</span>

        <div className="flex items-center gap-1.5 text-graphite">
          <span>PC:</span>
          <span data-testid="cpu-metrics-pc" className="tabular-nums font-bold text-ink">
            {state.pc}
          </span>
        </div>

        <span className="text-graphite">|</span>

        <div className="flex items-center gap-1.5 text-graphite">
          <span>SP:</span>
          <span data-testid="cpu-metrics-sp" className="tabular-nums font-bold text-ink">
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
          <span>RAM:</span> <span className="text-ink">729 words</span>
        </div>
      </div>
    </div>
  );
}

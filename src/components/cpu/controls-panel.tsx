"use client";

interface CpuControlsPanelProps {
  status: "READY" | "RUNNING" | "HALTED" | "TRAP";
  onStep: () => void;
  onRun: () => void;
  onReset: () => void;
  maxCycles: number;
  onMaxCyclesChange: (cycles: number) => void;
}

export function CpuControlsPanel({
  status,
  onStep,
  onRun,
  onReset,
  maxCycles,
  onMaxCyclesChange,
}: CpuControlsPanelProps) {
  const isHalted = status === "HALTED" || status === "TRAP";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-void-soft/35 p-3 font-mono text-[11px]">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="cpu-step-btn"
          disabled={isHalted}
          onClick={onStep}
          className="focusable rounded border border-line bg-void-soft/70 px-3 py-1.5 font-medium text-ink transition hover:border-vermilion-400/50 hover:text-vermilion-200 disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink"
        >
          Step (1 Cycle)
        </button>

        <button
          type="button"
          data-testid="cpu-run-btn"
          disabled={isHalted}
          onClick={onRun}
          className="focusable rounded border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 font-medium text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-40"
        >
          Run to HALT
        </button>

        <button
          type="button"
          data-testid="cpu-reset-btn"
          onClick={onReset}
          className="focusable rounded border border-line bg-void-soft/70 px-3 py-1.5 font-medium text-graphite transition hover:border-vermilion-400/50 hover:text-ink"
        >
          Reset CPU
        </button>
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor="cpu-max-cycles" className="text-graphite text-[10px]">
          Max Cycles:
        </label>
        <input
          id="cpu-max-cycles"
          type="number"
          min={1}
          max={10000}
          data-testid="cpu-max-cycles-input"
          value={maxCycles}
          onChange={(e) => {
            const val = parseInt(e.target.value, 10);
            if (!isNaN(val)) {
              onMaxCyclesChange(Math.max(1, Math.min(10000, val)));
            }
          }}
          className="w-20 rounded border border-line bg-void px-2 py-1 text-center text-ink outline-none focus:border-vermilion-400/50"
        />
      </div>
    </div>
  );
}

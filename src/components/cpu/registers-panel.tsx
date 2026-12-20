"use client";

import { CpuState, formatTrits9 } from "@/lib/cpu";

interface RegistersPanelProps {
  state: CpuState;
  lastRegisters?: number[];
}

export function RegistersPanel({ state, lastRegisters }: RegistersPanelProps) {
  const isModified = (idx: number) => {
    if (!lastRegisters) return false;
    return state.registers[idx] !== lastRegisters[idx];
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line bg-void-soft/35 p-4 font-mono text-[11px]">
      <div className="flex items-center justify-between border-b border-line pb-2">
        <span className="mono-label text-[10px] text-graphite/70 uppercase tracking-wider">Registers &amp; Flags</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {state.registers.map((val, i) => (
          <div
            key={i}
            data-testid={`cpu-reg-R${i}`}
            className={`flex flex-col rounded border p-2 transition-colors ${
              isModified(i)
                ? "border-vermilion-400/50 bg-vermilion-500/10 shadow-[0_0_8px_rgba(235,94,40,0.1)]"
                : "border-line bg-void-soft/20"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-graphite">R{i}</span>
              <span className="text-ink font-bold">{val}</span>
            </div>
            <div className="text-[9px] text-graphite/60 text-right font-light">
              {formatTrits9(val, "T01")}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 pt-1">
        <div
          data-testid="cpu-reg-PC"
          className="flex flex-col rounded border border-line bg-void-soft/20 p-2"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-graphite">PC</span>
            <span className="text-ink font-bold">{state.pc}</span>
          </div>
          <div className="text-[9px] text-graphite/60 text-right font-light">
            {formatTrits9(state.pc, "T01")}
          </div>
        </div>

        <div
          data-testid="cpu-reg-SP"
          className="flex flex-col rounded border border-line bg-void-soft/20 p-2"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-graphite">SP</span>
            <span className="text-ink font-bold">{state.sp}</span>
          </div>
          <div className="text-[9px] text-graphite/60 text-right font-light">
            {formatTrits9(state.sp, "T01")}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4 pt-2 border-t border-line/50">
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-graphite">SF:</span>
          <span
            data-testid="cpu-flag-SF"
            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
              state.sf === 1
                ? "bg-emerald-500/20 text-emerald-300"
                : state.sf === -1
                ? "bg-vermilion-500/20 text-vermilion-300"
                : "bg-void-soft text-graphite"
            }`}
          >
            {state.sf === 1 ? "+1" : state.sf === -1 ? "-1" : "0"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] text-graphite">OF:</span>
          <span
            data-testid="cpu-flag-OF"
            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
              state.of
                ? "bg-vermilion-500/20 text-vermilion-300 animate-pulse"
                : "bg-void-soft text-graphite"
            }`}
          >
            {state.of ? "YES" : "NO"}
          </span>
        </div>
      </div>
    </div>
  );
}

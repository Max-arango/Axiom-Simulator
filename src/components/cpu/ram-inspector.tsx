"use client";

import { useState, useMemo } from "react";
import { CpuState, formatTrits9, decodeInstruction, disassembleInstruction } from "@/lib/cpu";

interface RamInspectorProps {
  state: CpuState;
}

export function RamInspector({ state }: RamInspectorProps) {
  const [filterNonZero, setFilterNonZero] = useState(false);
  const [jumpAddr, setJumpAddr] = useState("");

  const scrollToAddr = (addr: number) => {
    const el = document.getElementById(`ram-row-${addr}`);
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  };

  const visibleRows = useMemo(() => {
    const rows: number[] = [];
    for (let i = 0; i < 729; i++) {
      if (filterNonZero && state.ram[i] === 0 && state.pc !== i && state.sp !== i) continue;
      rows.push(i);
    }
    return rows;
  }, [state.ram, state.pc, state.sp, filterNonZero]);

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const addr = parseInt(jumpAddr, 10);
    if (!isNaN(addr) && addr >= 0 && addr <= 728) {
      scrollToAddr(addr);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line bg-void-soft/35 p-4 font-mono text-[11px] h-[500px]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2.5">
        <span className="mono-label text-[10px] text-graphite/70 uppercase tracking-wider">RAM Inspector</span>

        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleJump} className="flex items-center gap-1">
            <input
              type="number"
              min={0}
              max={728}
              placeholder="Addr"
              aria-label="Jump to RAM address"
              value={jumpAddr}
              onChange={(e) => setJumpAddr(e.target.value)}
              className="w-14 rounded border border-line bg-void px-1.5 py-0.5 text-[10px] text-ink outline-none focus:border-vermilion-400/50"
            />
            <button
              type="submit"
              className="rounded bg-void-soft border border-line px-1.5 py-0.5 text-[9px] text-graphite hover:text-ink"
            >
              Go
            </button>
          </form>

          <div className="h-4 w-px bg-line mx-1" />

          <button
            type="button"
            onClick={() => scrollToAddr(0)}
            className="rounded bg-void-soft border border-line px-1.5 py-0.5 text-[9px] text-graphite hover:text-ink"
          >
            Start
          </button>
          <button
            type="button"
            onClick={() => scrollToAddr(state.pc)}
            className="rounded bg-void-soft border border-line px-1.5 py-0.5 text-[9px] text-graphite hover:text-ink"
          >
            PC
          </button>
          <button
            type="button"
            onClick={() => scrollToAddr(state.sp)}
            className="rounded bg-void-soft border border-line px-1.5 py-0.5 text-[9px] text-graphite hover:text-ink"
          >
            SP
          </button>
          <button
            type="button"
            onClick={() => scrollToAddr(100)}
            className="rounded bg-void-soft border border-line px-1.5 py-0.5 text-[9px] text-graphite hover:text-ink"
          >
            100
          </button>
          <button
            type="button"
            onClick={() => scrollToAddr(200)}
            className="rounded bg-void-soft border border-line px-1.5 py-0.5 text-[9px] text-graphite hover:text-ink"
          >
            200
          </button>

          <label className="flex items-center gap-1.5 cursor-pointer ml-2">
            <input
              type="checkbox"
              checked={filterNonZero}
              onChange={(e) => setFilterNonZero(e.target.checked)}
              className="size-3 accent-vermilion-500"
            />
            <span className="text-[10px] text-graphite select-none">Non-zero</span>
          </label>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 bg-void-soft/95 backdrop-blur-sm z-10">
            <tr className="text-left text-[9px] text-graphite/60 border-b border-line/50">
              <th className="py-1.5 font-medium w-20 text-left pl-2">Addr</th>
              <th className="py-1.5 font-medium w-16 text-right pr-4">Value</th>
              <th className="py-1.5 font-medium w-24">Ternary</th>
              <th className="py-1.5 font-medium">Instruction / Data</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/30">
            {visibleRows.map((addr) => {
              const val = state.ram[addr];
              const isPc = state.pc === addr;
              const isSp = state.sp === addr;
              const decoded = decodeInstruction(state.ram, addr);
              const disassembly = disassembleInstruction(decoded);

              return (
                <tr
                  key={addr}
                  id={`ram-row-${addr}`}
                  data-testid={`ram-row-${addr}`}
                  className={`group transition-colors hover:bg-white/5 ${
                    isPc ? "bg-vermilion-500/10" : isSp ? "bg-amber-500/10" : ""
                  }`}
                >
                  <td className="py-1.5 pl-2 text-left whitespace-nowrap">
                    <span className={`text-[10px] ${isPc ? "text-vermilion-300 font-bold" : isSp ? "text-amber-300 font-bold" : "text-graphite/70"}`}>
                      {addr}
                    </span>
                    {isPc && (
                      <span className="ml-1.5 rounded bg-vermilion-500/25 px-1 py-0.5 text-[8px] font-bold text-vermilion-200">
                        PC
                      </span>
                    )}
                    {isSp && (
                      <span className="ml-1.5 rounded bg-amber-500/25 px-1 py-0.5 text-[8px] font-bold text-amber-200">
                        SP
                      </span>
                    )}
                  </td>
                  <td className={`py-1.5 text-right pr-4 text-[10px] font-medium ${val !== 0 ? "text-ink" : "text-graphite/40"}`}>
                    {val}
                  </td>
                  <td className="py-1.5 font-light text-[9px] text-graphite/50 tabular-nums">
                    {formatTrits9(val, "T01")}
                  </td>
                  <td className="py-1.5 text-[10px]">
                    <span className={`${val !== 0 ? "text-vermilion-200/90" : "text-graphite/30"}`}>
                      {disassembly}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import { TraceEntry } from "@/lib/cpu";
import { useEffect, useRef } from "react";

interface TracePanelProps {
  trace: TraceEntry[];
}

export function TracePanel({ trace }: TracePanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [trace.length]);

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line bg-void-soft/35 p-4 font-mono text-[11px] h-[300px]">
      <div className="flex items-center justify-between border-b border-line pb-2.5">
        <span className="mono-label text-[10px] text-graphite/70 uppercase tracking-wider">Execution Trace</span>
        <span className="text-[9px] text-graphite/50">{trace.length} entries</span>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto pr-1 custom-scrollbar">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 bg-void-soft/95 backdrop-blur-sm z-10">
            <tr className="text-left text-[9px] text-graphite/60 border-b border-line/50">
              <th className="py-1 font-medium w-10">#</th>
              <th className="py-1 font-medium w-10">PC</th>
              <th className="py-1 font-medium w-24">Instruction</th>
              <th className="py-1 font-medium">State Changes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/20">
            {trace.map((entry, i) => (
              <tr key={i} className="group hover:bg-white/5">
                <td className="py-1 text-graphite/50 text-[9px]">{i + 1}</td>
                <td className="py-1 text-vermilion-300/80">{entry.pc}</td>
                <td className="py-1 text-ink font-medium">{entry.instruction}</td>
                <td className="py-1 text-[10px] text-graphite/70">
                  <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                    {entry.registers.map((val, regIdx) => {
                      // Only show if it differs from PREVIOUS trace entry
                      const prevEntry = i > 0 ? trace[i-1] : null;
                      const changed = !prevEntry || prevEntry.registers[regIdx] !== val;
                      if (!changed) return null;
                      return (
                        <span key={regIdx} className="text-emerald-400/80">
                          R{regIdx}:<span className="text-ink">{val}</span>
                        </span>
                      );
                    })}
                    {(!i || trace[i-1].sf !== entry.sf) && (
                       <span className="text-amber-400/80">
                         SF:<span className="text-ink">{entry.sf}</span>
                       </span>
                    )}
                    {(!i || trace[i-1].of !== entry.of) && (
                       <span className="text-amber-400/80">
                         OF:<span className="text-ink">{entry.of ? "Y" : "N"}</span>
                       </span>
                    )}
                    {(!i || trace[i-1].sp !== entry.sp) && (
                       <span className="text-blue-400/80">
                         SP:<span className="text-ink">{entry.sp}</span>
                       </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {trace.length === 0 && (
              <tr>
                <td colSpan={4} className="py-8 text-center text-graphite/30 italic">
                  No execution trace yet. Step or Run the CPU.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import { useCpuLang } from "./cpu-prefs";
import { cpuText } from "./cpu-i18n";

import { TraceEntry } from "@/lib/cpu";
import { useEffect, useRef, useState } from "react";
import { ScrollText } from "lucide-react";

/** Only the newest rows are mounted; a 10k-entry trace otherwise builds ~86k DOM nodes. */
export const TRACE_RENDER_LIMIT = 500;

function formatSf(sf: number): string {
  return sf > 0 ? "+" + sf : String(sf);
}

interface TracePanelProps {
  trace: TraceEntry[];
}

export function TracePanel({ trace }: TracePanelProps) {

  const lang = useCpuLang();
  const t = cpuText(lang);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showAll, setShowAll] = useState(false);
  const firstIndex = showAll ? 0 : Math.max(0, trace.length - TRACE_RENDER_LIMIT);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [trace.length]);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4 shadow-xs font-mono text-[11px] h-[320px]">
      <div className="flex items-center justify-between border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <ScrollText className="size-4 text-vermilion" />
          <span className="font-semibold text-ink text-xs uppercase tracking-wider">{t.traceTitle}</span>
        </div>
        <span className="rounded-full bg-muted border border-line px-2 py-0.5 text-[10px] font-medium text-graphite">
          {firstIndex > 0 ? t.traceShowingLatest + " " + (trace.length - firstIndex) + " " + t.traceOf + " " : ""}
          {trace.length} {t.entries}
        </span>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto pr-1 custom-scrollbar">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 bg-card/95 backdrop-blur-sm z-10">
            <tr className="text-left text-[9px] text-graphite/60 border-b border-line/50">
              <th className="py-1 font-medium w-10">#</th>
              <th className="py-1 font-medium w-12">PC</th>
              <th className="py-1 font-medium w-28">{t.instruction}</th>
              <th className="py-1 font-medium">{t.stateChanges}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/20">
            {firstIndex > 0 && (
              <tr>
                <td colSpan={4} className="py-1.5 text-center">
                  <button
                    type="button"
                    data-testid="cpu-trace-show-all"
                    onClick={() => setShowAll(true)}
                    className="focusable rounded border border-line bg-muted px-2 py-0.5 text-[10px] text-graphite hover:text-ink"
                  >
                    {t.traceShowAll.replace("{count}", trace.length.toLocaleString(lang === "es" ? "es-CO" : "en-US"))}
                  </button>
                </td>
              </tr>
            )}
            {trace.slice(firstIndex).map((entry, offset) => {
              const i = firstIndex + offset;
              return (
              <tr key={i} className="group hover:bg-muted/50 transition-colors">
                <td className="py-1.5 text-graphite/50 text-[9px] tabular-nums">{i + 1}</td>
                <td className="py-1.5">
                  <span className="inline-flex items-center rounded bg-vermilion-soft px-1.5 py-0.5 text-[9px] font-bold text-vermilion border border-vermilion/30">
                    {entry.pc}
                  </span>
                </td>
                <td className="py-1.5 text-ink font-bold">{entry.instruction}</td>
                <td className="py-1.5 text-[10px] text-graphite/70">
                  <div className="flex flex-wrap gap-x-2 gap-y-1">
                    {entry.registers.map((val, regIdx) => {
                      const prevEntry = i > 0 ? trace[i - 1] : null;
                      const changed = prevEntry ? prevEntry.registers[regIdx] !== val : val !== 0;
                      if (!changed) return null;
                      return (
                        <span
                          key={regIdx}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono bg-teal-soft/40 text-teal border border-teal/20"
                        >
                          <span className="font-semibold">R{regIdx}:</span>
                          <span className="text-ink font-bold">{val}</span>
                        </span>
                      );
                    })}
                    {(!i || trace[i - 1].sf !== entry.sf) && (
                      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono bg-amber/15 text-amber border border-amber/30">
                        <span className="font-semibold">SF:</span>
                        <span className="text-ink font-bold">{formatSf(entry.sf)}</span>
                      </span>
                    )}
                    {(!i || trace[i - 1].of !== entry.of) && (
                      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono bg-amber/15 text-amber border border-amber/30">
                        <span className="font-semibold">OF:</span>
                        <span className="text-ink font-bold">{entry.of ? "YES" : "NO"}</span>
                      </span>
                    )}
                    {(!i || trace[i - 1].sp !== entry.sp) && (
                      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono bg-muted text-ink border border-line">
                        <span className="font-semibold">SP:</span>
                        <span className="text-ink font-bold">{entry.sp}</span>
                      </span>
                    )}
                  </div>
                </td>
              </tr>
              );
            })}
            {trace.length === 0 && (
              <tr>
                <td colSpan={4} className="py-12 text-center text-graphite/50 italic">
                  {t.traceEmpty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

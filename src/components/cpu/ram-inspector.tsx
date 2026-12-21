"use client";

import { useCpuLang } from "./cpu-prefs";
import { cpuText } from "./cpu-i18n";

import { useState, useMemo } from "react";
import { CpuState, formatTrits9, decodeInstruction, disassembleInstruction } from "@/lib/cpu";
import { Database } from "lucide-react";

interface RamInspectorProps {
  state: CpuState;
  lastWrittenAddr?: number | number[] | null;
  writtenAddr?: number | number[] | null;
  lastWrittenAddress?: number | number[] | null;
  writtenAddress?: number | number[] | null;
  lastWritten?: number | number[] | null;
  written?: number | number[] | null;
}

function RamTritDisplay({ value }: { value: number }) {
  const s = formatTrits9(value, "-0+");
  const groups = [s.slice(0, 3), s.slice(3, 6), s.slice(6, 9)];
  return (
    <div className="flex items-center gap-1 font-mono tabular-nums text-[9px]" title={s} aria-label={`Trits: ${s}`}>
      {groups.map((group, gIdx) => (
        <span key={gIdx} className="inline-flex items-center gap-0.5">
          {group.split("").map((t, tIdx) => {
            if (t === "-") {
              return (
                <span key={tIdx} className="text-vermilion bg-vermilion-soft/80 rounded-[3px] px-[2px] font-semibold">
                  -
                </span>
              );
            }
            if (t === "+") {
              return (
                <span key={tIdx} className="text-teal bg-teal-soft/80 rounded-[3px] px-[2px] font-semibold">
                  +
                </span>
              );
            }
            return (
              <span key={tIdx} className="text-graphite/60 px-[1px]">
                0
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

export function RamInspector({
  state,
  lastWrittenAddr,
  writtenAddr,
  lastWrittenAddress,
  writtenAddress,
  lastWritten,
  written,
}: RamInspectorProps) {

  const lang = useCpuLang();
  const t = cpuText(lang);
  const [filterNonZero, setFilterNonZero] = useState(false);
  const [jumpAddr, setJumpAddr] = useState("");

  const writtenTarget = lastWrittenAddr ?? writtenAddr ?? lastWrittenAddress ?? writtenAddress ?? lastWritten ?? written;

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
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4 shadow-xs font-mono text-[11px] h-[520px]">
      <div className="flex flex-col gap-2.5 border-b border-line pb-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="size-4 text-vermilion" />
            <span className="font-semibold text-ink text-xs uppercase tracking-wider">{t.ramTitle}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleJump} className="flex items-center gap-1">
              <input
                type="number"
                min={0}
                max={728}
                placeholder={t.addr}
                aria-label="Jump to RAM address"
                value={jumpAddr}
                onChange={(e) => setJumpAddr(e.target.value)}
                className="min-h-[40px] w-16 rounded border border-line bg-card px-1.5 py-0.5 text-[10px] sm:min-h-0 sm:w-14 text-ink outline-none focus:border-vermilion/50 focus:ring-1 focus:ring-vermilion/30"
              />
              <button
                type="submit"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded border border-line bg-muted px-2 py-0.5 text-[10px] text-graphite transition hover:text-ink sm:min-h-0 sm:min-w-0 sm:px-1.5 sm:text-[9px]"
              >
                {t.go}
              </button>
            </form>

            <div className="h-4 w-px bg-line mx-1" />

            <button
              type="button"
              onClick={() => scrollToAddr(0)}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded border border-line bg-muted px-2 py-0.5 text-[10px] text-graphite transition hover:text-ink sm:min-h-0 sm:min-w-0 sm:px-1.5 sm:text-[9px]"
            >
              {t.start}
            </button>
            <button
              type="button"
              onClick={() => scrollToAddr(state.pc)}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded border border-line bg-muted px-2 py-0.5 text-[10px] text-graphite transition hover:text-ink sm:min-h-0 sm:min-w-0 sm:px-1.5 sm:text-[9px]"
            >
              PC
            </button>
            <button
              type="button"
              onClick={() => scrollToAddr(state.sp)}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded border border-line bg-muted px-2 py-0.5 text-[10px] text-graphite transition hover:text-ink sm:min-h-0 sm:min-w-0 sm:px-1.5 sm:text-[9px]"
            >
              SP
            </button>
            <button
              type="button"
              onClick={() => scrollToAddr(100)}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded border border-line bg-muted px-2 py-0.5 text-[10px] text-graphite transition hover:text-ink sm:min-h-0 sm:min-w-0 sm:px-1.5 sm:text-[9px]"
            >
              100
            </button>
            <button
              type="button"
              onClick={() => scrollToAddr(200)}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded border border-line bg-muted px-2 py-0.5 text-[10px] text-graphite transition hover:text-ink sm:min-h-0 sm:min-w-0 sm:px-1.5 sm:text-[9px]"
            >
              200
            </button>

            <label className="ml-2 flex min-h-[40px] cursor-pointer items-center gap-1.5 sm:min-h-0">
              <input
                type="checkbox"
                checked={filterNonZero}
                onChange={(e) => setFilterNonZero(e.target.checked)}
                className="size-3 accent-vermilion"
              />
              <span className="text-[10px] text-graphite select-none">{t.nonZero}</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[10px] text-graphite pt-1">
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-vermilion" />
            <span>{t.legendPc}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-amber" />
            <span>{t.legendSp}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-teal" />
            <span>{t.legendWritten}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-ink" />
            <span>{t.legendNonZero}</span>
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 bg-card/95 backdrop-blur-sm z-10">
            <tr className="text-left text-[9px] text-graphite/60 border-b border-line/50">
              <th className="py-1.5 font-medium w-24 text-left pl-2">{t.addr}</th>
              <th className="py-1.5 font-medium w-16 text-right pr-4">{t.value}</th>
              <th className="py-1.5 font-medium w-28">{t.ternary}</th>
              <th className="py-1.5 font-medium">{t.instrData}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/30">
            {visibleRows.map((addr) => {
              const val = state.ram[addr];
              const isPc = state.pc === addr;
              const isSp = state.sp === addr;
              const isWritten = Array.isArray(writtenTarget)
                ? writtenTarget.includes(addr)
                : writtenTarget === addr;
              const decoded = decodeInstruction(state.ram, addr);
              const disassembly = disassembleInstruction(decoded);

              return (
                <tr
                  key={addr}
                  id={`ram-row-${addr}`}
                  data-testid={`ram-row-${addr}`}
                  className={`group transition-colors hover:bg-muted/50 ${
                    isPc
                      ? "bg-vermilion-soft/40 border-l-2 border-vermilion"
                      : isSp
                      ? "bg-amber/20 border-l-2 border-amber"
                      : isWritten
                      ? "bg-teal-soft/30 border-l-2 border-teal"
                      : ""
                  }`}
                >
                  <td className="py-1.5 pl-2 text-left whitespace-nowrap">
                    <span
                      className={`text-[10px] ${
                        isPc
                          ? "text-vermilion font-bold"
                          : isSp
                          ? "text-amber font-bold"
                          : isWritten
                          ? "text-teal font-bold"
                          : "text-graphite/70"
                      }`}
                    >
                      {addr}
                    </span>
                    {isPc && (
                      <span className="ml-1.5 rounded bg-vermilion-soft px-1 py-0.5 text-[8px] font-bold text-vermilion border border-vermilion/30">
                        PC
                      </span>
                    )}
                    {isSp && (
                      <span className="ml-1.5 rounded bg-amber/20 px-1 py-0.5 text-[8px] font-bold text-amber border border-amber/30">
                        SP
                      </span>
                    )}
                    {isWritten && (
                      <span className="ml-1.5 inline-flex items-center justify-center size-3.5 rounded-full bg-teal text-cream text-[8px] font-bold" title="Written by last instruction">
                        W
                      </span>
                    )}
                  </td>
                  <td
                    className={`py-1.5 text-right pr-4 text-[10px] font-medium ${
                      val !== 0 ? "text-ink font-bold" : "text-graphite/40"
                    }`}
                  >
                    {val}
                  </td>
                  <td className="py-1.5">
                    <RamTritDisplay value={val} />
                  </td>
                  <td className="py-1.5 text-[10px]">
                    <span className={`${val !== 0 ? "text-ink/90 font-medium" : "text-graphite/30"}`}>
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

"use client";

"use client";

import { CpuState, formatTrits9 } from "@/lib/cpu";
import { Cpu } from "lucide-react";
import { useCpuLang } from "./cpu-prefs";
import { cpuText } from "./cpu-i18n";


interface RegistersPanelProps {
  state: CpuState;
  lastRegisters?: number[];
  lastPc?: number;
  lastSp?: number;
}

function TernaryDisplay({ val }: { val: number }) {
  const s = formatTrits9(val, "-0+");
  return (
    <div className="flex justify-end gap-[1px] font-mono text-[10px]">
      {s.split("").map((char, i) => (
        <span
          key={i}
          className={`${
            char === "-"
              ? "text-vermilion bg-vermilion-soft/80"
              : char === "+"
              ? "text-teal bg-teal-soft/80"
              : "text-graphite/60"
          } rounded-[3px] px-[2px] font-semibold`}
        >
          {char}
        </span>
      ))}
    </div>
  );
}

export function RegistersPanel({
  state,
  lastRegisters,
  lastPc,
  lastSp,
}: RegistersPanelProps) {

  const lang = useCpuLang();
  const t = cpuText(lang);
  const isRegModified = (idx: number) =>
    lastRegisters && state.registers[idx] !== lastRegisters[idx];
  const isPcModified = lastPc !== undefined && state.pc !== lastPc;
  const isSpModified = lastSp !== undefined && state.sp !== lastSp;

  const regStyle = (modified: boolean) =>
    modified
      ? "border-vermilion/60 bg-vermilion-soft/35 ring-1 ring-vermilion/20"
      : "border-line bg-card";

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4 shadow-xs">
      <div className="flex items-center justify-between border-b border-line pb-2">
        <div className="flex items-center gap-2">
          <Cpu className="size-4 text-graphite" />
          <span className="font-display text-sm font-semibold text-ink">{t.registerBank}</span>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-graphite">
          <span className="flex items-center gap-1"><span className="text-vermilion">-</span></span>
          <span className="flex items-center gap-1"><span className="text-graphite">0</span></span>
          <span className="flex items-center gap-1"><span className="text-teal">+</span></span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {state.registers.map((val, i) => (
          <div
            key={i}
            data-testid={`cpu-reg-R${i}`}
            className={`flex flex-col rounded-lg border p-2 transition-colors ${regStyle(
              Boolean(isRegModified(i))
            )}`}
          >
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[10px] font-semibold text-graphite">R{i}</span>
              <span className="font-mono text-xs font-bold text-ink">{val}</span>
            </div>
            <TernaryDisplay val={val} />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {[
          { id: "PC", val: state.pc, modified: isPcModified, testId: "cpu-reg-PC" },
          { id: "SP", val: state.sp, modified: isSpModified, testId: "cpu-reg-SP" },
        ].map((item) => (
          <div
            key={item.id}
            data-testid={item.testId}
            className={`flex flex-col rounded-lg border p-2 transition-colors ${regStyle(
              item.modified
            )}`}
          >
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[10px] font-semibold text-graphite">{item.id}</span>
              <span className="font-mono text-xs font-bold text-ink">{item.val}</span>
            </div>
            <TernaryDisplay val={item.val} />
          </div>
        ))}
      </div>

      <div className="flex items-center gap-4 border-t border-line/50 pt-2">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold text-graphite">SF:</span>
          <span
            data-testid="cpu-flag-SF"
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              state.sf === 1
                ? "bg-teal-soft/50 text-teal"
                : state.sf === -1
                ? "bg-vermilion-soft/50 text-vermilion"
                : "bg-graphite/10 text-graphite"
            }`}
          >
            {state.sf === 1 ? "+1" : state.sf === -1 ? "-1" : "0"}
            <span className="ml-1 opacity-70">BR3</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold text-graphite">OF:</span>
          <span
            data-testid="cpu-flag-OF"
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              state.of
                ? "bg-vermilion-soft/50 text-vermilion"
                : "bg-graphite/10 text-graphite"
            }`}
          >
            {state.of ? (lang === "es" ? "SÍ" : "YES") : "NO"}
          </span>
        </div>
      </div>
    </div>
  );
}


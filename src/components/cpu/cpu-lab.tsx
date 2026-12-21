"use client";

import Link from "next/link";
import { useState, useCallback, useEffect } from "react";
import { ArrowLeft, Cpu } from "lucide-react";
import {
  createCpu,
  step,
  run as runVm,
  assemble,
  AssemblerError,
  CpuState,
  TraceEntry,
  TrapReason,
  CPU_PRESETS,
} from "@/lib/cpu";
import { CpuEditorPanel } from "./editor-panel";
import { CpuControlsPanel } from "./controls-panel";
import { CpuMetricsBar } from "./metrics-bar";
import { RegistersPanel } from "./registers-panel";
import { RamInspector } from "./ram-inspector";
import { TracePanel } from "./trace-panel";

type SourceMap = Record<number, { line: number; source: string }>;

function buildAssembledState(source: string): {
  state: CpuState;
  wordCount: number;
  errors: AssemblerError[];
  sourceMap: SourceMap;
} {
  const result = assemble(source);
  const nextState = createCpu();
  if (result.ok) {
    for (let i = 0; i < result.words.length; i++) {
      nextState.ram[i] = result.words[i];
    }
    return {
      state: nextState,
      wordCount: result.words.length,
      errors: [],
      sourceMap: result.sourceMap ?? {},
    };
  }
  return { state: nextState, wordCount: 0, errors: result.errors, sourceMap: {} };
}

function cloneCpuState(s: CpuState): CpuState {
  return {
    ...s,
    registers: [...s.registers],
    ram: [...s.ram],
  };
}

function diffRamAddresses(prevRam: number[], nextRam: number[]): number[] {
  const changed: number[] = [];
  for (let i = 0; i < nextRam.length; i++) {
    if (prevRam[i] !== nextRam[i]) {
      changed.push(i);
    }
  }
  return changed;
}

export default function CpuLab() {
  const [source, setSource] = useState(CPU_PRESETS[0].source);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(CPU_PRESETS[0].id);
  const [initial] = useState(() => buildAssembledState(CPU_PRESETS[0].source));
  const [errors, setErrors] = useState<AssemblerError[]>(initial.errors);
  const [state, setState] = useState<CpuState>(initial.state);
  const [lastRegisters, setLastRegisters] = useState<number[] | undefined>();
  const [lastPc, setLastPc] = useState<number | undefined>();
  const [lastSp, setLastSp] = useState<number | undefined>();
  const [lastWrittenAddrs, setLastWrittenAddrs] = useState<number[]>([]);
  const [status, setStatus] = useState<"READY" | "RUNNING" | "HALTED" | "TRAP">("READY");
  const [trapReason, setTrapReason] = useState<TrapReason | null>(null);
  const [trace, setTrace] = useState<TraceEntry[]>([]);
  const [maxCycles, setMaxCycles] = useState(2000);
  const [assembledWordCount, setAssembledWordCount] = useState(initial.wordCount);
  const [sourceMap, setSourceMap] = useState<SourceMap>(initial.sourceMap);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedHz, setSpeedHz] = useState(4);

  const handleSourceChange = useCallback((nextSource: string) => {
    setSource(nextSource);
    const matching = CPU_PRESETS.find((p) => p.source === nextSource);
    setSelectedPresetId(matching ? matching.id : null);
    setIsPlaying(false);
  }, []);

  const handleAssemble = useCallback(() => {
    setIsPlaying(false);
    const result = assemble(source);
    if (result.ok) {
      const newState = createCpu();
      for (let i = 0; i < result.words.length; i++) {
        newState.ram[i] = result.words[i];
      }
      setState(newState);
      setLastRegisters(undefined);
      setLastPc(undefined);
      setLastSp(undefined);
      setLastWrittenAddrs([]);
      setErrors([]);
      setStatus("READY");
      setTrapReason(null);
      setTrace([]);
      setAssembledWordCount(result.words.length);
      setSourceMap(result.sourceMap ?? {});
    } else {
      setErrors(result.errors);
    }
  }, [source]);

  const handleStep = useCallback(() => {
    if (status === "HALTED" || status === "TRAP") {
      setIsPlaying(false);
      return;
    }

    const prevRegs = [...state.registers];
    const prevRam = [...state.ram];
    const prevPc = state.pc;
    const prevSp = state.sp;
    const nextState = cloneCpuState(state);
    const res = step(nextState);
    setLastRegisters(prevRegs);
    setLastPc(prevPc);
    setLastSp(prevSp);
    setLastWrittenAddrs(diffRamAddresses(prevRam, nextState.ram));
    setState(nextState);

    if (res.trace) {
      setTrace((prev) => [...prev, res.trace!]);
    }

    if (res.trap) {
      setStatus("TRAP");
      setTrapReason(res.trap);
      setIsPlaying(false);
    } else if (res.halted) {
      setStatus("HALTED");
      setIsPlaying(false);
    } else {
      setStatus("RUNNING");
    }
  }, [state, status]);

  useEffect(() => {
    if (!isPlaying || status === "HALTED" || status === "TRAP") return;
    const delayMs = Math.max(16, Math.round(1000 / Math.max(1, speedHz)));
    const interval = setInterval(() => {
      handleStep();
    }, delayMs);
    return () => clearInterval(interval);
  }, [isPlaying, status, speedHz, handleStep]);

  const handleRun = useCallback(() => {
    setIsPlaying(false);
    if (status === "HALTED" || status === "TRAP") return;

    const prevRegs = [...state.registers];
    const prevRam = [...state.ram];
    const prevPc = state.pc;
    const prevSp = state.sp;
    const nextState = cloneCpuState(state);
    const res = runVm(nextState, maxCycles, { recordTrace: true });
    setLastRegisters(prevRegs);
    setLastPc(prevPc);
    setLastSp(prevSp);
    setLastWrittenAddrs(diffRamAddresses(prevRam, nextState.ram));
    setState(nextState);
    setTrace((prev) => [...prev, ...res.trace]);

    if (res.trap) {
      setStatus("TRAP");
      setTrapReason(res.trap);
    } else if (res.halted) {
      setStatus("HALTED");
    } else {
      setStatus("RUNNING");
    }
  }, [state, status, maxCycles]);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    const built = buildAssembledState(source);
    setState(built.state);
    setAssembledWordCount(built.wordCount);
    setErrors(built.errors);
    setSourceMap(built.sourceMap);
    setLastRegisters(undefined);
    setLastPc(undefined);
    setLastSp(undefined);
    setLastWrittenAddrs([]);
    setStatus("READY");
    setTrapReason(null);
    setTrace([]);
  }, [source]);

  const handleSelectPreset = useCallback((id: string) => {
    setIsPlaying(false);
    const preset = CPU_PRESETS.find((p) => p.id === id);
    if (preset) {
      const built = buildAssembledState(preset.source);
      setSource(preset.source);
      setSelectedPresetId(id);
      setState(built.state);
      setAssembledWordCount(built.wordCount);
      setErrors(built.errors);
      setSourceMap(built.sourceMap);
      setLastRegisters(undefined);
      setLastPc(undefined);
      setLastSp(undefined);
      setLastWrittenAddrs([]);
      setStatus("READY");
      setTrapReason(null);
      setTrace([]);
    }
  }, []);

  const activeLine = sourceMap[state.pc]?.line ?? null;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3 border-b border-line pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex size-8 items-center justify-center rounded-lg border border-vermilion/25 bg-vermilion-soft text-vermilion">
                <Cpu className="size-4" aria-hidden="true" />
              </span>
              <h1 className="font-display text-2xl font-medium tracking-tight text-ink sm:text-3xl">
                Axiom-T9 Virtual CPU
              </h1>
              <span className="rounded-full border border-line bg-muted px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-graphite">
                Von Neumann · Balanced Ternary
              </span>
            </div>
            <p className="max-w-2xl text-sm text-graphite">
              9-trit balanced ternary words (−9,841 to +9,841), 9 registers (R0–R8), 3-way{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs text-ink">BR3</code>{" "}
              branching, and 729 words of unified Von Neumann RAM.
            </p>
          </div>
          <Link
            href="/simulator"
            className="focusable inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3.5 py-2 font-mono text-xs text-graphite shadow-xs transition hover:border-vermilion/50 hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Simulator
          </Link>
        </div>
      </header>

      <CpuMetricsBar
        state={state}
        status={status}
        trapReason={trapReason}
        assembledWordCount={assembledWordCount}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
          <CpuEditorPanel
            source={source}
            onSourceChange={handleSourceChange}
            onAssemble={handleAssemble}
            errors={errors}
            selectedPresetId={selectedPresetId}
            onSelectPreset={handleSelectPreset}
            activeLine={activeLine}
          />

          <CpuControlsPanel
            status={status}
            onStep={handleStep}
            onRun={handleRun}
            onReset={handleReset}
            maxCycles={maxCycles}
            onMaxCyclesChange={setMaxCycles}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((prev) => !prev)}
            speedHz={speedHz}
            onSpeedChange={setSpeedHz}
          />

          <TracePanel trace={trace} />
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          <RegistersPanel
            state={state}
            lastRegisters={lastRegisters}
            lastPc={lastPc}
            lastSp={lastSp}
          />

          <RamInspector state={state} lastWrittenAddr={lastWrittenAddrs} />
        </div>
      </div>
    </div>
  );
}
